package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// addAPITokenReviews 加上績效評核 token 的標記（S152）：只有管理員能建，只能用在 /api/reviews/admin。
var addAPITokenReviews = &gormigrate.Migration{
	ID: "202611171300_add_api_token_reviews",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE api_tokens ADD COLUMN reviews BOOLEAN NOT NULL DEFAULT false`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec(`ALTER TABLE api_tokens DROP COLUMN reviews`).Error },
}
