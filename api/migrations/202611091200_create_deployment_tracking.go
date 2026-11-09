package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

var createDeploymentTracking = &gormigrate.Migration{
	ID: "202611091200_create_deployment_tracking",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
 CREATE TABLE deployment_environments (
   id BIGSERIAL PRIMARY KEY,
   epic_id BIGINT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
   name TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
   url TEXT NOT NULL DEFAULT '',
   created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
 );
 CREATE UNIQUE INDEX deployment_environment_name ON deployment_environments (epic_id, lower(name));
 CREATE TABLE issue_deployments (
   issue_id BIGINT NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
   environment_id BIGINT NOT NULL REFERENCES deployment_environments(id) ON DELETE RESTRICT,
   PRIMARY KEY (issue_id, environment_id)
 );
 CREATE INDEX issue_deployments_environment ON issue_deployments(environment_id);
 `).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`DROP TABLE issue_deployments; DROP TABLE deployment_environments;`).Error
	},
}
