package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createPerformanceReviewAttachments 建績效附件表（S151）：檔案存在 ATTACHMENTS_DIR，這裡只存中繼資料。
// section 是掛在哪一區：work「一、工作績效」、notes「三、困難、自評與發展方向」。
var createPerformanceReviewAttachments = &gormigrate.Migration{
	ID: "202611171200_create_performance_review_attachments",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE performance_review_attachments (
   id BIGSERIAL PRIMARY KEY,
   review_id BIGINT NOT NULL REFERENCES performance_reviews(id) ON DELETE CASCADE,
   section TEXT NOT NULL CHECK (section IN ('work', 'notes')),
   filename TEXT NOT NULL,
   content_type TEXT NOT NULL,
   size BIGINT NOT NULL,
   storage_key TEXT NOT NULL UNIQUE,
   created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  );
  CREATE INDEX performance_review_attachments_review_id ON performance_review_attachments (review_id)`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE performance_review_attachments").Error },
}
