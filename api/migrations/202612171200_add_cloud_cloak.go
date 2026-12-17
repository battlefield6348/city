package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var addCloudCloak = &gormigrate.Migration{
	ID: "202612171200_add_cloud_cloak",
	Migrate: func(tx *gorm.DB) error {
		if err := tx.Exec("ALTER TABLE users ADD COLUMN repulse_cast BOOLEAN NOT NULL DEFAULT false").Error; err != nil {
			return err
		}
		return tx.Exec("ALTER TABLE users ADD COLUMN cloud_cloak BOOLEAN NOT NULL DEFAULT false").Error
	},
	Rollback: func(tx *gorm.DB) error {
		if err := tx.Exec("ALTER TABLE users DROP COLUMN cloud_cloak").Error; err != nil {
			return err
		}
		return tx.Exec("ALTER TABLE users DROP COLUMN repulse_cast").Error
	},
}
