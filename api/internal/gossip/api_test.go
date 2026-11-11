package gossip_test

import (
	"fmt"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
	"strings"
	"testing"
)

func TestAnonymousGossipPermissionsAndRateLimit(t *testing.T) {
	e := testutil.NewEnv(t, "gossip")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	e.SeedUser("traveler", "member-pass", user.RoleMember)
	e.SeedUser("viewer", "viewer-pass", user.RoleViewer)
	admin, member, viewer := e.Login("admin", "admin-pass"), e.Login("traveler", "member-pass"), e.Login("viewer", "viewer-pass")
	path := "/api/city/gossip"
	if w := e.Do("GET", path, "", nil); w.Code != 401 {
		t.Fatalf("匿名讀取 %d", w.Code)
	}
	if w := e.Do("POST", path, viewer, map[string]any{"body": "某位旅人吃了三顆西瓜"}); w.Code != 403 {
		t.Fatalf("viewer 發文 %d", w.Code)
	}
	if w := e.Do("POST", path, member, map[string]any{"body": "t r a v e l e r 偷吃西瓜"}); w.Code != 400 {
		t.Fatalf("姓名檢查 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", path, member, map[string]any{"body": ""}); w.Code != 400 {
		t.Fatalf("空留言 %d", w.Code)
	}
	w := e.Do("POST", path, member, map[string]any{"body": "某位旅人吃了三顆西瓜"})
	if w.Code != 201 {
		t.Fatalf("發文 %d: %s", w.Code, w.Body)
	}
	var entry struct {
		ID int64 `json:"id"`
	}
	testutil.Decode(t, w, &entry)
	if strings.Contains(w.Body.String(), "author") || strings.Contains(w.Body.String(), "created_at") {
		t.Fatalf("洩漏匿名資料: %s", w.Body)
	}
	if w := e.Do("POST", path, member, map[string]any{"body": "又一個故事"}); w.Code != 429 {
		t.Fatalf("節流 %d", w.Code)
	}
	// 節流是每人各自計算：另一位成員不受影響
	if w := e.Do("POST", path, admin, map[string]any{"body": "聽說山頂有溫泉蛋"}); w.Code != 201 {
		t.Fatalf("另一人發文 %d: %s", w.Code, w.Body)
	}
	// 資料庫本身不能存作者或時間，管理員直接查表也看不出是誰、何時留的
	var cols []string
	if err := e.DB.Raw(`SELECT column_name FROM information_schema.columns WHERE table_name = 'city_gossips' ORDER BY column_name`).Scan(&cols).Error; err != nil {
		t.Fatal(err)
	}
	if strings.Join(cols, ",") != "body,id" {
		t.Fatalf("city_gossips 欄位應只有 id、body：%v", cols)
	}
	w = e.Do("GET", path, viewer, nil)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"total":2`) || strings.Contains(w.Body.String(), "author") {
		t.Fatalf("列表 %d: %s", w.Code, w.Body)
	}
	target := fmt.Sprintf("%s/%d", path, entry.ID)
	if w := e.Do("DELETE", target, member, nil); w.Code != 403 {
		t.Fatalf("成員刪除 %d", w.Code)
	}
	if w := e.Do("DELETE", target, admin, nil); w.Code != 204 {
		t.Fatalf("管理員刪除 %d: %s", w.Code, w.Body)
	}
}
