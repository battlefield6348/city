package migrations

import (
	"github.com/go-gormigrate/gormigrate/v2"
	"gorm.io/gorm"
)

// createPerformanceReviews 建績效表（S148、S149）：每人每年一份。
// self 是成員自評；prep、rating、interview、goals、confirm 是主管填的（S149），各自是一個 JSON 物件。
var createPerformanceReviews = &gormigrate.Migration{
	ID: "202611161200_create_performance_reviews",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE performance_reviews (
   id BIGSERIAL PRIMARY KEY,
   user_id BIGINT NOT NULL REFERENCES users(id),
   year INT NOT NULL,
   status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'reviewing', 'done')),
   self JSONB NOT NULL DEFAULT '{}',
   prep JSONB NOT NULL DEFAULT '{}',
   rating JSONB NOT NULL DEFAULT '{}',
   interview JSONB NOT NULL DEFAULT '{}',
   goals JSONB NOT NULL DEFAULT '{}',
   confirm JSONB NOT NULL DEFAULT '{}',
   reviewer_id BIGINT REFERENCES users(id),
   submitted_at TIMESTAMPTZ,
   review_started_at TIMESTAMPTZ,
   completed_at TIMESTAMPTZ,
   member_confirmed_at TIMESTAMPTZ,
   created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
   UNIQUE (user_id, year)
  )`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE performance_reviews").Error },
}
