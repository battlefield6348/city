// Package notebook 是城市住家書桌上的筆記本留言（S171）：署名、全城共用，只留最新 50 則可讀。
package notebook

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"iini-city/api/internal/user"
)

type entry struct {
	ID        int64     `json:"id"`
	AuthorID  int64     `json:"author_id"`
	Author    string    `json:"author" gorm:"->"`
	Body      string    `json:"body"`
	Drawing   *string   `json:"drawing"`
	CreatedAt time.Time `json:"created_at"`
}

func (entry) TableName() string { return "city_notebook" }

// 筆畫：每一筆是 [x0,y0,x1,y1,…]，座標 0～1000（頁面寬高換算），整份存成 JSON 文字
const (
	maxStrokes = 300
	maxPoints  = 6000
)

func validDrawing(strokes [][]int16) (*string, error) {
	if len(strokes) == 0 {
		return nil, nil
	}
	points := 0
	for _, s := range strokes {
		points += len(s) / 2
		if len(s) < 2 || len(s)%2 != 0 {
			return nil, errors.New("筆畫格式錯誤")
		}
		for _, v := range s {
			if v < 0 || v > 1000 {
				return nil, errors.New("筆畫超出頁面")
			}
		}
	}
	if len(strokes) > maxStrokes || points > maxPoints {
		return nil, errors.New("畫太多了，擦掉一些再留言")
	}
	raw, err := json.Marshal(strokes)
	if err != nil {
		return nil, err
	}
	text := string(raw)
	return &text, nil
}

func fail(c *gin.Context, status int, text string) {
	c.AbortWithStatusJSON(status, gin.H{"error": text})
}

func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/city/notebook", func(c *gin.Context) {
		items := []entry{}
		err := db.Table("city_notebook n").Select("n.id, n.author_id, u.display_name AS author, n.body, n.drawing, n.created_at").
			Joins("JOIN users u ON u.id = n.author_id").Order("n.id DESC").Limit(50).Scan(&items).Error
		if err != nil {
			fail(c, 500, "讀取筆記本失敗")
			return
		}
		c.JSON(200, items)
	})
	g.POST("/city/notebook", func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 64<<10)
		var req struct {
			Body    string    `json:"body"`
			Drawing [][]int16 `json:"drawing"`
		}
		if c.ShouldBindJSON(&req) != nil {
			fail(c, 400, "留言格式錯誤")
			return
		}
		body := strings.TrimSpace(req.Body)
		if utf8.RuneCountInString(body) > 300 {
			fail(c, 400, "留言最多 300 字")
			return
		}
		drawing, err := validDrawing(req.Drawing)
		if err != nil {
			fail(c, 400, err.Error())
			return
		}
		if body == "" && drawing == nil {
			fail(c, 400, "寫點字或畫點東西再留言")
			return
		}
		me := user.Current(c)
		e := entry{AuthorID: me.ID, Body: body, Drawing: drawing}
		if err := db.Omit("Author").Create(&e).Error; err != nil {
			fail(c, 500, "留言失敗")
			return
		}
		e.Author = me.DisplayName
		c.JSON(201, e)
	})
	// 本人或管理員才能撕掉
	g.DELETE("/city/notebook/:id", func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil || id < 1 {
			fail(c, 400, "留言編號錯誤")
			return
		}
		me := user.Current(c)
		q := db.Where("id = ?", id)
		if me.Role != user.RoleAdmin {
			q = q.Where("author_id = ?", me.ID)
		}
		result := q.Delete(&entry{})
		if result.Error != nil {
			fail(c, 500, "刪除失敗")
			return
		}
		if result.RowsAffected == 0 {
			fail(c, 404, "留言不存在或不是你寫的")
			return
		}
		c.Status(204)
	})
}
