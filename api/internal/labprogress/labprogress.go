// Package labprogress 是實驗室的學習紀錄（S239）：每人每門課看到最遠第幾步、看完沒、練習答對哪些題。
// 自己只看得到自己的；管理員看得到每個人的（/all）。
package labprogress

import (
	"encoding/json"
	"net/http"
	"regexp"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/user"
)

var (
	lessonRe = regexp.MustCompile(`^[a-z0-9-]{1,40}$`)
	solvedRe = regexp.MustCompile(`^(q\d{1,3}|c\d{1,3}:\d{1,3})$`) // 課內題號：問答 q0、終端機任務 1 第 2 題 c1:2
)

const (
	maxStep   = 499
	maxSolved = 200 // 一次最多送幾題
)

// Lesson 是一門課的紀錄；Solved 是課內題號。
type Lesson struct {
	Lesson      string     `json:"lesson"`
	MaxStep     int        `json:"max_step"`
	DoneAt      *time.Time `json:"done_at"`
	Solved      jsonText   `json:"solved"`
	FirstSeenAt time.Time  `json:"first_seen_at"`
	LastSeenAt  time.Time  `json:"last_seen_at"`
}

// jsonText 是 SQL 組好的 JSON 字串（array_to_json），原樣輸出；database/sql 不會把 text 掃進 json.RawMessage
type jsonText string

func (j jsonText) MarshalJSON() ([]byte, error) { return []byte(j), nil }

type row struct {
	UserID int64 `gorm:"column:user_id"`
	Lesson `gorm:"embedded"`
}

// Member 是管理員總表的一個人（含還沒看過任何課的）。
type Member struct {
	ID      int64    `json:"id"`
	Name    string   `json:"name"`
	Role    string   `json:"role"`
	Lessons []Lesson `json:"lessons" gorm:"-"`
}

const selectCols = "user_id, lesson, max_step, done_at, array_to_json(solved)::text AS solved, first_seen_at, last_seen_at"

func fail(c *gin.Context, status int, text string) {
	c.AbortWithStatusJSON(status, gin.H{"error": text})
}

func scanLessons(db *gorm.DB) ([]row, error) {
	rows := []row{}
	return rows, db.Select(selectCols).Scan(&rows).Error
}

// Register 掛在 /api 底下；mine、put 給所有登入的人（網頁登入），all 另外要 admin（由呼叫端給 requireAdmin）。
func Register(g *gin.RouterGroup, db *gorm.DB, requireAdmin gin.HandlerFunc) {
	g.GET("/lab/progress", func(c *gin.Context) {
		rows, err := scanLessons(db.WithContext(c.Request.Context()).Table("lab_progress").
			Where("user_id = ?", user.Current(c).ID).Order("lesson"))
		if err != nil {
			fail(c, 500, "讀取學習紀錄失敗")
			return
		}
		out := make([]Lesson, len(rows))
		for i, r := range rows {
			out[i] = r.Lesson
		}
		c.JSON(200, out)
	})

	g.GET("/lab/progress/all", requireAdmin, func(c *gin.Context) {
		ctx := c.Request.Context()
		members := []Member{}
		if err := db.WithContext(ctx).Table("users").Select("id, display_name AS name, role").
			Where("active AND deleted_at IS NULL").Order("display_name, id").Scan(&members).Error; err != nil {
			fail(c, 500, "讀取成員失敗")
			return
		}
		rows, err := scanLessons(db.WithContext(ctx).Table("lab_progress").
			Where("user_id IN (SELECT id FROM users WHERE active AND deleted_at IS NULL)").Order("lesson"))
		if err != nil {
			fail(c, 500, "讀取學習紀錄失敗")
			return
		}
		byUser := map[int64][]Lesson{}
		for _, r := range rows {
			byUser[r.UserID] = append(byUser[r.UserID], r.Lesson)
		}
		for i := range members {
			members[i].Lessons = byUser[members[i].ID]
			if members[i].Lessons == nil {
				members[i].Lessons = []Lesson{}
			}
		}
		c.JSON(200, members)
	})

	// 只會往前：步數取大的、看完時間記第一次、答對的題目取聯集；所以重送、舊分頁、匯入本機舊紀錄都不會倒退。
	// last_seen_at 只在真的有新進度時更新（回頭複習、重送不算）
	g.PUT("/lab/progress/:lesson", func(c *gin.Context) {
		lesson := c.Param("lesson")
		if !lessonRe.MatchString(lesson) {
			fail(c, 400, "課程代號錯誤")
			return
		}
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 16<<10)
		var req struct {
			Step   int      `json:"step"`
			Done   bool     `json:"done"`
			Solved []string `json:"solved"`
		}
		if c.ShouldBindJSON(&req) != nil || req.Step < 0 || req.Step > maxStep || len(req.Solved) > maxSolved {
			fail(c, 400, "紀錄格式錯誤")
			return
		}
		for _, s := range req.Solved {
			if !solvedRe.MatchString(s) {
				fail(c, 400, "題號格式錯誤")
				return
			}
		}
		if req.Solved == nil {
			req.Solved = []string{}
		}
		solved, _ := json.Marshal(req.Solved)
		err := db.WithContext(c.Request.Context()).Exec(`INSERT INTO lab_progress (user_id, lesson, max_step, done_at, solved)
			VALUES (?, ?, ?, CASE WHEN ? THEN now() END, ARRAY(SELECT DISTINCT jsonb_array_elements_text(?::jsonb) ORDER BY 1))
			ON CONFLICT (user_id, lesson) DO UPDATE SET
			  max_step = GREATEST(lab_progress.max_step, EXCLUDED.max_step),
			  done_at = COALESCE(lab_progress.done_at, EXCLUDED.done_at),
			  solved = ARRAY(SELECT DISTINCT unnest(lab_progress.solved || EXCLUDED.solved) ORDER BY 1),
			  last_seen_at = CASE WHEN EXCLUDED.max_step > lab_progress.max_step
			    OR (lab_progress.done_at IS NULL AND EXCLUDED.done_at IS NOT NULL)
			    OR NOT (EXCLUDED.solved <@ lab_progress.solved) THEN now() ELSE lab_progress.last_seen_at END`,
			user.Current(c).ID, lesson, req.Step, req.Done, string(solved)).Error
		if err != nil {
			fail(c, 500, "記錄失敗")
			return
		}
		c.Status(204)
	})
}
