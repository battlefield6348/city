// Package notebook 是城市住家書桌上的筆記本留言（S171）：署名、全城共用，只留最新 50 則可讀。
package notebook

import (
	"encoding/json"
	"errors"
	"strings"
	"time"
	"unicode/utf8"
)

type entry struct {
	ID        int64     `json:"id"`
	AuthorID  int64     `json:"author_id"`
	Author    string    `json:"author" gorm:"->"`
	Body      string    `json:"body"`
	Drawing   *string   `json:"drawing"`
	CreatedAt time.Time `json:"created_at"`
}

// 筆畫：每一筆是 [x0,y0,x1,y1,…]，座標 0～1000（頁面寬高換算），整份存成 JSON 文字
const (
	maxStrokes = 300
	maxPoints  = 6000
)

func validDrawing(strokes [][]int16) (*string, error) {
	if len(strokes) == 0 {
		return nil, nil
	}
	points := 0
	for _, s := range strokes {
		points += len(s) / 2
		if len(s) < 2 || len(s)%2 != 0 {
			return nil, errors.New("筆畫格式錯誤")
		}
		for _, v := range s {
			if v < 0 || v > 1000 {
				return nil, errors.New("筆畫超出頁面")
			}
		}
	}
	if len(strokes) > maxStrokes || points > maxPoints {
		return nil, errors.New("畫太多了，擦掉一些再留言")
	}
	raw, err := json.Marshal(strokes)
	if err != nil {
		return nil, err
	}
	text := string(raw)
	return &text, nil
}

func entryContent(body string, strokes [][]int16) (string, *string, error) {
	body = strings.TrimSpace(body)
	if utf8.RuneCountInString(body) > 300 {
		return "", nil, errors.New("留言最多 300 字")
	}
	drawing, err := validDrawing(strokes)
	if err != nil {
		return "", nil, err
	}
	if body == "" && drawing == nil {
		return "", nil, errors.New("寫點字或畫點東西再留言")
	}
	return body, drawing, nil
}
