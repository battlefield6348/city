package user

import (
	_ "embed"
	"encoding/json"
	"slices"
)

// 新人職類必修（S246）：課 id 對 web/src/lab/lessons.ts，練習題號對 web/src/lab/practice.ts（問答 q<i>、終端機任務 c<任務>:<題>）。
// 課程或練習題改了要一起改 training.json。必修內容是使用者 2026-12-10 先定的概念版，之後跟團隊討論再調整。
//
//go:embed training.json
var trainingJSON []byte

var curriculum struct {
	Common   []string            `json:"common"`
	Tracks   map[string][]string `json:"tracks"`
	Practice map[string][]string `json:"practice"`
}

func init() {
	if err := json.Unmarshal(trainingJSON, &curriculum); err != nil {
		panic("training.json: " + err.Error())
	}
}

// Tracks 是新人的職類：前端、後端、App、維運、UIUX、AI。
var Tracks = []string{"frontend", "backend", "app", "ops", "uiux", "ai"}

const trackError = "職類只能是 frontend、backend、app、ops、uiux 或 ai"

// ValidTrack 檢查是不是 Tracks 之一。
func ValidTrack(t string) bool { return slices.Contains(Tracks, t) }

// LessonProgress 是一門課的學習紀錄（看完沒、答對哪些題）。
type LessonProgress struct {
	Done   bool
	Solved []string
}

// LessonStatus 是一門必修課的完成狀況；Need 是要全對的練習題數（沒練習是 0）。
type LessonStatus struct {
	Lesson   string `json:"lesson"`
	Done     bool   `json:"done"`
	Solved   int    `json:"solved"`
	Need     int    `json:"need"`
	Complete bool   `json:"complete"`
}

// Training 算職類必修（共同必修在前、職類加修在後，重複的只算一次）每門的狀況與是否全部完成；track nil＝只有共同必修。
func Training(track *string, progress map[string]LessonProgress) ([]LessonStatus, bool) {
	ids := slices.Clone(curriculum.Common)
	if track != nil {
		for _, id := range curriculum.Tracks[*track] {
			if !slices.Contains(ids, id) {
				ids = append(ids, id)
			}
		}
	}
	out := make([]LessonStatus, len(ids))
	all := true
	for i, id := range ids {
		p := progress[id]
		need := curriculum.Practice[id]
		solved := 0
		for _, q := range need {
			if slices.Contains(p.Solved, q) {
				solved++
			}
		}
		s := LessonStatus{Lesson: id, Done: p.Done, Solved: solved, Need: len(need)}
		s.Complete = s.Done && solved == len(need)
		all = all && s.Complete
		out[i] = s
	}
	return out, all
}
