// Package rebuild 是城市大樓擺盪重蓋（S189）：Done 的大樓每層錯開量，全城共用、後蓋的蓋掉前一版。
package rebuild

import (
	"encoding/json"
	"errors"
	"math"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"iini-city/api/internal/issue"
	"iini-city/api/internal/user"
)

// 跟前端 web/src/city/rebuild.ts 同一組：單層、累積錯開量的上限（占地寬比例）；改一邊要改另一邊
const (
	maxStep   = 0.30
	maxLean   = 0.50
	tolerance = 1e-6
	maxFloors = 1000 // 點數上限 999
)

type Offset [2]float64

type item struct {
	Key       string    `json:"key"`
	Offsets   []Offset  `json:"offsets"`
	Builder   string    `json:"builder"`
	UpdatedAt time.Time `json:"updated_at"`
}

type row struct {
	IssueNumber int64
	Offsets     string
	Builder     string
	UpdatedAt   time.Time
}

func (r row) item() (item, error) {
	var o []Offset
	err := json.Unmarshal([]byte(r.Offsets), &o)
	return item{Key: issue.Key(r.IssueNumber), Offsets: o, Builder: r.Builder, UpdatedAt: r.UpdatedAt}, err
}

// floorsOf 同前端 layout.ts 的 floorsOf：1 點 1 層、小數進位、沒估點或 0 點 1 層
func floorsOf(points *float64) int {
	p := 1.0
	if points != nil {
		p = *points
	}
	return max(1, int(math.Ceil(p)))
}

func validOffsets(offsets []Offset, floors int) error {
	if len(offsets) != floors {
		return errors.New("層數不對，重新整理再蓋一次")
	}
	var x, z float64
	for _, o := range offsets {
		if math.IsNaN(o[0]) || math.IsNaN(o[1]) || math.IsInf(o[0], 0) || math.IsInf(o[1], 0) {
			return errors.New("錯開量格式錯誤")
		}
		x, z = x+o[0], z+o[1]
		if math.Hypot(o[0], o[1]) > maxStep+tolerance || math.Hypot(x, z) > maxLean+tolerance {
			return errors.New("太歪了")
		}
	}
	return nil
}

func fail(c *gin.Context, status int, text string) {
	c.AbortWithStatusJSON(status, gin.H{"error": text})
}

const selectSQL = "r.issue_number, r.offsets::text AS offsets, u.display_name AS builder, r.updated_at"

func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/city/rebuilds", func(c *gin.Context) {
		var rows []row
		if err := db.Table("city_rebuilds r").Select(selectSQL).Joins("JOIN users u ON u.id = r.builder_id").Scan(&rows).Error; err != nil {
			fail(c, 500, "讀取重蓋紀錄失敗")
			return
		}
		out := make([]item, 0, len(rows))
		for _, r := range rows {
			if it, err := r.item(); err == nil {
				out = append(out, it)
			}
		}
		c.JSON(200, out)
	})
	g.PUT("/city/rebuilds/:key", func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 64<<10)
		var req struct {
			Offsets []Offset `json:"offsets"`
		}
		if c.ShouldBindJSON(&req) != nil {
			fail(c, 400, "錯開量格式錯誤")
			return
		}
		i, err := issue.FindActive(db, c.Param("key"))
		if errors.Is(err, issue.ErrNotFound) {
			fail(c, 404, "找不到這張單")
			return
		}
		if err != nil {
			fail(c, 500, "讀取工單失敗")
			return
		}
		if i.Status != "done" {
			fail(c, 400, "只有完成的大樓能重蓋")
			return
		}
		floors := floorsOf(i.StoryPoints)
		if floors > maxFloors {
			fail(c, 400, "樓層太多")
			return
		}
		if err := validOffsets(req.Offsets, floors); err != nil {
			fail(c, 400, err.Error())
			return
		}
		raw, _ := json.Marshal(req.Offsets)
		me := user.Current(c)
		err = db.Exec(`INSERT INTO city_rebuilds (issue_number, offsets, builder_id, updated_at) VALUES (?, ?::jsonb, ?, now())
  ON CONFLICT (issue_number) DO UPDATE SET offsets = EXCLUDED.offsets, builder_id = EXCLUDED.builder_id, updated_at = now()`,
			i.Number, string(raw), me.ID).Error
		if err != nil {
			fail(c, 500, "存檔失敗")
			return
		}
		var r row
		if err := db.Table("city_rebuilds r").Select(selectSQL).Joins("JOIN users u ON u.id = r.builder_id").Where("r.issue_number = ?", i.Number).Scan(&r).Error; err != nil {
			fail(c, 500, "存檔失敗")
			return
		}
		it, _ := r.item()
		c.JSON(200, it)
	})
}
