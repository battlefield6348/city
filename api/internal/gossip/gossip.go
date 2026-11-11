// Package gossip 提供城市八卦山的匿名留言。資料庫只存內容，不存作者與時間；
// 每人每分鐘一則的節流只記在程式記憶體，重啟即清空。
package gossip

import (
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"golang.org/x/text/unicode/norm"
	"gorm.io/gorm"
	"iini-city/api/internal/user"
)

// entry 刻意沒有作者與時間欄位：資料庫裡就不存在，管理員也查不出是誰留的。
type entry struct {
	ID   int64  `json:"id"`
	Body string `json:"body"`
}

func (entry) TableName() string { return "city_gossips" }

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

// limiter 記每位使用者上次發文時間，只在記憶體、不寫資料庫，也不記是哪一則。
type limiter struct {
	mu   sync.Mutex
	last map[int64]time.Time
}

// allow 在 every 內已發過就拒絕；同時清掉過期紀錄，避免記憶體裡留得比節流需要的更久。
func (l *limiter) allow(id int64, now time.Time, every time.Duration) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	for k, t := range l.last {
		if now.Sub(t) >= every {
			delete(l.last, k)
		}
	}
	if _, ok := l.last[id]; ok {
		return false
	}
	l.last[id] = now
	return true
}

// undo 在寫入失敗時撤回這次的節流紀錄，讓使用者可以重試。
func (l *limiter) undo(id int64, at time.Time) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.last[id].Equal(at) {
		delete(l.last, id)
	}
}

func fail(c *gin.Context, status int, text string) {
	c.AbortWithStatusJSON(status, gin.H{"error": text})
}

func Register(g *gin.RouterGroup, db *gorm.DB, admin gin.HandlerFunc) {
	rate := &limiter{last: map[int64]time.Time{}}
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
			Body string `json:"body"`
		}
		if c.ShouldBindJSON(&req) != nil {
			fail(c, 400, "留言格式錯誤")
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
		uid, now := user.Current(c).ID, time.Now()
		if !rate.allow(uid, now, time.Minute) {
			fail(c, 429, "先吃口瓜，每分鐘只能留一則八卦")
			return
		}
		e := entry{Body: body}
		if err := db.Create(&e).Error; err != nil {
			rate.undo(uid, now)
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
