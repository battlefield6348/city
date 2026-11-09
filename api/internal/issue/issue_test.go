package issue_test

import (
	"fmt"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"sync"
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
	// 只有詳細資料有
	ParentSummary *string  `json:"parent_summary"`
	AssigneeID    *int64   `json:"assignee_id"`
	ReporterID    *int64   `json:"reporter_id"`
	StoryPoints   *float64 `json:"story_points"`
	Children      []struct {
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

	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "Epic"})
	story := create(t, e, token, map[string]any{"type": "story", "summary": "Story", "parent_key": epic.Key})
	sub := create(t, e, token, map[string]any{"type": "subtask", "summary": "Sub-task", "parent_key": story.Key})
	if sub.ParentKey == nil || *sub.ParentKey != story.Key {
		t.Fatalf("Sub-task 的父層應為 %s，實際 %v", story.Key, sub.ParentKey)
	}
	if sub.ParentSummary == nil || *sub.ParentSummary != "Story" {
		t.Fatalf("詳細資料應帶父層標題 Story，實際 %v", sub.ParentSummary)
	}
	if epic.ParentSummary != nil {
		t.Fatalf("沒有父層時不應帶父層標題，實際 %v", *epic.ParentSummary)
	}

	for _, c := range []struct {
		name string
		body map[string]any
	}{
		{"Sub-task 沒有父層", map[string]any{"type": "subtask", "summary": "x"}},
		{"Sub-task 掛在 Epic 底下", map[string]any{"type": "subtask", "summary": "x", "parent_key": epic.Key}},
		{"Sub-task 掛在 Sub-task 底下", map[string]any{"type": "subtask", "summary": "x", "parent_key": sub.Key}},
		{"Story 掛在 Story 底下", map[string]any{"type": "story", "summary": "x", "parent_key": story.Key}},
		{"Epic 有父層", map[string]any{"type": "epic", "summary": "x", "parent_key": epic.Key}},
		{"父層不存在", map[string]any{"type": "story", "summary": "x", "parent_key": "IINI-999"}},
	} {
		if w := e.Do("POST", "/api/issues", token, c.body); w.Code != http.StatusBadRequest {
			t.Errorf("%s應回 400，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}

	// 改類型不能讓既有子項目變得不合法：Story 底下有子任務，不能改成大型工作
	if w := e.Do("PATCH", "/api/issues/"+story.Key, token, map[string]any{"type": "epic", "parent_key": nil}); w.Code != http.StatusBadRequest {
		t.Errorf("有 Sub-task 的 Story 改成 Epic 應回 400，實際 %d: %s", w.Code, w.Body)
	}

	var got issueJSON
	testutil.Decode(t, e.Do("GET", "/api/issues/"+epic.Key, token, nil), &got)
	if len(got.Children) != 1 || got.Children[0].Key != story.Key {
		t.Fatalf("Epic 的子項目應為 %s，實際 %+v", story.Key, got.Children)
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

	epic := create(t, e, member, map[string]any{"type": "epic", "summary": "Epic"})
	story := create(t, e, member, map[string]any{"type": "story", "summary": "Story", "parent_key": epic.Key})

	if w := e.Do("DELETE", "/api/issues/"+story.Key, member, nil); w.Code != http.StatusForbidden {
		t.Errorf("member 刪除應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("DELETE", "/api/issues/"+epic.Key, admin, nil); w.Code != http.StatusBadRequest {
		t.Errorf("刪除還有子項目的 Epic 應回 400，實際 %d: %s", w.Code, w.Body)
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
		t.Errorf("子項目都刪除後應能刪 Epic，實際 %d: %s", w.Code, w.Body)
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

// 救回子項目時，父層類型可能已經改過；不能救回成不合法的層級。
func TestRestoreChecksHierarchy(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	admin := e.Login("admin", "admin-pass")

	story := create(t, e, admin, map[string]any{"type": "story", "summary": "Story"})
	sub := create(t, e, admin, map[string]any{"type": "subtask", "summary": "Sub-task", "parent_key": story.Key})
	if w := e.Do("DELETE", "/api/issues/"+sub.Key, admin, nil); w.Code != http.StatusNoContent {
		t.Fatalf("刪除 Sub-task 應回 204，實際 %d", w.Code)
	}
	// 已刪除的子項目不擋改類型（使用者決定）
	if w := e.Do("PATCH", "/api/issues/"+story.Key, admin, map[string]any{"type": "epic"}); w.Code != http.StatusOK {
		t.Fatalf("底下只有已刪除子項目時改類型應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", "/api/issues/"+sub.Key+"/restore", admin, nil); w.Code != http.StatusBadRequest {
		t.Fatalf("Sub-task 救回到 Epic 底下應回 400，實際 %d: %s", w.Code, w.Body)
	}
}

// 兩個人同時互相加關聯（A→B、B→A）不能死鎖。
func TestConcurrentLinksNoDeadlock(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")

	for round := 0; round < 20; round++ {
		a := create(t, e, token, map[string]any{"type": "task", "summary": "A"})
		b := create(t, e, token, map[string]any{"type": "task", "summary": "B"})
		codes := make([]int, 2)
		var wg sync.WaitGroup
		wg.Add(2)
		go func() {
			defer wg.Done()
			codes[0] = e.Do("POST", "/api/issues/"+a.Key+"/links", token, map[string]any{"type": "relates", "target_key": b.Key}).Code
		}()
		go func() {
			defer wg.Done()
			codes[1] = e.Do("POST", "/api/issues/"+b.Key+"/links", token, map[string]any{"type": "blocks", "target_key": a.Key}).Code
		}()
		wg.Wait()
		if codes[0] != http.StatusCreated || codes[1] != http.StatusCreated {
			t.Fatalf("第 %d 輪同時互相加關聯應都回 201，實際 %v", round, codes)
		}
	}
}

type linkJSON struct {
	ID        int64  `json:"id"`
	Type      string `json:"type"`
	Direction string `json:"direction"`
	Issue     struct {
		Key string `json:"key"`
	} `json:"issue"`
}

func TestLinks(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	admin, member := e.Login("admin", "admin-pass"), e.Login("ruby", "ruby-pass")
	a := create(t, e, member, map[string]any{"type": "task", "summary": "A"})
	b := create(t, e, member, map[string]any{"type": "task", "summary": "B"})
	c := create(t, e, member, map[string]any{"type": "task", "summary": "C"})

	links := func(key string) []linkJSON {
		t.Helper()
		var d struct {
			Links []linkJSON `json:"links"`
		}
		testutil.Decode(t, e.Do("GET", "/api/issues/"+key, member, nil), &d)
		return d.Links
	}

	if w := e.Do("POST", "/api/issues/"+a.Key+"/links", member, map[string]any{"type": "blocks", "target_key": b.Key}); w.Code != http.StatusCreated {
		t.Fatalf("新增關聯應回 201，實際 %d: %s", w.Code, w.Body)
	}
	if l := links(a.Key); len(l) != 1 || l[0].Direction != "outward" || l[0].Issue.Key != b.Key {
		t.Fatalf("A 應看到 outward blocks B，實際 %+v", l)
	}
	lb := links(b.Key)
	if len(lb) != 1 || lb[0].Direction != "inward" || lb[0].Issue.Key != a.Key {
		t.Fatalf("B 應看到 inward（被 A blocks），實際 %+v", lb)
	}
	for _, c := range []struct {
		name string
		body map[string]any
	}{
		{"重複關聯", map[string]any{"type": "blocks", "target_key": b.Key}},
		{"關聯自己", map[string]any{"type": "relates", "target_key": a.Key}},
		{"對象不存在", map[string]any{"type": "relates", "target_key": "IINI-999"}},
		{"類型不合法", map[string]any{"type": "parent", "target_key": b.Key}},
	} {
		if w := e.Do("POST", "/api/issues/"+a.Key+"/links", member, c.body); w.Code != http.StatusBadRequest {
			t.Errorf("%s應回 400，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}
	// 從另一端（B）也能刪
	if w := e.Do("DELETE", "/api/issues/"+b.Key+"/links/"+strconv.FormatInt(lb[0].ID, 10), member, nil); w.Code != http.StatusNoContent {
		t.Fatalf("從 B 刪關聯應回 204，實際 %d: %s", w.Code, w.Body)
	}
	if l := links(a.Key); len(l) != 0 {
		t.Fatalf("刪除後 A 不應有關聯，實際 %+v", l)
	}

	// 指向已刪除單的關聯看不到也刪不掉，救回後還在
	e.Do("POST", "/api/issues/"+a.Key+"/links", member, map[string]any{"type": "relates", "target_key": c.Key})
	hidden := links(a.Key)[0].ID
	e.Do("DELETE", "/api/issues/"+c.Key, admin, nil)
	if l := links(a.Key); len(l) != 0 {
		t.Fatalf("對方已刪除時不應顯示關聯，實際 %+v", l)
	}
	if w := e.Do("DELETE", "/api/issues/"+a.Key+"/links/"+strconv.FormatInt(hidden, 10), member, nil); w.Code != http.StatusNotFound {
		t.Errorf("刪除指向已刪除單的關聯應回 404，實際 %d", w.Code)
	}
	e.Do("POST", "/api/issues/"+c.Key+"/restore", admin, nil)
	if l := links(a.Key); len(l) != 1 || l[0].Issue.Key != c.Key {
		t.Fatalf("救回 C 後關聯應還在，實際 %+v", l)
	}
}

func TestSearchAndLabelFilter(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	pct := create(t, e, token, map[string]any{"type": "task", "summary": "完成率 50% 報表", "labels": []string{"會議 2026"}})
	create(t, e, token, map[string]any{"type": "task", "summary": "完成率報表"})

	keys := func(query string) []string {
		t.Helper()
		var list []issueJSON
		testutil.Decode(t, e.Do("GET", "/api/issues?"+query, token, nil), &list)
		out := []string{}
		for _, i := range list {
			out = append(out, i.Key)
		}
		return out
	}
	// % 要當成一般字元，不是萬用字元
	if got := keys("q=" + url.QueryEscape("50%")); len(got) != 1 || got[0] != pct.Key {
		t.Errorf("搜尋 50%% 應只回 %s，實際 %v", pct.Key, got)
	}
	if got := keys("q=" + url.QueryEscape("%")); len(got) != 1 || got[0] != pct.Key {
		t.Errorf("搜尋 %% 應只回標題含 %% 的 %s，實際 %v", pct.Key, got)
	}
	if got := keys("label=" + url.QueryEscape("會議 2026")); len(got) != 1 || got[0] != pct.Key {
		t.Errorf("標籤含空白應查得到 %s，實際 %v", pct.Key, got)
	}
	// 多個 label 是其中任一，而且跟其他條件是「而且」
	other := create(t, e, token, map[string]any{"type": "bug", "summary": "別的", "labels": []string{"前端,後端"}})
	if got := keys("label=" + url.QueryEscape("會議 2026") + "&label=" + url.QueryEscape("前端,後端")); len(got) != 2 {
		t.Errorf("兩個標籤應回 2 張，實際 %v", got)
	}
	if got := keys("type=bug&label=" + url.QueryEscape("會議 2026") + "&label=" + url.QueryEscape("前端,後端")); len(got) != 1 || got[0] != other.Key {
		t.Errorf("類型 + 多標籤應只回 %s，實際 %v", other.Key, got)
	}
	// 空值忽略（等於沒篩）
	if got := keys("label="); len(got) != 3 {
		t.Errorf("label= 應忽略、回全部 3 張，實際 %v", got)
	}
}

// 清單的 epic_key：Story 層級是父層、子任務是祖父層、大型工作與沒有父層的是空值；
// 只篩子任務（父層 Story 不在結果裡）也算得出來
func TestEpicKey(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "Epic"})
	story := create(t, e, token, map[string]any{"type": "story", "summary": "Story", "parent_key": epic.Key})
	sub := create(t, e, token, map[string]any{"type": "subtask", "summary": "Sub-task", "parent_key": story.Key})
	orphan := create(t, e, token, map[string]any{"type": "task", "summary": "沒有父層"})

	epicOf := func(query string) map[string]*string {
		t.Helper()
		var list []struct {
			Key     string  `json:"key"`
			EpicKey *string `json:"epic_key"`
		}
		testutil.Decode(t, e.Do("GET", "/api/issues"+query, token, nil), &list)
		out := map[string]*string{}
		for _, i := range list {
			out[i.Key] = i.EpicKey
		}
		return out
	}
	got := epicOf("")
	for _, c := range []struct {
		key  string
		want *string
	}{{story.Key, &epic.Key}, {sub.Key, &epic.Key}, {epic.Key, nil}, {orphan.Key, nil}} {
		g := got[c.key]
		if (g == nil) != (c.want == nil) || (g != nil && *g != *c.want) {
			t.Errorf("%s 的 epic_key 應為 %v，實際 %v", c.key, deref(c.want), deref(g))
		}
	}
	if g := epicOf("?type=subtask")[sub.Key]; g == nil || *g != epic.Key {
		t.Errorf("只篩 Sub-task 時 %s 的 epic_key 也應為 %s，實際 %v", sub.Key, epic.Key, deref(g))
	}
}

func TestStoryPoints(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	points := func(key string) *float64 {
		t.Helper()
		var got issueJSON
		testutil.Decode(t, e.Do("GET", "/api/issues/"+key, token, nil), &got)
		return got.StoryPoints
	}

	s := create(t, e, token, map[string]any{"type": "story", "summary": "有點數", "story_points": 0.5})
	if s.StoryPoints == nil || *s.StoryPoints != 0.5 {
		t.Fatalf("建立時帶 0.5 點，實際 %v", s.StoryPoints)
	}
	if w := e.Do("PATCH", "/api/issues/"+s.Key, token, map[string]any{"story_points": 8}); w.Code != http.StatusOK {
		t.Fatalf("改點數應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if p := points(s.Key); p == nil || *p != 8 {
		t.Fatalf("改成 8 點，實際 %v", p)
	}
	var list []issueJSON
	testutil.Decode(t, e.Do("GET", "/api/issues?type=story", token, nil), &list)
	if len(list) != 1 || list[0].StoryPoints == nil || *list[0].StoryPoints != 8 {
		t.Fatalf("清單應回傳點數 8，實際 %+v", list)
	}
	// 沒給不動、送 null 清空
	e.Do("PATCH", "/api/issues/"+s.Key, token, map[string]any{"summary": "改標題"})
	if p := points(s.Key); p == nil || *p != 8 {
		t.Fatalf("沒給點數時應維持 8，實際 %v", p)
	}
	e.Do("PATCH", "/api/issues/"+s.Key, token, map[string]any{"story_points": nil})
	if p := points(s.Key); p != nil {
		t.Fatalf("送 null 應清空點數，實際 %v", *p)
	}

	for _, v := range []any{-1, 1000, 1.25, "3"} {
		if w := e.Do("PATCH", "/api/issues/"+s.Key, token, map[string]any{"story_points": v}); w.Code != http.StatusBadRequest {
			t.Errorf("點數 %v 應回 400，實際 %d", v, w.Code)
		}
	}
	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "Epic"})
	if w := e.Do("POST", "/api/issues", token, map[string]any{"type": "epic", "summary": "x", "story_points": 3}); w.Code != http.StatusBadRequest {
		t.Errorf("Epic 建立時帶點數應回 400，實際 %d", w.Code)
	}
	if w := e.Do("PATCH", "/api/issues/"+epic.Key, token, map[string]any{"story_points": 3}); w.Code != http.StatusBadRequest {
		t.Errorf("Epic 填點數應回 400，實際 %d", w.Code)
	}
	// 子任務可以填點數（2026-10-28 使用者決定）
	sub := create(t, e, token, map[string]any{"type": "subtask", "summary": "Sub-task", "parent_key": s.Key, "story_points": 2})
	if sub.StoryPoints == nil || *sub.StoryPoints != 2 {
		t.Errorf("Sub-task 建立時帶 2 點，實際 %v", sub.StoryPoints)
	}
	if w := e.Do("PATCH", "/api/issues/"+sub.Key, token, map[string]any{"story_points": 1}); w.Code != http.StatusOK {
		t.Errorf("Sub-task 填點數應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if p := points(sub.Key); p == nil || *p != 1 {
		t.Errorf("Sub-task 改成 1 點，實際 %v", p)
	}
	// 同一次 PATCH 改成大型工作又給點數也擋
	task := create(t, e, token, map[string]any{"type": "task", "summary": "改類型", "story_points": 5})
	if w := e.Do("PATCH", "/api/issues/"+task.Key, token, map[string]any{"type": "epic", "story_points": 5}); w.Code != http.StatusBadRequest {
		t.Errorf("改成 Epic 同時給點數應回 400，實際 %d", w.Code)
	}

	// 改成大型工作時自動清空（使用者決定）；改成子任務保留
	if w := e.Do("PATCH", "/api/issues/"+task.Key, token, map[string]any{"type": "epic"}); w.Code != http.StatusOK {
		t.Fatalf("Task 改成 Epic 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if p := points(task.Key); p != nil {
		t.Errorf("改成 Epic 後點數應清空，實際 %v", *p)
	}
	bug := create(t, e, token, map[string]any{"type": "bug", "summary": "改 Sub-task", "story_points": 2})
	if w := e.Do("PATCH", "/api/issues/"+bug.Key, token, map[string]any{"type": "subtask", "parent_key": s.Key}); w.Code != http.StatusOK {
		t.Fatalf("Bug 改成 Sub-task 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if p := points(bug.Key); p == nil || *p != 2 {
		t.Errorf("改成 Sub-task 後點數應保留 2 點，實際 %v", p)
	}
}

func deref(s *string) string {
	if s == nil {
		return "null"
	}
	return *s
}

// 檢視者不能當負責人（使用者決定）；/people 標出誰能指派
func TestCannotAssignViewer(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	viewerID := e.SeedUser("pm", "pm-password", user.RoleViewer)
	token := e.Login("ruby", "ruby-pass")

	if w := e.Do("POST", "/api/issues", token, map[string]any{"type": "task", "summary": "x", "assignee_id": viewerID}); w.Code != http.StatusBadRequest {
		t.Errorf("建立時指派給檢視者應 400，實際 %d: %s", w.Code, w.Body)
	}
	s := create(t, e, token, map[string]any{"type": "task", "summary": "x"})
	if w := e.Do("PATCH", "/api/issues/"+s.Key, token, map[string]any{"assignee_id": viewerID}); w.Code != http.StatusBadRequest {
		t.Errorf("改負責人成檢視者應 400，實際 %d: %s", w.Code, w.Body)
	}

	var people []struct {
		Username   string `json:"username"`
		Assignable bool   `json:"assignable"`
	}
	testutil.Decode(t, e.Do("GET", "/api/people", token, nil), &people)
	for _, p := range people {
		if want := p.Username != "pm"; p.Assignable != want {
			t.Errorf("%s 的 assignable 應為 %v", p.Username, want)
		}
	}
}

// 負責人複選（S51-3）：逗號分隔多個 id 是 OR，加 none 連未指派一起；跟其他條件是 AND；非法值 400；不會繞過軟刪除
func TestAssigneeMultiFilter(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	aID := e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	bID := e.SeedUser("amy", "amy-pass", user.RoleMember)
	cID := e.SeedUser("ken", "ken-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	a := create(t, e, token, map[string]any{"type": "task", "summary": "a", "assignee_id": aID})
	b := create(t, e, token, map[string]any{"type": "bug", "summary": "b", "assignee_id": bID})
	create(t, e, token, map[string]any{"type": "task", "summary": "c", "assignee_id": cID})
	none := create(t, e, token, map[string]any{"type": "task", "summary": "none"})
	gone := create(t, e, token, map[string]any{"type": "task", "summary": "gone", "assignee_id": aID})
	e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	if w := e.Do("DELETE", "/api/issues/"+gone.Key, e.Login("boss", "boss-pass"), nil); w.Code != http.StatusNoContent && w.Code != http.StatusOK {
		t.Fatalf("刪單失敗 %d: %s", w.Code, w.Body)
	}

	keys := func(query string) map[string]bool {
		t.Helper()
		var list []issueJSON
		testutil.Decode(t, e.Do("GET", "/api/issues?"+query, token, nil), &list)
		out := map[string]bool{}
		for _, i := range list {
			out[i.Key] = true
		}
		return out
	}
	want := func(query string, ks ...string) {
		t.Helper()
		got := keys(query)
		if len(got) != len(ks) {
			t.Errorf("%s 應回 %v，實際 %v", query, ks, got)
			return
		}
		for _, k := range ks {
			if !got[k] {
				t.Errorf("%s 應含 %s，實際 %v", query, k, got)
			}
		}
	}
	want(fmt.Sprintf("assignee=%d", aID), a.Key) // 單值照舊；已刪除的 gone 不在裡面
	want(fmt.Sprintf("assignee=%d,%d", aID, bID), a.Key, b.Key)
	want(fmt.Sprintf("assignee=%d,none", aID), a.Key, none.Key)
	want("assignee=none", none.Key)
	want(fmt.Sprintf("assignee=%d,%d&type=bug", aID, bID), b.Key) // 跟類型是 AND
	want(fmt.Sprintf("assignee=%d,none&type=bug", aID))           // 未指派那段也受其他條件限制（OR 有括號）
	for _, bad := range []string{"abc", "1,x", "0", "-3", "1,,2"} {
		if w := e.Do("GET", "/api/issues?assignee="+url.QueryEscape(bad), token, nil); w.Code != http.StatusBadRequest {
			t.Errorf("assignee=%s 應 400，實際 %d", bad, w.Code)
		}
	}
}

// 清單回應的 child_assignee_ids：Story 底下未刪除的子任務有指派的負責人（去重、由小到大）；沒有就不帶（S78）
func TestChildAssigneeIDs(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	admin := e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	a := e.SeedUser("amy", "amy-pass", user.RoleMember)
	b := e.SeedUser("bob", "bob-pass", user.RoleMember)
	token := e.Login("admin", "admin-pass")
	story := create(t, e, token, map[string]any{"type": "story", "summary": "Story"})
	noKids := create(t, e, token, map[string]any{"type": "story", "summary": "沒有 Sub-task"})
	unassigned := create(t, e, token, map[string]any{"type": "story", "summary": "Sub-task 都沒指派"})
	for _, who := range []int64{b, a, b} {
		create(t, e, token, map[string]any{"type": "subtask", "summary": "Sub-task", "parent_key": story.Key, "assignee_id": who})
	}
	create(t, e, token, map[string]any{"type": "subtask", "summary": "沒指派", "parent_key": story.Key})
	deleted := create(t, e, token, map[string]any{"type": "subtask", "summary": "已刪除", "parent_key": story.Key, "assignee_id": admin})
	if w := e.Do("DELETE", "/api/issues/"+deleted.Key, token, nil); w.Code >= 300 {
		t.Fatalf("刪除 Sub-task 失敗 %d: %s", w.Code, w.Body)
	}
	create(t, e, token, map[string]any{"type": "subtask", "summary": "沒指派", "parent_key": unassigned.Key})

	var list []struct {
		Key              string  `json:"key"`
		Type             string  `json:"type"`
		ChildAssigneeIDs []int64 `json:"child_assignee_ids"`
	}
	testutil.Decode(t, e.Do("GET", "/api/issues", token, nil), &list)
	got := map[string][]int64{}
	for _, i := range list {
		got[i.Key] = i.ChildAssigneeIDs
	}
	want := []int64{a, b}
	if a > b {
		want = []int64{b, a}
	}
	if g := got[story.Key]; len(g) != 2 || g[0] != want[0] || g[1] != want[1] {
		t.Errorf("Story 的 child_assignee_ids 應為去重排序後的 %v（已刪除與沒指派的不算），實際 %v", want, g)
	}
	for _, key := range []string{noKids.Key, unassigned.Key} {
		if g := got[key]; len(g) != 0 {
			t.Errorf("%s 沒有有指派的 Sub-task，不該帶 child_assignee_ids，實際 %v", key, g)
		}
	}
	for _, i := range list {
		if i.Type == "subtask" && len(i.ChildAssigneeIDs) != 0 {
			t.Errorf("Sub-task %s 沒有子項目，不該帶 child_assignee_ids", i.Key)
		}
	}
}

// 清單的 parent 參數可以給多個單號（逗號分隔，其中任一），展開很多張 Story 的子任務時一個請求取回（S79）
func TestListByMultipleParents(t *testing.T) {
	e := testutil.NewEnv(t, "issue")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	a := create(t, e, token, map[string]any{"type": "story", "summary": "A"})
	b := create(t, e, token, map[string]any{"type": "story", "summary": "B"})
	c := create(t, e, token, map[string]any{"type": "story", "summary": "C"})
	subA1 := create(t, e, token, map[string]any{"type": "subtask", "summary": "A1", "parent_key": a.Key})
	subA2 := create(t, e, token, map[string]any{"type": "subtask", "summary": "A2", "parent_key": a.Key})
	subB1 := create(t, e, token, map[string]any{"type": "subtask", "summary": "B1", "parent_key": b.Key})
	create(t, e, token, map[string]any{"type": "subtask", "summary": "C1", "parent_key": c.Key})

	keys := func(query string) map[string]bool {
		t.Helper()
		w := e.Do("GET", "/api/issues"+query, token, nil)
		if w.Code != http.StatusOK {
			t.Fatalf("%s 應回 200，實際 %d: %s", query, w.Code, w.Body)
		}
		var list []struct {
			Key       string `json:"key"`
			ParentKey string `json:"parent_key"`
		}
		testutil.Decode(t, w, &list)
		out := map[string]bool{}
		for _, i := range list {
			out[i.Key] = true
		}
		return out
	}
	got := keys("?parent=" + a.Key + "," + strings.ToLower(b.Key))
	for _, want := range []string{subA1.Key, subA2.Key, subB1.Key} {
		if !got[want] {
			t.Errorf("parent=A,B 應包含 %s，實際 %v", want, got)
		}
	}
	if len(got) != 3 {
		t.Errorf("parent=A,B 應只有 A、B 底下的 3 個 Sub-task（不含 C 的），實際 %v", got)
	}
	if one := keys("?parent=" + a.Key); len(one) != 2 {
		t.Errorf("單一個 parent 要照舊，應有 2 個，實際 %v", one)
	}
	for _, bad := range []string{"?parent=" + a.Key + ",xxx", "?parent=" + a.Key + ",", "?parent=,"} {
		if w := e.Do("GET", "/api/issues"+bad, token, nil); w.Code != http.StatusBadRequest {
			t.Errorf("%s 應回 400，實際 %d", bad, w.Code)
		}
	}
	tooMany := make([]string, 301)
	for i := range tooMany {
		tooMany[i] = a.Key
	}
	if w := e.Do("GET", "/api/issues?parent="+strings.Join(tooMany, ","), token, nil); w.Code != http.StatusBadRequest {
		t.Errorf("超過上限應回 400，實際 %d", w.Code)
	}
}
