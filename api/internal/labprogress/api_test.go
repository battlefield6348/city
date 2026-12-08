package labprogress_test

import (
	"testing"
	"time"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

type lesson struct {
	Lesson     string    `json:"lesson"`
	MaxStep    int       `json:"max_step"`
	DoneAt     *string   `json:"done_at"`
	Solved     []string  `json:"solved"`
	LastSeenAt time.Time `json:"last_seen_at"`
}

type member struct {
	ID      int64    `json:"id"`
	Name    string   `json:"name"`
	Lessons []lesson `json:"lessons"`
}

func TestLabProgressOnlyMovesForwardAndIsPrivate(t *testing.T) {
	e := testutil.NewEnv(t, "labprogress")
	e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	aliceID := e.SeedUser("alice", "alice-pass", user.RoleMember)
	e.SeedUser("bob", "bob-pass", user.RoleMember)
	e.SeedUser("view", "view-pass", user.RoleViewer)
	boss, alice, bob, view := e.Login("boss", "boss-pass"), e.Login("alice", "alice-pass"), e.Login("bob", "bob-pass"), e.Login("view", "view-pass")

	put := func(token, path string, body any) int {
		return e.Do("PUT", "/api/lab/progress/"+path, token, body).Code
	}
	if c := put(alice, "http", map[string]any{"step": 3, "solved": []string{"q1", "q0"}}); c != 204 {
		t.Fatalf("記錄 %d", c)
	}
	// 往回看、重送舊的、匯入不會倒退；答對取聯集；看完時間只記第一次
	if c := put(alice, "http", map[string]any{"step": 1, "done": true, "solved": []string{"q0", "c0:1"}}); c != 204 {
		t.Fatalf("再記 %d", c)
	}
	var mine []lesson
	testutil.Decode(t, e.Do("GET", "/api/lab/progress", alice, nil), &mine)
	if len(mine) != 1 || mine[0].MaxStep != 3 || mine[0].DoneAt == nil || len(mine[0].Solved) != 3 || mine[0].Solved[0] != "c0:1" {
		t.Fatalf("合併結果 %+v", mine)
	}
	first := *mine[0].DoneAt
	put(alice, "http", map[string]any{"done": true})
	testutil.Decode(t, e.Do("GET", "/api/lab/progress", alice, nil), &mine)
	if *mine[0].DoneAt != first {
		t.Fatalf("看完時間被改 %s → %s", first, *mine[0].DoneAt)
	}
	// 沒有新進度（回頭看、重送）不更新最後時間；有新的一步才更新
	seen := mine[0].LastSeenAt
	put(alice, "http", map[string]any{"step": 2, "solved": []string{"q0"}})
	testutil.Decode(t, e.Do("GET", "/api/lab/progress", alice, nil), &mine)
	if !mine[0].LastSeenAt.Equal(seen) {
		t.Fatalf("沒新進度卻更新最後時間 %s → %s", seen, mine[0].LastSeenAt)
	}
	put(alice, "http", map[string]any{"step": 4})
	testutil.Decode(t, e.Do("GET", "/api/lab/progress", alice, nil), &mine)
	if !mine[0].LastSeenAt.After(seen) {
		t.Fatalf("有新進度沒更新最後時間 %s", mine[0].LastSeenAt)
	}

	// 檢視者也記得到自己的
	if c := put(view, "sql", map[string]any{"step": 0}); c != 204 {
		t.Fatalf("檢視者記錄 %d", c)
	}
	// 別人看不到 alice 的
	testutil.Decode(t, e.Do("GET", "/api/lab/progress", bob, nil), &mine)
	if len(mine) != 0 {
		t.Fatalf("bob 看到別人的 %+v", mine)
	}
	if c := e.Do("GET", "/api/lab/progress/all", bob, nil).Code; c != 403 {
		t.Fatalf("成員看總表 %d", c)
	}
	if c := e.Do("GET", "/api/lab/progress", "", nil).Code; c != 401 {
		t.Fatalf("沒登入 %d", c)
	}

	// 管理員看得到每個人，含沒看過任何課的
	var all []member
	testutil.Decode(t, e.Do("GET", "/api/lab/progress/all", boss, nil), &all)
	if len(all) != 4 {
		t.Fatalf("總表人數 %d", len(all))
	}
	for _, m := range all {
		if m.ID == aliceID && (len(m.Lessons) != 1 || m.Lessons[0].MaxStep != 4) {
			t.Fatalf("alice 的紀錄 %+v", m)
		}
		if m.Name == "bob" && len(m.Lessons) != 0 {
			t.Fatalf("bob 不該有紀錄 %+v", m)
		}
	}

	// 已移除的帳號不在總表
	e.DB.Exec("UPDATE users SET active = false, deleted_at = now() WHERE username = 'bob'")
	testutil.Decode(t, e.Do("GET", "/api/lab/progress/all", boss, nil), &all)
	if len(all) != 3 {
		t.Fatalf("移除後人數 %d", len(all))
	}
}

func TestLabProgressRejectsBadInput(t *testing.T) {
	e := testutil.NewEnv(t, "labprogress")
	e.SeedUser("alice", "alice-pass", user.RoleMember)
	alice := e.Login("alice", "alice-pass")
	many := make([]string, 201)
	for i := range many {
		many[i] = "q1"
	}
	for name, tc := range map[string]struct {
		path string
		body any
	}{
		"課程代號":   {"HTTP", map[string]any{}},
		"步數負的":   {"http", map[string]any{"step": -1}},
		"步數太大":   {"http", map[string]any{"step": 500}},
		"題號格式":   {"http", map[string]any{"solved": []string{"http:q0"}}},
		"題目太多":   {"http", map[string]any{"solved": many}},
		"不是JSON": {"http", "x"},
	} {
		if c := e.Do("PUT", "/api/lab/progress/"+tc.path, alice, tc.body).Code; c != 400 {
			t.Errorf("%s 應該 400，實際 %d", name, c)
		}
	}
}
