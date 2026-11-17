package issue

import (
	"errors"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"iini-city/api/internal/realtime"
)

type DeploymentEnvironment struct {
	ID        int64     `json:"id"`
	EpicID    int64     `json:"-"`
	Name      string    `json:"name"`
	URL       string    `json:"url"`
	CreatedAt time.Time `json:"-"`
	UpdatedAt time.Time `json:"-"`
}
type IssueDeployment struct {
	IssueID       int64      `json:"-"`
	EnvironmentID int64      `json:"environment_id"`
	CreatedAt     *time.Time `json:"-"` // NULL＝S129 之前加上的，時間不明
}

// deployedAt 是環境 id → 加上時間；時間不明的不列。
type deployedAt map[int64]time.Time

func (m deployedAt) add(d IssueDeployment) {
	if d.CreatedAt != nil {
		m[d.EnvironmentID] = *d.CreatedAt
	}
}

type deploymentState struct {
	NotRequired    bool                    `json:"not_required"`
	EpicKey        *string                 `json:"epic_key"`
	Environments   []DeploymentEnvironment `json:"environments"`
	EnvironmentIDs []int64                 `json:"environment_ids"`
	DeployedAt     deployedAt              `json:"deployed_at"`
}
type deployedIssue struct {
	ParentID       int64      `json:"-"`
	NotRequired    bool       `json:"not_required" gorm:"column:deployment_not_required"`
	ID             int64      `json:"-"`
	Number         int64      `json:"-"`
	Key            string     `json:"key"`
	Summary        string     `json:"summary"`
	Type           Type       `json:"type"`
	Status         Status     `json:"status"`
	AssigneeID     *int64     `json:"assignee_id"`
	EnvironmentIDs []int64    `json:"environment_ids"`
	DeployedAt     deployedAt `json:"deployed_at" gorm:"-"`
}

// deployableStatuses：部署追蹤只看送審之後的工單（S155，使用者決定 To Do／Idea／In Progress 是雜訊）
var deployableStatuses = []string{"in_review", "done"}

func deployable(s Status) bool { return s == "in_review" || s == "done" }

func registerDeployments(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/deployment-tracking", allDeploymentTracking(db))
	g.GET("/:key/environments", environmentList(db))
	g.POST("/:key/environments", saveEnvironment(db, false))
	g.PATCH("/:key/environments/:environment", saveEnvironment(db, true))
	g.DELETE("/:key/environments/:environment", deleteEnvironment(db))
	g.GET("/:key/deployments", getDeployments(db))
	g.PUT("/:key/deployments", putDeployments(db))
	g.POST("/deployments/batch", batchDeployments(db))
	g.GET("/:key/deployment-tracking", deploymentTracking(db))
}

func deploymentEpic(tx *gorm.DB, i *Issue) (*Issue, error) {
	current := i
	for n := 0; n < 3; n++ {
		if current.Type == TypeEpic {
			return current, nil
		}
		if current.ParentID == nil {
			return nil, nil
		}
		var parent Issue
		err := tx.Clauses(forShare).Where("id = ? AND deleted_at IS NULL", *current.ParentID).First(&parent).Error
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		if err != nil {
			return nil, err
		}
		current = &parent
	}
	return nil, nil
}
func requireDeploymentEpic(tx *gorm.DB, key string, write bool) (*Issue, error) {
	lock := forShare
	if write {
		lock = forUpdate
	}
	epic, err := findLocked(tx, key, lock)
	if err != nil {
		return nil, err
	}
	if epic.Type != TypeEpic {
		return nil, badRequest("請先選擇 Epic（專案）")
	}
	return epic, nil
}
func readDeploymentState(tx *gorm.DB, i *Issue) (*deploymentState, error) {
	state := &deploymentState{NotRequired: i.DeploymentNotRequired, Environments: []DeploymentEnvironment{}, EnvironmentIDs: []int64{}, DeployedAt: deployedAt{}}
	epic, err := deploymentEpic(tx, i)
	if err != nil || epic == nil {
		return state, err
	}
	key := Key(epic.Number)
	state.EpicKey = &key
	if err := tx.Where("epic_id = ?", epic.ID).Order("id").Find(&state.Environments).Error; err != nil {
		return nil, err
	}
	var selected []IssueDeployment
	if err := tx.Table("issue_deployments d").Select("d.environment_id, d.created_at").Joins("JOIN deployment_environments e ON e.id = d.environment_id").Where("d.issue_id = ? AND e.epic_id = ?", i.ID, epic.ID).Order("d.environment_id").Scan(&selected).Error; err != nil {
		return nil, err
	}
	for _, d := range selected {
		state.EnvironmentIDs = append(state.EnvironmentIDs, d.EnvironmentID)
		state.DeployedAt.add(d)
	}
	return state, nil
}
func getDeployments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var state *deploymentState
		err := db.Transaction(func(tx *gorm.DB) error {
			i, err := findLocked(tx, c.Param("key"), forShare)
			if err != nil {
				return err
			}
			state, err = readDeploymentState(tx, i)
			return err
		})
		if err != nil {
			respondErr(c, err, "讀取部署環境失敗")
			return
		}
		c.JSON(http.StatusOK, state)
	}
}
func putDeployments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			IDs         *[]int64 `json:"environment_ids"`
			NotRequired bool     `json:"not_required"`
		}
		if c.ShouldBindJSON(&req) != nil || req.IDs == nil || len(*req.IDs) > 100 {
			abort(c, 400, "請提供部署環境清單（最多 100 個）")
			return
		}
		var state *deploymentState
		err := db.Transaction(func(tx *gorm.DB) error {
			i, err := findLocked(tx, c.Param("key"), forUpdate)
			if err != nil {
				return err
			}
			if !i.Type.StoryLevel() || !deployable(i.Status) {
				return badRequest("只有 In Review 或 Done 的 Story、Task、Bug、Feature 可以選擇部署環境（Sub-task 不另外選擇）")
			}
			epic, err := deploymentEpic(tx, i)
			if err != nil {
				return err
			}
			if epic == nil {
				return badRequest("請先將工單歸到 Epic（專案）")
			}
			if req.NotRequired && len(*req.IDs) > 0 {
				return badRequest("不需部署不能同時選擇部署環境")
			}
			unique := map[int64]bool{}
			ids := []int64{}
			for _, id := range *req.IDs {
				if id <= 0 {
					return badRequest("部署環境不合法")
				}
				if !unique[id] {
					unique[id] = true
					ids = append(ids, id)
				}
			}
			sort.Slice(ids, func(a, b int) bool { return ids[a] < ids[b] })
			if len(ids) > 0 {
				var envs []DeploymentEnvironment
				if err := tx.Clauses(forShare).Where("epic_id = ? AND id IN ?", epic.ID, ids).Find(&envs).Error; err != nil {
					return err
				}
				if len(envs) != len(ids) {
					return badRequest("部署環境必須屬於這張工單的專案")
				}
			}
			// 只刪拿掉的、只補新勾的，原本就勾著的保留加上時間
			remove := tx.Where("issue_id = ?", i.ID)
			if len(ids) > 0 {
				remove = remove.Where("environment_id NOT IN ?", ids)
			}
			if err := remove.Delete(&IssueDeployment{}).Error; err != nil {
				return err
			}
			for _, id := range ids {
				if err := tx.Exec("INSERT INTO issue_deployments (issue_id, environment_id) VALUES (?, ?) ON CONFLICT DO NOTHING", i.ID, id).Error; err != nil {
					return err
				}
			}
			if err := tx.Model(i).Updates(map[string]any{"updated_at": time.Now(), "deployment_not_required": req.NotRequired}).Error; err != nil {
				return err
			}
			realtime.SetKeys(c, Key(i.Number), Key(epic.Number))
			i.DeploymentNotRequired = req.NotRequired
			state, err = readDeploymentState(tx, i)
			return err
		})
		if err != nil {
			respondErr(c, err, "儲存部署紀錄失敗")
			return
		}
		c.JSON(200, state)
	}
}
func environmentList(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		envs := []DeploymentEnvironment{}
		err := db.Transaction(func(tx *gorm.DB) error {
			epic, err := requireDeploymentEpic(tx, c.Param("key"), false)
			if err != nil {
				return err
			}
			return tx.Where("epic_id = ?", epic.ID).Order("id").Find(&envs).Error
		})
		if err != nil {
			respondErr(c, err, "讀取部署環境失敗")
			return
		}
		c.JSON(200, envs)
	}
}
func normalizeEnvironment(name, address string) (string, string, error) {
	name = strings.TrimSpace(name)
	address = strings.TrimSpace(address)
	if len([]rune(name)) == 0 || len([]rune(name)) > 80 {
		return "", "", badRequest("環境名稱請填 1～80 個字")
	}
	if address != "" {
		if !strings.Contains(address, "://") {
			address = "https://" + address
		}
		parsed, err := url.Parse(address)
		if err != nil || parsed.Hostname() == "" || (parsed.Scheme != "https" && parsed.Scheme != "http") || parsed.User != nil || len(address) > 2048 {
			return "", "", badRequest("網址請使用 http 或 https，且不可包含帳號密碼")
		}
	}
	return name, address, nil
}
func saveEnvironment(db *gorm.DB, editing bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Name *string `json:"name"`
			URL  *string `json:"url"`
		}
		if c.ShouldBindJSON(&req) != nil {
			abort(c, 400, "格式錯誤")
			return
		}
		var result DeploymentEnvironment
		err := db.Transaction(func(tx *gorm.DB) error {
			epic, err := requireDeploymentEpic(tx, c.Param("key"), true)
			if err != nil {
				return err
			}
			if editing {
				id, err := strconv.ParseInt(c.Param("environment"), 10, 64)
				if err != nil || id <= 0 {
					return errNotFound
				}
				if err := tx.Where("id = ? AND epic_id = ?", id, epic.ID).First(&result).Error; err != nil {
					return err
				}
			}
			name, address := result.Name, result.URL
			if req.Name != nil {
				name = *req.Name
			}
			if req.URL != nil {
				address = *req.URL
			}
			name, address, err = normalizeEnvironment(name, address)
			if err != nil {
				return err
			}
			if editing {
				if err := tx.Model(&result).Updates(map[string]any{"name": name, "url": address, "updated_at": time.Now()}).Error; err != nil {
					return err
				}
				result.Name, result.URL = name, address
			} else {
				var count int64
				if err := tx.Model(&DeploymentEnvironment{}).Where("epic_id = ?", epic.ID).Count(&count).Error; err != nil {
					return err
				}
				if count >= 100 {
					return badRequest("每個專案最多 100 個部署環境")
				}
				result = DeploymentEnvironment{EpicID: epic.ID, Name: name, URL: address}
				if err := tx.Create(&result).Error; err != nil {
					return err
				}
			}
			realtime.SetKeys(c, Key(epic.Number))
			return nil
		})
		var pgerr *pgconn.PgError
		if errors.As(err, &pgerr) && pgerr.Code == "23505" {
			err = badRequest("這個專案已有同名部署環境")
		}
		if err != nil {
			respondErr(c, err, "儲存部署環境失敗")
			return
		}
		code := 201
		if editing {
			code = 200
		}
		c.JSON(code, result)
	}
}
func deleteEnvironment(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		err := db.Transaction(func(tx *gorm.DB) error {
			epic, err := requireDeploymentEpic(tx, c.Param("key"), true)
			if err != nil {
				return err
			}
			id, err := strconv.ParseInt(c.Param("environment"), 10, 64)
			if err != nil || id <= 0 {
				return errNotFound
			}
			var env DeploymentEnvironment
			if err := tx.Clauses(forUpdate).Where("id = ? AND epic_id = ?", id, epic.ID).First(&env).Error; err != nil {
				return err
			}
			var used int64
			if err := tx.Model(&IssueDeployment{}).Where("environment_id = ?", id).Count(&used).Error; err != nil {
				return err
			}
			if used > 0 {
				return badRequest("這個環境已有部署紀錄，請保留或修改名稱")
			}
			if err := tx.Delete(&env).Error; err != nil {
				return err
			}
			realtime.SetKeys(c, Key(epic.Number))
			return nil
		})
		if err != nil {
			respondErr(c, err, "刪除部署環境失敗")
			return
		}
		c.Status(204)
	}
}
func deploymentTracking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		items := []deployedIssue{}
		envs := []DeploymentEnvironment{}
		err := db.Transaction(func(tx *gorm.DB) error {
			epic, err := requireDeploymentEpic(tx, c.Param("key"), false)
			if err != nil {
				return err
			}
			if err := tx.Where("epic_id = ?", epic.ID).Order("id").Find(&envs).Error; err != nil {
				return err
			}
			if err := tx.Table("issues i").Select("i.id, i.number, i.summary, i.type, i.status, i.assignee_id, i.deployment_not_required").Where("i.deleted_at IS NULL AND i.parent_id = ? AND i.type IN ? AND i.status IN ?", epic.ID, []string{"story", "task", "bug", "feature"}, deployableStatuses).Order("i.number").Scan(&items).Error; err != nil {
				return err
			}
			ids := []int64{}
			positions := map[int64]int{}
			for n := range items {
				items[n].Key = Key(items[n].Number)
				items[n].EnvironmentIDs = []int64{}
				items[n].DeployedAt = deployedAt{}
				ids = append(ids, items[n].ID)
				positions[items[n].ID] = n
			}
			if len(ids) > 0 {
				var selected []IssueDeployment
				if err := tx.Table("issue_deployments d").Select("d.issue_id, d.environment_id, d.created_at").Joins("JOIN deployment_environments e ON e.id = d.environment_id").Where("d.issue_id IN ? AND e.epic_id = ?", ids, epic.ID).Order("d.environment_id").Scan(&selected).Error; err != nil {
					return err
				}
				for _, selection := range selected {
					pos := positions[selection.IssueID]
					items[pos].EnvironmentIDs = append(items[pos].EnvironmentIDs, selection.EnvironmentID)
					items[pos].DeployedAt.add(selection)
				}
			}
			return nil
		})
		if err != nil {
			respondErr(c, err, "讀取部署追蹤失敗")
			return
		}
		c.JSON(200, gin.H{"environments": envs, "issues": items})
	}
}

// Project changes must not carry selections from the previous project.
func pruneDeploymentSelections(tx *gorm.DB, id int64) error {
	return tx.Exec(`DELETE FROM issue_deployments d USING deployment_environments e
 WHERE d.environment_id = e.id AND d.issue_id IN (SELECT id FROM issues WHERE id = ? OR parent_id = ?)
 AND e.epic_id IS DISTINCT FROM (
  SELECT CASE WHEN p.type = 'epic' THEN p.id WHEN i.type = 'subtask' AND gp.type = 'epic' THEN gp.id END
  FROM issues i LEFT JOIN issues p ON p.id = i.parent_id LEFT JOIN issues gp ON gp.id = p.parent_id WHERE i.id = d.issue_id
 )`, id, id).Error
}

// allDeploymentTracking reads all project sections in a bounded number of queries.
func allDeploymentTracking(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		type projectRow struct {
			ID      int64
			Number  int64
			Summary string
		}
		type group struct {
			Key          string                  `json:"key"`
			Summary      string                  `json:"summary"`
			Environments []DeploymentEnvironment `json:"environments"`
			Issues       []deployedIssue         `json:"issues"`
		}
		groups := []group{}
		err := db.Transaction(func(tx *gorm.DB) error {
			var projects []projectRow
			if err := tx.Table("issues").Select("id, number, summary").Where("type = 'epic' AND deleted_at IS NULL").Order("summary, number").Scan(&projects).Error; err != nil {
				return err
			}
			positions := map[int64]int{}
			for _, p := range projects {
				positions[p.ID] = len(groups)
				groups = append(groups, group{Key: Key(p.Number), Summary: p.Summary, Environments: []DeploymentEnvironment{}, Issues: []deployedIssue{}})
			}
			var envs []DeploymentEnvironment
			if err := tx.Table("deployment_environments e").Select("e.*").Joins("JOIN issues p ON p.id = e.epic_id AND p.deleted_at IS NULL AND p.type = 'epic'").Order("e.id").Scan(&envs).Error; err != nil {
				return err
			}
			for _, env := range envs {
				if n, ok := positions[env.EpicID]; ok {
					groups[n].Environments = append(groups[n].Environments, env)
				}
			}
			var items []deployedIssue
			if err := tx.Table("issues i").Select("i.id, i.number, i.summary, i.type, i.status, i.assignee_id, i.deployment_not_required, i.parent_id").Joins("JOIN issues p ON p.id = i.parent_id AND p.type = 'epic' AND p.deleted_at IS NULL").Where("i.deleted_at IS NULL AND i.type IN ? AND i.status IN ?", []string{"story", "task", "bug", "feature"}, deployableStatuses).Order("i.number").Scan(&items).Error; err != nil {
				return err
			}
			var selections []IssueDeployment
			if err := tx.Table("issue_deployments d").Select("d.issue_id, d.environment_id, d.created_at").Joins("JOIN issues i ON i.id = d.issue_id").Joins("JOIN deployment_environments e ON e.id = d.environment_id AND e.epic_id = i.parent_id").Where("i.deleted_at IS NULL AND i.status IN ?", deployableStatuses).Order("d.environment_id").Scan(&selections).Error; err != nil {
				return err
			}
			byIssue := map[int64][]int64{}
			times := map[int64]deployedAt{}
			for _, s := range selections {
				byIssue[s.IssueID] = append(byIssue[s.IssueID], s.EnvironmentID)
				if times[s.IssueID] == nil {
					times[s.IssueID] = deployedAt{}
				}
				times[s.IssueID].add(s)
			}
			for _, row := range items {
				if n, ok := positions[row.ParentID]; ok {
					row.Key = Key(row.Number)
					row.EnvironmentIDs = []int64{}
					if ids := byIssue[row.ID]; ids != nil {
						row.EnvironmentIDs = ids
					}
					row.DeployedAt = deployedAt{}
					if t := times[row.ID]; t != nil {
						row.DeployedAt = t
					}
					groups[n].Issues = append(groups[n].Issues, row)
				}
			}
			return nil
		})
		if err != nil {
			respondErr(c, err, "讀取專案部署總覽失敗")
			return
		}
		c.JSON(200, groups)
	}
}

// batchDeployments 一次改同一個專案多張父工單（S155 起限 In Review、Done）的部署環境（S121）：
// add 加上、remove 拿掉（其他已選的保留）；not_required true 改成不需部署並清掉環境，false 只取消不需部署。
func batchDeployments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Keys        []string `json:"keys"`
			Add         []int64  `json:"add"`
			Remove      []int64  `json:"remove"`
			NotRequired *bool    `json:"not_required"`
		}
		if c.ShouldBindJSON(&req) != nil || len(req.Keys) == 0 || len(req.Keys) > 200 || len(req.Add) > 100 || len(req.Remove) > 100 {
			abort(c, 400, "請提供 1～200 張工單與要加上或移除的部署環境")
			return
		}
		if len(req.Add) == 0 && len(req.Remove) == 0 && req.NotRequired == nil {
			abort(c, 400, "請選擇要加上、移除的部署環境，或設為不需部署")
			return
		}
		if req.NotRequired != nil && *req.NotRequired && len(req.Add) > 0 {
			abort(c, 400, "不需部署不能同時加上部署環境")
			return
		}
		removing := map[int64]bool{}
		for _, id := range req.Remove {
			removing[id] = true
		}
		for _, id := range append(append([]int64{}, req.Add...), req.Remove...) {
			if id <= 0 {
				abort(c, 400, "部署環境不合法")
				return
			}
		}
		for _, id := range req.Add {
			if removing[id] {
				abort(c, 400, "同一個環境不能同時加上又移除")
				return
			}
		}
		type result struct {
			Key            string     `json:"key"`
			NotRequired    bool       `json:"not_required"`
			EnvironmentIDs []int64    `json:"environment_ids"`
			DeployedAt     deployedAt `json:"deployed_at"`
		}
		results := []result{}
		err := db.Transaction(func(tx *gorm.DB) error {
			// 依單號由小到大逐張鎖（回應也是這個順序），兩個批次同時進來時鎖的順序一致；同一張單（大小寫不同）只處理一次
			keys := append([]string{}, req.Keys...)
			sort.SliceStable(keys, func(x, y int) bool {
				nx, okx := parseKey(keys[x])
				ny, oky := parseKey(keys[y])
				return okx && (!oky || nx < ny)
			})
			seen := map[int64]bool{}
			var epic *Issue
			issues := []*Issue{}
			for _, key := range keys {
				i, err := findLocked(tx, key, forUpdate)
				if err != nil {
					return err
				}
				if seen[i.ID] {
					continue
				}
				seen[i.ID] = true
				if !i.Type.StoryLevel() || !deployable(i.Status) {
					return badRequest("%s 不是 In Review 或 Done 的 Story、Task、Bug、Feature", key)
				}
				e, err := deploymentEpic(tx, i)
				if err != nil {
					return err
				}
				if e == nil {
					return badRequest("%s 還沒有歸到 Epic（專案）", key)
				}
				if epic != nil && e.ID != epic.ID {
					return badRequest("批次修改只能選同一個專案的工單")
				}
				epic = e
				issues = append(issues, i)
			}
			// 加上與移除的環境都要屬於這個專案
			ids := map[int64]bool{}
			for _, id := range append(append([]int64{}, req.Add...), req.Remove...) {
				ids[id] = true
			}
			if len(ids) > 0 {
				list := make([]int64, 0, len(ids))
				for id := range ids {
					list = append(list, id)
				}
				var envs []DeploymentEnvironment
				if err := tx.Clauses(forShare).Where("epic_id = ? AND id IN ?", epic.ID, list).Find(&envs).Error; err != nil {
					return err
				}
				if len(envs) != len(list) {
					return badRequest("部署環境必須屬於這個專案")
				}
			}
			changed := []string{Key(epic.Number)}
			for _, i := range issues {
				notRequired := i.DeploymentNotRequired
				if req.NotRequired != nil {
					notRequired = *req.NotRequired
				}
				if len(req.Add) > 0 {
					notRequired = false
				}
				if notRequired {
					if err := tx.Where("issue_id = ?", i.ID).Delete(&IssueDeployment{}).Error; err != nil {
						return err
					}
				} else {
					if len(req.Remove) > 0 {
						if err := tx.Where("issue_id = ? AND environment_id IN ?", i.ID, req.Remove).Delete(&IssueDeployment{}).Error; err != nil {
							return err
						}
					}
					for _, id := range req.Add {
						if err := tx.Exec("INSERT INTO issue_deployments (issue_id, environment_id) VALUES (?, ?) ON CONFLICT DO NOTHING", i.ID, id).Error; err != nil {
							return err
						}
					}
				}
				if err := tx.Model(i).Updates(map[string]any{"updated_at": time.Now(), "deployment_not_required": notRequired}).Error; err != nil {
					return err
				}
				i.DeploymentNotRequired = notRequired
				state, err := readDeploymentState(tx, i)
				if err != nil {
					return err
				}
				changed = append(changed, Key(i.Number))
				results = append(results, result{Key: Key(i.Number), NotRequired: notRequired, EnvironmentIDs: state.EnvironmentIDs, DeployedAt: state.DeployedAt})
			}
			realtime.SetKeys(c, changed...)
			return nil
		})
		if err != nil {
			respondErr(c, err, "批次修改部署環境失敗")
			return
		}
		c.JSON(200, results)
	}
}
