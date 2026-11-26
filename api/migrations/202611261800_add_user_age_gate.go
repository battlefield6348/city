package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// addUserAgeGate 城市夜店門口的年齡確認彩蛋（S195）：adult／minor，NULL＝尚未確認。只是遊戲裡的彩蛋，不是真的年齡驗證。
var addUserAgeGate = &gormigrate.Migration{
	ID: "202611261800_add_user_age_gate",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users ADD COLUMN age_gate TEXT CHECK (age_gate IN ('adult', 'minor'))`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("ALTER TABLE users DROP COLUMN age_gate").Error },
}
