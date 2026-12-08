package user_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/server"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

type env struct {
	t  *testing.T
	db *gorm.DB
	r  *gin.Engine
}

func setup(t *testing.T) *env {
	gin.SetMode(gin.TestMode)
	db := testutil.NewDB(t, "user")
	return &env{t: t, db: db, r: server.NewRouter(db, server.Config{AttachmentsDir: t.TempDir()})}
}

func (e *env) seedUser(username, password string, role user.Role, email *string) int64 {
	e.t.Helper()
	hash, err := user.HashPassword(password)
	if err != nil {
		e.t.Fatal(err)
	}
	u := user.User{Username: username, DisplayName: username, Email: email, PasswordHash: &hash, Role: role, Active: true}
	if err := e.db.Create(&u).Error; err != nil {
		e.t.Fatal(err)
	}
	return u.ID
}

func (e *env) do(method, path, token string, body any) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	if body != nil {
		json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	e.r.ServeHTTP(w, req)
	return w
}

func (e *env) login(username, password string) string {
	e.t.Helper()
	w := e.do("POST", "/api/auth/login", "", map[string]string{"username": username, "password": password})
	var res struct {
		Token string `json:"token"`
	}
	json.Unmarshal(w.Body.Bytes(), &res)
	if res.Token == "" {
		e.t.Fatalf("登入 %s 失敗 %d: %s", username, w.Code, w.Body)
	}
	return res.Token
}

func (e *env) activeAdmins() int64 {
	e.t.Helper()
	var n int64
	if err := e.db.Model(&user.User{}).Where("role = 'admin' AND active").Count(&n).Error; err != nil {
		e.t.Fatal(err)
	}
	return n
}

// 兩個 admin 同時把對方降級或停用，最後至少要留一個啟用中的 admin。
func TestAtLeastOneActiveAdmin(t *testing.T) {
	for _, change := range []map[string]any{{"role": "member"}, {"active": false}} {
		for i := 0; i < 20; i++ {
			t.Run(fmt.Sprintf("%v#%d", change, i), func(t *testing.T) {
				e := setup(t)
				a := e.seedUser("a", "a-password", user.RoleAdmin, nil)
				b := e.seedUser("b", "b-password", user.RoleAdmin, nil)
				ta, tb := e.login("a", "a-password"), e.login("b", "b-password")

				// 兩個請求都通過權限檢查後才一起往下寫 DB
				var arrived sync.WaitGroup
				arrived.Add(2)
				*user.BeforeUpdateFunc = func() { arrived.Done(); arrived.Wait() }
				t.Cleanup(func() { *user.BeforeUpdateFunc = func() {} })

				var wg sync.WaitGroup
				wg.Add(2)
				go func() { defer wg.Done(); e.do("PATCH", fmt.Sprintf("/api/users/%d", b), ta, change) }()
				go func() { defer wg.Done(); e.do("PATCH", fmt.Sprintf("/api/users/%d", a), tb, change) }()
				wg.Wait()

				if n := e.activeAdmins(); n < 1 {
					t.Fatalf("同時互相 %v 後剩 %d 個啟用中的 admin", change, n)
				}
			})
		}
	}
}

func TestClearEmail(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, nil)
	email := "ruby@example.com"
	id := e.seedUser("ruby", "ruby-pass", user.RoleMember, &email)

	// 成員管理頁清空 Email 欄位時送空字串
	w := e.do("PATCH", fmt.Sprintf("/api/users/%d", id), e.login("admin", "admin-pass"), map[string]any{"email": ""})
	if w.Code != http.StatusOK {
		t.Fatalf("清空 Email 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	var got *string
	if err := e.db.Raw(`SELECT email FROM users WHERE id = ?`, id).Scan(&got).Error; err != nil {
		t.Fatal(err)
	}
	if got != nil {
		t.Fatalf("清空後 DB 的 email 應為 NULL，實際 %q", *got)
	}
}

// 移除成員：只能移除停用中的帳號、不能移除自己；移除後不在成員管理清單、不能再改，/people 仍有名字並標 removed
func TestRemoveUser(t *testing.T) {
	e := setup(t)
	adminID := e.seedUser("admin", "admin-pass", user.RoleAdmin, nil)
	id := e.seedUser("ruby", "ruby-pass", user.RoleMember, nil)
	admin := e.login("admin", "admin-pass")
	path := fmt.Sprintf("/api/users/%d", id)

	if w := e.do("DELETE", path, admin, nil); w.Code != http.StatusBadRequest {
		t.Errorf("啟用中的帳號移除應 400，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("DELETE", fmt.Sprintf("/api/users/%d", adminID), admin, nil); w.Code != http.StatusBadRequest {
		t.Errorf("移除自己應 400，實際 %d: %s", w.Code, w.Body)
	}
	ruby := e.login("ruby", "ruby-pass")
	if w := e.do("DELETE", path, ruby, nil); w.Code != http.StatusForbidden {
		t.Errorf("成員移除帳號應 403，實際 %d: %s", w.Code, w.Body)
	}

	if w := e.do("PATCH", path, admin, map[string]any{"active": false}); w.Code != http.StatusOK {
		t.Fatalf("停用應 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("DELETE", path, admin, nil); w.Code != http.StatusNoContent {
		t.Fatalf("移除停用中的帳號應 204，實際 %d: %s", w.Code, w.Body)
	}
	for _, r := range []struct {
		method string
		body   any
	}{{"DELETE", nil}, {"PATCH", map[string]any{"active": true}}} {
		if w := e.do(r.method, path, admin, r.body); w.Code != http.StatusNotFound {
			t.Errorf("已移除的帳號 %s 應 404，實際 %d: %s", r.method, w.Code, w.Body)
		}
	}
	if w := e.do("DELETE", "/api/users/abc", admin, nil); w.Code != http.StatusNotFound {
		t.Errorf("id 不是數字應 404，實際 %d", w.Code)
	}

	w := e.do("GET", "/api/users", admin, nil)
	if strings.Contains(w.Body.String(), `"ruby"`) {
		t.Errorf("成員管理清單不應有已移除的帳號：%s", w.Body)
	}
	var people []struct {
		Username string `json:"username"`
		Removed  bool   `json:"removed"`
	}
	if err := json.Unmarshal(e.do("GET", "/api/people", admin, nil).Body.Bytes(), &people); err != nil {
		t.Fatal(err)
	}
	found := false
	for _, p := range people {
		if p.Username == "ruby" {
			found = true
			if !p.Removed {
				t.Error("/people 的 ruby 應標 removed")
			}
		} else if p.Removed {
			t.Errorf("%s 不應標 removed", p.Username)
		}
	}
	if !found {
		t.Error("/people 仍要有已移除的帳號（舊單顯示名字用）")
	}
	// 帳號名稱仍被占用
	body := map[string]string{"username": "ruby", "display_name": "x", "password": "ruby-pass-2", "role": "member"}
	if w := e.do("POST", "/api/users", admin, body); w.Code != http.StatusConflict {
		t.Errorf("用已移除的帳號名稱建立應 409，實際 %d: %s", w.Code, w.Body)
	}
}

// S225 團隊：admin 建隊、指派成員、/people 帶 team_id；刪隊後成員回到沒有團隊。
func TestTeams(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, nil)
	mid := e.seedUser("mem", "mem-pass1", user.RoleMember, nil)
	admin, mem := e.login("admin", "admin-pass"), e.login("mem", "mem-pass1")

	if w := e.do("POST", "/api/teams", admin, map[string]any{"name": "AI", "theme": "vaporwave"}); w.Code != 400 {
		t.Fatalf("bad theme: %d", w.Code)
	}
	if w := e.do("POST", "/api/teams", mem, map[string]any{"name": "AI"}); w.Code != 403 {
		t.Fatalf("member create: %d", w.Code)
	}
	w := e.do("POST", "/api/teams", admin, map[string]any{"name": " AI Team ", "theme": "cyberpunk"})
	var team user.Team
	json.Unmarshal(w.Body.Bytes(), &team)
	if w.Code != 201 || team.Name != "AI Team" || team.Theme != "cyberpunk" {
		t.Fatalf("create: %d %s", w.Code, w.Body)
	}
	// S231 巨人城主題
	if w := e.do("PATCH", fmt.Sprintf("/api/teams/%d", team.ID), admin, map[string]any{"theme": "titan"}); w.Code != 200 || !strings.Contains(w.Body.String(), `"theme":"titan"`) {
		t.Fatalf("titan theme: %d %s", w.Code, w.Body)
	}
	// S229 魔法學院城
	if w := e.do("POST", "/api/teams", admin, map[string]any{"name": "魔法隊", "theme": "magic"}); w.Code != 201 {
		t.Fatalf("magic theme: %d %s", w.Code, w.Body)
	}
	if w := e.do("POST", "/api/teams", admin, map[string]any{"name": "AI Team"}); w.Code != 409 {
		t.Fatalf("dup: %d", w.Code)
	}
	if w := e.do("PATCH", fmt.Sprintf("/api/users/%d", mid), admin, map[string]any{"team_id": team.ID + 99}); w.Code != 400 {
		t.Fatalf("missing team: %d", w.Code)
	}
	if w := e.do("PATCH", fmt.Sprintf("/api/users/%d", mid), admin, map[string]any{"team_id": team.ID}); w.Code != 200 {
		t.Fatalf("assign: %d %s", w.Code, w.Body)
	}
	teamOf := func() *int64 {
		var people []struct {
			ID     int64  `json:"id"`
			TeamID *int64 `json:"team_id"`
		}
		json.Unmarshal(e.do("GET", "/api/people", mem, nil).Body.Bytes(), &people)
		for _, p := range people {
			if p.ID == mid {
				return p.TeamID
			}
		}
		t.Fatal("member missing")
		return nil
	}
	if got := teamOf(); got == nil || *got != team.ID {
		t.Fatalf("people team_id: %v", got)
	}
	if w := e.do("GET", "/api/teams", mem, nil); w.Code != 200 || !strings.Contains(w.Body.String(), "AI Team") {
		t.Fatalf("list: %d %s", w.Code, w.Body)
	}
	// 非數字 id 不能被 GORM 當成 SQL 條件（例如 "1 OR 1=1" 會整表刪掉）
	if w := e.do("DELETE", "/api/teams/0%20OR%201=1", admin, nil); w.Code != 404 {
		t.Fatalf("delete non-numeric: %d", w.Code)
	}
	if w := e.do("DELETE", fmt.Sprintf("/api/teams/%d", team.ID), admin, nil); w.Code != 204 {
		t.Fatalf("delete: %d", w.Code)
	}
	if got := teamOf(); got != nil {
		t.Fatalf("team_id after delete: %v", *got)
	}
}
