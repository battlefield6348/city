package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 八卦必須匿名：資料庫不留作者，也不留精確時間（時間可對上存取紀錄反查發文者）。
// 既有留言的作者與時間一併清掉，無法復原。
var dropCityGossipAuthor = &gormigrate.Migration{
	ID: "202611111200_drop_city_gossip_author",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`DROP INDEX IF EXISTS city_gossips_author_time;
  ALTER TABLE city_gossips DROP COLUMN author_id, DROP COLUMN created_at`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE city_gossips
   ADD COLUMN author_id BIGINT REFERENCES users(id),
   ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT now()`).Error
	},
}
