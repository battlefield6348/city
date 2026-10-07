package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// 關聯也記 Jira 的 link id，重匯時才分得出哪些是 Jira 來的（Jira 刪掉的要列在報告）
var addIssueLinkJiraID = &gormigrate.Migration{
	ID: "202610071100_add_issue_link_jira_id",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE issue_links ADD COLUMN jira_id BIGINT UNIQUE;`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE issue_links DROP COLUMN jira_id;`).Error
	},
}
