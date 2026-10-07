package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 記錄每筆資料對應的 Jira id，重複匯入時用來比對（Jira 為準）；新工具自己建的資料這欄是 NULL
var addJiraIDs = &gormigrate.Migration{
	ID: "202610070900_add_jira_ids",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`
ALTER TABLE users ADD COLUMN jira_account_id TEXT UNIQUE;
ALTER TABLE sprints ADD COLUMN jira_id BIGINT UNIQUE;
ALTER TABLE issues ADD COLUMN jira_id BIGINT UNIQUE;
ALTER TABLE comments ADD COLUMN jira_id BIGINT UNIQUE;
ALTER TABLE attachments ADD COLUMN jira_id BIGINT UNIQUE;
`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`
ALTER TABLE attachments DROP COLUMN jira_id;
ALTER TABLE comments DROP COLUMN jira_id;
ALTER TABLE issues DROP COLUMN jira_id;
ALTER TABLE sprints DROP COLUMN jira_id;
ALTER TABLE users DROP COLUMN jira_account_id;
`).Error
	},
}
