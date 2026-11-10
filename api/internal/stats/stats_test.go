package stats_test

import (
	"fmt"
	"net/http"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

type member struct {
	ID              int64   `json:"id"`
	Name            string  `json:"name"`
	Sprints         int64   `json:"sprints"`
	DoneCount       int64   `json:"done_count"`
	DonePoints      float64 `json:"done_points"`
	DoneUnestimated int64   `json:"done_unestimated"`
	OpenCount       int64   `json:"open_count"`
	OpenPoints      float64 `json:"open_points"`
	Reported        int64   `json:"reported"`
}

type summary struct {
	SprintOptions []struct {
		ID int64 `json:"id"`
	} `json:"sprint_options"`
	Epics []struct {
		Key        string  `json:"key"`
		Total      int64   `json:"total"`
		Done       int64   `json:"done"`
		Points     float64 `json:"points"`
		DonePoints float64 `json:"done_points"`
	} `json:"epics"`
	Members []member `json:"members"`
}

// seed 建兩個已結束的 Sprint、一個未開始的；一張 Epic 底下：
//   - S1：ann 的 Story（3 點，完成）；一張有 Sub-task 的 Story（ann 負責父工單，Sub-task 由 bob 2 點、cat 未估點完成）
//   - S2：bob 的 Bug（1 點，完成）、ann 的 Story（5 點，未完成）
//   - 未開始的 Sprint：bob 的 Story（8 點，完成）——不算進任何期間
//   - Backlog：沒指派、沒估點的 Story
func seed(t *testing.T, e *testutil.Env) (ids map[string]int64, s1, s2 int64) {
	t.Helper()
	ids = map[string]int64{
		"ann": e.SeedUser("ann", "ann-pass", user.RoleMember),
		"bob": e.SeedUser("bob", "bob-pass", user.RoleMember),
		"cat": e.SeedUser("cat", "cat-pass", user.RoleMember),
		"vic": e.SeedUser("vic", "vic-pass", user.RoleViewer),
	}
	exec := func(q string, args ...any) {
		t.Helper()
		if err := e.DB.Exec(q, args...).Error; err != nil {
			t.Fatal(err)
		}
	}
	scan := func(q string, args ...any) int64 {
		t.Helper()
		var id int64
		if err := e.DB.Raw(q, args...).Scan(&id).Error; err != nil {
			t.Fatal(err)
		}
		return id
	}
	s1 = scan(`INSERT INTO sprints (name, state, start_date) VALUES ('S1', 'closed', '2026-10-01') RETURNING id`)
	s2 = scan(`INSERT INTO sprints (name, state, start_date) VALUES ('S2', 'closed', '2026-10-15') RETURNING id`)
	future := scan(`INSERT INTO sprints (name, state) VALUES ('S3', 'future') RETURNING id`)
	epic := scan(`INSERT INTO issues (type, summary) VALUES ('epic', '會員服務') RETURNING id`)
	issue := func(typ, status string, parent, sprint, assignee any, points any) int64 {
		return scan(`INSERT INTO issues (type, status, summary, parent_id, sprint_id, assignee_id, reporter_id, story_points)
VALUES (?, ?, 'x', ?, ?, ?, ?, ?) RETURNING id`, typ, status, parent, sprint, assignee, ids["ann"], points)
	}
	issue("story", "done", epic, s1, ids["ann"], 3)
	split := issue("story", "done", epic, s1, ids["ann"], 2)
	issue("subtask", "done", split, nil, ids["bob"], 2)
	issue("subtask", "done", split, nil, ids["cat"], nil)
	issue("bug", "done", epic, s2, ids["bob"], 1)
	issue("story", "in_progress", epic, s2, ids["ann"], 5)
	issue("story", "done", epic, future, ids["bob"], 8)
	exec(`INSERT INTO issues (type, summary, parent_id) VALUES ('story', '沒估點', ?)`, epic)
	// 已刪除的不算
	exec(`INSERT INTO issues (type, status, summary, parent_id, sprint_id, assignee_id, deleted_at) VALUES ('story', 'done', 'x', ?, ?, ?, now())`, epic, s1, ids["ann"])
	return ids, s1, s2
}

func get(t *testing.T, e *testutil.Env, token, path string) summary {
	t.Helper()
	w := e.Do("GET", path, token, nil)
	if w.Code != http.StatusOK {
		t.Fatalf("%s 應回 200，實際 %d: %s", path, w.Code, w.Body)
	}
	var s summary
	testutil.Decode(t, w, &s)
	return s
}

func find(t *testing.T, s summary, id int64) member {
	t.Helper()
	for _, m := range s.Members {
		if m.ID == id {
			return m
		}
	}
	t.Fatalf("成員 %d 不在統計裡", id)
	return member{}
}

func TestOnlyAdmin(t *testing.T) {
	e := testutil.NewEnv(t, "stats")
	e.SeedUser("ann", "ann-pass", user.RoleMember)
	member := e.Login("ann", "ann-pass")
	if w := e.Do("GET", "/api/stats", member, nil); w.Code != http.StatusForbidden {
		t.Fatalf("一般成員應回 403，實際 %d", w.Code)
	}
	if w := e.Do("GET", "/api/stats", "", nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("沒登入應回 401，實際 %d", w.Code)
	}
	e.SeedUser("vic", "vic-pass", user.RoleViewer)
	if w := e.Do("GET", "/api/stats", e.Login("vic", "vic-pass"), nil); w.Code != http.StatusForbidden {
		t.Fatalf("檢視者應回 403，實際 %d", w.Code)
	}
	// 管理員的 API token 也擋（使用者決定維持）
	e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	w := e.Do("POST", "/api/tokens", e.Login("boss", "boss-pass"), map[string]any{"name": "ai", "read_only": true})
	var tok struct {
		Token string `json:"token"`
	}
	testutil.Decode(t, w, &tok)
	if tok.Token == "" {
		t.Fatalf("建 token 失敗：%d %s", w.Code, w.Body)
	}
	for _, path := range []string{"/api/stats", "/api/stats/members/1"} {
		if w := e.Do("GET", path, tok.Token, nil); w.Code != http.StatusForbidden {
			t.Fatalf("管理員的 API token 打 %s 應回 403，實際 %d", path, w.Code)
		}
	}
}

func TestMemberAttribution(t *testing.T) {
	e := testutil.NewEnv(t, "stats")
	ids, _, s2 := seed(t, e)
	e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	token := e.Login("boss", "boss-pass")

	all := get(t, e, token, "/api/stats")
	if len(all.SprintOptions) != 2 {
		t.Fatalf("Sprint 選項只列已開始的，應 2 個，實際 %d", len(all.SprintOptions))
	}
	ann := find(t, all, ids["ann"])
	// 拆了 Sub-task 的父工單不算 ann 的；未開始 Sprint 的不算
	if ann.DoneCount != 1 || ann.DonePoints != 3 || ann.Sprints != 2 || ann.OpenCount != 1 || ann.OpenPoints != 5 {
		t.Fatalf("ann 應完成 1 張 3 點、參與 2 個 Sprint、手上 1 張 5 點，實際 %+v", ann)
	}
	if ann.Reported != 6 {
		t.Fatalf("ann 回報的期間內工單（含 Sub-task）應 6 張，實際 %d", ann.Reported)
	}
	bob := find(t, all, ids["bob"])
	if bob.DoneCount != 2 || bob.DonePoints != 3 || bob.Sprints != 2 {
		t.Fatalf("bob 應完成 Sub-task 2 點與 Bug 1 點、參與 2 個 Sprint，實際 %+v", bob)
	}
	cat := find(t, all, ids["cat"])
	if cat.DoneCount != 1 || cat.DonePoints != 0 || cat.DoneUnestimated != 1 || cat.Sprints != 1 {
		t.Fatalf("cat 應完成 1 張未估點、參與 1 個 Sprint，實際 %+v", cat)
	}
	for _, m := range all.Members {
		if m.ID == ids["vic"] {
			t.Fatal("沒有工作項的檢視者不該列出")
		}
	}

	only := get(t, e, token, fmt.Sprintf("/api/stats?sprints=%d", s2))
	if b := find(t, only, ids["bob"]); b.DoneCount != 1 || b.DonePoints != 1 || b.Sprints != 1 {
		t.Fatalf("只選 S2 時 bob 只完成 Bug 1 點，實際 %+v", b)
	}
	if a := find(t, only, ids["ann"]); a.DoneCount != 0 || a.OpenCount != 1 {
		t.Fatalf("手上工單不受期間影響，ann 仍有 1 張，實際 %+v", a)
	}

	for _, path := range []string{"/api/stats?sprints=abc", "/api/stats?sprints=0", "/api/stats/members/abc"} {
		if w := e.Do("GET", path, token, nil); w.Code != http.StatusBadRequest {
			t.Fatalf("%s 應回 400，實際 %d", path, w.Code)
		}
	}
}

func TestEpics(t *testing.T) {
	e := testutil.NewEnv(t, "stats")
	seed(t, e)
	e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	s := get(t, e, e.Login("boss", "boss-pass"), "/api/stats")
	if len(s.Epics) != 1 {
		t.Fatalf("應有 1 個 Epic，實際 %d", len(s.Epics))
	}
	ep := s.Epics[0]
	// Story 層級：annDone 3、split 2、bug 1、ann 未完成 5、未開始 Sprint 的 8、Backlog 沒估點
	if ep.Total != 6 || ep.Done != 4 || ep.Points != 19 || ep.DonePoints != 14 {
		t.Fatalf("Epic 完成度不對：%+v", ep)
	}
}

func TestMemberItems(t *testing.T) {
	e := testutil.NewEnv(t, "stats")
	ids, _, _ := seed(t, e)
	e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	token := e.Login("boss", "boss-pass")
	w := e.Do("GET", fmt.Sprintf("/api/stats/members/%d", ids["bob"]), token, nil)
	if w.Code != http.StatusOK {
		t.Fatalf("明細應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var body struct {
		Done []struct {
			Key        string  `json:"key"`
			ParentKey  *string `json:"parent_key"`
			SprintName *string `json:"sprint_name"`
		} `json:"done"`
		Open []any `json:"open"`
	}
	testutil.Decode(t, w, &body)
	if len(body.Done) != 2 || len(body.Open) != 0 {
		t.Fatalf("bob 期間內完成 2 張（未開始 Sprint 的不算）、手上 0 張，實際 %+v", body)
	}
	var sub int
	for _, d := range body.Done {
		if d.ParentKey != nil {
			sub++
			if d.SprintName == nil || *d.SprintName != "S1" {
				t.Fatalf("Sub-task 的 Sprint 要用父工單的 S1，實際 %+v", d)
			}
		}
	}
	if sub != 1 {
		t.Fatalf("應有 1 張 Sub-task 帶父工單單號，實際 %d", sub)
	}
}

// 邊界情況：Sub-task 全刪掉時父工單算回自己；掛在 Epic 底下或父工單已刪除的 Sub-task 不算任何人；
// 點數加總不能有浮點誤差；停用帳號照列、已刪除帳號不列；檢視者有工作項才列。
func TestAttributionEdges(t *testing.T) {
	e := testutil.NewEnv(t, "stats")
	ids := map[string]int64{
		"ann":  e.SeedUser("ann", "ann-pass", user.RoleMember),
		"off":  e.SeedUser("off", "off-pass", user.RoleMember),
		"gone": e.SeedUser("gone", "gone-pass", user.RoleMember),
		"vic":  e.SeedUser("vic", "vic-pass", user.RoleViewer),
	}
	e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	scan := func(q string, args ...any) int64 {
		t.Helper()
		var id int64
		if err := e.DB.Raw(q, args...).Scan(&id).Error; err != nil {
			t.Fatal(err)
		}
		return id
	}
	exec := func(q string, args ...any) {
		t.Helper()
		if err := e.DB.Exec(q, args...).Error; err != nil {
			t.Fatal(err)
		}
	}
	s1 := scan(`INSERT INTO sprints (name, state, start_date) VALUES ('S1', 'closed', '2026-10-01') RETURNING id`)
	epic := scan(`INSERT INTO issues (type, summary) VALUES ('epic', 'E') RETURNING id`)
	issue := func(typ, status string, parent, sprint, assignee, points any) int64 {
		return scan(`INSERT INTO issues (type, status, summary, parent_id, sprint_id, assignee_id, story_points)
VALUES (?, ?, 'x', ?, ?, ?, ?) RETURNING id`, typ, status, parent, sprint, assignee, points)
	}
	// Sub-task 全刪掉：父工單算回 ann 自己（0.1 點）
	p := issue("story", "done", epic, s1, ids["ann"], 0.1)
	exec(`INSERT INTO issues (type, status, summary, parent_id, assignee_id, deleted_at) VALUES ('subtask', 'done', 'x', ?, ?, now())`, p, ids["vic"])
	issue("task", "done", epic, s1, ids["ann"], 0.2)
	// 掛在 Epic 底下的 Sub-task、孤兒 Sub-task：不是工作項
	issue("subtask", "done", epic, nil, ids["vic"], nil)
	issue("subtask", "done", nil, nil, ids["vic"], nil)
	// 父工單已刪除、Sub-task 沒刪（Jira 匯入可能出現）：不算
	dead := issue("story", "done", epic, s1, ids["off"], 1)
	issue("subtask", "done", dead, nil, ids["vic"], nil)
	exec(`UPDATE issues SET deleted_at = now() WHERE id = ?`, dead)
	issue("bug", "done", epic, s1, ids["off"], 1)
	issue("bug", "done", epic, s1, ids["gone"], 1)
	exec(`UPDATE users SET active = false WHERE id = ?`, ids["off"])
	exec(`UPDATE users SET active = false, deleted_at = now() WHERE id = ?`, ids["gone"])

	s := get(t, e, e.Login("boss", "boss-pass"), "/api/stats")
	if a := find(t, s, ids["ann"]); a.DoneCount != 2 || a.DonePoints != 0.3 || a.Sprints != 1 {
		t.Fatalf("ann 應完成 2 張 0.3 點（Sub-task 全刪的父工單算回自己），實際 %+v", a)
	}
	if o := find(t, s, ids["off"]); o.DoneCount != 1 {
		t.Fatalf("停用帳號照列、只算未刪除的工單，實際 %+v", o)
	}
	for _, m := range s.Members {
		if m.ID == ids["gone"] || m.ID == ids["vic"] {
			t.Fatalf("已刪除帳號、沒有工作項的檢視者不該列出：%+v", m)
		}
	}
}
