package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 既有紀錄不知道何時加上的，維持 NULL；之後新增的才由 DEFAULT 填入。
var addIssueDeploymentCreatedAt = &gormigrate.Migration{
	ID: "202611121200_add_issue_deployment_created_at",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec("ALTER TABLE issue_deployments ADD COLUMN created_at TIMESTAMPTZ; ALTER TABLE issue_deployments ALTER COLUMN created_at SET DEFAULT now()").Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec("ALTER TABLE issue_deployments DROP COLUMN created_at").Error
	},
}
