package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createLabProgress 實驗室學習紀錄（S239）：每人每門課一列，看到最遠第幾步（從 0 算）、看完時間、練習答對的題目（課內編號 q0、c1:2）。
var createLabProgress = &gormigrate.Migration{
	ID: "202612081300_create_lab_progress",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE lab_progress (
   user_id BIGINT NOT NULL REFERENCES users(id),
   lesson TEXT NOT NULL CHECK (lesson ~ '^[a-z0-9-]{1,40}$'),
   max_step INT NOT NULL DEFAULT 0 CHECK (max_step BETWEEN 0 AND 499),
   done_at TIMESTAMPTZ,
   solved TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(solved) <= 500),
   first_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
   last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
   PRIMARY KEY (user_id, lesson)
  )`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE lab_progress").Error },
}
