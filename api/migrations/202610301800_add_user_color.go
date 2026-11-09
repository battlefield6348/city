package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 每個人的顏色（S35）：城市裡指派給他的工單，屋頂用這個顏色；NULL＝沒選過，前端依帳號 id 從色盤輪流給一個
var addUserColor = &gormigrate.Migration{
	ID: "202610301800_add_user_color",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users ADD COLUMN color TEXT;`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users DROP COLUMN color;`).Error
	},
}
