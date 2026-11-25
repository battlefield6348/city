package rebuild_test

import (
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func TestRebuildValidatesAndOverwrites(t *testing.T) {
	e := testutil.NewEnv(t, "rebuild")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	e.SeedUser("light", "member-pass", user.RoleMember)
	e.SeedUser("ryuk", "member-pass", user.RoleMember)
	e.SeedUser("viewer", "viewer-pass", user.RoleViewer)
	light, ryuk, viewer := e.Login("light", "member-pass"), e.Login("ryuk", "member-pass"), e.Login("viewer", "viewer-pass")

	create := func(status string, points float64) string {
		w := e.Do("POST", "/api/issues", light, map[string]any{"type": "task", "summary": "大樓", "status": status, "story_points": points})
		if w.Code != 201 {
			t.Fatalf("建單 %d: %s", w.Code, w.Body)
		}
		var got struct {
			Key string `json:"key"`
		}
		testutil.Decode(t, w, &got)
		return got.Key
	}
	done := create("done", 6.5) // 7 層
	wip := create("in_progress", 2)
	put := func(token, key string, offsets [][2]float64) int {
		return e.Do("PUT", "/api/city/rebuilds/"+key, token, map[string]any{"offsets": offsets}).Code
	}
	ok := [][2]float64{{0, 0}, {0.2, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}}
	flat := [][2]float64{{0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}}
	small := create("done", 5)
	cases := []struct {
		name  string
		token string
		key   string
		offs  [][2]float64
		want  int
	}{
		{"檢視者", viewer, done, ok, 403},
		{"沒做完", light, wip, [][2]float64{{0, 0}, {0, 0}}, 400},
		{"五層以下", light, small, [][2]float64{{0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}}, 400},
		{"找不到", light, "IINI-99999", ok, 404},
		{"層數不對", light, done, [][2]float64{{0, 0}}, 400},
		{"單層太歪", light, done, [][2]float64{{0.31, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}}, 400},
		{"累積太歪", light, done, [][2]float64{{0.3, 0}, {0.25, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}, {0, 0}}, 400},
		{"合法", light, done, ok, 200},
	}
	for _, c := range cases {
		if got := put(c.token, c.key, c.offs); got != c.want {
			t.Fatalf("%s：回 %d，要 %d", c.name, got, c.want)
		}
	}
	w := e.Do("GET", "/api/city/rebuilds", viewer, nil)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"builder":"light"`) || !strings.Contains(w.Body.String(), `"key":"`+done+`"`) {
		t.Fatalf("列表 %d: %s", w.Code, w.Body)
	}
	if put(ryuk, done, flat) != 200 {
		t.Fatal("別人再蓋應該蓋掉")
	}
	w = e.Do("GET", "/api/city/rebuilds", light, nil)
	if !strings.Contains(w.Body.String(), `"builder":"ryuk"`) || strings.Count(w.Body.String(), `"key"`) != 1 {
		t.Fatalf("蓋掉後 %s", w.Body)
	}
	// 重置：只有管理員、只刪指定那棟
	other := create("done", 6)
	if put(light, other, flat[:6]) != 200 {
		t.Fatal("另一棟")
	}
	admin := e.Login("admin", "admin-pass")
	if w := e.Do("DELETE", "/api/city/rebuilds/"+done, light, nil); w.Code != 403 {
		t.Fatalf("成員重置 %d", w.Code)
	}
	if w := e.Do("DELETE", "/api/city/rebuilds/"+done, admin, nil); w.Code != 204 {
		t.Fatalf("管理員重置 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("DELETE", "/api/city/rebuilds/"+done, admin, nil); w.Code != 404 {
		t.Fatalf("重置兩次 %d", w.Code)
	}
	w = e.Do("GET", "/api/city/rebuilds", light, nil)
	if strings.Contains(w.Body.String(), `"key":"`+done+`"`) || !strings.Contains(w.Body.String(), `"key":"`+other+`"`) {
		t.Fatalf("只該刪那棟 %s", w.Body)
	}
}
