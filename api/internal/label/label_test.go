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
	// color 為 null 回到自動配色；清不存在的也不報錯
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
