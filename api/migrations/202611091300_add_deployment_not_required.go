package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var addDeploymentNotRequired = &gormigrate.Migration{
	ID: "202611091300_add_deployment_not_required",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec("ALTER TABLE issues ADD COLUMN deployment_not_required BOOLEAN NOT NULL DEFAULT false").Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec("ALTER TABLE issues DROP COLUMN deployment_not_required").Error
	},
}
