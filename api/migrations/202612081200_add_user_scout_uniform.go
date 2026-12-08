package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// addUserScoutUniform 調查兵團制服開關（S235）：砍倒過巨人的人選任何角色都能套上調查兵團制服。
var addUserScoutUniform = &gormigrate.Migration{
	ID: "202612081200_add_user_scout_uniform",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users ADD COLUMN scout_uniform BOOLEAN NOT NULL DEFAULT false`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("ALTER TABLE users DROP COLUMN scout_uniform").Error },
}
