// Package comment 處理單底下的留言（Markdown）。
package comment

import (
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/issue"
	"iini-city/api/internal/mention"
	"iini-city/api/internal/realtime"
	"iini-city/api/internal/user"
)

const maxBodyRunes = 50_000

type Comment struct {
	ID        int64     `json:"id"`
	IssueID   int64     `json:"-"`
	AuthorID  *int64    `json:"author_id"`
	Body      string    `json:"body"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// Register 掛上 /issues/:key/comments（列出、新增）與 /comments/:id（修改、刪除）；g 要先掛好登入。
func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/issues/:key/comments", list(db))
	g.POST("/issues/:key/comments", create(db))
	g.PATCH("/comments/:id", update(db))
	g.DELETE("/comments/:id", remove(db))
}

func normalizeBody(s string) (string, bool) {
	s = strings.TrimSpace(s)
	return s, s != "" && len([]rune(s)) <= maxBodyRunes
}

// findIssue 依單號找未刪除的工單；已刪除的工單底下的留言一律當作不存在。
func findIssue(c *gin.Context, db *gorm.DB) (*issue.Issue, bool) {
	i, err := issue.FindActive(db, c.Param("key"))
	if errors.Is(err, issue.ErrNotFound) {
		abort(c, http.StatusNotFound, "找不到這張工單")
		return nil, false
	}
	if err != nil {
		abort(c, http.StatusInternalServerError, "讀取工單失敗")
		return nil, false
	}
	return i, true
}

func list(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		i, ok := findIssue(c, db)
		if !ok {
			return
		}
		comments := []Comment{}
		if err := db.Where("issue_id = ?", i.ID).Order("created_at, id").Find(&comments).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取留言失敗")
			return
		}
		c.JSON(http.StatusOK, comments)
	}
}

func create(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Body string `json:"body"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		body, ok := normalizeBody(req.Body)
		if !ok {
			abort(c, http.StatusBadRequest, "留言不能空白，最多 5 萬字")
			return
		}
		i, ok := findIssue(c, db)
		if !ok {
			return
		}
		author := user.Current(c).ID
		cm := Comment{IssueID: i.ID, AuthorID: &author, Body: body}
		err := db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Create(&cm).Error; err != nil {
				return err
			}
			return mention.Record(c, tx, i.ID, &cm.ID, "", body)
		})
		if err != nil {
			abort(c, http.StatusInternalServerError, "新增留言失敗")
			return
		}
		c.JSON(http.StatusCreated, cm)
	}
}

// load 找留言，並確認它所在的工單沒有被刪除。
func load(c *gin.Context, db *gorm.DB) (*Comment, bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		abort(c, http.StatusNotFound, "找不到這則留言")
		return nil, false
	}
	var cm Comment
	err = db.Where("id = ? AND issue_id IN (SELECT id FROM issues WHERE deleted_at IS NULL)", id).First(&cm).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		abort(c, http.StatusNotFound, "找不到這則留言")
		return nil, false
	}
	if err != nil {
		abort(c, http.StatusInternalServerError, "讀取留言失敗")
		return nil, false
	}
	return &cm, true
}

// notifyIssue：/comments/:id 的路由上沒有單號，補給即時同步的通知
func notifyIssue(c *gin.Context, db *gorm.DB, cm *Comment) {
	var number int64
	if db.Table("issues").Select("number").Where("id = ?", cm.IssueID).Scan(&number).Error == nil && number > 0 {
		realtime.SetKeys(c, issue.Key(number))
	}
}

func isAuthor(cm *Comment, u *user.User) bool { return cm.AuthorID != nil && *cm.AuthorID == u.ID }

// update 只有作者能改自己的留言（admin 也不行）。
func update(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Body string `json:"body"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		body, ok := normalizeBody(req.Body)
		if !ok {
			abort(c, http.StatusBadRequest, "留言不能空白，最多 5 萬字")
			return
		}
		cm, ok := load(c, db)
		if !ok {
			return
		}
		if !isAuthor(cm, user.Current(c)) {
			abort(c, http.StatusForbidden, "只能修改自己的留言")
			return
		}
		notifyIssue(c, db, cm)
		old := cm.Body
		err := db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Model(cm).Updates(map[string]any{"body": body, "updated_at": time.Now()}).Error; err != nil {
				return err
			}
			// 只通知這次新加的人
			return mention.Record(c, tx, cm.IssueID, &cm.ID, old, body)
		})
		if err != nil {
			abort(c, http.StatusInternalServerError, "修改留言失敗")
			return
		}
		c.JSON(http.StatusOK, cm)
	}
}

// remove 本人或 admin 能刪；刪了就沒了（使用者決定）。
func remove(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		cm, ok := load(c, db)
		if !ok {
			return
		}
		u := user.Current(c)
		if !isAuthor(cm, u) && u.Role != user.RoleAdmin {
			abort(c, http.StatusForbidden, "只能刪除自己的留言")
			return
		}
		notifyIssue(c, db, cm)
		if err := db.Delete(cm).Error; err != nil {
			abort(c, http.StatusInternalServerError, "刪除留言失敗")
			return
		}
		c.Status(http.StatusNoContent)
	}
}
