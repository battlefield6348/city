// Package review 是績效自評與評核（S148、S149）：成員每年寫一份自評，管理員評核。
// 狀態規則與欄位見 docs/designs/2026-11-16-performance-review.md。
package review

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/user"
)

// MaxText 是每個文字欄位的字數上限。
const MaxText = 5000

// taipei 用固定時差算「今年」，不依賴執行環境有沒有時區資料。
var taipei = time.FixedZone("Asia/Taipei", 8*60*60)

// CurrentYear 是台灣時間的今年；只能新增今年和明年的自評（使用者 2026-11-16 決定）。
func CurrentYear() int { return time.Now().In(taipei).Year() }

// Rating 是一個 OEMI 項目的評分與依據；Grade 空字串代表還沒評。
type Rating struct {
	Grade    string `json:"grade"`
	Evidence string `json:"evidence"`
}

// Ratings 是 OEMI 的五個項目。
type Ratings struct {
	Results    Rating `json:"results"`    // 工作成果與目標達成
	Skill      Rating `json:"skill"`      // 專業能力
	Teamwork   Rating `json:"teamwork"`   // 溝通與團隊合作
	Initiative Rating `json:"initiative"` // 主動性與問題解決
	Overall    Rating `json:"overall"`    // 整體評分
}

func (r Ratings) validate() error {
	for _, x := range []Rating{r.Results, r.Skill, r.Teamwork, r.Initiative, r.Overall} {
		switch x.Grade {
		case "", "O", "E", "M", "I":
		default:
			return errors.New("評分只能是 O、E、M、I")
		}
		if err := checkText(x.Evidence); err != nil {
			return err
		}
	}
	return nil
}

// Self 是成員自評（模板第 1 部分與基本資訊中成員填的欄位）。
type Self struct {
	Title        string  `json:"title"`        // 職稱／團隊
	Period       string  `json:"period"`       // 評核期間
	Achievements string  `json:"achievements"` // 最有成就感的 2～3 件事
	Difficulties string  `json:"difficulties"` // 困難與需要的支援
	DidWell      string  `json:"did_well"`     // 做得好的地方
	CouldImprove string  `json:"could_improve"`
	Direction    string  `json:"direction"` // 接下來想發展的方向
	Ratings      Ratings `json:"ratings"`
}

func (s Self) validate() error {
	for _, t := range []string{s.Title, s.Period, s.Achievements, s.Difficulties, s.DidWell, s.CouldImprove, s.Direction} {
		if err := checkText(t); err != nil {
			return err
		}
	}
	return s.Ratings.validate()
}

func checkText(s string) error {
	if utf8.RuneCountInString(s) > MaxText {
		return errors.New("每個欄位最多 5000 字")
	}
	return nil
}

// row 是 performance_reviews 的一列；JSON 欄位用 RawMessage 讀，交給各自的 view 決定給誰看。
type row struct {
	ID          int64
	UserID      int64
	Year        int
	Status      string
	Self        json.RawMessage
	SubmittedAt *time.Time
	UpdatedAt   time.Time
}

func (row) TableName() string { return "performance_reviews" }

// memberView 是成員看到的自己那份；不含任何主管欄位。
type memberView struct {
	Year        int             `json:"year"`
	Status      string          `json:"status"`
	Self        json.RawMessage `json:"self"`
	SubmittedAt *time.Time      `json:"submitted_at"`
	UpdatedAt   time.Time       `json:"updated_at"`
}

func toMember(r row) memberView {
	return memberView{Year: r.Year, Status: r.Status, Self: r.Self, SubmittedAt: r.SubmittedAt, UpdatedAt: r.UpdatedAt}
}

// Register 掛上成員自己的績效 API；g 要先掛好 auth.Middleware 與 auth.RequireMemberSession。
func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/me", listMine(db))
	g.GET("/me/:year", getMine(db))
	g.PUT("/me/:year", saveMine(db))
	g.POST("/me/:year/submit", submitMine(db))
}

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

func parseYear(c *gin.Context) (int, bool) {
	y, err := strconv.Atoi(c.Param("year"))
	if err != nil || y < 2000 || y > 2100 {
		abort(c, http.StatusBadRequest, "年度格式不對")
		return 0, false
	}
	return y, true
}

// selectCols 只取成員看得到的欄位，主管的欄位連讀都不讀。
const selectCols = "id, user_id, year, status, self, submitted_at, updated_at"

func listMine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var rows []row
		if err := db.Select(selectCols).Where("user_id = ?", user.Current(c).ID).Order("year DESC").Find(&rows).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取失敗")
			return
		}
		out := make([]memberView, 0, len(rows))
		for _, r := range rows {
			out = append(out, toMember(r))
		}
		c.JSON(http.StatusOK, out)
	}
}

func findMine(db *gorm.DB, c *gin.Context, year int) (row, bool) {
	var r row
	err := db.Select(selectCols).Where("user_id = ? AND year = ?", user.Current(c).ID, year).Take(&r).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		abort(c, http.StatusNotFound, "這一年還沒有自評")
		return r, false
	}
	if err != nil {
		abort(c, http.StatusInternalServerError, "讀取失敗")
		return r, false
	}
	return r, true
}

func getMine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		year, ok := parseYear(c)
		if !ok {
			return
		}
		if r, ok := findMine(db, c, year); ok {
			c.JSON(http.StatusOK, toMember(r))
		}
	}
}

// saveMine 新增或修改自評。新增只能今年、明年；已存在的不管哪一年，主管開始評核前都能改（使用者決定 B）。
func saveMine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		year, ok := parseYear(c)
		if !ok {
			return
		}
		var req struct {
			Self Self `json:"self"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "資料格式不對")
			return
		}
		if err := req.Self.validate(); err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}
		self, _ := json.Marshal(req.Self)
		uid := user.Current(c).ID

		var exists int64
		if err := db.Model(&row{}).Where("user_id = ? AND year = ?", uid, year).Count(&exists).Error; err != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		if cur := CurrentYear(); exists == 0 && (year < cur || year > cur+1) {
			abort(c, http.StatusBadRequest, "只能新增今年或明年的自評")
			return
		}
		// 鎖住的判斷寫在同一句 SQL：跟管理員按「開始評核」同時發生時不會蓋掉
		var saved []row
		err := db.Raw(`INSERT INTO performance_reviews (user_id, year, self) VALUES (?, ?, ?)
ON CONFLICT (user_id, year) DO UPDATE SET self = EXCLUDED.self, updated_at = now()
WHERE performance_reviews.status IN ('draft', 'submitted')
RETURNING `+selectCols, uid, year, string(self)).Scan(&saved).Error
		if err != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		if len(saved) == 0 {
			abort(c, http.StatusConflict, "主管已開始評核，自評不能再改")
			return
		}
		c.JSON(http.StatusOK, toMember(saved[0]))
	}
}

func submitMine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		year, ok := parseYear(c)
		if !ok {
			return
		}
		r, ok := findMine(db, c, year)
		if !ok {
			return
		}
		res := db.Exec(`UPDATE performance_reviews SET status = 'submitted', submitted_at = now(), updated_at = now()
WHERE id = ? AND status IN ('draft', 'submitted')`, r.ID)
		if res.Error != nil {
			abort(c, http.StatusInternalServerError, "送出失敗")
			return
		}
		if res.RowsAffected == 0 {
			abort(c, http.StatusConflict, "主管已開始評核，不用再送出")
			return
		}
		if r, ok := findMine(db, c, year); ok {
			c.JSON(http.StatusOK, toMember(r))
		}
	}
}
