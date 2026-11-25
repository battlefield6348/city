package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createCityRebuilds 大樓擺盪重蓋（S189）：每棟最後一次重蓋的每層錯開量（占地寬比例的 [dx, dz]），全城共用。
var createCityRebuilds = &gormigrate.Migration{
	ID: "202611251200_create_city_rebuilds",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE city_rebuilds (
   issue_number BIGINT PRIMARY KEY,
   offsets JSONB NOT NULL,
   builder_id BIGINT NOT NULL REFERENCES users(id),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE city_rebuilds").Error },
}
