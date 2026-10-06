package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var createSprints = &gormigrate.Migration{
	ID: "202610061800_create_sprints",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
CREATE TABLE sprints (
	id           BIGSERIAL PRIMARY KEY,
	name         TEXT NOT NULL,
	goal         TEXT NOT NULL DEFAULT '',
	state        TEXT NOT NULL DEFAULT 'future' CHECK (state IN ('future', 'active', 'closed')),
	start_date   DATE,
	end_date     DATE,
	completed_at TIMESTAMPTZ,
	created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
	updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- 同時只能有一個進行中的 Sprint
CREATE UNIQUE INDEX sprints_one_active_idx ON sprints ((true)) WHERE state = 'active';

-- 只有 Story / Task / Bug / Feature 會有 sprint_id（由 API 檢查）
ALTER TABLE issues ADD COLUMN sprint_id BIGINT REFERENCES sprints(id);
CREATE INDEX issues_sprint_id_idx ON issues (sprint_id);
`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE issues DROP COLUMN sprint_id; DROP TABLE sprints;`).Error
	},
}
