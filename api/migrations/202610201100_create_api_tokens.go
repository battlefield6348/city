package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// API token：給成員自己的 AI 或服務呼叫 API 用；跟 sessions 一樣只存 SHA-256，原文只在建立時回一次
var createAPITokens = &gormigrate.Migration{
	ID: "202610201100_create_api_tokens",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE api_tokens (
	id           BIGSERIAL PRIMARY KEY,
	user_id      BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	name         TEXT NOT NULL,
	token_hash   TEXT NOT NULL UNIQUE,
	-- 原文開頭幾碼，清單上給人認是哪一把
	prefix       TEXT NOT NULL,
	read_only    BOOLEAN NOT NULL,
	-- NULL 代表不過期
	expires_at   TIMESTAMPTZ,
	last_used_at TIMESTAMPTZ,
	created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX api_tokens_user_id_idx ON api_tokens (user_id);`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`DROP TABLE api_tokens;`).Error
	},
}
