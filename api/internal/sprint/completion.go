package sprint

import (
	"errors"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

func completeSprint(db *gorm.DB, id string, moveTo *int64) (*Sprint, int64, error) {
	var (
		s     *Sprint
		moved int64
	)
	err := db.Transaction(func(tx *gorm.DB) error {
		var err error
		if s, err = lockSprint(tx, id); err != nil {
			return err
		}
		if s.State != StateActive {
			return badRequest("只有進行中的 Sprint 能結束")
		}
		if moveTo != nil {
			var target Sprint
			// 目標只需要「存在、狀態不變」，用 SHARE；用 UPDATE 會和「同時把單排進目標」死鎖（實測過）
			if err := tx.Clauses(clause.Locking{Strength: "SHARE"}).First(&target, *moveTo).Error; errors.Is(err, gorm.ErrRecordNotFound) {
				return badRequest("要移入的 Sprint 不存在")
			} else if err != nil {
				return err
			}
			if target.State != StateFuture {
				return badRequest("未完成的工單只能移到未開始的 Sprint")
			}
		}
		moved, err = closeSprintAndMoveIssues(tx, s, moveTo)
		return err
	})
	if err != nil {
		return nil, 0, err
	}
	return s, moved, nil
}
