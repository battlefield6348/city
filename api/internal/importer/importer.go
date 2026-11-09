package importer

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"gorm.io/gorm"

	"iini-city/api/internal/attachment"
	"iini-city/api/internal/issue"
	"iini-city/api/internal/user"
)

var (
	// ErrCollision：新工具自己開的工單佔了 Jira 的單號，整批不寫（使用者決定）。
	ErrCollision = errors.New("單號撞號：新工具自己開的工單佔了 Jira 的單號，整批中止")
	// ErrSprintConflict：新工具有一個不是從 Jira 來的進行中 Sprint，跟 Jira 的進行中 Sprint 衝突。
	ErrSprintConflict = errors.New("Sprint 衝突：新工具已有自己建立的進行中 Sprint")
)

// Jira 的時間都換成台北時間（Sprint 的日期以台北的「哪一天」為準）。
var taipei = mustLoadLocation("Asia/Taipei")

func mustLoadLocation(name string) *time.Location {
	loc, err := time.LoadLocation(name)
	if err != nil {
		panic(err)
	}
	return loc
}

type Options struct {
	// DryRun 跑完整流程但最後回滾，用來先看報告
	DryRun bool
	// AttachmentsDir 是附件存檔目錄（跟 API 的 ATTACHMENTS_DIR 同一個）
	AttachmentsDir string
}

type Counts struct {
	Created, Updated, Linked, Restored, Skipped int
}

// Report 是匯入結果；出錯時也會盡量填好（例如撞號清單）。
type Report struct {
	Users, Sprints, Issues, Links, Comments, Attachments Counts
	// Collisions：被新工具自己開的工單佔走的單號（有的話整批不寫）
	Collisions []string
	// LinkedUsers：同名接上的成員（「Jira displayName → 帳號」），試跑時請確認（使用者決定）
	LinkedUsers []string
	// Jira 上已刪掉、新工具還留著的留言、附件、關聯；不刪，只列出來（使用者決定）
	MissingComments, MissingAttachments, MissingLinks []string
	// MissingInJira：上次匯入過、這次 Jira 已經沒有的工單；不刪，只列出來（使用者決定）
	MissingInJira []string
	Warnings      []string
}

func (r *Report) warn(format string, args ...any) {
	r.Warnings = append(r.Warnings, fmt.Sprintf(format, args...))
}

// Jira 類型、狀態、關聯名稱 → 新工具的 key（IINI 實際用到的，見設計文件 S6 查證結果）。
var (
	typeMap   = map[string]issue.Type{"大型工作": issue.TypeEpic, "Epic": issue.TypeEpic, "Story": issue.TypeStory, "Task": issue.TypeTask, "Bug": issue.TypeBug, "Feature": issue.TypeFeature, "子任務": issue.TypeSubtask, "Subtask": issue.TypeSubtask}
	statusMap = map[string]issue.Status{"To Do": "todo", "IDEA": "idea", "In Progress": "in_progress", "IN REVIEW": "in_review", "Done": "done"}
	// 不認得的狀態名稱就看 Jira 的狀態分類
	categoryMap = map[string]issue.Status{"new": "todo", "indeterminate": "in_progress", "done": "done"}
	linkMap     = map[string]issue.LinkType{"Blocks": "blocks", "Cloners": "clones", "Duplicate": "duplicates", "Relates": "relates"}
)

const jiraTimeLayout = "2006-01-02T15:04:05.000-0700"

func parseJiraTime(s string) (time.Time, error) {
	if t, err := time.Parse(jiraTimeLayout, s); err == nil {
		return t, nil
	}
	return time.Parse(time.RFC3339, s)
}

// issueNumber 取單號的數字；前綴必須是 issue.KeyPrefix（新工具只有 IINI 一個專案，混進別的專案會撞號）。
func issueNumber(key string) (int64, error) {
	num, ok := strings.CutPrefix(key, issue.KeyPrefix)
	if !ok {
		return 0, fmt.Errorf("單號 %s 不是 %s 開頭，只能匯入 IINI 專案", key, issue.KeyPrefix)
	}
	return strconv.ParseInt(num, 10, 64)
}

func parseJiraID(s string) (int64, error) { return strconv.ParseInt(s, 10, 64) }

type run struct {
	ctx  context.Context
	tx   *gorm.DB
	rep  *Report
	src  Source
	opts Options
	// Jira issue id → 這次匯入的工單
	imported map[string]*importedIssue
	// 這次寫進附件目錄的檔案；整批失敗時要刪掉，不然會留下孤兒檔
	written []string
	// Jira accountId → 新工具 user id
	users map[string]int64
	// Jira sprint id → 新工具 sprint id
	sprints map[int64]int64
}

// Run 從 src 讀 Jira 資料寫進 db；可重複執行，以 Jira 為準。整批在一個 transaction 裡，
// 任何錯誤（含撞號）都整批回滾。
func Run(ctx context.Context, db *gorm.DB, src Source, opts Options) (*Report, error) {
	rep := &Report{}
	jiraSprints, err := src.Sprints(ctx)
	if err != nil {
		return rep, fmt.Errorf("讀取 Jira Sprint 失敗: %w", err)
	}
	jiraIssues, err := src.Issues(ctx)
	if err != nil {
		return rep, fmt.Errorf("讀取 Jira 工單失敗: %w", err)
	}

	errDryRun := errors.New("dry run")
	r := &run{ctx: ctx, rep: rep, src: src, opts: opts, users: map[string]int64{}, sprints: map[int64]int64{}}
	err = db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		r.tx = tx
		if err := r.checkCollisions(jiraIssues); err != nil {
			return err
		}
		if err := r.importSprints(jiraSprints, jiraIssues); err != nil {
			return err
		}
		if err := r.importIssues(jiraIssues); err != nil {
			return err
		}
		if err := r.importComments(); err != nil {
			return err
		}
		if err := r.importAttachments(); err != nil {
			return err
		}
		if err := r.reportMissing(jiraIssues); err != nil {
			return err
		}
		if err := r.reportMissingChildren(jiraIssues); err != nil {
			return err
		}
		// sequence 不受交易回滾保護：試跑一定要在 setval 之前就結束
		if opts.DryRun {
			return errDryRun
		}
		// sequence 接在最大單號後面，之後新開的工單才不會撞號
		if err := tx.Exec(`SELECT setval('issue_number_seq', GREATEST((SELECT COALESCE(max(number), 1) FROM issues), (SELECT last_value FROM issue_number_seq)))`).Error; err != nil {
			return err
		}
		return nil
	})
	if errors.Is(err, errDryRun) {
		return rep, nil
	}
	if err != nil {
		// 資料已回滾，這次寫進附件目錄的檔案也一起刪掉
		for _, p := range r.written {
			os.Remove(p)
		}
	}
	return rep, err
}

// checkCollisions：Jira 的單號已被新工具自己開的工單（jira_id 是 NULL 或不同）佔走，就整批中止。
func (r *run) checkCollisions(jiraIssues []JiraIssue) error {
	want := map[int64]int64{}
	numbers := make([]int64, 0, len(jiraIssues))
	for _, j := range jiraIssues {
		n, err := issueNumber(j.Key)
		if err != nil {
			return err
		}
		id, err := parseJiraID(j.ID)
		if err != nil {
			return fmt.Errorf("%s 的 Jira id 格式不對: %w", j.Key, err)
		}
		want[n] = id
		numbers = append(numbers, n)
	}
	var taken []struct {
		Number  int64
		JiraID  *int64
		Deleted bool
	}
	if err := r.tx.Raw(`SELECT number, jira_id, deleted_at IS NOT NULL AS deleted FROM issues WHERE number IN ? ORDER BY number`, numbers).
		Scan(&taken).Error; err != nil {
		return err
	}
	for _, t := range taken {
		if t.JiraID != nil && *t.JiraID == want[t.Number] {
			continue
		}
		key := issue.Key(t.Number)
		if t.Deleted {
			// 已刪除還是佔著單號；產品內沒有永久刪除，照部署文件處理（使用者決定）
			key += "（已刪除）"
		}
		r.rep.Collisions = append(r.rep.Collisions, key)
	}
	if len(r.rep.Collisions) > 0 {
		return ErrCollision
	}
	return nil
}

var unsafeUsernameChars = regexp.MustCompile(`[^a-z0-9]+`)

// user 把 Jira 使用者對到新工具帳號（使用者決定）：
// 先比 jira_account_id；再比帳號（displayName 轉小寫）接上既有帳號，不改密碼、角色、啟用；都沒有就建成停用帳號。
func (r *run) user(u *JiraUser) (*int64, error) {
	if u == nil || u.AccountID == "" {
		return nil, nil
	}
	if id, ok := r.users[u.AccountID]; ok {
		return &id, nil
	}
	var existing struct{ ID int64 }
	if err := r.tx.Raw(`SELECT id FROM users WHERE jira_account_id = ?`, u.AccountID).Scan(&existing).Error; err != nil {
		return nil, err
	}
	if existing.ID == 0 {
		username, err := user.NormalizeUsername(u.DisplayName)
		if err != nil {
			// displayName 不是合法帳號（例如中文名字）：改用 jira-<accountId 前段>
			username = "jira-" + unsafeUsernameChars.ReplaceAllString(strings.ToLower(u.AccountID), "")
			username = username[:min(len(username), 32)]
		}
		var same struct {
			ID            int64
			JiraAccountID *string
			Removed       bool
		}
		if err := r.tx.Raw(`SELECT id, jira_account_id, deleted_at IS NOT NULL AS removed FROM users WHERE username = ?`, username).Scan(&same).Error; err != nil {
			return nil, err
		}
		switch {
		// 成員管理移除的帳號不接上（通常是別人或建錯的帳號），改建停用帳號，這個 Jira 使用者才篩選得到（使用者決定）
		case same.ID != 0 && same.JiraAccountID == nil && !same.Removed:
			// 接上既有帳號：只補 Jira id 與（原本沒有的）email
			if err := r.tx.Exec(`UPDATE users SET jira_account_id = ?, email = COALESCE(email, NULLIF(?, '')) WHERE id = ?`, u.AccountID, u.EmailAddress, same.ID).Error; err != nil {
				return nil, err
			}
			existing.ID = same.ID
			r.rep.Users.Linked++
			r.rep.LinkedUsers = append(r.rep.LinkedUsers, u.DisplayName+" → "+username)
		default:
			if same.ID != 0 {
				// 同名帳號已對到另一個 Jira 使用者，或已被移除
				username = "jira-" + unsafeUsernameChars.ReplaceAllString(strings.ToLower(u.AccountID), "")
				username = username[:min(len(username), 32)]
				r.rep.warn("Jira 使用者 %s 的帳號名稱已被占用，改用 %s", u.DisplayName, username)
			}
			display := strings.TrimSpace(u.DisplayName)
			if display == "" {
				display = username
			}
			err := r.tx.Raw(`INSERT INTO users (username, display_name, email, role, active, jira_account_id)
VALUES (?, ?, NULLIF(?, ''), 'member', false, ?) RETURNING id`, username, display, u.EmailAddress, u.AccountID).Scan(&existing).Error
			if err != nil {
				return nil, fmt.Errorf("建立帳號 %s 失敗: %w", username, err)
			}
			r.rep.Users.Created++
		}
	}
	r.users[u.AccountID] = existing.ID
	return &existing.ID, nil
}

// sprintDate 把 Jira 的時間換成台北的日期；空字串回 nil。
func sprintDate(s string) (*string, error) {
	if s == "" {
		return nil, nil
	}
	t, err := parseJiraTime(s)
	if err != nil {
		return nil, err
	}
	d := t.In(taipei).Format("2006-01-02")
	return &d, nil
}

// importSprints 用 jira_id upsert；看板上的 Sprint 加上單上提到、但不在看板清單裡的。
// 先寫 closed、再 future、最後 active，避免「同時只能一個進行中」的唯一索引在中途撞到。
func (r *run) importSprints(board []JiraSprint, jiraIssues []JiraIssue) error {
	all := map[int64]JiraSprint{}
	for _, s := range board {
		all[s.ID] = s
	}
	for _, j := range jiraIssues {
		for _, s := range j.Fields.Sprints {
			if _, ok := all[s.ID]; !ok {
				all[s.ID] = s
			}
		}
	}
	order := map[string]int{"closed": 0, "future": 1, "active": 2}
	list := make([]JiraSprint, 0, len(all))
	for _, s := range all {
		if _, ok := order[s.State]; !ok {
			r.rep.warn("Sprint %s 的狀態 %q 不認得，略過", s.Name, s.State)
			continue
		}
		list = append(list, s)
	}
	sort.Slice(list, func(a, b int) bool {
		if order[list[a].State] != order[list[b].State] {
			return order[list[a].State] < order[list[b].State]
		}
		return list[a].ID < list[b].ID
	})

	for _, s := range list {
		if s.State == "active" {
			var local []string
			if err := r.tx.Raw(`SELECT name FROM sprints WHERE state = 'active' AND (jira_id IS NULL OR jira_id <> ?)`, s.ID).Scan(&local).Error; err != nil {
				return err
			}
			if len(local) > 0 {
				r.rep.warn("新工具的進行中 Sprint「%s」不是從 Jira 來的，請先結束它", local[0])
				return ErrSprintConflict
			}
		}
		start, err := sprintDate(s.StartDate)
		if err != nil {
			return fmt.Errorf("Sprint %s 開始日格式不對: %w", s.Name, err)
		}
		end, err := sprintDate(s.EndDate)
		if err != nil {
			return fmt.Errorf("Sprint %s 結束日格式不對: %w", s.Name, err)
		}
		var completed *time.Time
		if s.CompleteDate != "" {
			t, err := parseJiraTime(s.CompleteDate)
			if err != nil {
				return fmt.Errorf("Sprint %s 結束時間格式不對: %w", s.Name, err)
			}
			completed = &t
		}

		var existing struct{ ID int64 }
		if err := r.tx.Raw(`SELECT id FROM sprints WHERE jira_id = ?`, s.ID).Scan(&existing).Error; err != nil {
			return err
		}
		if existing.ID == 0 {
			err = r.tx.Raw(`INSERT INTO sprints (name, goal, state, start_date, end_date, completed_at, jira_id)
VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`, s.Name, s.Goal, s.State, start, end, completed, s.ID).Scan(&existing).Error
			r.rep.Sprints.Created++
		} else {
			err = r.tx.Exec(`UPDATE sprints SET name = ?, goal = ?, state = ?, start_date = ?, end_date = ?, completed_at = ?, updated_at = now()
WHERE id = ?`, s.Name, s.Goal, s.State, start, end, completed, existing.ID).Error
			r.rep.Sprints.Updated++
		}
		if err != nil {
			return fmt.Errorf("寫入 Sprint %s 失敗: %w", s.Name, err)
		}
		r.sprints[s.ID] = existing.ID
	}
	return nil
}

// pickSprint：Jira 的 Sprint 欄位是待過的所有 Sprint（依時間先後）；有進行中或未開始的就用最後一個，
// 否則用最後一個已結束的。只有 Story / Task / Bug / Feature 會有（子任務 Jira 會沿用父層，這裡不寫）。
func (r *run) pickSprint(t issue.Type, sprints []JiraSprint) *int64 {
	if !t.StoryLevel() || len(sprints) == 0 {
		return nil
	}
	pick := sprints[len(sprints)-1]
	for _, s := range sprints {
		if s.State != "closed" {
			pick = s
		}
	}
	if id, ok := r.sprints[pick.ID]; ok {
		return &id
	}
	return nil
}

type importedIssue struct {
	id   int64
	typ  issue.Type
	jira *JiraIssue
}

// importIssues：第一輪 upsert 每張工單（父層先清空），第二輪再接父層，所以子任務出現在父層前面也接得上。
func (r *run) importIssues(jiraIssues []JiraIssue) error {
	byJiraID := map[string]*importedIssue{}
	r.imported = byJiraID
	for k := range jiraIssues {
		j := &jiraIssues[k]
		imp, err := r.upsertIssue(j)
		if err != nil {
			return fmt.Errorf("匯入 %s 失敗: %w", j.Key, err)
		}
		if imp != nil {
			byJiraID[j.ID] = imp
		}
	}

	for _, imp := range byJiraID {
		p := imp.jira.Fields.Parent
		if p == nil {
			continue
		}
		parent, ok := byJiraID[p.ID]
		if !ok {
			r.rep.warn("%s 的父層 %s 不在這次匯入的資料裡，先不接父層", imp.jira.Key, p.Key)
			continue
		}
		if err := issue.CheckParent(imp.typ, &parent.typ); err != nil {
			r.rep.warn("%s 掛在 %s 底下不符合層級規則（%v），先不接父層", imp.jira.Key, p.Key, err)
			continue
		}
		if err := r.tx.Exec(`UPDATE issues SET parent_id = ? WHERE id = ?`, parent.id, imp.id).Error; err != nil {
			return err
		}
	}

	if err := r.warnLocalChildren(); err != nil {
		return err
	}

	for _, imp := range byJiraID {
		for _, l := range imp.jira.Fields.IssueLinks {
			if l.OutwardIssue == nil {
				// 只處理 outward 那一邊，同一條關聯在兩張工單上各出現一次，才不會重複
				continue
			}
			lt, ok := linkMap[l.Type.Name]
			if !ok {
				r.rep.warn("%s 的關聯類型 %q 不認得，略過", imp.jira.Key, l.Type.Name)
				r.rep.Links.Skipped++
				continue
			}
			target, ok := byJiraID[l.OutwardIssue.ID]
			if !ok {
				// 指向其他專案或這次沒匯入的工單
				r.rep.Links.Skipped++
				continue
			}
			linkID, _ := parseJiraID(l.ID)
			res := r.tx.Exec(`INSERT INTO issue_links (source_id, target_id, type, jira_id) VALUES (?, ?, ?, ?)
ON CONFLICT (source_id, target_id, type) DO NOTHING`, imp.id, target.id, lt, linkID)
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected > 0 {
				r.rep.Links.Created++
				continue
			}
			// 已經有同一條（新工具自己加過、或之前匯入時還沒有 jira_id）：補上 jira_id
			if err := r.tx.Exec(`UPDATE issue_links SET jira_id = ? WHERE source_id = ? AND target_id = ? AND type = ? AND jira_id IS NULL`,
				linkID, imp.id, target.id, lt).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

func (r *run) upsertIssue(j *JiraIssue) (*importedIssue, error) {
	f := &j.Fields
	typ, ok := typeMap[f.IssueType.Name]
	if !ok {
		r.rep.warn("%s 的類型 %q 不認得，略過這張", j.Key, f.IssueType.Name)
		r.rep.Issues.Skipped++
		return nil, nil
	}
	status, ok := statusMap[f.Status.Name]
	if !ok {
		status, ok = categoryMap[f.Status.StatusCategory.Key]
		if !ok {
			status = "todo"
		}
		r.rep.warn("%s 的狀態 %q 不認得，改用 %s", j.Key, f.Status.Name, status)
	}
	priority := issue.Priority("medium")
	if f.Priority != nil && issue.Priority(strings.ToLower(f.Priority.Name)).Valid() {
		priority = issue.Priority(strings.ToLower(f.Priority.Name))
	}

	summary := strings.TrimSpace(f.Summary)
	if runes := []rune(summary); len(runes) > 255 {
		summary = string(runes[:255])
	}
	if summary == "" {
		summary = "（沒有標題）"
	}
	desc, unknown := ADFToMarkdown(f.Description)
	if len(unknown) > 0 {
		r.rep.warn("%s 的描述有不認得的格式 %v，只保留文字", j.Key, unknown)
	}
	labels, err := issue.NormalizeLabels(f.Labels)
	if err != nil {
		r.rep.warn("%s 的標籤 %v 不合規則（%v），略過標籤", j.Key, f.Labels, err)
		labels = issue.Labels{}
	}
	labelsJSON, _ := json.Marshal(labels)
	var due *string
	if f.DueDate != nil && *f.DueDate != "" {
		if _, err := issue.ParseDate(*f.DueDate); err != nil {
			r.rep.warn("%s 的到期日 %q 格式不對，略過", j.Key, *f.DueDate)
		} else {
			due = f.DueDate
		}
	}
	created, err := parseJiraTime(f.Created)
	if err != nil {
		return nil, fmt.Errorf("建立時間格式不對: %w", err)
	}
	updated, err := parseJiraTime(f.Updated)
	if err != nil {
		return nil, fmt.Errorf("更新時間格式不對: %w", err)
	}
	assignee, err := r.user(f.Assignee)
	if err != nil {
		return nil, err
	}
	reporter, err := r.user(f.Reporter)
	if err != nil {
		return nil, err
	}
	number, err := issueNumber(j.Key)
	if err != nil {
		return nil, err
	}
	jiraID, _ := parseJiraID(j.ID)
	sprintID := r.pickSprint(typ, f.Sprints)
	var points *float64
	if f.StoryPoints != nil && typ.HasPoints() {
		if *f.StoryPoints < 0 || *f.StoryPoints > 999 {
			r.rep.warn("%s 的點數 %v 超出 0～999，略過", j.Key, *f.StoryPoints)
		} else {
			points = f.StoryPoints
		}
	}

	var existing struct {
		ID        int64
		DeletedAt *time.Time
	}
	if err := r.tx.Raw(`SELECT id, deleted_at FROM issues WHERE jira_id = ?`, jiraID).Scan(&existing).Error; err != nil {
		return nil, err
	}
	if existing.ID == 0 {
		err = r.tx.Raw(`INSERT INTO issues (number, type, status, priority, summary, description, assignee_id, reporter_id,
	labels, due_date, sprint_id, story_points, created_at, updated_at, jira_id)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?, ?, ?, ?, ?, ?) RETURNING id`,
			number, typ, status, priority, summary, desc, assignee, reporter, string(labelsJSON), due, sprintID, points, created, updated, jiraID).
			Scan(&existing).Error
		r.rep.Issues.Created++
	} else {
		// Jira 為準：覆寫所有欄位；新工具裡刪掉的也救回來（父層在第二輪重接）
		// 點數：Jira 有填才覆寫，沒填保留本地填的（使用者決定）；類型變成不能填點數時清掉（DB 有 CHECK）
		if existing.DeletedAt != nil {
			r.rep.Issues.Restored++
		}
		err = r.tx.Exec(`UPDATE issues SET number = ?, type = ?, status = ?, priority = ?, summary = ?, description = ?,
	assignee_id = ?, reporter_id = ?, labels = ?::jsonb, due_date = ?, sprint_id = ?, parent_id = NULL,
	story_points = CASE WHEN ? THEN COALESCE(?, story_points) END,
	created_at = ?, updated_at = ?, deleted_at = NULL
WHERE id = ?`, number, typ, status, priority, summary, desc, assignee, reporter, string(labelsJSON), due, sprintID,
			typ.HasPoints(), points, created, updated, existing.ID).Error
		r.rep.Issues.Updated++
	}
	if err != nil {
		return nil, err
	}
	return &importedIssue{id: existing.ID, typ: typ, jira: j}, nil
}

// reportMissing：以前匯入過、這次 Jira 沒有的工單，只列出來不刪（使用者決定）。
func (r *run) reportMissing(jiraIssues []JiraIssue) error {
	ids := make([]int64, 0, len(jiraIssues))
	for _, j := range jiraIssues {
		id, _ := parseJiraID(j.ID)
		ids = append(ids, id)
	}
	q := r.tx.Table("issues").Where("jira_id IS NOT NULL AND deleted_at IS NULL")
	if len(ids) > 0 {
		q = q.Where("jira_id NOT IN ?", ids)
	}
	var numbers []int64
	if err := q.Order("number").Pluck("number", &numbers).Error; err != nil {
		return err
	}
	for _, n := range numbers {
		r.rep.MissingInJira = append(r.rep.MissingInJira, issue.Key(n))
	}
	return nil
}

// importComments 用 jira_id upsert 留言；Jira 為準覆寫內容。新工具自己的留言（jira_id 是 NULL）不動。
func (r *run) importComments() error {
	for _, imp := range r.imported {
		for _, c := range imp.jira.Fields.Comment.Comments {
			jiraID, err := parseJiraID(c.ID)
			if err != nil {
				return fmt.Errorf("%s 的留言 id 格式不對: %w", imp.jira.Key, err)
			}
			body, unknown := ADFToMarkdown(c.Body)
			if len(unknown) > 0 {
				r.rep.warn("%s 的留言 %s 有不認得的格式 %v，只保留文字", imp.jira.Key, c.ID, unknown)
			}
			if body == "" {
				body = "（空白留言）"
			}
			author, err := r.user(c.Author)
			if err != nil {
				return err
			}
			created, err := parseJiraTime(c.Created)
			if err != nil {
				return fmt.Errorf("%s 的留言時間格式不對: %w", imp.jira.Key, err)
			}
			updated, err := parseJiraTime(c.Updated)
			if err != nil {
				updated = created
			}
			var existing struct{ ID int64 }
			if err := r.tx.Raw(`SELECT id FROM comments WHERE jira_id = ?`, jiraID).Scan(&existing).Error; err != nil {
				return err
			}
			if existing.ID == 0 {
				err = r.tx.Exec(`INSERT INTO comments (issue_id, author_id, body, created_at, updated_at, jira_id) VALUES (?, ?, ?, ?, ?, ?)`,
					imp.id, author, body, created, updated, jiraID).Error
				r.rep.Comments.Created++
			} else {
				err = r.tx.Exec(`UPDATE comments SET issue_id = ?, author_id = ?, body = ?, created_at = ?, updated_at = ? WHERE id = ?`,
					imp.id, author, body, created, updated, existing.ID).Error
				r.rep.Comments.Updated++
			}
			if err != nil {
				return err
			}
		}
	}
	return nil
}

// importAttachments：已匯入過的（jira_id 已存在）不重新下載；新的下載後用 attachment.Store 存檔，
// storage_key 格式與內容判斷類型都跟上傳一致。超過上限的略過。DryRun 不下載。
func (r *run) importAttachments() error {
	for _, imp := range r.imported {
		for _, a := range imp.jira.Fields.Attachment {
			jiraID, err := parseJiraID(a.ID)
			if err != nil {
				return fmt.Errorf("%s 的附件 id 格式不對: %w", imp.jira.Key, err)
			}
			var existing struct{ ID int64 }
			if err := r.tx.Raw(`SELECT id FROM attachments WHERE jira_id = ?`, jiraID).Scan(&existing).Error; err != nil {
				return err
			}
			if existing.ID != 0 {
				if err := r.tx.Exec(`UPDATE attachments SET issue_id = ? WHERE id = ?`, imp.id, existing.ID).Error; err != nil {
					return err
				}
				r.rep.Attachments.Updated++
				continue
			}
			if a.Size > attachment.MaxSize {
				r.rep.warn("%s 的附件 %s 超過 20MB，略過", imp.jira.Key, a.Filename)
				r.rep.Attachments.Skipped++
				continue
			}
			r.rep.Attachments.Created++
			// 先對應上傳者再判斷試跑，試跑報告的成員數才會跟正式跑一樣
			uploader, err := r.user(a.Author)
			if err != nil {
				return err
			}
			if r.opts.DryRun {
				continue
			}
			created, err := parseJiraTime(a.Created)
			if err != nil {
				return fmt.Errorf("%s 的附件時間格式不對: %w", imp.jira.Key, err)
			}
			body, err := r.src.Attachment(r.ctx, a.ID)
			if err != nil {
				return fmt.Errorf("下載 %s 的附件 %s 失敗: %w", imp.jira.Key, a.Filename, err)
			}
			key, size, contentType, err := attachment.Store(r.opts.AttachmentsDir, body)
			body.Close()
			if err != nil {
				return fmt.Errorf("存 %s 的附件 %s 失敗: %w", imp.jira.Key, a.Filename, err)
			}
			r.written = append(r.written, filepath.Join(r.opts.AttachmentsDir, key))
			if err := r.tx.Exec(`INSERT INTO attachments (issue_id, uploader_id, filename, content_type, size, storage_key, created_at, jira_id)
VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, imp.id, uploader, attachment.CleanFilename(a.Filename), contentType, size, key, created, jiraID).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

// warnLocalChildren：新工具自己建（jira_id 是 NULL）、掛在匯入單底下的子項目，
// 在 Jira 改了類型後可能已不合層級；不動它，只警告請人工調整。
func (r *run) warnLocalChildren() error {
	var rows []struct {
		Child, Parent         int64
		ChildType, ParentType issue.Type
	}
	if err := r.tx.Raw(`SELECT c.number AS child, p.number AS parent, c.type AS child_type, p.type AS parent_type
FROM issues c JOIN issues p ON p.id = c.parent_id
WHERE c.jira_id IS NULL AND c.deleted_at IS NULL AND p.jira_id IS NOT NULL ORDER BY c.number`).Scan(&rows).Error; err != nil {
		return err
	}
	for _, row := range rows {
		if err := issue.CheckParent(row.ChildType, &row.ParentType); err != nil {
			r.rep.warn("%s（新工具自己建的）掛在 %s 底下已不符合層級規則（%v），請手動調整", issue.Key(row.Child), issue.Key(row.Parent), err)
		}
	}
	return nil
}

// reportMissingChildren：這次有匯入的工單上，Jira 已刪掉、新工具還留著的留言、附件、關聯，只列出來不刪（使用者決定）。
// 工單本身在 Jira 已沒有的，只列在 MissingInJira。
func (r *run) reportMissingChildren(jiraIssues []JiraIssue) error {
	var issueIDs, commentIDs, attachmentIDs, linkIDs []int64
	for _, j := range jiraIssues {
		id, _ := parseJiraID(j.ID)
		issueIDs = append(issueIDs, id)
		for _, c := range j.Fields.Comment.Comments {
			if id, err := parseJiraID(c.ID); err == nil {
				commentIDs = append(commentIDs, id)
			}
		}
		for _, a := range j.Fields.Attachment {
			if id, err := parseJiraID(a.ID); err == nil {
				attachmentIDs = append(attachmentIDs, id)
			}
		}
		for _, l := range j.Fields.IssueLinks {
			if id, err := parseJiraID(l.ID); err == nil {
				linkIDs = append(linkIDs, id)
			}
		}
	}
	// NOT IN 空清單在 SQL 裡不合法，用 -1（不可能的 id）墊
	orNone := func(ids []int64) []int64 {
		if len(ids) == 0 {
			return []int64{-1}
		}
		return ids
	}

	var comments []struct {
		Number int64
		JiraID int64
	}
	if err := r.tx.Raw(`SELECT i.number, c.jira_id FROM comments c JOIN issues i ON i.id = c.issue_id
WHERE c.jira_id IS NOT NULL AND c.jira_id NOT IN ? AND i.jira_id IN ? ORDER BY i.number, c.jira_id`,
		orNone(commentIDs), orNone(issueIDs)).Scan(&comments).Error; err != nil {
		return err
	}
	for _, c := range comments {
		r.rep.MissingComments = append(r.rep.MissingComments, fmt.Sprintf("%s 的留言 %d", issue.Key(c.Number), c.JiraID))
	}

	var attachments []struct {
		Number   int64
		Filename string
	}
	if err := r.tx.Raw(`SELECT i.number, a.filename FROM attachments a JOIN issues i ON i.id = a.issue_id
WHERE a.jira_id IS NOT NULL AND a.jira_id NOT IN ? AND i.jira_id IN ? ORDER BY i.number, a.jira_id`,
		orNone(attachmentIDs), orNone(issueIDs)).Scan(&attachments).Error; err != nil {
		return err
	}
	for _, a := range attachments {
		r.rep.MissingAttachments = append(r.rep.MissingAttachments, fmt.Sprintf("%s 的附件 %s", issue.Key(a.Number), a.Filename))
	}

	var links []struct {
		Source, Target int64
		Type           string
	}
	if err := r.tx.Raw(`SELECT s.number AS source, t.number AS target, l.type FROM issue_links l
JOIN issues s ON s.id = l.source_id JOIN issues t ON t.id = l.target_id
WHERE l.jira_id IS NOT NULL AND l.jira_id NOT IN ? AND s.jira_id IN ? ORDER BY s.number, t.number`,
		orNone(linkIDs), orNone(issueIDs)).Scan(&links).Error; err != nil {
		return err
	}
	for _, l := range links {
		r.rep.MissingLinks = append(r.rep.MissingLinks, fmt.Sprintf("%s %s %s", issue.Key(l.Source), l.Type, issue.Key(l.Target)))
	}
	return nil
}
