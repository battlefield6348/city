package issue

import (
	"time"

	"gorm.io/gorm"
)

func writeBatchDeployment(tx *gorm.DB, i *Issue, req deploymentBatch, notRequired bool) error {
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
	return nil
}
