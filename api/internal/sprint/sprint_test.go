package sprint_test

import (
	"fmt"
	"net/http"
	"testing"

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
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	s1 := createSprint(t, e, token, "IINI 衝刺 1")
	s2 := createSprint(t, e, token, "IINI 衝刺 2")

	// member 就能開始 Sprint（使用者決定）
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
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	s := createSprint(t, e, token, "IINI 衝刺 1")
	epic := createIssue(t, e, token, map[string]any{"type": "epic", "summary": "大型工作"})
	story := createIssue(t, e, token, map[string]any{"type": "story", "summary": "Story", "parent_key": epic})
	sub := createIssue(t, e, token, map[string]any{"type": "subtask", "summary": "子任務", "parent_key": story})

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

	for _, c := range []struct{ name, key string }{{"大型工作", epic}, {"子任務", sub}} {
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
