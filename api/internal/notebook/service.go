package notebook

import (
	"context"
	"errors"
)

var errEntryNotFound = errors.New("notebook entry not found")

type invalidEntry struct{ error }

type service struct{ store repository }

func (s service) list(ctx context.Context) ([]entry, error) {
	return s.store.list(ctx)
}

func (s service) create(ctx context.Context, authorID int64, author, body string, strokes [][]int16) (entry, error) {
	body, drawing, err := entryContent(body, strokes)
	if err != nil {
		return entry{}, invalidEntry{err}
	}
	e := entry{AuthorID: authorID, Body: body, Drawing: drawing}
	if err := s.store.insert(ctx, &e); err != nil {
		return entry{}, err
	}
	e.Author = author
	return e, nil
}

func (s service) remove(ctx context.Context, id, actorID int64, admin bool) error {
	// 在同一個 DELETE 內核對作者，讓不存在與無權刪除的結果一致。
	var authorID *int64
	if !admin {
		authorID = &actorID
	}
	removed, err := s.store.remove(ctx, id, authorID)
	if err != nil {
		return err
	}
	if !removed {
		return errEntryNotFound
	}
	return nil
}
