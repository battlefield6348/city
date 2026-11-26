package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createBrawlRecords 公會地下城橫向闖關（S190）：每人一列最佳紀錄（段數、擊倒、最高連擊）。
var createBrawlRecords = &gormigrate.Migration{
	ID: "202611261200_create_brawl_records",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE brawl_records (
   user_id BIGINT PRIMARY KEY REFERENCES users(id),
   stage INT NOT NULL,
   kills INT NOT NULL,
   max_combo INT NOT NULL,
   updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE brawl_records").Error },
}
