package notebook

import (
	"context"

	"gorm.io/gorm"
)

func (entry) TableName() string { return "city_notebook" }

type repository struct{ db *gorm.DB }

func (r repository) list(ctx context.Context) ([]entry, error) {
	items := []entry{}
	err := r.db.WithContext(ctx).Table("city_notebook n").
		Select("n.id, n.author_id, u.display_name AS author, n.body, n.drawing, n.created_at").
		Joins("JOIN users u ON u.id = n.author_id").Order("n.id DESC").Limit(50).Scan(&items).Error
	return items, err
}

func (r repository) insert(ctx context.Context, e *entry) error {
	return r.db.WithContext(ctx).Omit("Author").Create(e).Error
}

func (r repository) remove(ctx context.Context, id int64, authorID *int64) (bool, error) {
	q := r.db.WithContext(ctx).Where("id = ?", id)
	if authorID != nil {
		q = q.Where("author_id = ?", *authorID)
	}
	result := q.Delete(&entry{})
	return result.RowsAffected > 0, result.Error
}
