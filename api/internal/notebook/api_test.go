package notebook_test

import (
	"fmt"
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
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

func TestNotebookListReadsLegacyEntriesInReverseOrder(t *testing.T) {
	e := testutil.NewEnv(t, "notebook")
	id := e.SeedUser("reader", "reader-pass", user.RoleViewer)
	token := e.Login("reader", "reader-pass")
	const path = "/api/city/notebook"
	w := e.Do("GET", path, token, nil)
	if w.Code != 200 || w.Body.String() != "[]" {
		t.Fatalf("空清單 %d: %s", w.Code, w.Body)
	}
	if err := e.DB.Exec(`INSERT INTO city_notebook (author_id, body, drawing)
		SELECT ?, '舊筆記 ' || n, CASE WHEN n = 52 THEN '[[10,20]]' ELSE NULL END
		FROM generate_series(1, 52) AS n ORDER BY n`, id).Error; err != nil {
		t.Fatal(err)
	}
	w = e.Do("GET", path, token, nil)
	if w.Code != 200 {
		t.Fatalf("讀取舊資料 %d: %s", w.Code, w.Body)
	}
	var rows []struct {
		Author  string  `json:"author"`
		Body    string  `json:"body"`
		Drawing *string `json:"drawing"`
	}
	testutil.Decode(t, w, &rows)
	if len(rows) != 50 || rows[0].Body != "舊筆記 52" || rows[49].Body != "舊筆記 3" {
		t.Fatalf("清單應從最新一筆往回取 50 筆，實際 %d 筆", len(rows))
	}
	if rows[0].Author != "reader" || rows[0].Drawing == nil || *rows[0].Drawing != "[[10,20]]" || rows[1].Drawing != nil {
		t.Fatalf("舊資料的署名與筆畫應原樣呈現，實際前兩筆 %+v", rows[:2])
	}
}
