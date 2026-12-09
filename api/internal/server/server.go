package server

import (
	"context"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/attachment"
	"iini-city/api/internal/auth"
	"iini-city/api/internal/brawl"
	"iini-city/api/internal/comment"
	"iini-city/api/internal/gossip"
	"iini-city/api/internal/guild"
	"iini-city/api/internal/issue"
	"iini-city/api/internal/kitchen"
	"iini-city/api/internal/label"
	"iini-city/api/internal/labprogress"
	"iini-city/api/internal/mention"
	"iini-city/api/internal/notebook"
	"iini-city/api/internal/realtime"
	"iini-city/api/internal/rebuild"
	"iini-city/api/internal/review"
	"iini-city/api/internal/sprint"
	"iini-city/api/internal/stats"
	"iini-city/api/internal/user"
)

// Config 是 API 的執行設定。
type Config struct {
	// AttachmentsDir 是附件存檔目錄，必須已存在
	AttachmentsDir string
	// LLM 是公會布告欄 AI 擬稿用的模型（S130）；沒設定時擬稿回 {"llm": false}，前端改用規則解析
	LLM guild.LLM
}

// NewRouter 建立 API 路由。
func NewRouter(db *gorm.DB, cfg Config) *gin.Engine {
	r := gin.Default()
	// 目前沒有用到 c.ClientIP()；不信任任何代理的 X-Forwarded-For，之後要用（例如登入次數限制）再改成 nginx 的位址
	if err := r.SetTrustedProxies(nil); err != nil {
		panic(err)
	}
	r.GET("/healthz", healthz(db))

	// 即時同步：修改類 API 成功後通知所有登入中的分頁；/api/ws 在 Use 之前掛，不受 middleware 影響
	hub := realtime.NewHub()
	r.GET("/api/ws", hub.Handler(func(token string) (int64, error) {
		u, err := auth.Authenticate(db, token)
		if errors.Is(err, auth.ErrInvalidToken) {
			return 0, realtime.ErrUnauthorized
		}
		if err != nil {
			return 0, err
		}
		return u.ID, nil
	}))

	api := r.Group("/api")
	api.Use(hub.Middleware())
	auth.Register(api, db)
	user.Register(api.Group("/users", auth.Middleware(db), auth.RequireAdmin), db, auth.RevokeSessions)
	// 統計頁（S120）只給管理員：成員之間的數字不公開
	user.RegisterTeamAdmin(api.Group("/teams", auth.Middleware(db), auth.RequireAdmin), db)
	stats.Register(api.Group("/stats", auth.Middleware(db), auth.RequireAdmin), db)
	// 實驗室學習紀錄（S239）：所有登入的人（含檢視者）記自己的、看自己的；/all 只給管理員；API token 不能用
	labprogress.Register(api.Group("", auth.Middleware(db), auth.SessionOnly), db, auth.RequireAdmin)
	// 績效（S148）：只限網頁登入的成員與管理員，檢視者、API token 一律擋
	review.Register(api.Group("/reviews", auth.Middleware(db), auth.RequireMemberSession), db, cfg.AttachmentsDir)
	// 績效評核（S149）給網頁登入的管理員；S152 起管理員建的績效評核 token 也能讀與填文字欄位（不能評自己由 review 自己擋）
	review.RegisterAdmin(api.Group("/reviews/admin", auth.Middleware(db), auth.RequireReviewAdmin), db, cfg.AttachmentsDir)

	// 工單標記（S240）：檢視者也會被標記，要能標成已讀，所以不掛 RequireWriter（唯讀 token 照樣只能讀）
	mention.Register(api.Group("", auth.Middleware(db), auth.RequireWritableToken), db)
	authed := api.Group("", auth.Middleware(db), auth.RequireWriter)
	user.RegisterDirectory(authed, db)
	user.RegisterTeams(authed, db)
	issue.Register(authed.Group("/issues"), db, auth.RequireAdmin)
	sprint.Register(authed.Group("/sprints"), db, auth.RequireAdmin)
	label.Register(authed.Group("/labels"), db)
	comment.Register(authed, db)
	attachment.Register(authed, db, cfg.AttachmentsDir)
	gossip.Register(authed, db, auth.RequireAdmin)
	notebook.Register(authed, db)
	rebuild.Register(authed, db, auth.RequireAdmin)
	brawl.Register(authed, db, auth.SessionOnly)
	kitchen.Register(authed.Group("/city/kitchen", auth.SessionOnly))
	guild.Register(authed, cfg.LLM)
	// 公會召回所有人（S136）只給管理員；發的是即時同步事件，不寫資料
	guild.RegisterSummon(api.Group("", auth.Middleware(db), auth.RequireAdmin), hub.Publish)
	return r
}

// healthz 連同資料庫一起檢查；DB 連不上回 503。
func healthz(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		sqlDB, err := db.DB()
		if err == nil {
			ctx, cancel := context.WithTimeout(c.Request.Context(), 2*time.Second)
			defer cancel()
			err = sqlDB.PingContext(ctx)
		}
		if err != nil {
			// 錯誤原文只記在伺服器端；/healthz 不需登入，不對外透露連線細節
			log.Printf("healthz: %v", err)
			c.JSON(http.StatusServiceUnavailable, gin.H{"status": "error", "db": "unavailable"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"status": "ok", "db": "ok"})
	}
}
