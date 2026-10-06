package server

import (
	"context"
	"log"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/auth"
	"iini-city/api/internal/issue"
	"iini-city/api/internal/sprint"
	"iini-city/api/internal/user"
)

// NewRouter 建立 API 路由。
func NewRouter(db *gorm.DB) *gin.Engine {
	r := gin.Default()
	r.GET("/healthz", healthz(db))

	api := r.Group("/api")
	auth.Register(api, db)
	user.Register(api.Group("/users", auth.Middleware(db), auth.RequireAdmin), db, auth.RevokeSessions)

	authed := api.Group("", auth.Middleware(db))
	user.RegisterDirectory(authed, db)
	issue.Register(authed.Group("/issues"), db, auth.RequireAdmin)
	sprint.Register(authed.Group("/sprints"), db)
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
