package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createTeams 團隊（S225）：照人分，每隊一座城市；theme 是城市主題（default、cyberpunk）。
// users.team_id 一人一隊，刪隊伍時成員回到沒有團隊（預設城市）。
var createTeams = &gormigrate.Migration{
	ID: "202612021200_create_teams",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
CREATE TABLE teams (
	id BIGSERIAL PRIMARY KEY,
	name TEXT NOT NULL UNIQUE,
	theme TEXT NOT NULL DEFAULT 'default',
	created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE users ADD COLUMN team_id BIGINT REFERENCES teams(id) ON DELETE SET NULL;`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec("ALTER TABLE users DROP COLUMN team_id; DROP TABLE teams").Error
	},
}
