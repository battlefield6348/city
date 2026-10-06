package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var createIssues = &gormigrate.Migration{
	ID: "202610061700_create_issues",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
-- 單號 IINI-<number>；Jira 匯入時直接指定 number，匯入後要 setval 到最大值
CREATE SEQUENCE issue_number_seq;

CREATE TABLE issues (
	id          BIGSERIAL PRIMARY KEY,
	number      BIGINT NOT NULL UNIQUE DEFAULT nextval('issue_number_seq'),
	type        TEXT NOT NULL CHECK (type IN ('epic', 'story', 'task', 'bug', 'feature', 'subtask')),
	status      TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'idea', 'in_progress', 'in_review', 'done')),
	priority    TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('highest', 'high', 'medium', 'low', 'lowest')),
	summary     TEXT NOT NULL,
	-- Markdown
	description TEXT NOT NULL DEFAULT '',
	parent_id   BIGINT REFERENCES issues(id),
	assignee_id BIGINT REFERENCES users(id),
	reporter_id BIGINT REFERENCES users(id),
	labels      JSONB NOT NULL DEFAULT '[]',
	due_date    DATE,
	created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
	updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
	-- 軟刪除：只有 admin 能刪、能救回
	deleted_at  TIMESTAMPTZ
);
ALTER SEQUENCE issue_number_seq OWNED BY issues.number;
CREATE INDEX issues_parent_id_idx ON issues (parent_id);
CREATE INDEX issues_assignee_id_idx ON issues (assignee_id);

-- 關聯方向：source <type> target，例如 A blocks B
CREATE TABLE issue_links (
	id         BIGSERIAL PRIMARY KEY,
	source_id  BIGINT NOT NULL REFERENCES issues(id),
	target_id  BIGINT NOT NULL REFERENCES issues(id),
	type       TEXT NOT NULL CHECK (type IN ('blocks', 'clones', 'duplicates', 'relates')),
	created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
	UNIQUE (source_id, target_id, type),
	CHECK (source_id <> target_id)
);
CREATE INDEX issue_links_target_id_idx ON issue_links (target_id);
`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`DROP TABLE issue_links; DROP TABLE issues;`).Error
	},
}
