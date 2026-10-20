package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 移除成員：只是從清單藏起來，單、留言、附件仍指向這個帳號、顯示得出名字（使用者決定）
var addUserDeletedAt = &gormigrate.Migration{
	ID: "202610201400_add_user_deleted_at",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users ADD COLUMN deleted_at TIMESTAMPTZ;`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users DROP COLUMN deleted_at;`).Error
	},
}
