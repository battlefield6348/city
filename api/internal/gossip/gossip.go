// Package gossip 提供城市八卦山的匿名留言；作者只在伺服器內用於節流，不放進公開 DTO。
package gossip

import (
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"golang.org/x/text/unicode/norm"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
	"iini-city/api/internal/user"
)

type entry struct {
	ID        int64     `json:"id"`
	AuthorID  int64     `json:"-"`
	Body      string    `json:"body"`
	CreatedAt time.Time `json:"-"`
}

func (entry) TableName() string { return "city_gossips" }

// 不回傳作者、精確時間、是否為本人，降低從資料比對身分的機會。
type page struct {
	Items      []entry `json:"items"`
	Total      int64   `json:"total"`
	NextBefore int64   `json:"next_before"`
}

var contact = regexp.MustCompile(`(?i)(https?://|www\.|@|[0-9０-９]{5,})`)

func compact(s string) string {
	return strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) || unicode.IsNumber(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, norm.NFKC.String(s))
}
func validate(body string, identities []string) error {
	if utf8.RuneCountInString(body) < 1 || utf8.RuneCountInString(body) > 300 {
		return errors.New("八卦需為 1～300 字")
	}
	if contact.MatchString(norm.NFKC.String(body)) {
		return errors.New("請勿留下帳號、連結或聯絡資訊")
	}
	text := compact(body)
	for _, identity := range identities {
		name := compact(identity)
		if utf8.RuneCountInString(name) >= 2 && strings.Contains(text, name) {
			return errors.New("請勿提及人名或成員帳號，請改用「某位旅人」等匿名稱呼")
		}
	}
	return nil
}
func fail(c *gin.Context, status int, text string) {
	c.AbortWithStatusJSON(status, gin.H{"error": text})
}

func Register(g *gin.RouterGroup, db *gorm.DB, admin gin.HandlerFunc) {
	g.GET("/city/gossip", func(c *gin.Context) {
		before := int64(0)
		if raw := c.Query("before"); raw != "" {
			n, err := strconv.ParseInt(raw, 10, 64)
			if err != nil || n < 1 {
				fail(c, 400, "分頁參數錯誤")
				return
			}
			before = n
		}
		result := page{Items: []entry{}}
		err := db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Model(&entry{}).Count(&result.Total).Error; err != nil {
				return err
			}
			q := tx.Order("id DESC").Limit(31)
			if before > 0 {
				q = q.Where("id < ?", before)
			}
			if err := q.Find(&result.Items).Error; err != nil {
				return err
			}
			if len(result.Items) > 30 {
				result.Items = result.Items[:30]
				result.NextBefore = result.Items[29].ID
			}
			return nil
		})
		if err != nil {
			fail(c, 500, "讀取八卦失敗")
			return
		}
		c.JSON(200, result)
	})
	g.POST("/city/gossip", func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 4096)
		var req struct {
			Body    string `json:"body"`
			NoNames bool   `json:"no_names"`
		}
		if c.ShouldBindJSON(&req) != nil || !req.NoNames {
			fail(c, 400, "請確認留言不含任何人名或可辨識身分資訊")
			return
		}
		body := strings.TrimSpace(req.Body)
		var members []user.User
		if db.Select("username", "display_name").Find(&members).Error != nil {
			fail(c, 500, "檢查留言失敗")
			return
		}
		identities := []string{}
		for _, u := range members {
			identities = append(identities, u.Username, u.DisplayName)
		}
		if err := validate(body, identities); err != nil {
			fail(c, 400, err.Error())
			return
		}
		e := entry{AuthorID: user.Current(c).ID, Body: body}
		limited := errors.New("rate limit")
		err := db.Transaction(func(tx *gorm.DB) error {
			// 同一作者的並行請求也只允許一則，最多每分鐘一則。
			var u user.User
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Select("id").First(&u, e.AuthorID).Error; err != nil {
				return err
			}
			var n int64
			if err := tx.Model(&entry{}).Where("author_id = ? AND created_at > ?", e.AuthorID, time.Now().Add(-time.Minute)).Count(&n).Error; err != nil {
				return err
			}
			if n > 0 {
				return limited
			}
			return tx.Create(&e).Error
		})
		if errors.Is(err, limited) {
			fail(c, 429, "先吃口瓜，每分鐘只能留一則八卦")
			return
		}
		if err != nil {
			fail(c, 500, "留言失敗")
			return
		}
		c.JSON(201, e)
	})
	g.DELETE("/city/gossip/:id", admin, func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil || id < 1 {
			fail(c, 400, "留言編號錯誤")
			return
		}
		result := db.Delete(&entry{}, id)
		if result.Error != nil {
			fail(c, 500, "刪除失敗")
			return
		}
		if result.RowsAffected == 0 {
			fail(c, 404, "留言不存在")
			return
		}
		c.Status(204)
	})
}
