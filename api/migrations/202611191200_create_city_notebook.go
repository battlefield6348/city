package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createCityNotebook 住家餐桌上的筆記本留言（S171）：署名、全城共用；drawing 是滑鼠手寫的筆畫 JSON（沒畫是 NULL）。
var createCityNotebook = &gormigrate.Migration{
	ID: "202611191200_create_city_notebook",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE city_notebook (
   id BIGSERIAL PRIMARY KEY,
   author_id BIGINT NOT NULL REFERENCES users(id),
   body TEXT NOT NULL CHECK (char_length(body) <= 300),
   drawing TEXT CHECK (char_length(drawing) <= 40000),
   created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE city_notebook").Error },
}
