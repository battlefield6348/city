package issue_test

import (
	"net/http"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

type issueJSON struct {
	Key         string   `json:"key"`
	Type        string   `json:"type"`
	Status      string   `json:"status"`
	Priority    string   `json:"priority"`
	Summary     string   `json:"summary"`
	Description string   `json:"description"`
	Labels      []string `json:"labels"`
	DueDate     *string  `json:"due_date"`
	ParentKey   *string  `json:"parent_key"`
	AssigneeID  *int64   `json:"assignee_id"`
	ReporterID  *int64   `json:"reporter_id"`
	Children    []struct {
		Key string `json:"key"`
	} `json:"children"`
}

func create(t *testing.T, e *testutil.Env, token string, body map[string]any) issueJSON {
	t.Helper()
	w := e.Do("POST", "/api/issues", token, body)
	if w.Code != http.StatusCreated {
		t.Fatalf("建立 %v 應回 201，實際 %d: %s", body, w.Code, w.Body)
	}
	var got issueJSON
	testutil.Decode(t, w, &got)
	return got
}

func TestCreateUpdateGet(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	memberID := e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")

	s := create(t, e, token, map[string]any{"type": "story", "summary": "  首頁改版  ", "description": "## 目標\n- 改版"})
	if s.Key != "IINI-1" || s.Summary != "首頁改版" || s.Status != "todo" || s.Priority != "medium" {
		t.Fatalf("新單的單號、標題、預設狀態與優先度不對: %+v", s)
	}
	if s.ReporterID == nil || *s.ReporterID != memberID {
		t.Fatalf("回報人應為建立者 %d，實際 %v", memberID, s.ReporterID)
	}
	if next := create(t, e, token, map[string]any{"type": "task", "summary": "第二張"}); next.Key != "IINI-2" {
		t.Fatalf("單號應遞增為 IINI-2，實際 %s", next.Key)
	}

	w := e.Do("PATCH", "/api/issues/"+s.Key, token, map[string]any{
		"status": "in_progress", "assignee_id": memberID, "labels": []string{"P0", "P0", " 會議 "}, "due_date": "2026-10-31",
	})
	if w.Code != http.StatusOK {
		t.Fatalf("修改應回 200，實際 %d: %s", w.Code, w.Body)
	}

	w = e.Do("GET", "/api/issues/"+s.Key, token, nil)
	var got issueJSON
	testutil.Decode(t, w, &got)
	if got.Status != "in_progress" || got.AssigneeID == nil || *got.AssigneeID != memberID ||
		got.DueDate == nil || *got.DueDate != "2026-10-31" || len(got.Labels) != 2 || got.Description != "## 目標\n- 改版" {
		t.Fatalf("查詢結果與修改不符: %+v", got)
	}

	// 送 null 代表清空；沒給的欄位不動
	e.Do("PATCH", "/api/issues/"+s.Key, token, map[string]any{"due_date": nil, "assignee_id": nil})
	testutil.Decode(t, e.Do("GET", "/api/issues/"+s.Key, token, nil), &got)
	if got.DueDate != nil || got.AssigneeID != nil || got.Status != "in_progress" {
		t.Fatalf("清空到期日與負責人後狀態不對: %+v", got)
	}

	var list []issueJSON
	testutil.Decode(t, e.Do("GET", "/api/issues?status=in_progress", token, nil), &list)
	if len(list) != 1 || list[0].Key != s.Key {
		t.Fatalf("依狀態篩選應只回 %s，實際 %+v", s.Key, list)
	}
}

func TestParentRules(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")

	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "大型工作"})
	story := create(t, e, token, map[string]any{"type": "story", "summary": "Story", "parent_key": epic.Key})
	sub := create(t, e, token, map[string]any{"type": "subtask", "summary": "子任務", "parent_key": story.Key})
	if sub.ParentKey == nil || *sub.ParentKey != story.Key {
		t.Fatalf("子任務的父層應為 %s，實際 %v", story.Key, sub.ParentKey)
	}

	for _, c := range []struct {
		name string
		body map[string]any
	}{
		{"子任務沒有父層", map[string]any{"type": "subtask", "summary": "x"}},
		{"子任務掛在大型工作底下", map[string]any{"type": "subtask", "summary": "x", "parent_key": epic.Key}},
		{"子任務掛在子任務底下", map[string]any{"type": "subtask", "summary": "x", "parent_key": sub.Key}},
		{"Story 掛在 Story 底下", map[string]any{"type": "story", "summary": "x", "parent_key": story.Key}},
		{"大型工作有父層", map[string]any{"type": "epic", "summary": "x", "parent_key": epic.Key}},
		{"父層不存在", map[string]any{"type": "story", "summary": "x", "parent_key": "IINI-999"}},
	} {
		if w := e.Do("POST", "/api/issues", token, c.body); w.Code != http.StatusBadRequest {
			t.Errorf("%s應回 400，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}

	// 改類型不能讓既有子項目變得不合法：Story 底下有子任務，不能改成大型工作
	if w := e.Do("PATCH", "/api/issues/"+story.Key, token, map[string]any{"type": "epic", "parent_key": nil}); w.Code != http.StatusBadRequest {
		t.Errorf("有子任務的 Story 改成大型工作應回 400，實際 %d: %s", w.Code, w.Body)
	}

	var got issueJSON
	testutil.Decode(t, e.Do("GET", "/api/issues/"+epic.Key, token, nil), &got)
	if len(got.Children) != 1 || got.Children[0].Key != story.Key {
		t.Fatalf("大型工作的子項目應為 %s，實際 %+v", story.Key, got.Children)
	}
}

func TestValidation(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	s := create(t, e, token, map[string]any{"type": "story", "summary": "Story"})

	for _, c := range []struct {
		name, method, path string
		body               map[string]any
	}{
		{"缺標題", "POST", "/api/issues", map[string]any{"type": "story"}},
		{"標題只有空白", "POST", "/api/issues", map[string]any{"type": "story", "summary": "   "}},
		{"類型不合法", "POST", "/api/issues", map[string]any{"type": "milestone", "summary": "x"}},
		{"狀態不合法", "POST", "/api/issues", map[string]any{"type": "story", "summary": "x", "status": "blocked"}},
		{"修改成不合法狀態", "PATCH", "/api/issues/" + s.Key, map[string]any{"status": "blocked"}},
		{"修改成空標題", "PATCH", "/api/issues/" + s.Key, map[string]any{"summary": ""}},
		{"到期日格式錯", "PATCH", "/api/issues/" + s.Key, map[string]any{"due_date": "10/31"}},
		{"負責人不存在", "PATCH", "/api/issues/" + s.Key, map[string]any{"assignee_id": 999}},
	} {
		if w := e.Do(c.method, c.path, token, c.body); w.Code != http.StatusBadRequest {
			t.Errorf("%s應回 400，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}
	if w := e.Do("GET", "/api/issues", "", nil); w.Code != http.StatusUnauthorized {
		t.Errorf("未登入查詢應回 401，實際 %d", w.Code)
	}
}

func TestDeletePermission(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	admin, member := e.Login("admin", "admin-pass"), e.Login("ruby", "ruby-pass")

	epic := create(t, e, member, map[string]any{"type": "epic", "summary": "大型工作"})
	story := create(t, e, member, map[string]any{"type": "story", "summary": "Story", "parent_key": epic.Key})

	if w := e.Do("DELETE", "/api/issues/"+story.Key, member, nil); w.Code != http.StatusForbidden {
		t.Errorf("member 刪除應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("DELETE", "/api/issues/"+epic.Key, admin, nil); w.Code != http.StatusBadRequest {
		t.Errorf("刪除還有子項目的大型工作應回 400，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("DELETE", "/api/issues/"+story.Key, admin, nil); w.Code != http.StatusNoContent {
		t.Fatalf("admin 刪除應回 204，實際 %d: %s", w.Code, w.Body)
	}

	// 軟刪除：查不到、清單不列，但資料還在
	if w := e.Do("GET", "/api/issues/"+story.Key, member, nil); w.Code != http.StatusNotFound {
		t.Errorf("刪除後查詢應回 404，實際 %d", w.Code)
	}
	var list []issueJSON
	testutil.Decode(t, e.Do("GET", "/api/issues", member, nil), &list)
	if len(list) != 1 || list[0].Key != epic.Key {
		t.Errorf("刪除後清單應只剩 %s，實際 %+v", epic.Key, list)
	}
	var deletedAt *string
	e.DB.Raw(`SELECT deleted_at::text FROM issues WHERE number = 2`).Scan(&deletedAt)
	if deletedAt == nil {
		t.Fatal("刪除應為軟刪除（資料保留、deleted_at 有值）")
	}

	// 子項目刪掉後大型工作就能刪；admin 可救回
	if w := e.Do("DELETE", "/api/issues/"+epic.Key, admin, nil); w.Code != http.StatusNoContent {
		t.Errorf("子項目都刪除後應能刪大型工作，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", "/api/issues/"+story.Key+"/restore", member, nil); w.Code != http.StatusForbidden {
		t.Errorf("member 救回應回 403，實際 %d", w.Code)
	}
	if w := e.Do("POST", "/api/issues/"+epic.Key+"/restore", admin, nil); w.Code != http.StatusOK {
		t.Errorf("admin 救回應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("GET", "/api/issues/"+epic.Key, member, nil); w.Code != http.StatusOK {
		t.Errorf("救回後應查得到，實際 %d", w.Code)
	}
}
