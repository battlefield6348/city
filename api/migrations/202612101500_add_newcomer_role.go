package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// addNewcomerRole 新人角色與職類（S246）：新人結業前只能待在新人村；結業（角色改回 member）時記 graduated_at。
var addNewcomerRole = &gormigrate.Migration{
	ID: "202612101500_add_newcomer_role",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE users DROP CONSTRAINT users_role_check,
	ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'member', 'viewer', 'newcomer')),
	ADD COLUMN track TEXT CHECK (track IN ('frontend', 'backend', 'app', 'ops', 'uiux', 'ai')),
	ADD COLUMN graduated_at TIMESTAMPTZ`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`UPDATE users SET role = 'member' WHERE role = 'newcomer';
ALTER TABLE users DROP COLUMN track, DROP COLUMN graduated_at, DROP CONSTRAINT users_role_check,
	ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'member', 'viewer'))`).Error
	},
}
