package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var createCityGossip = &gormigrate.Migration{
	ID: "202611101200_create_city_gossip",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE city_gossips (
   id BIGSERIAL PRIMARY KEY,
   author_id BIGINT NOT NULL REFERENCES users(id),
   body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 300),
   created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  ); CREATE INDEX city_gossips_author_time ON city_gossips(author_id, created_at DESC)`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE city_gossips").Error },
}
