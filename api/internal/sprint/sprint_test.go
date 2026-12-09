package sprint_test

import (
	"fmt"
	"net/http"
	"sync"
	"testing"
	"time"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

type sprintJSON struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	State string `json:"state"`
}

func createSprint(t *testing.T, e *testutil.Env, token, name string) sprintJSON {
	t.Helper()
	w := e.Do("POST", "/api/sprints", token, map[string]any{"name": name})
	if w.Code != http.StatusCreated {
		t.Fatalf("建立 Sprint 應回 201，實際 %d: %s", w.Code, w.Body)
	}
	var s sprintJSON
	testutil.Decode(t, w, &s)
	return s
}

func createIssue(t *testing.T, e *testutil.Env, token string, body map[string]any) string {
	t.Helper()
	w := e.Do("POST", "/api/issues", token, body)
	if w.Code != http.StatusCreated {
		t.Fatalf("建立單應回 201，實際 %d: %s", w.Code, w.Body)
	}
	var i struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, w, &i)
	return i.Key
}

func TestOnlyOneActiveSprint(t *testing.T) {
	e := testutil.NewEnv(t, "sprint")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	token := e.Login("ruby", "ruby-pass")
	s1 := createSprint(t, e, token, "IINI 衝刺 1")
	s2 := createSprint(t, e, token, "IINI 衝刺 2")

	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s1.ID), token, map[string]any{}); w.Code != http.StatusOK {
		t.Fatalf("開始第一個 Sprint 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s2.ID), token, map[string]any{}); w.Code != http.StatusBadRequest {
		t.Fatalf("已有進行中的 Sprint 時再開始一個應回 400，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s1.ID), token, map[string]any{}); w.Code != http.StatusBadRequest {
		t.Fatalf("重複開始同一個 Sprint 應回 400，實際 %d: %s", w.Code, w.Body)
	}

	// 結束後才能開始下一個
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/complete", s1.ID), token, map[string]any{"move_to": nil}); w.Code != http.StatusOK {
		t.Fatalf("結束 Sprint 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s2.ID), token, map[string]any{}); w.Code != http.StatusOK {
		t.Fatalf("前一個結束後開始下一個應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var active int64
	e.DB.Raw(`SELECT count(*) FROM sprints WHERE state = 'active'`).Scan(&active)
	if active != 1 {
		t.Fatalf("應剛好 1 個進行中的 Sprint，實際 %d", active)
	}
}

func TestMoveIssueIntoSprint(t *testing.T) {
	e := testutil.NewEnv(t, "sprint")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	token := e.Login("ruby", "ruby-pass")
	s := createSprint(t, e, token, "IINI 衝刺 1")
	epic := createIssue(t, e, token, map[string]any{"type": "epic", "summary": "Epic"})
	story := createIssue(t, e, token, map[string]any{"type": "story", "summary": "Story", "parent_key": epic})
	sub := createIssue(t, e, token, map[string]any{"type": "subtask", "summary": "Sub-task", "parent_key": story})

	if w := e.Do("PATCH", "/api/issues/"+story, token, map[string]any{"sprint_id": s.ID}); w.Code != http.StatusOK {
		t.Fatalf("把 Story 排進 Sprint 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var list []struct {
		Key      string `json:"key"`
		SprintID *int64 `json:"sprint_id"`
	}
	testutil.Decode(t, e.Do("GET", fmt.Sprintf("/api/issues?sprint=%d", s.ID), token, nil), &list)
	if len(list) != 1 || list[0].Key != story || list[0].SprintID == nil || *list[0].SprintID != s.ID {
		t.Fatalf("Sprint 裡應只有 %s，實際 %+v", story, list)
	}
	testutil.Decode(t, e.Do("GET", "/api/issues?sprint=none&type=story,task,bug,feature", token, nil), &list)
	if len(list) != 0 {
		t.Fatalf("Backlog 應為空，實際 %+v", list)
	}

	for _, c := range []struct{ name, key string }{{"Epic", epic}, {"Sub-task", sub}} {
		if w := e.Do("PATCH", "/api/issues/"+c.key, token, map[string]any{"sprint_id": s.ID}); w.Code != http.StatusBadRequest {
			t.Errorf("%s排進 Sprint 應回 400，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}
	if w := e.Do("PATCH", "/api/issues/"+story, token, map[string]any{"sprint_id": 999}); w.Code != http.StatusBadRequest {
		t.Errorf("排進不存在的 Sprint 應回 400，實際 %d: %s", w.Code, w.Body)
	}

	// 移回 Backlog
	if w := e.Do("PATCH", "/api/issues/"+story, token, map[string]any{"sprint_id": nil}); w.Code != http.StatusOK {
		t.Fatalf("移回 Backlog 應回 200，實際 %d: %s", w.Code, w.Body)
	}

	// 已結束的 Sprint 不能再排單
	e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s.ID), token, map[string]any{})
	e.Do("POST", fmt.Sprintf("/api/sprints/%d/complete", s.ID), token, map[string]any{"move_to": nil})
	if w := e.Do("PATCH", "/api/issues/"+story, token, map[string]any{"sprint_id": s.ID}); w.Code != http.StatusBadRequest {
		t.Errorf("排進已結束的 Sprint 應回 400，實際 %d: %s", w.Code, w.Body)
	}
}

// 一人結束 Sprint（未完成移到 S2），同時另一人把單移到 S2，不能死鎖。
func TestCompleteAndMoveNoDeadlock(t *testing.T) {
	e := testutil.NewEnv(t, "sprint")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	token := e.Login("ruby", "ruby-pass")

	for round := 0; round < 20; round++ {
		s1 := createSprint(t, e, token, fmt.Sprintf("R%d-1", round))
		s2 := createSprint(t, e, token, fmt.Sprintf("R%d-2", round))
		keys := make([]string, 3)
		for k := range keys {
			keys[k] = createIssue(t, e, token, map[string]any{"type": "story", "summary": "x", "sprint_id": s1.ID})
		}
		e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s1.ID), token, map[string]any{})

		codes := make([]int, len(keys)+1)
		var wg sync.WaitGroup
		wg.Add(len(codes))
		go func() {
			defer wg.Done()
			codes[0] = e.Do("POST", fmt.Sprintf("/api/sprints/%d/complete", s1.ID), token, map[string]any{"move_to": s2.ID}).Code
		}()
		for k, key := range keys {
			go func() {
				defer wg.Done()
				codes[k+1] = e.Do("PATCH", "/api/issues/"+key, token, map[string]any{"sprint_id": s2.ID}).Code
			}()
		}
		wg.Wait()
		for _, c := range codes {
			if c != http.StatusOK {
				t.Fatalf("第 %d 輪結束 Sprint 與搬單同時進行應都回 200，實際 %v", round, codes)
			}
		}
	}
}

func TestCompleteRollsBackIssueMovesWhenSprintCloseFails(t *testing.T) {
	e := testutil.NewEnv(t, "sprint")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	token := e.Login("ruby", "ruby-pass")
	source := createSprint(t, e, token, "來源")
	target := createSprint(t, e, token, "目標")
	key := createIssue(t, e, token, map[string]any{"type": "story", "summary": "未完成", "sprint_id": source.ID})
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", source.ID), token, map[string]any{}); w.Code != http.StatusOK {
		t.Fatalf("開始 Sprint 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if err := e.DB.Exec("ALTER TABLE sprints ADD CONSTRAINT test_reject_sprint_close CHECK (state <> 'closed')").Error; err != nil {
		t.Fatal(err)
	}
	path := fmt.Sprintf("/api/sprints/%d/complete", source.ID)
	if w := e.Do("POST", path, token, map[string]any{"move_to": target.ID}); w.Code != http.StatusInternalServerError {
		t.Fatalf("結束 Sprint 應回 500，實際 %d: %s", w.Code, w.Body)
	}
	t.Cleanup(func() {
		if err := e.DB.Exec("ALTER TABLE sprints DROP CONSTRAINT IF EXISTS test_reject_sprint_close").Error; err != nil {
			t.Error(err)
		}
	})
	var issues []struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, e.Do("GET", fmt.Sprintf("/api/issues?sprint=%d", source.ID), token, nil), &issues)
	if len(issues) != 1 || issues[0].Key != key {
		t.Fatalf("工單 %s 應留在來源 Sprint %d，實際 %v", key, source.ID, issues)
	}
	var state string
	if err := e.DB.Table("sprints").Where("id = ?", source.ID).Pluck("state", &state).Error; err != nil {
		t.Fatal(err)
	}
	if state != "active" {
		t.Fatalf("來源 Sprint 應維持 active，實際 %s", state)
	}
	if err := e.DB.Exec("ALTER TABLE sprints DROP CONSTRAINT test_reject_sprint_close").Error; err != nil {
		t.Fatal(err)
	}
	w := e.Do("POST", path, token, map[string]any{"move_to": target.ID})
	if w.Code != http.StatusOK {
		t.Fatalf("重試應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var result struct {
		Moved int64 `json:"moved"`
	}
	testutil.Decode(t, w, &result)
	if result.Moved != 1 {
		t.Fatalf("重試應搬移一張工單，實際 %d", result.Moved)
	}
}

// 已結束 Sprint 裡沒 Done 的單算 Backlog；也能改成大型工作（順便移出舊 Sprint）。
func TestClosedSprintUnfinishedIsBacklog(t *testing.T) {
	e := testutil.NewEnv(t, "sprint")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	token := e.Login("ruby", "ruby-pass")
	s := createSprint(t, e, token, "IINI 衝刺 1")
	reopened := createIssue(t, e, token, map[string]any{"type": "story", "summary": "重新打開", "sprint_id": s.ID, "status": "done"})
	done := createIssue(t, e, token, map[string]any{"type": "story", "summary": "維持 Done", "sprint_id": s.ID, "status": "done"})
	e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s.ID), token, map[string]any{})
	e.Do("POST", fmt.Sprintf("/api/sprints/%d/complete", s.ID), token, map[string]any{"move_to": nil})

	if w := e.Do("PATCH", "/api/issues/"+reopened, token, map[string]any{"status": "todo"}); w.Code != http.StatusOK {
		t.Fatalf("重新打開應回 200，實際 %d", w.Code)
	}
	var list []struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, e.Do("GET", "/api/issues?sprint=none", token, nil), &list)
	got := map[string]bool{}
	for _, i := range list {
		got[i.Key] = true
	}
	if !got[reopened] {
		t.Errorf("已結束 Sprint 裡重新打開的 %s 應出現在 Backlog，實際 %v", reopened, list)
	}
	// Backlog 只看沒 Done 的是前端的事；API 的 sprint=none 也會回 Done 的，這裡只確認重新打開的有出現

	w := e.Do("PATCH", "/api/issues/"+done, token, map[string]any{"type": "epic"})
	if w.Code != http.StatusOK {
		t.Fatalf("已結束 Sprint 裡的單改成 Epic 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var d struct {
		SprintID *int64 `json:"sprint_id"`
	}
	testutil.Decode(t, w, &d)
	if d.SprintID != nil {
		t.Errorf("改成 Epic 後應移出舊 Sprint，實際 sprint_id=%d", *d.SprintID)
	}
}

// 開始 Sprint 一律從今天開始；結束日＝今天＋原計畫長度（沒有就 14 天）。
func TestStartDates(t *testing.T) {
	e := testutil.NewEnv(t, "sprint")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	token := e.Login("ruby", "ruby-pass")
	y, m, d := time.Now().Date()
	today := time.Date(y, m, d, 0, 0, 0, 0, time.Local)
	ymd := func(t time.Time) string { return t.Format("2006-01-02") }

	start := func(id int64, body map[string]any) (int, map[string]any) {
		w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", id), token, body)
		var s map[string]any
		testutil.Decode(t, w, &s)
		return w.Code, s
	}
	complete := func(id int64) {
		e.Do("POST", fmt.Sprintf("/api/sprints/%d/complete", id), token, map[string]any{"move_to": nil})
	}

	// 有計畫日期（10 天）：從今天開始，長度沿用 10 天
	w := e.Do("POST", "/api/sprints", token, map[string]any{"name": "計畫", "start_date": "2026-01-01", "end_date": "2026-01-11"})
	var planned sprintJSON
	testutil.Decode(t, w, &planned)
	code, s := start(planned.ID, map[string]any{})
	if code != http.StatusOK || s["start_date"] != ymd(today) || s["end_date"] != ymd(today.AddDate(0, 0, 10)) {
		t.Fatalf("有計畫日期時應從今天開始、長度 10 天，實際 %d %v", code, s)
	}
	complete(planned.ID)

	// 沒有計畫日期：今天 + 14 天
	plain := createSprint(t, e, token, "沒有日期")
	code, s = start(plain.ID, map[string]any{})
	if code != http.StatusOK || s["start_date"] != ymd(today) || s["end_date"] != ymd(today.AddDate(0, 0, 14)) {
		t.Fatalf("沒有計畫日期時應今天起 14 天，實際 %d %v", code, s)
	}
	complete(plain.ID)

	// 結束日早於今天（開始日）回 400，不能默默改掉
	bad := createSprint(t, e, token, "錯的結束日")
	if code, s = start(bad.ID, map[string]any{"end_date": ymd(today.AddDate(0, 0, -1))}); code != http.StatusBadRequest {
		t.Fatalf("結束日早於開始日應回 400，實際 %d %v", code, s)
	}
}

// 建立、開始、結束、改日期只給管理員；成員仍能改名稱與目標（使用者決定）。
func TestSprintAdminOnly(t *testing.T) {
	e := testutil.NewEnv(t, "sprint")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	e.SeedUser("mia", "mia-pass", user.RoleMember)
	admin := e.Login("ruby", "ruby-pass")
	member := e.Login("mia", "mia-pass")
	s := createSprint(t, e, admin, "IINI 衝刺 1")

	if w := e.Do("POST", "/api/sprints", member, map[string]any{}); w.Code != http.StatusForbidden {
		t.Errorf("成員建立 Sprint 應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s.ID), member, map[string]any{}); w.Code != http.StatusForbidden {
		t.Errorf("成員開始 Sprint 應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("PATCH", fmt.Sprintf("/api/sprints/%d", s.ID), member, map[string]any{"goal": "成員改目標"}); w.Code != http.StatusOK {
		t.Errorf("成員改 Sprint 目標應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("PATCH", fmt.Sprintf("/api/sprints/%d", s.ID), member, map[string]any{"end_date": "2030-01-01"}); w.Code != http.StatusForbidden {
		t.Errorf("成員改 Sprint 日期應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("PATCH", fmt.Sprintf("/api/sprints/%d", s.ID), admin, map[string]any{"start_date": "2030-01-01", "end_date": "2030-01-10"}); w.Code != http.StatusOK {
		t.Errorf("管理員改 Sprint 日期應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/start", s.ID), admin, map[string]any{}); w.Code != http.StatusOK {
		t.Fatalf("管理員開始 Sprint 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", fmt.Sprintf("/api/sprints/%d/complete", s.ID), member, map[string]any{"move_to": nil}); w.Code != http.StatusForbidden {
		t.Errorf("成員結束 Sprint 應回 403，實際 %d: %s", w.Code, w.Body)
	}
	var state string
	e.DB.Raw(`SELECT state FROM sprints WHERE id = ?`, s.ID).Scan(&state)
	if state != "active" {
		t.Errorf("成員結束被擋後應仍是 active，實際 %s", state)
	}
}
