package notebook_test

import (
	"fmt"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
	"strings"
	"testing"
)

func TestNotebookSignedPostsAndDelete(t *testing.T) {
	e := testutil.NewEnv(t, "notebook")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	e.SeedUser("light", "member-pass", user.RoleMember)
	e.SeedUser("ryuk", "member-pass", user.RoleMember)
	e.SeedUser("viewer", "viewer-pass", user.RoleViewer)
	admin, light, ryuk, viewer := e.Login("admin", "admin-pass"), e.Login("light", "member-pass"), e.Login("ryuk", "member-pass"), e.Login("viewer", "viewer-pass")
	path := "/api/city/notebook"
	if w := e.Do("POST", path, viewer, map[string]any{"body": "hi"}); w.Code != 403 {
		t.Fatalf("viewer 留言 %d", w.Code)
	}
	if w := e.Do("POST", path, light, map[string]any{"body": "  "}); w.Code != 400 {
		t.Fatalf("空留言 %d", w.Code)
	}
	if w := e.Do("POST", path, light, map[string]any{"body": strings.Repeat("字", 301)}); w.Code != 400 {
		t.Fatalf("太長 %d", w.Code)
	}
	if w := e.Do("POST", path, light, map[string]any{"drawing": [][]int{{1, 2, 3}}}); w.Code != 400 {
		t.Fatalf("筆畫奇數 %d", w.Code)
	}
	if w := e.Do("POST", path, light, map[string]any{"drawing": [][]int{{1, 2, 3, 1001}}}); w.Code != 400 {
		t.Fatalf("筆畫超出 %d", w.Code)
	}
	if w := e.Do("POST", path, light, map[string]any{"drawing": [][]int{{10, 20, 30, 40}}}); w.Code != 201 || !strings.Contains(w.Body.String(), `"drawing":"[[10,20,30,40]]"`) {
		t.Fatalf("只畫不寫字 %d: %s", w.Code, w.Body)
	}
	w := e.Do("POST", path, light, map[string]any{"body": "蘋果很好吃"})
	if w.Code != 201 {
		t.Fatalf("留言 %d: %s", w.Code, w.Body)
	}
	var got struct {
		ID int64 `json:"id"`
	}
	testutil.Decode(t, w, &got)
	w = e.Do("GET", path, viewer, nil)
	if w.Code != 200 || !strings.Contains(w.Body.String(), "蘋果很好吃") || !strings.Contains(w.Body.String(), `"author":"light"`) {
		t.Fatalf("列表 %d: %s", w.Code, w.Body)
	}
	target := fmt.Sprintf("%s/%d", path, got.ID)
	if w := e.Do("DELETE", target, ryuk, nil); w.Code != 404 {
		t.Fatalf("別人刪 %d", w.Code)
	}
	if w := e.Do("DELETE", target, light, nil); w.Code != 204 {
		t.Fatalf("本人刪 %d: %s", w.Code, w.Body)
	}
	got.ID = 0
	testutil.Decode(t, e.Do("POST", path, ryuk, map[string]any{"body": "死神也要留言"}), &got)
	if w := e.Do("DELETE", fmt.Sprintf("%s/%d", path, got.ID), admin, nil); w.Code != 204 {
		t.Fatalf("管理員刪 %d", w.Code)
	}
}
