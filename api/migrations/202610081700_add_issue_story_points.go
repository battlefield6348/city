package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 點數：0～999、最多一位小數，NULL 代表還沒估；只有 Story / Task / Bug / Feature 能填（使用者決定）
var addIssueStoryPoints = &gormigrate.Migration{
	ID: "202610081700_add_issue_story_points",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE issues ADD COLUMN story_points NUMERIC(4,1)
	CHECK (story_points >= 0 AND story_points <= 999)
	CHECK (story_points IS NULL OR type IN ('story', 'task', 'bug', 'feature'));`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE issues DROP COLUMN story_points;`).Error
	},
}
