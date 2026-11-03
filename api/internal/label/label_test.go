package label_test

import (
	"net/http"
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func getColors(t *testing.T, e *testutil.Env, token string) map[string]string {
	t.Helper()
	w := e.Do("GET", "/api/labels/colors", token, nil)
	if w.Code != http.StatusOK {
		t.Fatalf("讀取標籤顏色應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var m map[string]string
	testutil.Decode(t, w, &m)
	return m
}

func TestSetUpdateAndClearColor(t *testing.T) {
	e := testutil.NewEnv(t, "label")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")

	if m := getColors(t, e, token); len(m) != 0 {
		t.Fatalf("一開始不該有顏色，實際 %v", m)
	}
	if w := e.Do("PUT", "/api/labels/colors", token, map[string]any{"name": " 前端 ", "color": "teal"}); w.Code != http.StatusOK {
		t.Fatalf("設定顏色應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if m := getColors(t, e, token); m["前端"] != "teal" {
		t.Fatalf("名稱前後空白要去掉，實際 %v", m)
	}
	// 同名再設一次是覆蓋，不是新增
	if w := e.Do("PUT", "/api/labels/colors", token, map[string]any{"name": "前端", "color": "pink"}); w.Code != http.StatusOK {
		t.Fatalf("覆蓋顏色應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if m := getColors(t, e, token); len(m) != 1 || m["前端"] != "pink" {
		t.Fatalf("覆蓋後應只有一筆 pink，實際 %v", m)
	}
	// color 為 null 回到預設灰色；清不存在的也不報錯
	if w := e.Do("PUT", "/api/labels/colors", token, map[string]any{"name": "前端", "color": nil}); w.Code != http.StatusOK {
		t.Fatalf("清除顏色應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("PUT", "/api/labels/colors", token, map[string]any{"name": "沒設過", "color": nil}); w.Code != http.StatusOK {
		t.Fatalf("清除沒設過的顏色應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if m := getColors(t, e, token); len(m) != 0 {
		t.Fatalf("清除後不該有顏色，實際 %v", m)
	}
}

func TestInvalidInput(t *testing.T) {
	e := testutil.NewEnv(t, "label")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")

	cases := []struct {
		name string
		body map[string]any
	}{
		{"不在色票裡", map[string]any{"name": "bug", "color": "orange"}},
		{"紅色保留給錯誤", map[string]any{"name": "bug", "color": "red"}},
		{"空名稱", map[string]any{"name": "  ", "color": "blue"}},
		{"名稱太長", map[string]any{"name": strings.Repeat("字", 51), "color": "blue"}},
	}
	for _, c := range cases {
		if w := e.Do("PUT", "/api/labels/colors", token, c.body); w.Code != http.StatusBadRequest {
			t.Errorf("%s 應回 400，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}
	if m := getColors(t, e, token); len(m) != 0 {
		t.Fatalf("驗證失敗不該寫入，實際 %v", m)
	}
	// 50 個字剛好可以
	if w := e.Do("PUT", "/api/labels/colors", token, map[string]any{"name": strings.Repeat("字", 50), "color": "blue"}); w.Code != http.StatusOK {
		t.Fatalf("50 個字應回 200，實際 %d: %s", w.Code, w.Body)
	}
}

func TestViewerReadOnlyAndAuth(t *testing.T) {
	e := testutil.NewEnv(t, "label")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("vera", "vera-pass", user.RoleViewer)
	member := e.Login("ruby", "ruby-pass")
	viewer := e.Login("vera", "vera-pass")

	if w := e.Do("PUT", "/api/labels/colors", member, map[string]any{"name": "bug", "color": "blue"}); w.Code != http.StatusOK {
		t.Fatalf("成員應能設定，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("PUT", "/api/labels/colors", viewer, map[string]any{"name": "bug", "color": "pink"}); w.Code != http.StatusForbidden {
		t.Fatalf("檢視者不能設定，應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if m := getColors(t, e, viewer); m["bug"] != "blue" {
		t.Fatalf("檢視者看得到顏色且不被改動，實際 %v", m)
	}
	if w := e.Do("GET", "/api/labels/colors", "", nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("沒登入應回 401，實際 %d", w.Code)
	}
}

func createIssue(t *testing.T, e *testutil.Env, token string, labels []string) string {
	t.Helper()
	w := e.Do("POST", "/api/issues", token, map[string]any{"type": "task", "summary": "測試單", "labels": labels})
	if w.Code != http.StatusCreated {
		t.Fatalf("建立單應回 201，實際 %d: %s", w.Code, w.Body)
	}
	var i struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, w, &i)
	return i.Key
}

func issueLabels(t *testing.T, e *testutil.Env, token, key string) []string {
	t.Helper()
	w := e.Do("GET", "/api/issues/"+key, token, nil)
	if w.Code != http.StatusOK {
		t.Fatalf("讀單應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var i struct {
		Labels []string `json:"labels"`
	}
	testutil.Decode(t, w, &i)
	return i.Labels
}

func equal(a, b []string) bool {
	if len(a) != len(b) {
		return false
	}
	for i := range a {
		if a[i] != b[i] {
			return false
		}
	}
	return true
}

func TestRenameAcrossIssuesKeepsOrderAndColor(t *testing.T) {
	e := testutil.NewEnv(t, "label")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	a := createIssue(t, e, token, []string{"x", "前端", "y"})
	b := createIssue(t, e, token, []string{"前端"})
	c := createIssue(t, e, token, []string{"後端"})
	e.Do("PUT", "/api/labels/colors", token, map[string]any{"name": "前端", "color": "teal"})

	w := e.Do("POST", "/api/labels/rename", token, map[string]any{"from": "前端", "to": " 網頁 "})
	if w.Code != http.StatusOK {
		t.Fatalf("改名應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var res struct {
		Updated int `json:"updated"`
	}
	testutil.Decode(t, w, &res)
	if res.Updated != 2 {
		t.Fatalf("應更新 2 張單，實際 %d", res.Updated)
	}
	if got := issueLabels(t, e, token, a); !equal(got, []string{"x", "網頁", "y"}) {
		t.Fatalf("改名後順序要保留，實際 %v", got)
	}
	if got := issueLabels(t, e, token, b); !equal(got, []string{"網頁"}) {
		t.Fatalf("實際 %v", got)
	}
	if got := issueLabels(t, e, token, c); !equal(got, []string{"後端"}) {
		t.Fatalf("別的標籤不能動，實際 %v", got)
	}
	// 顏色跟著新名稱，舊名稱的那一列不留
	m := getColors(t, e, token)
	if m["網頁"] != "teal" || len(m) != 1 {
		t.Fatalf("顏色應搬到新名稱，實際 %v", m)
	}
}

func TestRenameRules(t *testing.T) {
	e := testutil.NewEnv(t, "label")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("vera", "vera-pass", user.RoleViewer)
	token := e.Login("ruby", "ruby-pass")
	viewer := e.Login("vera", "vera-pass")
	a := createIssue(t, e, token, []string{"A", "待確認"})
	createIssue(t, e, token, []string{"B"})

	rename := func(tok, from, to string) int {
		return e.Do("POST", "/api/labels/rename", tok, map[string]any{"from": from, "to": to}).Code
	}
	if code := rename(token, "A", "B"); code != http.StatusConflict {
		t.Errorf("新名稱已有人用應回 409，實際 %d", code)
	}
	if got := issueLabels(t, e, token, a); !equal(got, []string{"A", "待確認"}) {
		t.Errorf("被擋下不能改到資料，實際 %v", got)
	}
	if code := rename(token, "待確認", "別的"); code != http.StatusBadRequest {
		t.Errorf("待確認不能改名，應回 400，實際 %d", code)
	}
	if code := rename(token, "A", "A"); code != http.StatusBadRequest {
		t.Errorf("新舊名稱相同應回 400，實際 %d", code)
	}
	if code := rename(token, "A", "  "); code != http.StatusBadRequest {
		t.Errorf("空白名稱應回 400，實際 %d", code)
	}
	if code := rename(token, "A", strings.Repeat("字", 51)); code != http.StatusBadRequest {
		t.Errorf("名稱太長應回 400，實際 %d", code)
	}
	if code := rename(token, "不存在", "C"); code != http.StatusNotFound {
		t.Errorf("沒有單在用應回 404，實際 %d", code)
	}
	if code := rename(viewer, "A", "C"); code != http.StatusForbidden {
		t.Errorf("檢視者不能改名，應回 403，實際 %d", code)
	}
	// 也不能改成待確認：等於把這些單全標成待確認，之後 UI 回不去
	if code := rename(token, "A", "待確認"); code != http.StatusBadRequest {
		t.Errorf("不能改成待確認，應回 400，實際 %d", code)
	}
	if code := rename(token, "B", "待確認"); code != http.StatusBadRequest {
		t.Errorf("待確認沒人用時也不能改過去，應回 400，實際 %d", code)
	}
}

func TestRenameDedupesAndIncludesDeleted(t *testing.T) {
	e := testutil.NewEnv(t, "label")
	e.SeedUser("ruby", "ruby-pass", user.RoleAdmin)
	token := e.Login("ruby", "ruby-pass")
	// 已刪除的單同時有舊名稱與新名稱：不算衝突，改名後只留一個
	both := createIssue(t, e, token, []string{"old", "new"})
	if w := e.Do("DELETE", "/api/issues/"+both, token, nil); w.Code >= 300 {
		t.Fatalf("刪單失敗 %d: %s", w.Code, w.Body)
	}
	createIssue(t, e, token, []string{"old"})
	if w := e.Do("POST", "/api/labels/rename", token, map[string]any{"from": "old", "to": "new"}); w.Code != http.StatusOK {
		t.Fatalf("已刪除單上的新名稱不算衝突，應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var labels string
	e.DB.Raw(`SELECT labels::text FROM issues WHERE deleted_at IS NOT NULL LIMIT 1`).Scan(&labels)
	if labels != `["new"]` {
		t.Fatalf("已刪除的單也要改名且去掉重複，實際 %s", labels)
	}
}

func TestRenameDropsStaleColorOfNewName(t *testing.T) {
	e := testutil.NewEnv(t, "label")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	createIssue(t, e, token, []string{"bar"})
	// foo 曾經設過顏色、後來沒有任何單在用，那一列還留著
	e.Do("PUT", "/api/labels/colors", token, map[string]any{"name": "foo", "color": "pink"})

	if w := e.Do("POST", "/api/labels/rename", token, map[string]any{"from": "bar", "to": "foo"}); w.Code != http.StatusOK {
		t.Fatalf("改名應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if m := getColors(t, e, token); len(m) != 0 {
		t.Fatalf("bar 沒設過顏色，改名成 foo 後不該繼承舊顏色，實際 %v", m)
	}
}
