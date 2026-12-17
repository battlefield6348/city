package auth_test

import (
	"net/http"
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

// 檢視者只能看：讀取照常、所有寫入 403，但能改自己的密碼與登出。
func TestViewerIsReadOnly(t *testing.T) {
	e := testutil.NewEnv(t, "auth_viewer")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	adminToken := e.Login("admin", "admin-pass")
	if w := e.Do("POST", "/api/users", adminToken, map[string]string{
		"username": "pm", "display_name": "PM", "password": "pm-password", "role": "viewer",
	}); w.Code != http.StatusCreated {
		t.Fatalf("admin 建立檢視者應成功，實際 %d: %s", w.Code, w.Body)
	}
	token := e.Login("pm", "pm-password")

	for _, path := range []string{"/api/me", "/api/issues", "/api/sprints", "/api/people"} {
		if w := e.Do("GET", path, token, nil); w.Code != http.StatusOK {
			t.Errorf("GET %s 應 200，實際 %d: %s", path, w.Code, w.Body)
		}
	}

	// 遍歷所有路由：之後新加的寫入 API 沒擋到檢視者，這裡會失敗
	// 檢視者能管理自己的 token（只能建唯讀的），另有 apitoken_test.go 測
	allowed := map[string]bool{"POST /api/auth/login": true, "POST /api/auth/logout": true, "PUT /api/me/password": true,
		"PUT /api/me/avatar": true, "PUT /api/me/color": true, "PUT /api/me/age-gate": true, "POST /api/me/titan-slain": true, "PUT /api/me/scout-uniform": true, "POST /api/me/repulse-cast": true, "PUT /api/me/cloud-cloak": true, "PUT /api/lab/progress/:lesson": true, "POST /api/me/mentions/read": true, "POST /api/tokens": true, "DELETE /api/tokens/:id": true}
	n := 0
	for _, r := range e.R.Routes() {
		if r.Method == http.MethodGet || r.Method == http.MethodHead || allowed[r.Method+" "+r.Path] {
			continue
		}
		path := strings.NewReplacer(":key", "IINI-1", ":id", "1").Replace(r.Path)
		if w := e.Do(r.Method, path, token, map[string]any{}); w.Code != http.StatusForbidden {
			t.Errorf("%s %s 應 403，實際 %d: %s", r.Method, r.Path, w.Code, w.Body)
		}
		n++
	}
	if n < 15 {
		t.Errorf("只檢查了 %d 條寫入路由，路由表可能沒取到", n)
	}

	if w := e.Do("PUT", "/api/me/password", token, map[string]string{"old_password": "pm-password", "new_password": "pm-password-2"}); w.Code != http.StatusNoContent && w.Code != http.StatusOK {
		t.Errorf("檢視者改自己的密碼應成功，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("PUT", "/api/me/color", token, map[string]any{"color": "#336699"}); w.Code != http.StatusOK {
		t.Errorf("檢視者選自己的顏色應成功（個人設定），實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", "/api/auth/logout", token, nil); w.Code != http.StatusNoContent && w.Code != http.StatusOK {
		t.Errorf("檢視者登出應成功，實際 %d: %s", w.Code, w.Body)
	}
}
