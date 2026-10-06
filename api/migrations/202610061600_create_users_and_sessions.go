package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var createUsersAndSessions = &gormigrate.Migration{
	ID: "202610061600_create_users_and_sessions",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
CREATE TABLE users (
	id            BIGSERIAL PRIMARY KEY,
	username      TEXT NOT NULL UNIQUE,
	display_name  TEXT NOT NULL,
	email         TEXT,
	-- Jira 匯入的停用帳號沒有密碼，由 admin 啟用時設定
	password_hash TEXT,
	role          TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
	active        BOOLEAN NOT NULL DEFAULT TRUE,
	created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
	updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 登入 session：只存 token 的 SHA-256，原文只交給用戶端
CREATE TABLE sessions (
	id         BIGSERIAL PRIMARY KEY,
	token_hash TEXT NOT NULL UNIQUE,
	user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	expires_at TIMESTAMPTZ NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`DROP TABLE sessions; DROP TABLE users;`).Error
	},
}
