// Package issue 定義單（issue）的模型、父子層級規則與 API。
package issue

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"slices"
	"strconv"
	"strings"
	"time"
)

// KeyPrefix 是單號前綴，單號格式 IINI-<number>。
const KeyPrefix = "IINI-"

type Type string

const (
	TypeEpic    Type = "epic"
	TypeStory   Type = "story"
	TypeTask    Type = "task"
	TypeBug     Type = "bug"
	TypeFeature Type = "feature"
	TypeSubtask Type = "subtask"
)

var types = []Type{TypeEpic, TypeStory, TypeTask, TypeBug, TypeFeature, TypeSubtask}

type Status string

var statuses = []Status{"todo", "idea", "in_progress", "in_review", "done"}

type Priority string

var priorities = []Priority{"highest", "high", "medium", "low", "lowest"}

type LinkType string

var linkTypes = []LinkType{"blocks", "clones", "duplicates", "relates"}

func (t Type) Valid() bool     { return slices.Contains(types, t) }
func (s Status) Valid() bool   { return slices.Contains(statuses, s) }
func (p Priority) Valid() bool { return slices.Contains(priorities, p) }
func (l LinkType) Valid() bool { return slices.Contains(linkTypes, l) }

// StoryLevel 是可以掛在大型工作底下、自己底下可以有子任務的類型。
func (t Type) StoryLevel() bool {
	return t == TypeStory || t == TypeTask || t == TypeBug || t == TypeFeature
}

// HasPoints 是能填點數的類型：大型工作以外都可以（子任務 2026-10-28 開放，使用者決定）。
func (t Type) HasPoints() bool { return t != TypeEpic }

// CheckParent 檢查父子層級（照 IINI 實際資料）：
// 大型工作不能有父層；Story / Task / Bug / Feature 的父層只能是大型工作（可不填）；
// 子任務的父層必填，只能是 Story / Task / Bug / Feature。
func CheckParent(child Type, parent *Type) error {
	switch {
	case child == TypeEpic && parent != nil:
		return errors.New("Epic 不能有父層")
	case child.StoryLevel() && parent != nil && *parent != TypeEpic:
		return errors.New("Story / Task / Bug / Feature 的父層只能是 Epic")
	case child == TypeSubtask && (parent == nil || !parent.StoryLevel()):
		return errors.New("Sub-task 必須掛在 Story / Task / Bug / Feature 底下")
	}
	return nil
}

// Key 把 number 轉成單號。
func Key(number int64) string { return KeyPrefix + strconv.FormatInt(number, 10) }

// parseKey 解析單號（不分大小寫），回傳 number。
func parseKey(key string) (int64, bool) {
	if len(key) <= len(KeyPrefix) || !strings.EqualFold(key[:len(KeyPrefix)], KeyPrefix) {
		return 0, false
	}
	n, err := strconv.ParseInt(key[len(KeyPrefix):], 10, 64)
	return n, err == nil && n > 0
}

// Labels 存成 JSONB 字串陣列。
type Labels []string

func (l Labels) Value() (driver.Value, error) {
	if l == nil {
		l = Labels{}
	}
	b, err := json.Marshal([]string(l))
	return string(b), err
}

func (l *Labels) Scan(src any) error {
	b, isNull, err := jsonBytes(src, "labels")
	if err != nil {
		return err
	}
	if isNull {
		*l = Labels{}
		return nil
	}
	return json.Unmarshal(b, (*[]string)(l))
}

// jsonBytes 把資料庫回來的 jsonb（[]byte 或 string）轉成位元組；NULL 回 isNull。Labels 與 IDList 的 Scan 共用。
func jsonBytes(src any, what string) (b []byte, isNull bool, err error) {
	switch v := src.(type) {
	case []byte:
		return v, false, nil
	case string:
		return []byte(v), false, nil
	case nil:
		return nil, true, nil
	}
	return nil, false, fmt.Errorf("%s: 不支援的型別 %T", what, src)
}

// IDList 是清單查詢聚合出來的帳號 id 陣列（jsonb），只用來掃描，不存進資料表。
type IDList []int64

// Value 讓 gorm 認得它是資料庫型別：只有 Scan 沒有 Value 的話，gorm 解析 row 結構時每個請求都會記一筆
// `[error] failed to parse field: ChildAssigneeIDs, error: unsupported data type`（S78 起，掃描結果照樣正確，只是每次列表都洗 log）。
func (l IDList) Value() (driver.Value, error) {
	if l == nil {
		l = IDList{}
	}
	b, err := json.Marshal([]int64(l))
	return string(b), err
}

func (l *IDList) Scan(src any) error {
	b, isNull, err := jsonBytes(src, "idlist")
	if err != nil {
		return err
	}
	if isNull {
		*l = nil
		return nil
	}
	return json.Unmarshal(b, (*[]int64)(l))
}

// Date 是不含時間的日期，JSON 格式 YYYY-MM-DD。
type Date struct{ time.Time }

const dateLayout = "2006-01-02"

// ParseDate 解析 YYYY-MM-DD。
func ParseDate(s string) (Date, error) {
	t, err := time.Parse(dateLayout, s)
	return Date{t}, err
}

func (d Date) Value() (driver.Value, error) { return d.Format(dateLayout), nil }

func (d *Date) Scan(src any) error {
	t, ok := src.(time.Time)
	if !ok {
		return fmt.Errorf("due_date: 不支援的型別 %T", src)
	}
	d.Time = t
	return nil
}

func (d Date) MarshalJSON() ([]byte, error) { return json.Marshal(d.Format(dateLayout)) }

type Issue struct {
	DeploymentNotRequired bool
	ID                    int64
	Number                int64 `gorm:"default:(-)"`
	Type                  Type
	Status                Status
	Priority              Priority
	Summary               string
	Description           string
	ParentID              *int64
	AssigneeID            *int64
	ReporterID            *int64
	Labels                Labels
	DueDate               *Date
	SprintID              *int64
	StoryPoints           *float64
	CreatedAt             time.Time
	UpdatedAt             time.Time
	DeletedAt             *time.Time
}

type Link struct {
	ID        int64
	SourceID  int64
	TargetID  int64
	Type      LinkType
	CreatedAt time.Time
}

func (Link) TableName() string { return "issue_links" }

// summaryJSON 是清單、子項目、關聯對象共用的精簡格式。
type summaryJSON struct {
	DeploymentEnvironmentCount *int64   `json:"deployment_environment_count,omitempty"`
	Key                        string   `json:"key"`
	Type                       Type     `json:"type"`
	Status                     Status   `json:"status"`
	Priority                   Priority `json:"priority"`
	Summary                    string   `json:"summary"`
	ParentKey                  *string  `json:"parent_key"`
	AssigneeID                 *int64   `json:"assignee_id"`
	ReporterID                 *int64   `json:"reporter_id"`
	Labels                     Labels   `json:"labels"`
	DueDate                    *Date    `json:"due_date"`
	SprintID                   *int64   `json:"sprint_id"`
	// 點數：NULL 代表還沒估；只有 Story / Task / Bug / Feature 會有
	StoryPoints *float64 `json:"story_points"`
	// 子項目數量只在清單回應裡有（看板卡片、城市樓層用）
	ChildrenTotal *int64 `json:"children_total,omitempty"`
	ChildrenDone  *int64 `json:"children_done,omitempty"`
	// ChildAssigneeIDs 是未刪除的子項目有指派的負責人 id（去重、由小到大）；只有清單回應有，沒有子項目或都沒指派就不帶。
	// 前端的負責人篩選用它：Story 本身或任一子任務的負責人符合都算（S78）
	ChildAssigneeIDs []int64 `json:"child_assignee_ids,omitempty"`
	// EpicKey 是所屬的大型工作（Story 層級是父層、子任務是祖父層）；也只有清單回應有，大型工作與沒有父層的工單不帶
	EpicKey   *string    `json:"epic_key,omitempty"`
	CreatedAt time.Time  `json:"created_at"`
	UpdatedAt time.Time  `json:"updated_at"`
	DeletedAt *time.Time `json:"deleted_at"`
}

func (i *Issue) summary(parentNumber *int64) summaryJSON {
	var parentKey *string
	if parentNumber != nil {
		k := Key(*parentNumber)
		parentKey = &k
	}
	labels := i.Labels
	if labels == nil {
		labels = Labels{}
	}
	return summaryJSON{
		Key: Key(i.Number), Type: i.Type, Status: i.Status, Priority: i.Priority, Summary: i.Summary,
		ParentKey: parentKey, AssigneeID: i.AssigneeID, ReporterID: i.ReporterID, Labels: labels,
		DueDate: i.DueDate, SprintID: i.SprintID, StoryPoints: i.StoryPoints, CreatedAt: i.CreatedAt, UpdatedAt: i.UpdatedAt, DeletedAt: i.DeletedAt,
	}
}

type linkJSON struct {
	ID   int64    `json:"id"`
	Type LinkType `json:"type"`
	// outward：本工單 <type> 對方（例如本工單 blocks 對方）；inward 反之
	Direction string      `json:"direction"`
	Issue     summaryJSON `json:"issue"`
}

type detailJSON struct {
	summaryJSON
	// ParentSummary 是父層的標題，面板的父層欄位不用先載入候選就能顯示；沒有父層時不帶
	ParentSummary *string       `json:"parent_summary,omitempty"`
	Description   string        `json:"description"`
	Children      []summaryJSON `json:"children"`
	Links         []linkJSON    `json:"links"`
}

// NormalizeLabels 去空白、去重複（保留順序），並檢查數量與長度。
func NormalizeLabels(in []string) (Labels, error) {
	out := Labels{}
	for _, l := range in {
		l = strings.TrimSpace(l)
		if l == "" || slices.Contains(out, l) {
			continue
		}
		if len([]rune(l)) > 50 {
			return nil, errors.New("每個標籤最多 50 個字")
		}
		out = append(out, l)
	}
	if len(out) > 20 {
		return nil, errors.New("標籤最多 20 個")
	}
	return out, nil
}

func normalizeSummary(s string) (string, error) {
	s = strings.TrimSpace(s)
	switch {
	case s == "":
		return "", errors.New("請輸入標題")
	case len([]rune(s)) > 255:
		return "", errors.New("標題最多 255 個字")
	}
	return s, nil
}

const maxDescriptionRunes = 100_000

// checkStoryPoints 檢查點數：0～999、最多一位小數；大型工作不能填（使用者決定）。
func checkStoryPoints(p *float64, t Type) error {
	if p == nil {
		return nil
	}
	if !t.HasPoints() {
		return errors.New("Epic 不能填點數")
	}
	tenths := *p * 10
	if *p < 0 || *p > 999 || math.Abs(tenths-math.Round(tenths)) > 1e-9 {
		return errors.New("點數要是 0～999 的數字，最多一位小數")
	}
	return nil
}
