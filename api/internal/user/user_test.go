package user_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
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
