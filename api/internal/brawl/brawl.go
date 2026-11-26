// Package brawl 是公會地下城橫向闖關（S190）的紀錄：每人只留最佳一筆，先比段數、同段比擊倒。
package brawl

import (
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"iini-city/api/internal/user"
)

// 成績由前端送，只擋不合理的數字（防不了改封包，內部用可接受）
const (
	maxStage      = 10000
	killsPerStage = 60
	maxCombo      = 10000
	topN          = 10
)

type entry struct {
	User      int64     `json:"user"`
	Name      string    `json:"name"`
	Avatar    *string   `json:"avatar"`
	Stage     int       `json:"stage"`
	Kills     int       `json:"kills"`
	MaxCombo  int       `json:"max_combo"`
	UpdatedAt time.Time `json:"updated_at"`
}

func fail(c *gin.Context, status int, text string) {
	c.AbortWithStatusJSON(status, gin.H{"error": text})
}

func list(db *gorm.DB) *gorm.DB {
	return db.Table("brawl_records b").
		Select("b.user_id AS \"user\", u.display_name AS name, u.avatar, b.stage, b.kills, b.max_combo, b.updated_at").
		Joins("JOIN users u ON u.id = b.user_id")
}

// sessionOnly：送成績只限網頁登入（使用者 2026-11-26 決定：API token 回 403，少一個刷榜的捷徑）。
func Register(g *gin.RouterGroup, db *gorm.DB, sessionOnly gin.HandlerFunc) {
	g.GET("/city/brawl/records", func(c *gin.Context) {
		top := []entry{}
		if err := list(db).Where("u.active AND u.deleted_at IS NULL").
			Order("b.stage DESC, b.kills DESC, b.updated_at ASC").Limit(topN).Scan(&top).Error; err != nil {
			fail(c, 500, "讀取紀錄失敗")
			return
		}
		var mine []entry
		if err := list(db).Where("b.user_id = ?", user.Current(c).ID).Scan(&mine).Error; err != nil {
			fail(c, 500, "讀取紀錄失敗")
			return
		}
		var me *entry
		if len(mine) > 0 {
			me = &mine[0]
		}
		c.JSON(200, gin.H{"top": top, "mine": me})
	})
	g.POST("/city/brawl/records", sessionOnly, func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 4<<10)
		var req struct {
			Stage    *int `json:"stage"`
			Kills    *int `json:"kills"`
			MaxCombo *int `json:"max_combo"`
		}
		if c.ShouldBindJSON(&req) != nil || req.Stage == nil || req.Kills == nil || req.MaxCombo == nil {
			fail(c, 400, "成績格式錯誤")
			return
		}
		s, k, m := *req.Stage, *req.Kills, *req.MaxCombo
		if s < 1 || s > maxStage || k < 0 || k > s*killsPerStage || m < 0 || m > maxCombo {
			fail(c, 400, "成績不合理")
			return
		}
		me := user.Current(c).ID
		// 段數＋擊倒比原紀錄好才換；最高連擊另外取歷來最高（使用者 2026-11-26 決定，不跟著最佳那局）
		res := db.Exec(`INSERT INTO brawl_records (user_id, stage, kills, max_combo, updated_at) VALUES (?, ?, ?, ?, now())
  ON CONFLICT (user_id) DO UPDATE SET stage = EXCLUDED.stage, kills = EXCLUDED.kills,
    max_combo = GREATEST(brawl_records.max_combo, EXCLUDED.max_combo), updated_at = now()
  WHERE (EXCLUDED.stage, EXCLUDED.kills) > (brawl_records.stage, brawl_records.kills)`, me, s, k, m)
		if res.Error != nil {
			fail(c, 500, "存檔失敗")
			return
		}
		best := res.RowsAffected > 0
		if !best && db.Exec("UPDATE brawl_records SET max_combo = ? WHERE user_id = ? AND max_combo < ?", m, me, m).Error != nil {
			fail(c, 500, "存檔失敗")
			return
		}
		c.JSON(200, gin.H{"best": best})
	})
}
