package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// addUserTitanSlayer 城市裡砍倒過巨人（S197 獎勵）：true 之後角色多一個調查兵團（avatar "scout"）可以選。
var addUserTitanSlayer = &gormigrate.Migration{
	ID: "202611261900_add_user_titan_slayer",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users ADD COLUMN titan_slayer BOOLEAN NOT NULL DEFAULT false`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("ALTER TABLE users DROP COLUMN titan_slayer").Error },
}
