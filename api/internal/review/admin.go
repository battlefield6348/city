package review

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/auth"
	"iini-city/api/internal/user"
)

// Feedback 是主管事前準備的一筆具體回饋（模板第 2 部分）。
type Feedback struct {
	Kind    string `json:"kind"` // good 做得好／improve 需要改進
	Example string `json:"example"`
	Impact  string `json:"impact"`
}

// Prep 是主管事前準備，只有管理員看得到。
type Prep struct {
	Feedback    []Feedback `json:"feedback"`
	Overall     string     `json:"overall"`      // 整體評價
	CoreMessage string     `json:"core_message"` // 核心訊息
	Opening     string     `json:"opening"`      // 不好談的回饋，第一句要怎麼說
}

// Interview 是面談紀錄（模板第 3 部分），只有管理員看得到。
type Interview struct {
	Date       string `json:"date"`
	Opening    string `json:"opening"`
	SelfReview string `json:"self_review"`
	Feedback   string `json:"feedback"`
	Gaps       string `json:"gaps"`
	NextSteps  string `json:"next_steps"`
	Closing    string `json:"closing"`
	Questions  string `json:"questions"` // 成員提出的問題或意見
}

// Goal 是下一階段的一個目標（模板第 4 部分）。
type Goal struct {
	Goal    string `json:"goal"`
	Measure string `json:"measure"` // 怎麼算達成
	Due     string `json:"due"`
	Support string `json:"support"`
}

// Goals 在面談完成後給成員看。
type Goals struct {
	Items    []Goal `json:"items"`
	FollowUp string `json:"follow_up"` // 下次追蹤時間
}

// Confirm 是面談後確認的三個勾選項（模板第 5 部分）。
type Confirm struct {
	Sent     bool `json:"sent"`     // 24 小時內把重點和目標發給成員
	Replied  bool `json:"replied"`  // 成員回覆確認內容無誤
	Calendar bool `json:"calendar"` // 追蹤時間已放進行事曆
}

// 列表最多幾筆，擋掉亂送的大陣列。
const maxRows = 20

func (p Prep) validate() error {
	if len(p.Feedback) > maxRows {
		return errors.New("具體回饋最多 20 筆")
	}
	for _, f := range p.Feedback {
		if f.Kind != "good" && f.Kind != "improve" {
			return errors.New("回饋類型只能是做得好或需要改進")
		}
		if err := checkTexts(f.Example, f.Impact); err != nil {
			return err
		}
	}
	return checkTexts(p.Overall, p.CoreMessage, p.Opening)
}

func (i Interview) validate() error {
	return checkTexts(i.Date, i.Opening, i.SelfReview, i.Feedback, i.Gaps, i.NextSteps, i.Closing, i.Questions)
}

func (g Goals) validate() error {
	if len(g.Items) > maxRows {
		return errors.New("目標最多 20 筆")
	}
	for _, x := range g.Items {
		if err := checkTexts(x.Goal, x.Measure, x.Due, x.Support); err != nil {
			return err
		}
	}
	return checkTexts(g.FollowUp)
}

func checkTexts(ts ...string) error {
	for _, t := range ts {
		if err := checkText(t); err != nil {
			return err
		}
	}
	return nil
}

// RegisterAdmin 掛上管理員評核 API；g 要先掛好 auth.Middleware 與 auth.RequireReviewAdmin（網頁管理員，或管理員建的績效評核 token：能讀、能 PATCH /notes，其他寫入掛 auth.SessionOnly）。
// dir 是附件存檔目錄；管理員只能看成員的附件（S151），不能上傳或刪除。
func RegisterAdmin(g *gin.RouterGroup, db *gorm.DB, dir string) {
	g.GET("", listAll(db))
	one := g.Group("/:userId/:year", target)
	one.GET("", getOne(db))
	// 績效評核 token（S152）只能讀、填文字（PATCH /notes）；改等級的整份存檔與狀態轉換只能在網頁（使用者 2026-11-16：評分人工打）
	one.PUT("/manager", auth.SessionOnly, saveManager(db))
	one.PATCH("/notes", saveNotes(db))
	f := files{db: db, dir: dir}
	one.GET("/attachments", f.listOthers)
	one.GET("/attachments/:id", f.serveOthers)
	// 狀態轉換：誰可以從哪個狀態到哪個狀態，見設計文件「狀態」
	one.POST("/start", auth.SessionOnly, transition(db, "submitted", "reviewing", "reviewer_id = @me, review_started_at = now()", "成員送出自評後才能開始評核"))
	// 開始評核之後只有那位主管能退回、完成、重開與填寫，其他管理員只能看（使用者 2026-11-16 決定）
	// 退回後成員可以增刪、調換工作績效，逐項主管評核是照順序對應的，會對到別列：一起清掉（使用者 2026-11-16 決定），核心職能、整體與第 2～5 部分保留
	one.POST("/return", auth.SessionOnly, transition(db, "reviewing", "submitted", `rating = rating - 'items'`, "評核中才能退回"))
	one.POST("/complete", auth.SessionOnly, transition(db, "reviewing", "done", "completed_at = now()", "評核中才能完成面談"))
	// 重開會清掉成員的確認，連同「成員回覆確認內容無誤」那格一起取消勾選
	one.POST("/reopen", auth.SessionOnly, transition(db, "done", "reviewing", `completed_at = NULL, member_confirmed_at = NULL, confirm = jsonb_set(confirm, '{replied}', 'false')`, "面談完成後才能重開"))
}

// target 解析網址上的成員與年度；不能評自己（管理員互評，自己那份由別的管理員評）。
func target(c *gin.Context) {
	uid, err := strconv.ParseInt(c.Param("userId"), 10, 64)
	if err != nil || uid <= 0 {
		abort(c, http.StatusBadRequest, "成員編號格式不對")
		return
	}
	year, ok := parseYear(c)
	if !ok {
		return
	}
	if uid == user.Current(c).ID {
		abort(c, http.StatusForbidden, "不能評核自己，請由其他管理員評核")
		return
	}
	c.Set("reviewUser", uid)
	c.Set("reviewYear", year)
	c.Next()
}

func targetOf(c *gin.Context) (int64, int) {
	return c.GetInt64("reviewUser"), c.GetInt("reviewYear")
}

// listItem 是管理員列表的一列；Status 是 null 代表這一年還沒寫。
type listItem struct {
	UserID            int64      `json:"user_id"`
	Name              string     `json:"name"`
	Role              string     `json:"role"`
	Active            bool       `json:"active"`
	Status            *string    `json:"status"`
	SelfOverall       string     `json:"self_overall"`
	ManagerOverall    string     `json:"manager_overall"`
	ReviewerName      *string    `json:"reviewer_name"`
	SubmittedAt       *time.Time `json:"submitted_at"`
	CompletedAt       *time.Time `json:"completed_at"`
	MemberConfirmedAt *time.Time `json:"member_confirmed_at"`
}

// listAll 列出某年度大家的狀態：成員與管理員（不含檢視者、已移除的、自己）；
// 停用的帳號只在那一年有寫過時才列。依名字排。
func listAll(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		year := CurrentYear()
		if raw := c.Query("year"); raw != "" {
			y, err := strconv.Atoi(raw)
			if err != nil || y < 2000 || y > 2100 {
				abort(c, http.StatusBadRequest, "年度格式不對")
				return
			}
			year = y
		}
		items := []listItem{}
		err := db.Raw(`SELECT u.id AS user_id, u.display_name AS name, u.role, u.active, r.status,
  CASE WHEN r.status = 'draft' THEN '' ELSE COALESCE(r.self->'ratings'->'overall'->>'grade', '') END AS self_overall,
  COALESCE(r.rating->'overall'->>'grade', '') AS manager_overall,
  m.display_name AS reviewer_name, r.submitted_at, r.completed_at, r.member_confirmed_at
FROM users u
LEFT JOIN performance_reviews r ON r.user_id = u.id AND r.year = ?
LEFT JOIN users m ON m.id = r.reviewer_id
WHERE u.deleted_at IS NULL AND u.role IN ('admin', 'member', 'newcomer') AND u.id <> ? AND (u.active OR r.id IS NOT NULL)
ORDER BY u.display_name, u.id`, year, user.Current(c).ID).Scan(&items).Error
		if err != nil {
			abort(c, http.StatusInternalServerError, "讀取失敗")
			return
		}
		c.JSON(http.StatusOK, gin.H{"year": year, "items": items})
	}
}

// adminView 是管理員看到的整份。
type adminView struct {
	UserID            int64           `json:"user_id"`
	Name              string          `json:"name"`
	Year              int             `json:"year"`
	Status            string          `json:"status"`
	Self              json.RawMessage `json:"self"`
	Prep              json.RawMessage `json:"prep"`
	Rating            json.RawMessage `json:"rating"`
	Interview         json.RawMessage `json:"interview"`
	Goals             json.RawMessage `json:"goals"`
	Confirm           json.RawMessage `json:"confirm"`
	ReviewerID        *int64          `json:"reviewer_id"`
	ReviewerName      *string         `json:"reviewer_name"`
	SubmittedAt       *time.Time      `json:"submitted_at"`
	ReviewStartedAt   *time.Time      `json:"review_started_at"`
	CompletedAt       *time.Time      `json:"completed_at"`
	MemberConfirmedAt *time.Time      `json:"member_confirmed_at"`
	UpdatedAt         time.Time       `json:"updated_at"`
}

func findOne(db *gorm.DB, c *gin.Context) (adminView, bool) {
	uid, year := targetOf(c)
	var rows []adminView
	err := db.Raw(`SELECT r.user_id, u.display_name AS name, r.year, r.status, r.self, r.prep, r.rating, r.interview, r.goals, r.confirm,
  r.reviewer_id, m.display_name AS reviewer_name, r.submitted_at, r.review_started_at, r.completed_at, r.member_confirmed_at, r.updated_at
FROM performance_reviews r JOIN users u ON u.id = r.user_id LEFT JOIN users m ON m.id = r.reviewer_id
WHERE r.user_id = ? AND r.year = ?`, uid, year).Scan(&rows).Error
	if err != nil {
		abort(c, http.StatusInternalServerError, "讀取失敗")
		return adminView{}, false
	}
	if len(rows) == 0 {
		abort(c, http.StatusNotFound, "這位成員這一年還沒寫自評")
		return adminView{}, false
	}
	return rows[0], true
}

// getOne 回整份；成員還沒送出的草稿不給看（使用者 2026-11-16 決定：送出前只顯示「草稿」狀態）。
func getOne(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		v, ok := findOne(db, c)
		if !ok {
			return
		}
		if v.Status == "draft" {
			abort(c, http.StatusForbidden, "成員還沒送出自評，送出前看不到內容")
			return
		}
		c.JSON(http.StatusOK, v)
	}
}

// saveManager 存主管填的第 2～5 部分與主管評分；只有評核中（reviewing）能改，完成面談後要先重開。
func saveManager(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Prep      Prep      `json:"prep"`
			Rating    Ratings   `json:"rating"`
			Interview Interview `json:"interview"`
			Goals     Goals     `json:"goals"`
			Confirm   Confirm   `json:"confirm"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "資料格式不對")
			return
		}
		for _, v := range []interface{ validate() error }{req.Prep, req.Rating, req.Interview, req.Goals} {
			if err := v.validate(); err != nil {
				abort(c, http.StatusBadRequest, err.Error())
				return
			}
		}
		if req.Prep.Feedback == nil {
			req.Prep.Feedback = []Feedback{}
		}
		if req.Goals.Items == nil {
			req.Goals.Items = []Goal{}
		}
		enc := func(v any) string { b, _ := json.Marshal(v); return string(b) }
		uid, year := targetOf(c)
		res := db.Exec(`UPDATE performance_reviews SET prep = ?, rating = ?, interview = ?, goals = ?, confirm = ?, updated_at = now()
WHERE user_id = ? AND year = ? AND status = 'reviewing' AND reviewer_id = ?`,
			enc(req.Prep), enc(req.Rating), enc(req.Interview), enc(req.Goals), enc(req.Confirm), uid, year, user.Current(c).ID)
		respondUpdated(db, c, res, "儲存失敗", "評核中才能填寫；面談已完成的要先重開", "reviewing")
	}
}

// respondUpdated 回應附條件的 UPDATE：沒改到列時，不存在由 findOne 回 404；ownerState 非空、狀態等於它、但不是開始評核的主管回 403；其他是狀態不符（409）；改到了回整份。
func respondUpdated(db *gorm.DB, c *gin.Context, res *gorm.DB, failMsg, conflict, ownerState string) {
	if res.Error != nil {
		abort(c, http.StatusInternalServerError, failMsg)
		return
	}
	if res.RowsAffected == 0 {
		if v, ok := findOne(db, c); ok {
			// 狀態對但不是開始評核的主管回 403；狀態不對回 409
			if ownerState != "" && v.Status == ownerState && (v.ReviewerID == nil || *v.ReviewerID != user.Current(c).ID) {
				abort(c, http.StatusForbidden, "只有開始評核的主管能修改，其他管理員只能查看")
				return
			}
			abort(c, http.StatusConflict, conflict)
		}
		return
	}
	if v, ok := findOne(db, c); ok {
		c.JSON(http.StatusOK, v)
	}
}

// transition 把狀態從 from 改成 to（同一句 SQL 判斷，跟成員存檔同時發生也不會互相蓋掉）；set 是要一起改的欄位，@me 是目前管理員。
func transition(db *gorm.DB, from, to, set, conflict string) gin.HandlerFunc {
	sql := `UPDATE performance_reviews SET status = @to, updated_at = now()`
	if set != "" {
		sql += `, ` + set
	}
	sql += ` WHERE user_id = @uid AND year = @year AND status = @from`
	// 開始評核（from submitted）誰都能按；之後的轉換只有那位主管
	ownerState := ""
	if from != "submitted" {
		ownerState = from
		sql += ` AND reviewer_id = @me`
	}
	return func(c *gin.Context) {
		uid, year := targetOf(c)
		res := db.Exec(sql, map[string]any{"to": to, "from": from, "uid": uid, "year": year, "me": user.Current(c).ID})
		respondUpdated(db, c, res, "更新失敗", conflict, ownerState)
	}
}

// Comments 是主管意見（Rating.Evidence）的文字；Items 照成員工作績效的順序。沒帶的欄位不動。
type Comments struct {
	Items      *[]string `json:"items"`
	Skill      *string   `json:"skill"`
	Teamwork   *string   `json:"teamwork"`
	Initiative *string   `json:"initiative"`
	Overall    *string   `json:"overall"`
}

// errNotesRejected 是 saveNotes 交易裡已經回應過錯誤，交易要回滾。
var errNotesRejected = errors.New("rejected")

// saveNotes 只改文字欄位（S152，給 AI 依面談紀錄填）：prep、interview、goals 整個物件換掉，comments 只換主管意見、等級保留。
// 沒帶的欄位不動。條件跟 saveManager 一樣：評核中、而且是開始評核的那位主管（token 的主人）。
func saveNotes(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Prep      *Prep      `json:"prep"`
			Interview *Interview `json:"interview"`
			Goals     *Goals     `json:"goals"`
			Comments  *Comments  `json:"comments"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "資料格式不對")
			return
		}
		if req.Prep == nil && req.Interview == nil && req.Goals == nil && req.Comments == nil {
			abort(c, http.StatusBadRequest, "沒有要更新的欄位（prep、interview、goals、comments）")
			return
		}
		enc := func(v any) string { b, _ := json.Marshal(v); return string(b) }
		set := map[string]any{"updated_at": gorm.Expr("now()")}
		if p := req.Prep; p != nil {
			if err := p.validate(); err != nil {
				abort(c, http.StatusBadRequest, err.Error())
				return
			}
			if p.Feedback == nil {
				p.Feedback = []Feedback{}
			}
			set["prep"] = enc(p)
		}
		if i := req.Interview; i != nil {
			if err := i.validate(); err != nil {
				abort(c, http.StatusBadRequest, err.Error())
				return
			}
			set["interview"] = enc(i)
		}
		if g := req.Goals; g != nil {
			if err := g.validate(); err != nil {
				abort(c, http.StatusBadRequest, err.Error())
				return
			}
			if g.Items == nil {
				g.Items = []Goal{}
			}
			set["goals"] = enc(g)
		}
		uid, year := targetOf(c)
		me := user.Current(c).ID
		err := db.Transaction(func(tx *gorm.DB) error {
			var rows []struct {
				Status     string
				ReviewerID *int64
				Self       json.RawMessage
				Rating     json.RawMessage
			}
			if err := tx.Raw(`SELECT status, reviewer_id, self, rating FROM performance_reviews WHERE user_id = ? AND year = ? FOR UPDATE`, uid, year).Scan(&rows).Error; err != nil {
				return err
			}
			if len(rows) == 0 {
				abort(c, http.StatusNotFound, "這位成員這一年還沒寫自評")
				return errNotesRejected
			}
			r := rows[0]
			if r.Status != "reviewing" {
				abort(c, http.StatusConflict, "評核中才能填寫；面談已完成的要先在網頁重開")
				return errNotesRejected
			}
			if r.ReviewerID == nil || *r.ReviewerID != me {
				abort(c, http.StatusForbidden, "只有開始評核的主管能修改，其他管理員只能查看")
				return errNotesRejected
			}
			if req.Comments != nil {
				rating, msg := mergeComments(r.Self, r.Rating, *req.Comments)
				if msg != "" {
					abort(c, http.StatusBadRequest, msg)
					return errNotesRejected
				}
				set["rating"] = enc(rating)
			}
			return tx.Table("performance_reviews").Where("user_id = ? AND year = ?", uid, year).Updates(set).Error
		})
		if errors.Is(err, errNotesRejected) {
			return
		}
		if err != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		if v, ok := findOne(db, c); ok {
			c.JSON(http.StatusOK, v)
		}
	}
}

// mergeComments 把主管意見寫進現有的主管評分，等級不動；逐項意見不能比成員列的工作績效（有內容或等級的）多。
// 回傳的 msg 不是空字串就是請求不對。
func mergeComments(selfRaw, ratingRaw json.RawMessage, cm Comments) (Ratings, string) {
	var rating Ratings
	if len(ratingRaw) > 0 {
		if err := json.Unmarshal(ratingRaw, &rating); err != nil {
			return rating, "主管評分的資料格式不對"
		}
	}
	for _, s := range []*string{cm.Skill, cm.Teamwork, cm.Initiative, cm.Overall} {
		if s != nil {
			if err := checkText(*s); err != nil {
				return rating, err.Error()
			}
		}
	}
	setText := func(dst *Rating, s *string) {
		if s != nil {
			dst.Evidence = *s
		}
	}
	setText(&rating.Skill, cm.Skill)
	setText(&rating.Teamwork, cm.Teamwork)
	setText(&rating.Initiative, cm.Initiative)
	setText(&rating.Overall, cm.Overall)
	if cm.Items == nil {
		return rating, ""
	}
	// 成員的工作績效（只算有內容或等級的，跟前端 filledItems 一致）。S148 舊格式沒有 items，算 0 列（舊資料不轉換，設計文件決策 11）
	var self struct {
		Items []WorkItem `json:"items"`
	}
	_ = json.Unmarshal(selfRaw, &self)
	filled := 0
	for _, it := range self.Items {
		if strings.TrimSpace(it.Content) != "" || it.Grade != "" || len(it.Images) > 0 {
			filled++
		}
	}
	items := *cm.Items
	if len(items) > filled {
		return rating, fmt.Sprintf("主管意見有 %d 項，成員的工作績效只有 %d 項", len(items), filled)
	}
	if err := checkTexts(items...); err != nil {
		return rating, err.Error()
	}
	for len(rating.Items) < len(items) {
		rating.Items = append(rating.Items, Rating{})
	}
	for i, s := range items {
		rating.Items[i].Evidence = s
	}
	return rating, ""
}
