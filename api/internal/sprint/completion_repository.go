package sprint

import (
	"time"

	"gorm.io/gorm"
)

func closeSprintAndMoveIssues(tx *gorm.DB, s *Sprint, moveTo *int64) (int64, error) {
	res := tx.Exec(`UPDATE issues SET sprint_id = ?, updated_at = now()
WHERE sprint_id = ? AND status <> 'done' AND deleted_at IS NULL`, moveTo, s.ID)
	if res.Error != nil {
		return 0, res.Error
	}
	now := time.Now()
	if err := tx.Model(s).Updates(map[string]any{"state": StateClosed, "completed_at": now, "updated_at": now}).Error; err != nil {
		return 0, err
	}
	return res.RowsAffected, tx.First(s, s.ID).Error
}
