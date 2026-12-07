package issue

import (
	"sort"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/realtime"
)

type deploymentBatch struct {
	Keys        []string `json:"keys"`
	Add         []int64  `json:"add"`
	Remove      []int64  `json:"remove"`
	NotRequired *bool    `json:"not_required"`
}

type deploymentBatchResult struct {
	Key            string     `json:"key"`
	NotRequired    bool       `json:"not_required"`
	EnvironmentIDs []int64    `json:"environment_ids"`
	DeployedAt     deployedAt `json:"deployed_at"`
}

func (req deploymentBatch) validate() error {
	if len(req.Keys) == 0 || len(req.Keys) > 200 || len(req.Add) > 100 || len(req.Remove) > 100 {
		return badRequest("請提供 1～200 張工單與要加上或移除的部署環境")
	}
	if len(req.Add) == 0 && len(req.Remove) == 0 && req.NotRequired == nil {
		return badRequest("請選擇要加上、移除的部署環境，或設為不需部署")
	}
	if req.NotRequired != nil && *req.NotRequired && len(req.Add) > 0 {
		return badRequest("不需部署不能同時加上部署環境")
	}
	removing := map[int64]bool{}
	for _, id := range req.Remove {
		removing[id] = true
	}
	for _, id := range append(append([]int64{}, req.Add...), req.Remove...) {
		if id <= 0 {
			return badRequest("部署環境不合法")
		}
	}
	for _, id := range req.Add {
		if removing[id] {
			return badRequest("同一個環境不能同時加上又移除")
		}
	}
	return nil
}

// batchDeployments 一次改同一個專案多張父工單（S155 起限 In Review、Done）的部署環境（S121）：
// add 加上、remove 拿掉（其他已選的保留）；not_required true 改成不需部署並清掉環境，false 只取消不需部署。
func batchDeployments(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req deploymentBatch
		if c.ShouldBindJSON(&req) != nil {
			abort(c, 400, "請提供 1～200 張工單與要加上或移除的部署環境")
			return
		}
		rows, affected, err := changeDeploymentBatch(db, req)
		if err != nil {
			respondErr(c, err, "批次修改部署環境失敗")
			return
		}
		realtime.SetKeys(c, affected...)
		c.JSON(200, rows)
	}
}

func changeDeploymentBatch(db *gorm.DB, req deploymentBatch) ([]deploymentBatchResult, []string, error) {
	if err := req.validate(); err != nil {
		return nil, nil, err
	}
	results := make([]deploymentBatchResult, 0, len(req.Keys))
	var affectedKeys []string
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
			if err := writeBatchDeployment(tx, i, req, notRequired); err != nil {
				return err
			}
			i.DeploymentNotRequired = notRequired
			state, err := readDeploymentState(tx, i)
			if err != nil {
				return err
			}
			changed = append(changed, Key(i.Number))
			results = append(results, deploymentBatchResult{Key: Key(i.Number), NotRequired: notRequired, EnvironmentIDs: state.EnvironmentIDs, DeployedAt: state.DeployedAt})
		}
		affectedKeys = changed
		return nil
	})
	if err != nil {
		return nil, nil, err
	}
	return results, affectedKeys, nil
}
