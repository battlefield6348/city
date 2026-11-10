// Package stats 是管理員的統計頁（S120）：專案完成度與成員數字，給管理員追蹤進度。
// 只用現有資料（沒有狀態變更紀錄），限制寫在 CLAUDE.md 與頁面的「資料怎麼算」。
package stats

import (
	"fmt"
	"net/http"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/issue"
)

// Register 掛上統計 API；g 要先掛好登入與 RequireAdmin（只有管理員看得到）。
func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("", summary(db))
	g.GET("/members/:id", memberItems(db))
}

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// parseSprints 讀 ?sprints=1,2,3；空的代表全部。格式不對回 error。
func parseSprints(raw string) ([]int64, error) {
	var ids []int64
	for _, part := range strings.Split(raw, ",") {
		part = strings.TrimSpace(part)
		if part == "" {
			continue
		}
		id, err := strconv.ParseInt(part, 10, 64)
		if err != nil || id <= 0 {
			return nil, fmt.Errorf("sprints 格式不對")
		}
		ids = append(ids, id)
	}
	return ids, nil
}

// workCTE 是統計共用的 CTE：
//   - parents：Story 層級（Story／Task／Bug／Feature）未刪除的工單
//   - kids：掛在 parents 底下、未刪除的 Sub-task，Sprint 用父工單的
//   - items：工作項，規則同看板的 assigneeWork——有 Sub-task 的父工單算 Sub-task，沒有就算它自己
//   - sel：統計期間內的 Sprint（不含未開始；沒選就是全部）
//
// 回傳 SQL 與要跟在前面的參數（sel 的 Sprint id 清單）。
func workCTE(sprints []int64) (string, []any) {
	sel := `SELECT id FROM sprints WHERE state <> 'future'`
	var args []any
	if len(sprints) > 0 {
		sel += ` AND id IN ?`
		args = append(args, sprints)
	}
	return `WITH parents AS (
	SELECT id, number, summary, type, status, story_points, sprint_id, assignee_id, reporter_id, NULL::bigint AS parent_number
	FROM issues WHERE deleted_at IS NULL AND type IN ('story', 'task', 'bug', 'feature')
), kids AS (
	SELECT c.id, c.number, c.summary, c.type, c.status, c.story_points, p.sprint_id, c.assignee_id, c.reporter_id, p.number AS parent_number, c.parent_id
	FROM issues c JOIN parents p ON p.id = c.parent_id
	WHERE c.deleted_at IS NULL AND c.type = 'subtask'
), items AS (
	SELECT id, number, summary, type, status, story_points, sprint_id, assignee_id, parent_number FROM kids
	UNION ALL
	SELECT p.id, p.number, p.summary, p.type, p.status, p.story_points, p.sprint_id, p.assignee_id, p.parent_number FROM parents p
	WHERE NOT EXISTS (SELECT 1 FROM kids k WHERE k.parent_id = p.id)
), sel AS (` + sel + `)
`, args
}

type sprintRef struct {
	ID        int64       `json:"id"`
	Name      string      `json:"name"`
	State     string      `json:"state"`
	StartDate *issue.Date `json:"start_date"`
	EndDate   *issue.Date `json:"end_date"`
}

type epicRow struct {
	Number     int64   `json:"-"`
	Key        string  `json:"key" gorm:"-"`
	Summary    string  `json:"summary"`
	Status     string  `json:"status"`
	Total      int64   `json:"total"`
	Done       int64   `json:"done"`
	Points     float64 `json:"points"`
	DonePoints float64 `json:"done_points"`
}

type memberRow struct {
	ID              int64   `json:"id"`
	Name            string  `json:"name"`
	Role            string  `json:"role"`
	Active          bool    `json:"active"`
	Sprints         int64   `json:"sprints"`
	DoneCount       int64   `json:"done_count"`
	DonePoints      float64 `json:"done_points"`
	DoneUnestimated int64   `json:"done_unestimated"`
	OpenCount       int64   `json:"open_count"`
	OpenPoints      float64 `json:"open_points"`
	Reported        int64   `json:"reported" gorm:"-"`
}

func summary(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		ids, err := parseSprints(c.Query("sprints"))
		if err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}
		cte, args := workCTE(ids)
		fail := func() { abort(c, http.StatusInternalServerError, "讀取統計失敗") }

		var all []sprintRef
		if err := db.Raw(`SELECT id, name, state, start_date, end_date FROM sprints WHERE state <> 'future' ORDER BY start_date DESC NULLS LAST, id DESC`).Scan(&all).Error; err != nil {
			fail()
			return
		}

		var epics []epicRow
		if err := db.Raw(`SELECT e.number, e.summary, e.status,
	COUNT(p.id) AS total,
	COUNT(p.id) FILTER (WHERE p.status = 'done') AS done,
	COALESCE(SUM(p.story_points), 0) AS points,
	COALESCE(SUM(p.story_points) FILTER (WHERE p.status = 'done'), 0) AS done_points
FROM issues e
LEFT JOIN issues p ON p.parent_id = e.id AND p.deleted_at IS NULL AND p.type IN ('story', 'task', 'bug', 'feature')
WHERE e.deleted_at IS NULL AND e.type = 'epic'
GROUP BY e.id ORDER BY e.number`).Scan(&epics).Error; err != nil {
			fail()
			return
		}
		for i := range epics {
			epics[i].Key = issue.Key(epics[i].Number)
		}

		var members []memberRow
		if err := db.Raw(cte+`SELECT u.id, u.display_name AS name, u.role, u.active,
	COUNT(DISTINCT i.sprint_id) FILTER (WHERE i.sprint_id IN (SELECT id FROM sel)) AS sprints,
	COUNT(i.id) FILTER (WHERE i.status = 'done' AND i.sprint_id IN (SELECT id FROM sel)) AS done_count,
	COALESCE(SUM(i.story_points) FILTER (WHERE i.status = 'done' AND i.sprint_id IN (SELECT id FROM sel)), 0) AS done_points,
	COUNT(i.id) FILTER (WHERE i.status = 'done' AND i.sprint_id IN (SELECT id FROM sel) AND i.story_points IS NULL) AS done_unestimated,
	COUNT(i.id) FILTER (WHERE i.status <> 'done') AS open_count,
	COALESCE(SUM(i.story_points) FILTER (WHERE i.status <> 'done'), 0) AS open_points
FROM users u LEFT JOIN items i ON i.assignee_id = u.id
WHERE u.deleted_at IS NULL
GROUP BY u.id
HAVING u.role <> 'viewer' OR COUNT(i.id) > 0
ORDER BY u.display_name`, args...).Scan(&members).Error; err != nil {
			fail()
			return
		}

		// 開單：只算期間內 Sprint 的工單（Sub-task 跟著父工單的 Sprint）。
		// 留言數使用者決定不列（2026-11-10：留言多少不太能代表表現，而且舊工單排進來時之前的留言也會算進去）
		var counts []struct {
			UserID   int64
			Reported int64
		}
		if err := db.Raw(cte+`, scoped AS (
	SELECT reporter_id FROM parents WHERE sprint_id IN (SELECT id FROM sel)
	UNION ALL
	SELECT reporter_id FROM kids WHERE sprint_id IN (SELECT id FROM sel)
)
SELECT reporter_id AS user_id, COUNT(*) AS reported FROM scoped WHERE reporter_id IS NOT NULL GROUP BY reporter_id`, args...).Scan(&counts).Error; err != nil {
			fail()
			return
		}
		byUser := make(map[int64]int, len(members))
		for i, m := range members {
			byUser[m.ID] = i
		}
		for _, n := range counts {
			if i, ok := byUser[n.UserID]; ok {
				members[i].Reported = n.Reported
			}
		}

		c.JSON(http.StatusOK, gin.H{
			"sprint_options": all,
			"epics":          epics,
			"members":        members,
		})
	}
}

type memberItem struct {
	Number       int64    `json:"-"`
	Done         bool     `json:"-"`
	ParentNumber *int64   `json:"-"`
	Key          string   `json:"key" gorm:"-"`
	ParentKey    *string  `json:"parent_key" gorm:"-"`
	Summary      string   `json:"summary"`
	Type         string   `json:"type"`
	Status       string   `json:"status"`
	StoryPoints  *float64 `json:"story_points"`
	SprintName   *string  `json:"sprint_name"`
}

// memberItems 列出某位成員的工作項，給統計頁點數字看明細：done 是期間內完成的、open 是目前手上的。
func memberItems(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil || id <= 0 {
			abort(c, http.StatusBadRequest, "成員 id 不對")
			return
		}
		ids, err := parseSprints(c.Query("sprints"))
		if err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}
		cte, args := workCTE(ids)
		var rows []memberItem
		if err := db.Raw(cte+`SELECT i.number, i.parent_number, i.summary, i.type, i.status, i.story_points, s.name AS sprint_name,
	(i.status = 'done') AS done
FROM items i LEFT JOIN sprints s ON s.id = i.sprint_id
WHERE i.assignee_id = ? AND (i.status <> 'done' OR i.sprint_id IN (SELECT id FROM sel))
ORDER BY s.start_date DESC NULLS LAST, i.number DESC`, append(args, id)...).Scan(&rows).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取明細失敗")
			return
		}
		done, open := []memberItem{}, []memberItem{}
		for _, it := range rows {
			it.Key = issue.Key(it.Number)
			if it.ParentNumber != nil {
				k := issue.Key(*it.ParentNumber)
				it.ParentKey = &k
			}
			if it.Done {
				done = append(done, it)
			} else {
				open = append(open, it)
			}
		}
		c.JSON(http.StatusOK, gin.H{"done": done, "open": open})
	}
}
