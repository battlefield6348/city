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

// Ratings 是 OEMI 評分（S150 改成條列）：核心職能三項固定、整體評分一項；
// Items 只有主管評分用，照成員工作績效項目的順序一一對應（評核中成員不能改；退回時後端會清掉 Items，成員改完重新開始評核要重填）。
// 成員自評的工作績效等級放在 Self.Items 裡，成員的 Ratings.Items 不用。Evidence 在主管那邊是「主管意見」。
type Ratings struct {
	Items      []Rating `json:"items,omitempty"`
	Skill      Rating   `json:"skill"`      // 專業能力
	Teamwork   Rating   `json:"teamwork"`   // 溝通與團隊合作
	Initiative Rating   `json:"initiative"` // 主動性與問題解決
	Overall    Rating   `json:"overall"`    // 整體評分
}

func checkGrade(g string) error {
	switch g {
	case "", "O", "E", "M", "I":
		return nil
	}
	return errors.New("評分只能是 O、E、M、I")
}

func (r Ratings) validate() error {
	if len(r.Items) > maxRows {
		return errors.New("工作績效最多 20 項")
	}
	for _, x := range append([]Rating{r.Skill, r.Teamwork, r.Initiative, r.Overall}, r.Items...) {
		if err := checkGrade(x.Grade); err != nil {
			return err
		}
		if err := checkText(x.Evidence); err != nil {
			return err
		}
	}
	return nil
}

// WorkItem 是成員自己列的一項工作績效（考核內容寫做了什麼、成果或數據）與自評等級。
type WorkItem struct {
	Content string  `json:"content"`
	Grade   string  `json:"grade"`
	Images  []int64 `json:"images,omitempty"`
}

// Self 是成員自評（S150 起條列：使用者 2026-11-16 要像考核表一樣一列一項、按 ＋ 新增）。
// Items 是工作績效（每項後面自評 OEMI）；Ratings 是核心職能與整體的自評；其餘四項是不評分的條列，每點一行。
type Self struct {
	Title        string     `json:"title"`  // 職稱／團隊
	Period       string     `json:"period"` // 評核期間
	Items        []WorkItem `json:"items"`
	Difficulties []string   `json:"difficulties"` // 困難與需要的支援
	DidWell      []string   `json:"did_well"`     // 做得好的地方
	CouldImprove []string   `json:"could_improve"`
	Direction    []string   `json:"direction"` // 接下來想發展的方向
	Ratings      Ratings    `json:"ratings"`
}

func (s Self) validate() error {
	if err := checkTexts(s.Title, s.Period); err != nil {
		return err
	}
	if len(s.Items) > maxRows {
		return errors.New("工作績效最多 20 項")
	}
	for _, it := range s.Items {
		if err := checkGrade(it.Grade); err != nil {
			return err
		}
		if err := checkText(it.Content); err != nil {
			return err
		}
		if len(it.Images) > maxFiles {
			return errors.New("每項工作績效最多 20 張圖片")
		}
		for _, id := range it.Images {
			if id <= 0 {
				return errors.New("圖片編號格式不對")
			}
		}
	}
	for _, list := range [][]string{s.Difficulties, s.DidWell, s.CouldImprove, s.Direction} {
		if len(list) > maxRows {
			return errors.New("每一項最多列 20 點")
		}
		if err := checkTexts(list...); err != nil {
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
	// 以下是面談完成後才給成員看的（S149）；成員的查詢不讀整塊 prep、interview，
	// 只讀其中的整體評價與成員提出的問題或意見（S161）
	Rating            json.RawMessage
	Goals             json.RawMessage
	Confirm           json.RawMessage
	CompletedAt       *time.Time
	MemberConfirmedAt *time.Time
	ReviewerName      *string
	OverallComment    string // prep.overall 整體評價
	MemberQuestions   string // interview.questions 成員提出的問題或意見
}

func (row) TableName() string { return "performance_reviews" }

// memberView 是成員看到的自己那份。主管準備（prep）、面談紀錄（interview）不給；
// 主管評分、目標、確認、主管是誰只在面談完成（done）後才給（使用者 2026-11-16 決定）。
// S161：面談完成後另外給整體評價（prep.overall）與成員提出的問題或意見（interview.questions），
// 方便成員追蹤（使用者 2026-11-19 決定，已完成的舊資料也直接開放）。
type memberView struct {
	Year              int             `json:"year"`
	Status            string          `json:"status"`
	Self              json.RawMessage `json:"self"`
	SubmittedAt       *time.Time      `json:"submitted_at"`
	UpdatedAt         time.Time       `json:"updated_at"`
	Rating            json.RawMessage `json:"rating,omitempty"`
	Goals             json.RawMessage `json:"goals,omitempty"`
	Confirm           json.RawMessage `json:"confirm,omitempty"`
	CompletedAt       *time.Time      `json:"completed_at,omitempty"`
	MemberConfirmedAt *time.Time      `json:"member_confirmed_at,omitempty"`
	ReviewerName      *string         `json:"reviewer_name,omitempty"`
	OverallComment    string          `json:"overall_comment,omitempty"`
	MemberQuestions   string          `json:"member_questions,omitempty"`
}

func toMember(r row) memberView {
	v := memberView{Year: r.Year, Status: r.Status, Self: r.Self, SubmittedAt: r.SubmittedAt, UpdatedAt: r.UpdatedAt}
	if r.Status == "done" {
		v.Rating, v.Goals, v.Confirm = r.Rating, r.Goals, r.Confirm
		v.CompletedAt, v.MemberConfirmedAt, v.ReviewerName = r.CompletedAt, r.MemberConfirmedAt, r.ReviewerName
		v.OverallComment, v.MemberQuestions = r.OverallComment, r.MemberQuestions
	}
	return v
}

// Register 掛上成員自己的績效 API；g 要先掛好 auth.Middleware 與 auth.RequireMemberSession。
// dir 是附件存檔目錄（跟工單附件同一個，S151）。
func Register(g *gin.RouterGroup, db *gorm.DB, dir string) {
	g.GET("/me", listMine(db))
	g.GET("/me/:year", getMine(db))
	g.PUT("/me/:year", saveMine(db, files{db: db, dir: dir}))
	g.POST("/me/:year/submit", submitMine(db))
	g.POST("/me/:year/confirm", confirmMine(db))
	f := files{db: db, dir: dir}
	g.GET("/me/:year/attachments", f.listMine)
	g.POST("/me/:year/attachments", f.upload)
	g.GET("/me/:year/attachments/:id", f.serveMine)
	g.DELETE("/me/:year/attachments/:id", f.remove)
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

// memberCols 只取成員可能看得到的欄位；prep、interview 只讀整體評價與成員提出的問題或意見兩個鍵（S161），其他連讀都不讀。
// 主管評分等要不要給由 toMember 看狀態決定。
const memberCols = `r.id, r.user_id, r.year, r.status, r.self, r.submitted_at, r.updated_at,
r.rating, r.goals, r.confirm, r.completed_at, r.member_confirmed_at, u.display_name AS reviewer_name,
COALESCE(r.prep->>'overall', '') AS overall_comment, COALESCE(r.interview->>'questions', '') AS member_questions`

func memberQuery(db *gorm.DB) *gorm.DB {
	return db.Table("performance_reviews r").Select(memberCols).Joins("LEFT JOIN users u ON u.id = r.reviewer_id")
}

// returningCols 是成員存自評時回傳的欄位：能存的一定是 draft／submitted，不會有主管的內容。
const returningCols = "id, user_id, year, status, self, submitted_at, updated_at"

func listMine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var rows []row
		if err := memberQuery(db).Where("r.user_id = ?", user.Current(c).ID).Order("r.year DESC").Scan(&rows).Error; err != nil {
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
	var rows []row
	if err := memberQuery(db).Where("r.user_id = ? AND r.year = ?", user.Current(c).ID, year).Scan(&rows).Error; err != nil {
		abort(c, http.StatusInternalServerError, "讀取失敗")
		return row{}, false
	}
	if len(rows) == 0 {
		abort(c, http.StatusNotFound, "這一年還沒有自評")
		return row{}, false
	}
	return rows[0], true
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
func saveMine(db *gorm.DB, f files) gin.HandlerFunc {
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
RETURNING `+returningCols, uid, year, string(self)).Scan(&saved).Error
		if err != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		if len(saved) == 0 {
			abort(c, http.StatusConflict, "主管已開始評核，自評不能再改")
			return
		}
		f.cleanOrphanItems(saved[0].ID, req.Self.Items)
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

// confirmMine 是模板第 5 部分「成員回覆確認內容無誤」：只有面談完成（done）後能按，記時間。
func confirmMine(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		year, ok := parseYear(c)
		if !ok {
			return
		}
		r, ok := findMine(db, c, year)
		if !ok {
			return
		}
		// 連同主管那格「成員回覆確認內容無誤」一起勾上（使用者 2026-11-16 決定）
		res := db.Exec(`UPDATE performance_reviews SET member_confirmed_at = now(), confirm = jsonb_set(confirm, '{replied}', 'true'), updated_at = now()
WHERE id = ? AND status = 'done'`, r.ID)
		if res.Error != nil {
			abort(c, http.StatusInternalServerError, "確認失敗")
			return
		}
		if res.RowsAffected == 0 {
			abort(c, http.StatusConflict, "面談完成後才能確認")
			return
		}
		if r, ok := findMine(db, c, year); ok {
			c.JSON(http.StatusOK, toMember(r))
		}
	}
}
