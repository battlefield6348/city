package testutil

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/server"
	"iini-city/api/internal/user"
)

// Env 是打真實路由的測試環境：獨立測試資料庫 + server.NewRouter。
type Env struct {
	T  *testing.T
	DB *gorm.DB
	R  *gin.Engine
}

func NewEnv(t *testing.T, name string) *Env {
	gin.SetMode(gin.TestMode)
	db := NewDB(t, name)
	return &Env{T: t, DB: db, R: server.NewRouter(db, server.Config{AttachmentsDir: t.TempDir()})}
}

// SeedUser 直接寫 DB 建立啟用中的帳號，回傳 id。
func (e *Env) SeedUser(username, password string, role user.Role) int64 {
	e.T.Helper()
	hash, err := user.HashPassword(password)
	if err != nil {
		e.T.Fatal(err)
	}
	u := user.User{Username: username, DisplayName: username, PasswordHash: &hash, Role: role, Active: true}
	if err := e.DB.Create(&u).Error; err != nil {
		e.T.Fatal(err)
	}
	return u.ID
}

// Do 送 JSON 請求；token 為空就不帶 Authorization。
func (e *Env) Do(method, path, token string, body any) *httptest.ResponseRecorder {
	e.T.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			e.T.Fatal(err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	e.R.ServeHTTP(w, req)
	return w
}

// Login 登入並回傳 token，失敗直接讓測試失敗。
func (e *Env) Login(username, password string) string {
	e.T.Helper()
	w := e.Do("POST", "/api/auth/login", "", map[string]string{"username": username, "password": password})
	var res struct {
		Token string `json:"token"`
	}
	json.Unmarshal(w.Body.Bytes(), &res)
	if w.Code != http.StatusOK || res.Token == "" {
		e.T.Fatalf("登入 %s 失敗 %d: %s", username, w.Code, w.Body)
	}
	return res.Token
}

// Decode 把回應 JSON 解進 v，失敗直接讓測試失敗。
func Decode(t *testing.T, w *httptest.ResponseRecorder, v any) {
	t.Helper()
	if err := json.Unmarshal(w.Body.Bytes(), v); err != nil {
		t.Fatalf("解析回應失敗 %v: %s", err, w.Body)
	}
}
