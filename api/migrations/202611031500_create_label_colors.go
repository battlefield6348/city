package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 標籤顏色（S59）：同名標籤全站同色；沒有這一列的標籤由前端依名稱自動配色。
// 標籤本身仍存在 issues.labels，這張表只記顏色，不是標籤字典。
var createLabelColors = &gormigrate.Migration{
	ID: "202611031500_create_label_colors",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
CREATE TABLE label_colors (
	name       TEXT PRIMARY KEY,
	color      TEXT NOT NULL,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`DROP TABLE label_colors;`).Error
	},
}
