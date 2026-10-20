package auth_test

import (
	"net/http"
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
	for _, r := range []struct{ method, path string }{
		{"POST", "/api/issues"},
		{"PATCH", "/api/issues/IINI-1"},
		{"POST", "/api/issues/IINI-1/links"},
		{"POST", "/api/sprints"},
		{"POST", "/api/sprints/1/start"},
		{"POST", "/api/issues/IINI-1/comments"},
		{"DELETE", "/api/comments/1"},
		{"POST", "/api/issues/IINI-1/attachments"},
		{"DELETE", "/api/attachments/1"},
		{"POST", "/api/users"},
	} {
		if w := e.Do(r.method, r.path, token, map[string]any{}); w.Code != http.StatusForbidden {
			t.Errorf("%s %s 應 403，實際 %d: %s", r.method, r.path, w.Code, w.Body)
		}
	}

	if w := e.Do("PUT", "/api/me/password", token, map[string]string{"old_password": "pm-password", "new_password": "pm-password-2"}); w.Code != http.StatusNoContent && w.Code != http.StatusOK {
		t.Errorf("檢視者改自己的密碼應成功，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.Do("POST", "/api/auth/logout", token, nil); w.Code != http.StatusNoContent && w.Code != http.StatusOK {
		t.Errorf("檢視者登出應成功，實際 %d: %s", w.Code, w.Body)
	}
}
