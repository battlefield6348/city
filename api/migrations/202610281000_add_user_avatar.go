package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 城市行走的角色（S24）：NULL＝沒選過，前端依帳號 id 輪流給一個
var addUserAvatar = &gormigrate.Migration{
	ID: "202610281000_add_user_avatar",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users ADD COLUMN avatar TEXT;`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users DROP COLUMN avatar;`).Error
	},
}
