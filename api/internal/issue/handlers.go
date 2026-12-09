package issue

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"

	"iini-city/api/internal/mention"
	"iini-city/api/internal/realtime"
	"iini-city/api/internal/user"
)

// errBadRequest 是 transaction 內的驗證失敗，訊息直接回給使用者。
type errBadRequest struct{ msg string }

func (e errBadRequest) Error() string { return e.msg }

func badRequest(format string, args ...any) error { return errBadRequest{fmt.Sprintf(format, args...)} }

var errNotFound = errors.New("找不到這張工單")

// ErrNotFound 給其他套件判斷「單不存在或已刪除」。
var ErrNotFound = errNotFound

// FindActive 依單號找未刪除的工單；給留言、附件等掛在單底下的功能用。找不到回 ErrNotFound。
func FindActive(db *gorm.DB, key string) (*Issue, error) {
	n, ok := parseKey(key)
	if !ok {
		return nil, ErrNotFound
	}
	var i Issue
	err := db.Where("number = ? AND deleted_at IS NULL", n).First(&i).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, ErrNotFound
	}
	return &i, err
}

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// respondErr 把 transaction 回傳的錯誤轉成 HTTP 回應。
func respondErr(c *gin.Context, err error, fallback string) {
	var bad errBadRequest
	switch {
	case errors.As(err, &bad):
		abort(c, http.StatusBadRequest, bad.msg)
	case errors.Is(err, errNotFound), errors.Is(err, gorm.ErrRecordNotFound):
		abort(c, http.StatusNotFound, errNotFound.Error())
	default:
		abort(c, http.StatusInternalServerError, fallback)
	}
}

// Register 掛上單的 API；g 要先掛好登入，requireAdmin 用在刪除與救回。
func Register(g *gin.RouterGroup, db *gorm.DB, requireAdmin gin.HandlerFunc) {
	registerDeployments(g, db)
	g.GET("", list(db))
	g.POST("", create(db))
	g.GET("/:key", get(db))
	g.PATCH("/:key", update(db))
	g.DELETE("/:key", requireAdmin, remove(db))
	g.POST("/:key/restore", requireAdmin, restore(db))
	g.POST("/:key/links", addLink(db))
	g.DELETE("/:key/links/:id", removeLink(db))
}

// summaryColumns 是清單用的欄位（不含可能很長的 description）加上父層的 number。
const summaryColumns = "issues.id, issues.number, issues.type, issues.status, issues.priority, issues.summary, " +
	"issues.parent_id, issues.assignee_id, issues.reporter_id, issues.labels, issues.due_date, issues.sprint_id, issues.story_points, " +
	"issues.created_at, issues.updated_at, issues.deleted_at, p.number AS parent_number"

// epicColumn 與 epicJoin 只有清單會加：所屬大型工作的單號（看板、單清單依大型工作分區塊用）。
// 子任務要往上找兩層，所以多 join 一次祖父層；篩選後父層 Story 不在結果裡也算得出來。
const epicColumn = ", CASE WHEN issues.type = 'subtask' AND gp.type = 'epic' THEN gp.number WHEN p.type = 'epic' THEN p.number END AS epic_number"
const epicJoin = "LEFT JOIN issues gp ON gp.id = p.parent_id"

// childCountColumns 只有清單會加：未刪除的子項目總數與已完成數。
const childCountColumns = ", (SELECT count(*) FROM issues c WHERE c.parent_id = issues.id AND c.deleted_at IS NULL) AS children_total" +
	", (SELECT count(*) FROM issues c WHERE c.parent_id = issues.id AND c.deleted_at IS NULL AND c.status = 'done') AS children_done"

// childAssigneeColumn 只有清單會加：未刪除的子項目有指派的負責人 id（去重、由小到大），給前端的負責人篩選用（S78）。
const childAssigneeColumn = ", COALESCE((SELECT jsonb_agg(DISTINCT c.assignee_id ORDER BY c.assignee_id) FROM issues c" +
	" WHERE c.parent_id = issues.id AND c.deleted_at IS NULL AND c.assignee_id IS NOT NULL), '[]'::jsonb) AS child_assignee_ids"

// row 是清單查詢結果：工單本身加上父層的 number。
type row struct {
	Issue                      `gorm:"embedded"`
	ParentNumber               *int64
	EpicNumber                 *int64
	ChildrenTotal              *int64
	ChildrenDone               *int64
	DeploymentEnvironmentCount *int64 `gorm:"column:deployment_environment_count"`
	ChildAssigneeIDs           IDList `gorm:"column:child_assignee_ids"` // 不寫 column，gorm 會把 IDs 拆成 i_ds
}

// maxParents 是清單的 parent 參數一次最多幾個單號。
const maxParents = 300

func splitParam(c *gin.Context, name string) []string {
	v := c.Query(name)
	if v == "" {
		return nil
	}
	return strings.Split(v, ",")
}

// list 依條件列出單，依單號新到舊。
// 參數：status、type（逗號分隔多個）、assignee（逗號分隔 id 或 none）、label、parent（單號，逗號分隔多個是其中任一）、q（標題或單號關鍵字）、
// sprint（id、none＝Backlog、active＝進行中的 Sprint）、deleted=only（只列已刪除，admin 限定）。
func list(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		columns := summaryColumns + childCountColumns + childAssigneeColumn + epicColumn
		if c.Query("type") == "epic" {
			columns += ", (SELECT count(*) FROM deployment_environments de WHERE de.epic_id = issues.id) AS deployment_environment_count"
		}
		q := db.Table("issues").Select(columns).
			Joins("LEFT JOIN issues p ON p.id = issues.parent_id").Joins(epicJoin)

		if c.Query("deleted") == "only" {
			if user.Current(c).Role != user.RoleAdmin {
				abort(c, http.StatusForbidden, "需要管理員權限")
				return
			}
			q = q.Where("issues.deleted_at IS NOT NULL")
		} else {
			q = q.Where("issues.deleted_at IS NULL")
		}
		if v := splitParam(c, "status"); v != nil {
			for _, s := range v {
				if !Status(s).Valid() {
					abort(c, http.StatusBadRequest, "狀態不合法："+s)
					return
				}
			}
			q = q.Where("issues.status IN ?", v)
		}
		if v := splitParam(c, "type"); v != nil {
			for _, t := range v {
				if !Type(t).Valid() {
					abort(c, http.StatusBadRequest, "類型不合法："+t)
					return
				}
			}
			q = q.Where("issues.type IN ?", v)
		}
		if values := splitParam(c, "assignee"); values != nil {
			ids := make([]int64, 0, len(values))
			unassigned := false
			for _, value := range values {
				if value == "none" {
					unassigned = true
					continue
				}
				id, err := strconv.ParseInt(value, 10, 64)
				if err != nil || id <= 0 {
					abort(c, http.StatusBadRequest, "負責人參數不合法")
					return
				}
				ids = append(ids, id)
			}
			switch {
			case unassigned && len(ids) > 0:
				q = q.Where("(issues.assignee_id IN ? OR issues.assignee_id IS NULL)", ids)
			case unassigned:
				q = q.Where("issues.assignee_id IS NULL")
			default:
				q = q.Where("issues.assignee_id IN ?", ids)
			}
		}
		// label 可以給多次（label=a&label=b），多個是「其中任一」；不用逗號分隔，因為標籤名稱本身可以有逗號
		// 空值（label=）忽略，跟以前一樣；全部是空值就等於沒篩
		var anyOf *gorm.DB
		for _, l := range c.QueryArray("label") {
			if l == "" {
				continue
			}
			b, _ := json.Marshal([]string{l})
			if anyOf == nil {
				anyOf = db.Where("issues.labels @> ?::jsonb", string(b))
			} else {
				anyOf = anyOf.Or("issues.labels @> ?::jsonb", string(b))
			}
		}
		if anyOf != nil {
			q = q.Where(anyOf)
		}
		if v := splitParam(c, "parent"); v != nil {
			// 可以一次給多個單號（逗號分隔，其中任一；上限 maxParents），前端展開很多張 Story 的子任務時一個請求就取回
			if len(v) > maxParents {
				abort(c, http.StatusBadRequest, "父層單號太多")
				return
			}
			numbers := make([]int64, 0, len(v))
			for _, p := range v {
				n, ok := parseKey(p)
				if !ok {
					abort(c, http.StatusBadRequest, "父層單號不合法")
					return
				}
				numbers = append(numbers, n)
			}
			q = q.Where("p.number IN ?", numbers)
		}
		switch sp := c.Query("sprint"); sp {
		case "":
		case "none":
			// Backlog 包含停在已結束 Sprint 裡的工單（例如重新打開或救回的，使用者決定），跟 Jira 一樣
			q = q.Where("issues.sprint_id IS NULL OR issues.sprint_id IN (SELECT id FROM sprints WHERE state = 'closed')")
		case "active":
			q = q.Where("issues.sprint_id = (SELECT id FROM sprints WHERE state = 'active')")
		default:
			id, err := strconv.ParseInt(sp, 10, 64)
			if err != nil {
				abort(c, http.StatusBadRequest, "Sprint 參數不合法")
				return
			}
			q = q.Where("issues.sprint_id = ?", id)
		}
		if kw := strings.TrimSpace(c.Query("q")); kw != "" {
			like := "%" + strings.NewReplacer(`\`, `\\`, "%", `\%`, "_", `\_`).Replace(kw) + "%"
			q = q.Where("issues.summary ILIKE ? OR ('IINI-' || issues.number) ILIKE ?", like, like)
		}

		var rows []row
		if err := q.Order("issues.number DESC").Limit(5000).Scan(&rows).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取工單失敗")
			return
		}
		out := make([]summaryJSON, len(rows))
		for i := range rows {
			out[i] = rows[i].summary(rows[i].ParentNumber)
			out[i].DeploymentEnvironmentCount = rows[i].DeploymentEnvironmentCount
			out[i].ChildrenTotal, out[i].ChildrenDone = rows[i].ChildrenTotal, rows[i].ChildrenDone
			if len(rows[i].ChildAssigneeIDs) > 0 {
				out[i].ChildAssigneeIDs = rows[i].ChildAssigneeIDs
			}
			if n := rows[i].EpicNumber; n != nil {
				k := Key(*n)
				out[i].EpicKey = &k
			}
		}
		c.JSON(http.StatusOK, out)
	}
}

// 鎖的強度：要修改的工單用 forUpdate；只需要它「存在且不會被刪」的工單（父層、關聯兩端）用 forShare。
// 兩個 SHARE 互不阻擋，同時互相加關聯、或改 X 的同時從 X 的父層加關聯到 X 都不會死鎖；
// SHARE 仍會擋住刪除時的 FOR UPDATE，所以「刪父層」與「新增或改到這個父層底下」互斥。
var (
	forUpdate = clause.Locking{Strength: "UPDATE"}
	forShare  = clause.Locking{Strength: "SHARE"}
)

// findLocked 依單號找未刪除的工單並鎖住該列，給 transaction 內使用。
func findLocked(tx *gorm.DB, key string, lock clause.Locking) (*Issue, error) {
	n, ok := parseKey(key)
	if !ok {
		return nil, errNotFound
	}
	var i Issue
	err := tx.Clauses(lock).Where("number = ? AND deleted_at IS NULL", n).First(&i).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, errNotFound
	}
	return &i, err
}

// resolveParent 依父層單號找未刪除的工單並加共享鎖；nil 代表沒有父層。
// 鎖住父層是為了和「刪除父層時檢查有沒有子項目」互斥。
func resolveParent(tx *gorm.DB, key *string) (*Issue, error) {
	if key == nil {
		return nil, nil
	}
	p, err := findLocked(tx, *key, forShare)
	if errors.Is(err, errNotFound) {
		return nil, badRequest("父層 %s 不存在", *key)
	}
	return p, err
}

func checkAssignee(tx *gorm.DB, id *int64) error {
	if id == nil {
		return nil
	}
	var u struct {
		Active bool
		Role   user.Role
	}
	err := tx.Model(&user.User{}).Select("active, role").Where("id = ?", *id).Scan(&u).Error
	if err != nil {
		return err
	}
	if !u.Active {
		return badRequest("負責人不存在或已停用")
	}
	// 檢視者只能看，不能當負責人（使用者決定）
	if u.Role == user.RoleViewer {
		return badRequest("不能指派給檢視者")
	}
	return nil
}

// checkSprint 檢查能不能把這個類型的工單排進這個 Sprint；nil 代表 Backlog。
// 對 Sprint 加共享鎖，和「結束 Sprint 時搬移未完成的工單」互斥。
func checkSprint(tx *gorm.DB, sprintID *int64, t Type) error {
	if sprintID == nil {
		return nil
	}
	if !t.StoryLevel() {
		return badRequest("只有 Story / Task / Bug / Feature 能排進 Sprint")
	}
	var state string
	if err := tx.Raw(`SELECT state FROM sprints WHERE id = ? FOR SHARE`, *sprintID).Scan(&state).Error; err != nil {
		return err
	}
	switch state {
	case "":
		return badRequest("Sprint 不存在")
	case "closed":
		return badRequest("Sprint 已結束，不能再排工單")
	}
	return nil
}

// loadDetail 組出單的完整資料：父層單號與標題、子項目、雙向關聯（子項目與關聯排除已刪除的工單）。
func loadDetail(tx *gorm.DB, i *Issue) (*detailJSON, error) {
	var parentNumber *int64
	var parentSummary *string
	if i.ParentID != nil {
		var p struct {
			Number  int64
			Summary string
		}
		if err := tx.Model(&Issue{}).Select("number, summary").Where("id = ?", *i.ParentID).Scan(&p).Error; err != nil {
			return nil, err
		}
		parentNumber, parentSummary = &p.Number, &p.Summary
	}

	d := &detailJSON{summaryJSON: i.summary(parentNumber), ParentSummary: parentSummary, Description: i.Description, Children: []summaryJSON{}, Links: []linkJSON{}}

	var children []Issue
	if err := tx.Where("parent_id = ? AND deleted_at IS NULL", i.ID).Order("number").Find(&children).Error; err != nil {
		return nil, err
	}
	for k := range children {
		d.Children = append(d.Children, children[k].summary(&i.Number))
	}

	var links []Link
	if err := tx.Where("source_id = ? OR target_id = ?", i.ID, i.ID).Order("id").Find(&links).Error; err != nil {
		return nil, err
	}
	if len(links) == 0 {
		return d, nil
	}
	otherIDs := make([]int64, len(links))
	for k, l := range links {
		otherIDs[k] = l.TargetID
		if l.TargetID == i.ID {
			otherIDs[k] = l.SourceID
		}
	}
	var others []row
	if err := tx.Table("issues").Select(summaryColumns).
		Joins("LEFT JOIN issues p ON p.id = issues.parent_id").
		Where("issues.id IN ? AND issues.deleted_at IS NULL", otherIDs).Scan(&others).Error; err != nil {
		return nil, err
	}
	byID := map[int64]*row{}
	for k := range others {
		byID[others[k].ID] = &others[k]
	}
	for k, l := range links {
		o, ok := byID[otherIDs[k]]
		if !ok {
			continue
		}
		dir := "outward"
		if l.TargetID == i.ID {
			dir = "inward"
		}
		d.Links = append(d.Links, linkJSON{ID: l.ID, Type: l.Type, Direction: dir, Issue: o.summary(o.ParentNumber)})
	}
	return d, nil
}

func get(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		n, ok := parseKey(c.Param("key"))
		if !ok {
			abort(c, http.StatusNotFound, errNotFound.Error())
			return
		}
		var i Issue
		if err := db.Where("number = ? AND deleted_at IS NULL", n).First(&i).Error; err != nil {
			respondErr(c, err, "讀取工單失敗")
			return
		}
		d, err := loadDetail(db, &i)
		if err != nil {
			respondErr(c, err, "讀取工單失敗")
			return
		}
		c.JSON(http.StatusOK, d)
	}
}

func create(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Type        Type      `json:"type"`
			Summary     string    `json:"summary"`
			Description string    `json:"description"`
			Status      *Status   `json:"status"`
			Priority    *Priority `json:"priority"`
			ParentKey   *string   `json:"parent_key"`
			AssigneeID  *int64    `json:"assignee_id"`
			Labels      []string  `json:"labels"`
			DueDate     *string   `json:"due_date"`
			SprintID    *int64    `json:"sprint_id"`
			StoryPoints *float64  `json:"story_points"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		i := Issue{Type: req.Type, Status: "todo", Priority: "medium", Description: req.Description, AssigneeID: req.AssigneeID, SprintID: req.SprintID, StoryPoints: req.StoryPoints}
		reporter := user.Current(c).ID
		i.ReporterID = &reporter

		var err error
		if !i.Type.Valid() {
			abort(c, http.StatusBadRequest, "類型不合法")
			return
		}
		if i.Summary, err = normalizeSummary(req.Summary); err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}
		if len([]rune(i.Description)) > maxDescriptionRunes {
			abort(c, http.StatusBadRequest, "描述太長")
			return
		}
		if req.Status != nil {
			if !req.Status.Valid() {
				abort(c, http.StatusBadRequest, "狀態不合法")
				return
			}
			i.Status = *req.Status
		}
		if req.Priority != nil {
			if !req.Priority.Valid() {
				abort(c, http.StatusBadRequest, "優先度不合法")
				return
			}
			i.Priority = *req.Priority
		}
		if i.Labels, err = NormalizeLabels(req.Labels); err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}
		if req.DueDate != nil {
			d, err := ParseDate(*req.DueDate)
			if err != nil {
				abort(c, http.StatusBadRequest, "到期日格式應為 YYYY-MM-DD")
				return
			}
			i.DueDate = &d
		}
		if err := checkStoryPoints(i.StoryPoints, i.Type); err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}

		var d *detailJSON
		err = db.Transaction(func(tx *gorm.DB) error {
			parent, err := resolveParent(tx, req.ParentKey)
			if err != nil {
				return err
			}
			var parentType *Type
			if parent != nil {
				parentType, i.ParentID = &parent.Type, &parent.ID
			}
			if err := CheckParent(i.Type, parentType); err != nil {
				return badRequest("%s", err.Error())
			}
			if err := checkAssignee(tx, i.AssigneeID); err != nil {
				return err
			}
			if err := checkSprint(tx, i.SprintID, i.Type); err != nil {
				return err
			}
			if err := tx.Create(&i).Error; err != nil {
				return err
			}
			if err := mention.Record(c, tx, i.ID, nil, "", i.Description); err != nil {
				return err
			}
			// 即時同步：新單號（路由上沒有）與父層（它的子項目變了）
			realtime.SetKeys(c, Key(i.Number))
			if parent != nil {
				realtime.SetKeys(c, Key(parent.Number))
			}
			d, err = loadDetail(tx, &i)
			return err
		})
		if err != nil {
			respondErr(c, err, "建立工單失敗")
			return
		}
		c.JSON(http.StatusCreated, d)
	}
}

// decodeField 若 body 有這個欄位就解進 dst 並回傳 true；JSON null 會讓指標型別變成 nil。
func decodeField(body map[string]json.RawMessage, name string, dst any) (bool, error) {
	raw, ok := body[name]
	if !ok {
		return false, nil
	}
	if err := json.Unmarshal(raw, dst); err != nil {
		return true, badRequest("%s 格式錯誤", name)
	}
	return true, nil
}

// update 修改單；只改 body 裡有的欄位。parent_key、assignee_id、due_date、story_points 送 null 代表清空。
func update(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body map[string]json.RawMessage
		if err := c.ShouldBindJSON(&body); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}

		var (
			typ                  Type
			summary, desc        string
			status               Status
			priority             Priority
			parentKey, dueDate   *string
			assigneeID, sprintID *int64
			storyPoints          *float64
			hasSprint, hasPoints bool
			labels               []string
			hasType, hasParent   bool
			hasAssignee, hasDue  bool
		)
		changes := map[string]any{}
		err := func() error {
			var ok bool
			var err error
			if hasType, err = decodeField(body, "type", &typ); err != nil {
				return err
			} else if hasType {
				if !typ.Valid() {
					return badRequest("類型不合法")
				}
				changes["type"] = typ
			}
			if ok, err = decodeField(body, "summary", &summary); err != nil {
				return err
			} else if ok {
				if summary, err = normalizeSummary(summary); err != nil {
					return badRequest("%s", err.Error())
				}
				changes["summary"] = summary
			}
			if ok, err = decodeField(body, "description", &desc); err != nil {
				return err
			} else if ok {
				if len([]rune(desc)) > maxDescriptionRunes {
					return badRequest("描述太長")
				}
				changes["description"] = desc
			}
			if ok, err = decodeField(body, "status", &status); err != nil {
				return err
			} else if ok {
				if !status.Valid() {
					return badRequest("狀態不合法")
				}
				changes["status"] = status
			}
			if ok, err = decodeField(body, "priority", &priority); err != nil {
				return err
			} else if ok {
				if !priority.Valid() {
					return badRequest("優先度不合法")
				}
				changes["priority"] = priority
			}
			if ok, err = decodeField(body, "labels", &labels); err != nil {
				return err
			} else if ok {
				l, err := NormalizeLabels(labels)
				if err != nil {
					return badRequest("%s", err.Error())
				}
				changes["labels"] = l
			}
			if hasDue, err = decodeField(body, "due_date", &dueDate); err != nil {
				return err
			} else if hasDue {
				if dueDate == nil {
					changes["due_date"] = nil
				} else {
					d, err := ParseDate(*dueDate)
					if err != nil {
						return badRequest("到期日格式應為 YYYY-MM-DD")
					}
					changes["due_date"] = d
				}
			}
			if hasParent, err = decodeField(body, "parent_key", &parentKey); err != nil {
				return err
			}
			if hasAssignee, err = decodeField(body, "assignee_id", &assigneeID); err != nil {
				return err
			}
			if hasSprint, err = decodeField(body, "sprint_id", &sprintID); err != nil {
				return err
			}
			if hasPoints, err = decodeField(body, "story_points", &storyPoints); err != nil {
				return err
			}
			return nil
		}()
		if err != nil {
			respondErr(c, err, "更新工單失敗")
			return
		}

		var d *detailJSON
		err = db.Transaction(func(tx *gorm.DB) error {
			i, err := findLocked(tx, c.Param("key"), forUpdate)
			if err != nil {
				return err
			}
			newType := i.Type
			if hasType {
				newType = typ
			}

			// 類型或父層有變，才需要重新檢查層級
			if hasType || hasParent {
				parentID := i.ParentID
				var parentType *Type
				if hasParent {
					parent, err := resolveParent(tx, parentKey)
					if err != nil {
						return err
					}
					parentID = nil
					if parent != nil {
						parentID, parentType = &parent.ID, &parent.Type
						realtime.SetKeys(c, Key(parent.Number))
					}
					changes["parent_id"] = parentID
					// 即時同步：原本的父層也少了一個子項目
					if i.ParentID != nil {
						var old int64
						if err := tx.Model(&Issue{}).Select("number").Where("id = ?", *i.ParentID).Scan(&old).Error; err == nil && old > 0 {
							realtime.SetKeys(c, Key(old))
						}
					}
				} else if parentID != nil {
					var p Issue
					if err := tx.Clauses(forShare).First(&p, *parentID).Error; err != nil {
						return err
					}
					parentType = &p.Type
				}
				if err := CheckParent(newType, parentType); err != nil {
					return badRequest("%s", err.Error())
				}
			}
			if hasType && i.Type == TypeEpic && newType != TypeEpic {
				var environmentCount int64
				if err := tx.Model(&DeploymentEnvironment{}).Where("epic_id = ?", i.ID).Count(&environmentCount).Error; err != nil {
					return err
				}
				if environmentCount > 0 {
					return badRequest("這個 Epic 已有部署環境，請先移除未使用的環境再變更類型")
				}
			}
			// 改類型不能讓既有子項目變得不合法
			if hasType && newType != i.Type {
				var childTypes []Type
				if err := tx.Model(&Issue{}).Where("parent_id = ? AND deleted_at IS NULL", i.ID).
					Distinct().Pluck("type", &childTypes).Error; err != nil {
					return err
				}
				for _, ct := range childTypes {
					if err := CheckParent(ct, &newType); err != nil {
						return badRequest("底下的子項目不能掛在這個類型下：%s", err.Error())
					}
				}
			}
			if hasAssignee {
				if err := checkAssignee(tx, assigneeID); err != nil {
					return err
				}
				changes["assignee_id"] = assigneeID
			}
			// 改 Sprint、或改類型時都要確認排得進去（大型工作、子任務不能在 Sprint 裡）
			if hasSprint {
				if err := checkSprint(tx, sprintID, newType); err != nil {
					return err
				}
				changes["sprint_id"] = sprintID
			} else if hasType && newType != i.Type && i.SprintID != nil && !newType.StoryLevel() {
				// 已結束的 Sprint 只是歷史紀錄：直接移出（使用者決定）；進行中或未開始的才擋
				var state string
				if err := tx.Raw(`SELECT state FROM sprints WHERE id = ? FOR SHARE`, *i.SprintID).Scan(&state).Error; err != nil {
					return err
				}
				if state != "closed" {
					return badRequest("這張工單在 Sprint 裡，請先移回 Backlog 再改類型")
				}
				changes["sprint_id"] = nil
			}
			// 點數要照改完的類型檢查；改成大型工作時自動清空（使用者決定）
			if hasPoints {
				if err := checkStoryPoints(storyPoints, newType); err != nil {
					return badRequest("%s", err.Error())
				}
				changes["story_points"] = storyPoints
			} else if hasType && !newType.HasPoints() && i.StoryPoints != nil {
				changes["story_points"] = nil
			}

			if _, ok := changes["description"]; ok {
				// 描述只通知這次新加的人（S240）
				if err := mention.Record(c, tx, i.ID, nil, i.Description, desc); err != nil {
					return err
				}
			}
			if len(changes) > 0 {
				changes["updated_at"] = time.Now()
				if err := tx.Model(i).Updates(changes).Error; err != nil {
					return err
				}
				if err := tx.First(i, i.ID).Error; err != nil {
					return err
				}
			}
			if hasParent || hasType {
				if err := pruneDeploymentSelections(tx, i.ID); err != nil {
					return err
				}
			}
			d, err = loadDetail(tx, i)
			return err
		})
		if err != nil {
			respondErr(c, err, "更新工單失敗")
			return
		}
		c.JSON(http.StatusOK, d)
	}
}

// remove 軟刪除；還有未刪除的子項目時擋下（使用者決定）。
func remove(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		err := db.Transaction(func(tx *gorm.DB) error {
			i, err := findLocked(tx, c.Param("key"), forUpdate)
			if err != nil {
				return err
			}
			var children int64
			if err := tx.Model(&Issue{}).Where("parent_id = ? AND deleted_at IS NULL", i.ID).Count(&children).Error; err != nil {
				return err
			}
			if children > 0 {
				return badRequest("還有 %d 個子項目，請先移走或刪除", children)
			}
			now := time.Now()
			return tx.Model(i).Updates(map[string]any{"deleted_at": now, "updated_at": now}).Error
		})
		if err != nil {
			respondErr(c, err, "刪除工單失敗")
			return
		}
		c.Status(http.StatusNoContent)
	}
}

// restore 救回已刪除的工單；父層也被刪除時要先救回父層。
func restore(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		n, ok := parseKey(c.Param("key"))
		if !ok {
			abort(c, http.StatusNotFound, errNotFound.Error())
			return
		}
		var d *detailJSON
		err := db.Transaction(func(tx *gorm.DB) error {
			var i Issue
			if err := tx.Clauses(forUpdate).Where("number = ?", n).First(&i).Error; err != nil {
				return err
			}
			if i.DeletedAt == nil {
				return badRequest("這張工單沒有被刪除")
			}
			if i.ParentID != nil {
				var p Issue
				if err := tx.Clauses(forShare).First(&p, *i.ParentID).Error; err != nil {
					return err
				}
				if p.DeletedAt != nil {
					return badRequest("父層 %s 也已刪除，請先救回父層", Key(p.Number))
				}
				// 刪除期間父層可能改過類型（已刪除的子項目不擋改類型，使用者決定），救回時才檢查
				if err := CheckParent(i.Type, &p.Type); err != nil {
					return badRequest("父層 %s 的類型已改變，無法救回：%s", Key(p.Number), err.Error())
				}
			}
			if err := tx.Model(&i).Updates(map[string]any{"deleted_at": nil, "updated_at": time.Now()}).Error; err != nil {
				return err
			}
			if err := tx.First(&i, i.ID).Error; err != nil {
				return err
			}
			var err error
			d, err = loadDetail(tx, &i)
			return err
		})
		if err != nil {
			respondErr(c, err, "救回工單失敗")
			return
		}
		c.JSON(http.StatusOK, d)
	}
}

// addLink 新增「本工單 <type> 對方」的關聯，回傳本工單完整資料。
func addLink(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Type      LinkType `json:"type"`
			TargetKey string   `json:"target_key"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		if !req.Type.Valid() {
			abort(c, http.StatusBadRequest, "關聯類型不合法")
			return
		}
		var d *detailJSON
		err := db.Transaction(func(tx *gorm.DB) error {
			src, err := findLocked(tx, c.Param("key"), forShare)
			if err != nil {
				return err
			}
			dst, err := findLocked(tx, req.TargetKey, forShare)
			if errors.Is(err, errNotFound) {
				return badRequest("關聯對象 %s 不存在", req.TargetKey)
			} else if err != nil {
				return err
			}
			if src.ID == dst.ID {
				return badRequest("不能關聯到自己")
			}
			realtime.SetKeys(c, Key(dst.Number))
			if err := tx.Create(&Link{SourceID: src.ID, TargetID: dst.ID, Type: req.Type}).Error; err != nil {
				var pgErr *pgconn.PgError
				if errors.As(err, &pgErr) && pgErr.Code == "23505" {
					return badRequest("已經有相同的關聯")
				}
				return err
			}
			d, err = loadDetail(tx, src)
			return err
		})
		if err != nil {
			respondErr(c, err, "新增關聯失敗")
			return
		}
		c.JSON(http.StatusCreated, d)
	}
}

// removeLink 刪除本工單的某條關聯（本工單是 source 或 target 都可以）。
// 對方已刪除的關聯在面板上看不到，也不能刪，救回對方後關聯還在。
func removeLink(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		linkID, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil {
			abort(c, http.StatusNotFound, "找不到這條關聯")
			return
		}
		err = db.Transaction(func(tx *gorm.DB) error {
			i, err := findLocked(tx, c.Param("key"), forShare)
			if err != nil {
				return err
			}
			var other int64
			tx.Raw(`SELECT CASE WHEN l.source_id = ? THEN t.number ELSE s.number END FROM issue_links l
JOIN issues s ON s.id = l.source_id JOIN issues t ON t.id = l.target_id WHERE l.id = ?`, i.ID, linkID).Scan(&other)
			if other > 0 {
				realtime.SetKeys(c, Key(other))
			}
			res := tx.Exec(`
DELETE FROM issue_links l USING issues s, issues t
WHERE l.id = ? AND (l.source_id = ? OR l.target_id = ?)
  AND s.id = l.source_id AND t.id = l.target_id
  AND s.deleted_at IS NULL AND t.deleted_at IS NULL`, linkID, i.ID, i.ID)
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				return errNotFound
			}
			return nil
		})
		if errors.Is(err, errNotFound) {
			abort(c, http.StatusNotFound, "找不到這條關聯")
			return
		}
		if err != nil {
			respondErr(c, err, "刪除關聯失敗")
			return
		}
		c.Status(http.StatusNoContent)
	}
}
