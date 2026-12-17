package user_test

import (
	"fmt"
	"net/http"
	"testing"

	"iini-city/api/internal/user"
)

func ptr(s string) *string { return &s }

// S246 職類必修：共同必修＋職類加修；有練習的課要看完而且練習全對才算完成。
func TestTrainingRequirements(t *testing.T) {
	httpSolved := []string{"q0", "q1", "q2", "q3", "q4", "q5", "c0:0", "c0:1", "c0:2", "c1:0", "c1:1", "c1:2", "c1:3", "c2:0", "c2:1", "c2:2", "c3:0", "c3:1", "c3:2", "c4:0", "c4:1"}
	common := map[string]user.LessonProgress{
		"scrum":      {Done: true},
		"git-rebase": {Done: true},
		"http":       {Done: true, Solved: httpSolved},
	}
	with := func(extra map[string]user.LessonProgress) map[string]user.LessonProgress {
		m := map[string]user.LessonProgress{}
		for k, v := range common {
			m[k] = v
		}
		for k, v := range extra {
			m[k] = v
		}
		return m
	}

	// 沒有職類＝只有共同必修
	lessons, ok := user.Training(nil, common)
	if !ok || len(lessons) != 3 {
		t.Fatalf("沒職類只看共同必修：%v %+v", ok, lessons)
	}
	// App、UIUX 暫時只有共同必修
	for _, tr := range []string{"app", "uiux"} {
		if _, ok := user.Training(ptr(tr), common); !ok {
			t.Fatalf("%s 共同必修完成就結業", tr)
		}
	}
	// 後端多 SQL、負載平衡；沒看完不結業
	if _, ok := user.Training(ptr("backend"), common); ok {
		t.Fatal("後端還沒看 SQL 就結業")
	}
	lbAll := []string{"q0", "q1", "q2", "q3", "q4", "q5", "q6"}
	if _, ok := user.Training(ptr("backend"), with(map[string]user.LessonProgress{"sql": {Done: true}, "load-balance": {Done: true, Solved: lbAll[:6]}})); ok {
		t.Fatal("負載平衡練習沒全對就結業")
	}
	lessons, ok = user.Training(ptr("backend"), with(map[string]user.LessonProgress{"sql": {Done: true}, "load-balance": {Done: true, Solved: lbAll}}))
	if !ok || len(lessons) != 5 {
		t.Fatalf("後端全完成應結業：%v %+v", ok, lessons)
	}
	// 練習全對但沒看完也不算
	if _, ok := user.Training(ptr("ops"), with(map[string]user.LessonProgress{"nginx": {Done: true}, "load-balance": {Solved: lbAll}})); ok {
		t.Fatal("負載平衡沒看完就結業")
	}
	// 課的狀態帶出練習題數
	for _, l := range lessons {
		if l.Lesson == "http" && (l.Need != len(httpSolved) || l.Solved != len(httpSolved) || !l.Complete) {
			t.Fatalf("http 狀態 %+v", l)
		}
	}
	// 前端多 Nginx；AI 多第六章 30 課
	if _, ok := user.Training(ptr("frontend"), with(map[string]user.LessonProgress{"nginx": {Done: true}})); !ok {
		t.Fatal("前端完成 Nginx 應結業")
	}
	ai := map[string]user.LessonProgress{}
	for i := 0; i < 29; i++ {
		ai[fmt.Sprintf("ai-%d", i)] = user.LessonProgress{Done: true}
	}
	if _, ok := user.Training(ptr("ai"), with(ai)); ok {
		t.Fatal("AI 少一課就結業")
	}
	ai["ai-29"] = user.LessonProgress{Done: true}
	if lessons, ok := user.Training(ptr("ai"), with(ai)); !ok || len(lessons) != 33 {
		t.Fatalf("AI 全完成應結業：%v %d", ok, len(lessons))
	}
}

// S246 新人角色與職類：管理員可以設；職類只收六種；設成新人會清掉結業時間。
func TestNewcomerRoleAndTrack(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, nil)
	id := e.seedUser("newbie", "newbie-pass", user.RoleMember, nil)
	admin := e.login("admin", "admin-pass")
	path := fmt.Sprintf("/api/users/%d", id)

	if w := e.do("PATCH", path, admin, map[string]any{"role": "newcomer", "track": "backend"}); w.Code != http.StatusOK {
		t.Fatalf("設新人 %d %s", w.Code, w.Body)
	}
	var u user.User
	e.db.First(&u, id)
	if u.Role != user.RoleNewcomer || u.Track == nil || *u.Track != "backend" || u.GraduatedAt != nil {
		t.Fatalf("新人欄位 %+v", u)
	}
	if w := e.do("PATCH", path, admin, map[string]any{"track": "sales"}); w.Code != http.StatusBadRequest {
		t.Fatalf("不認得的職類應 400：%d", w.Code)
	}
	// 建帳號也能直接是新人
	w := e.do("POST", "/api/users", admin, map[string]any{"username": "rookie", "display_name": "Rookie", "password": "rookie-pass", "role": "newcomer", "track": "uiux"})
	if w.Code != http.StatusCreated {
		t.Fatalf("建新人 %d %s", w.Code, w.Body)
	}
	// 新人登入看得到自己的角色；權限同成員
	tok := e.login("newbie", "newbie-pass")
	if w := e.do("GET", "/api/me", tok, nil); w.Code != 200 {
		t.Fatalf("新人登入 %d", w.Code)
	}
	// 管理員把新人改回成員＝結業，記下結業時間
	if w := e.do("PATCH", path, admin, map[string]any{"role": "member"}); w.Code != http.StatusOK {
		t.Fatalf("結業 %d", w.Code)
	}
	e.db.First(&u, id)
	if u.Role != user.RoleMember || u.GraduatedAt == nil {
		t.Fatalf("手動結業 %+v", u)
	}
	// 非新人改角色不記結業
	other := e.seedUser("vet", "vet-pass", user.RoleViewer, nil)
	e.do("PATCH", fmt.Sprintf("/api/users/%d", other), admin, map[string]any{"role": "member"})
	var v user.User
	e.db.First(&v, other)
	if v.GraduatedAt != nil {
		t.Fatalf("非新人不該有結業時間 %+v", v)
	}
}
