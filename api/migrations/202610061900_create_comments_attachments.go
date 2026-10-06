package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var createCommentsAttachments = &gormigrate.Migration{
	ID: "202610061900_create_comments_attachments",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
-- 留言：Markdown；刪除是真的刪掉（使用者決定）
CREATE TABLE comments (
	id         BIGSERIAL PRIMARY KEY,
	issue_id   BIGINT NOT NULL REFERENCES issues(id),
	author_id  BIGINT REFERENCES users(id),
	body       TEXT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX comments_issue_id_idx ON comments (issue_id);

-- 附件：檔案存在 ATTACHMENTS_DIR/<storage_key>，DB 只存中繼資料
CREATE TABLE attachments (
	id           BIGSERIAL PRIMARY KEY,
	issue_id     BIGINT NOT NULL REFERENCES issues(id),
	uploader_id  BIGINT REFERENCES users(id),
	filename     TEXT NOT NULL,
	content_type TEXT NOT NULL,
	size         BIGINT NOT NULL,
	storage_key  TEXT NOT NULL UNIQUE,
	created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX attachments_issue_id_idx ON attachments (issue_id);
`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`DROP TABLE attachments; DROP TABLE comments;`).Error
	},
}
