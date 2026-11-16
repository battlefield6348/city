package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// allowReviewItemAttachments 開放績效附件 section 為 item（各工作績效項目單獨上傳圖片）。
var allowReviewItemAttachments = &gormigrate.Migration{
	ID: "202611171400_allow_review_item_attachments",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`ALTER TABLE performance_review_attachments DROP CONSTRAINT performance_review_attachments_section_check,
  ADD CONSTRAINT performance_review_attachments_section_check CHECK (section IN ('work', 'notes', 'item'))`).Error
	},
	Rollback: func(tx *gorm.DB) error {
		return tx.Exec(`DELETE FROM performance_review_attachments WHERE section = 'item';
  ALTER TABLE performance_review_attachments DROP CONSTRAINT performance_review_attachments_section_check,
  ADD CONSTRAINT performance_review_attachments_section_check CHECK (section IN ('work', 'notes'))`).Error
	},
}
