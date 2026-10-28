package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 子任務也能填點數，只剩大型工作不行（2026-10-28 使用者決定）；issues_check 是 Postgres 替原本那條 CHECK 取的名字
var allowSubtaskStoryPoints = &gormigrate.Migration{
	ID: "202610281700_allow_subtask_story_points",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE issues DROP CONSTRAINT issues_check;
ALTER TABLE issues ADD CONSTRAINT issues_story_points_type_check CHECK (story_points IS NULL OR type <> 'epic');`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`UPDATE issues SET story_points = NULL WHERE type = 'subtask';
ALTER TABLE issues DROP CONSTRAINT issues_story_points_type_check;
ALTER TABLE issues ADD CONSTRAINT issues_check CHECK (story_points IS NULL OR type IN ('story', 'task', 'bug', 'feature'));`).Error
	},
}
