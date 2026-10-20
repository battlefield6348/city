package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 檢視者：只能看、不能改（開給團隊外的人，例如 PM；使用者決定）
var addViewerRole = &gormigrate.Migration{
	ID: "202610201000_add_viewer_role",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users DROP CONSTRAINT users_role_check,
	ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'member', 'viewer'));`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users DROP CONSTRAINT users_role_check,
	ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'member'));`).Error
	},
}
