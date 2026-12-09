// Package mention 處理工單描述與留言裡的 @帳號 標記（S240）：記下誰被標記、列出自己的標記、標成已讀。
package mention

import (
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/realtime"
	"iini-city/api/internal/user"
)

// @ 前面要是開頭或非帳號字元，email（a@b.com）、網址（medium.com/@a）不會被當成標記；帳號格式同 user.usernamePattern。
// 前端 web/src/issues/mention.ts 的 mentionable 跟這條規則一致。
var pattern = regexp.MustCompile(`(?:^|[^a-zA-Z0-9._@/-])@([a-zA-Z0-9._-]{2,32})`)

// Usernames 取出內文裡標記的帳號（小寫、去重）；句尾的「.」不算帳號的一部分。
func Usernames(body string) []string {
	seen := map[string]bool{}
	var out []string
	for _, m := range pattern.FindAllStringSubmatch(body, -1) {
		name := strings.ToLower(strings.TrimRight(m[1], "."))
		if len(name) >= 2 && !seen[name] {
			seen[name] = true
			out = append(out, name)
		}
	}
	return out
}

type Mention struct {
	ID        int64
	UserID    int64
	IssueID   int64
	CommentID *int64
	AuthorID  *int64
	CreatedAt time.Time
	ReadAt    *time.Time
}

// Record 把 newBody 比 oldBody 多標記的人記下來（改內容時只通知新加的人），不通知作者自己；
// 只認啟用中、未移除的帳號。成功送出後 realtime 會通知被標記的人。
func Record(c *gin.Context, tx *gorm.DB, issueID int64, commentID *int64, oldBody, newBody string) error {
	old := map[string]bool{}
	for _, n := range Usernames(oldBody) {
		old[n] = true
	}
	var added []string
	for _, n := range Usernames(newBody) {
		if !old[n] {
			added = append(added, n)
		}
	}
	if len(added) == 0 {
		return nil
	}
	author := user.Current(c).ID
	var ids []int64
	if err := tx.Table("users").Where("username IN ? AND active AND deleted_at IS NULL AND id <> ?", added, author).
		Pluck("id", &ids).Error; err != nil || len(ids) == 0 {
		return err
	}
	rows := make([]Mention, len(ids))
	for i, id := range ids {
		rows[i] = Mention{UserID: id, IssueID: issueID, CommentID: commentID, AuthorID: &author}
	}
	if err := tx.Create(&rows).Error; err != nil {
		return err
	}
	realtime.SetMentioned(c, ids...)
	return nil
}

// Register 掛 GET /me/mentions（自己最新的標記與未讀數）、POST /me/mentions/read（標成已讀）；檢視者也能用。
func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/me/mentions", list(db))
	g.POST("/me/mentions/read", markRead(db))
}

const listLimit = 30

type item struct {
	ID           int64      `json:"id"`
	IssueKey     string     `json:"issue_key"`
	IssueSummary string     `json:"issue_summary"`
	CommentID    *int64     `json:"comment_id"`
	AuthorID     *int64     `json:"author_id"`
	CreatedAt    time.Time  `json:"created_at"`
	ReadAt       *time.Time `json:"read_at"`
}

// active 只算還沒刪除的單：單刪掉後標記不顯示也不算未讀，救回後再出現。
const active = "m.user_id = ? AND i.deleted_at IS NULL"

func list(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		me := user.Current(c).ID
		items := []item{}
		// 單號格式同 issue.Key（mention 不能 import issue：issue 要呼叫 Record）
		err := db.Table("mentions m").Joins("JOIN issues i ON i.id = m.issue_id").
			Select("m.id, 'IINI-' || i.number AS issue_key, i.summary AS issue_summary, m.comment_id, m.author_id, m.created_at, m.read_at").
			Where(active, me).Order("m.created_at DESC, m.id DESC").Limit(listLimit).Scan(&items).Error
		var unread int64
		if err == nil {
			err = db.Table("mentions m").Joins("JOIN issues i ON i.id = m.issue_id").
				Where(active+" AND m.read_at IS NULL", me).Count(&unread).Error
		}
		if err != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "讀取標記失敗"})
			return
		}
		c.JSON(http.StatusOK, gin.H{"unread": unread, "items": items})
	}
}

// markRead 帶 ids 只標那幾則，沒帶就全部標成已讀；只會動到自己的。
func markRead(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			IDs []int64 `json:"ids"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			c.AbortWithStatusJSON(http.StatusBadRequest, gin.H{"error": "格式錯誤"})
			return
		}
		me := user.Current(c).ID
		q := db.Model(&Mention{}).Where("user_id = ? AND read_at IS NULL", me)
		if req.IDs != nil {
			q = q.Where("id IN ?", req.IDs)
		}
		if err := q.Update("read_at", time.Now()).Error; err != nil {
			c.AbortWithStatusJSON(http.StatusInternalServerError, gin.H{"error": "標成已讀失敗"})
			return
		}
		// 自己其他分頁的未讀數跟著變
		realtime.SetMentioned(c, me)
		c.Status(http.StatusNoContent)
	}
}
