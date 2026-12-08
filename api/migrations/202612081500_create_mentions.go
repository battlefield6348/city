package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createMentions 工單標記（S240）：誰在哪張單的描述（comment_id NULL）或哪則留言標記了誰；留言刪掉標記跟著消失。
var createMentions = &gormigrate.Migration{
	ID: "202612081500_create_mentions",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE mentions (
   id BIGSERIAL PRIMARY KEY,
   user_id BIGINT NOT NULL REFERENCES users(id),
   issue_id BIGINT NOT NULL REFERENCES issues(id),
   comment_id BIGINT REFERENCES comments(id) ON DELETE CASCADE,
   author_id BIGINT REFERENCES users(id),
   created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
   read_at TIMESTAMPTZ
  );
  CREATE INDEX mentions_user_created ON mentions (user_id, created_at DESC)`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE mentions").Error },
}
