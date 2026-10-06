package auth_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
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
	db := testutil.NewDB(t, "auth")
	return &env{t: t, db: db, r: server.NewRouter(db)}
}

func (e *env) seedUser(username, password string, role user.Role, active bool) {
	e.t.Helper()
	hash, err := user.HashPassword(password)
	if err != nil {
		e.t.Fatal(err)
	}
	u := user.User{Username: username, DisplayName: username, PasswordHash: &hash, Role: role, Active: active}
	if err := e.db.Create(&u).Error; err != nil {
		e.t.Fatal(err)
	}
}

func (e *env) do(method, path, token string, body any) *httptest.ResponseRecorder {
	e.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			e.t.Fatal(err)
		}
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
	if w.Code != http.StatusOK {
		e.t.Fatalf("登入 %s 應回 200，實際 %d: %s", username, w.Code, w.Body)
	}
	var res struct {
		Token string `json:"token"`
	}
	json.Unmarshal(w.Body.Bytes(), &res)
	if res.Token == "" {
		e.t.Fatalf("登入回應沒有 token: %s", w.Body)
	}
	return res.Token
}

func TestLoginSuccess(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)

	token := e.login("alice", "correct-horse")

	w := e.do("GET", "/api/me", token, nil)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"username":"alice"`) {
		t.Fatalf("GET /api/me 應回 alice，實際 %d: %s", w.Code, w.Body)
	}
	if strings.Contains(w.Body.String(), "password") {
		t.Fatalf("回應不可包含密碼欄位: %s", w.Body)
	}
}

func TestLoginWrongPassword(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)

	for _, c := range []struct{ name, username, password string }{
		{"密碼錯", "alice", "wrong-password"},
		{"帳號不存在", "nobody", "correct-horse"},
	} {
		w := e.do("POST", "/api/auth/login", "", map[string]string{"username": c.username, "password": c.password})
		if w.Code != http.StatusUnauthorized {
			t.Errorf("%s應回 401，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}
}

func TestLoginDisabledUser(t *testing.T) {
	e := setup(t)
	e.seedUser("bob", "correct-horse", user.RoleMember, false)

	w := e.do("POST", "/api/auth/login", "", map[string]string{"username": "bob", "password": "correct-horse"})
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("停用帳號登入應回 401，實際 %d: %s", w.Code, w.Body)
	}
}

func TestOnlyAdminCanCreateUser(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, true)
	e.seedUser("member", "member-pass", user.RoleMember, true)
	newUser := map[string]string{"username": "carol", "display_name": "Carol", "password": "carol-pass", "role": "member"}

	if w := e.do("POST", "/api/users", "", newUser); w.Code != http.StatusUnauthorized {
		t.Errorf("未登入建帳號應回 401，實際 %d", w.Code)
	}
	if w := e.do("POST", "/api/users", e.login("member", "member-pass"), newUser); w.Code != http.StatusForbidden {
		t.Errorf("member 建帳號應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("POST", "/api/users", e.login("admin", "admin-pass"), newUser); w.Code != http.StatusCreated {
		t.Errorf("admin 建帳號應回 201，實際 %d: %s", w.Code, w.Body)
	}
	e.login("carol", "carol-pass")
}

func TestPasswordIsHashed(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, true)
	newUser := map[string]string{"username": "dave", "display_name": "Dave", "password": "dave-plain-pass", "role": "member"}
	if w := e.do("POST", "/api/users", e.login("admin", "admin-pass"), newUser); w.Code != http.StatusCreated {
		t.Fatalf("admin 建帳號應回 201，實際 %d: %s", w.Code, w.Body)
	}

	var hash string
	if err := e.db.Raw(`SELECT password_hash FROM users WHERE username = 'dave'`).Scan(&hash).Error; err != nil {
		t.Fatal(err)
	}
	if hash == "dave-plain-pass" || !strings.HasPrefix(hash, "$2") {
		t.Fatalf("DB 應存 bcrypt 雜湊，實際 %q", hash)
	}
}
