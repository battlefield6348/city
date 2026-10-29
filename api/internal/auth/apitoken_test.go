package auth_test

import (
	"fmt"
	"net/http"
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

type tokenJSON struct {
	Token    string `json:"token"`
	APIToken struct {
		ID         int64   `json:"id"`
		Prefix     string  `json:"prefix"`
		ReadOnly   bool    `json:"read_only"`
		ExpiresAt  *string `json:"expires_at"`
		LastUsedAt *string `json:"last_used_at"`
	} `json:"api_token"`
}

func newAPIToken(t *testing.T, e *testutil.Env, session string, body map[string]any) tokenJSON {
	t.Helper()
	w := e.Do("POST", "/api/tokens", session, body)
	if w.Code != http.StatusCreated {
		t.Fatalf("建立 token %v 應 201，實際 %d: %s", body, w.Code, w.Body)
	}
	var got tokenJSON
	testutil.Decode(t, w, &got)
	return got
}

func expectCode(t *testing.T, e *testutil.Env, method, path, token string, body any, want int) {
	t.Helper()
	if w := e.Do(method, path, token, body); w.Code != want {
		t.Errorf("%s %s 應 %d，實際 %d: %s", method, path, want, w.Code, w.Body)
	}
}

func TestAPITokenReadWrite(t *testing.T) {
	e := testutil.NewEnv(t, "auth_apitoken")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	session := e.Login("ruby", "ruby-pass")

	rw := newAPIToken(t, e, session, map[string]any{"name": "Claude", "read_only": false, "expires_in_days": 90})
	if !strings.HasPrefix(rw.Token, "iini_") || !strings.HasPrefix(rw.Token, rw.APIToken.Prefix) || len(rw.APIToken.Prefix) >= len(rw.Token) {
		t.Fatalf("token 格式不對：%q prefix %q", rw.Token, rw.APIToken.Prefix)
	}
	if rw.APIToken.ExpiresAt == nil {
		t.Error("選 90 天應有到期日")
	}
	expectCode(t, e, "GET", "/api/issues", rw.Token, nil, http.StatusOK)
	expectCode(t, e, "POST", "/api/issues", rw.Token, map[string]any{"type": "story", "summary": "AI 開的單"}, http.StatusCreated)

	ro := newAPIToken(t, e, session, map[string]any{"name": "唯讀", "read_only": true})
	if ro.APIToken.ExpiresAt != nil {
		t.Error("沒給效期應不過期")
	}
	expectCode(t, e, "GET", "/api/issues/IINI-1", ro.Token, nil, http.StatusOK)
	expectCode(t, e, "PATCH", "/api/issues/IINI-1", ro.Token, map[string]any{"status": "done"}, http.StatusForbidden)
	expectCode(t, e, "POST", "/api/issues/IINI-1/comments", ro.Token, map[string]any{"body": "x"}, http.StatusForbidden)

	// 清單：不含原文與雜湊，用過的有最後使用時間
	w := e.Do("GET", "/api/tokens", session, nil)
	if w.Code != http.StatusOK || strings.Contains(w.Body.String(), rw.Token) || strings.Contains(w.Body.String(), "hash") {
		t.Errorf("清單不應含原文或雜湊：%d %s", w.Code, w.Body)
	}
	var list []struct {
		ID         int64   `json:"id"`
		LastUsedAt *string `json:"last_used_at"`
	}
	testutil.Decode(t, w, &list)
	if len(list) != 2 || list[1].ID != rw.APIToken.ID || list[1].LastUsedAt == nil {
		t.Errorf("清單應有 2 把、用過的有 last_used_at：%s", w.Body)
	}

	// token 不能管理 token、改密碼、登出
	expectCode(t, e, "GET", "/api/tokens", rw.Token, nil, http.StatusForbidden)
	expectCode(t, e, "POST", "/api/tokens", rw.Token, map[string]any{"name": "x", "read_only": true}, http.StatusForbidden)
	expectCode(t, e, "PUT", "/api/me/password", rw.Token, map[string]string{"old_password": "ruby-pass", "new_password": "ruby-pass-2"}, http.StatusForbidden)
	expectCode(t, e, "POST", "/api/auth/logout", rw.Token, nil, http.StatusForbidden)

	// 撤銷後立刻失效；別人的 token 回 404
	e.SeedUser("tom", "tom-pass", user.RoleMember)
	tom := e.Login("tom", "tom-pass")
	expectCode(t, e, "DELETE", fmt.Sprintf("/api/tokens/%d", rw.APIToken.ID), tom, nil, http.StatusNotFound)
	expectCode(t, e, "DELETE", "/api/tokens/abc", session, nil, http.StatusNotFound)
	expectCode(t, e, "GET", "/api/issues", rw.Token, nil, http.StatusOK)
	expectCode(t, e, "DELETE", fmt.Sprintf("/api/tokens/%d", rw.APIToken.ID), session, nil, http.StatusNoContent)
	expectCode(t, e, "GET", "/api/issues", rw.Token, nil, http.StatusUnauthorized)

	// 過期
	if err := e.DB.Exec("UPDATE api_tokens SET expires_at = now() - interval '1 second' WHERE id = ?", ro.APIToken.ID).Error; err != nil {
		t.Fatal(err)
	}
	expectCode(t, e, "GET", "/api/issues", ro.Token, nil, http.StatusUnauthorized)
}

func TestAPITokenValidation(t *testing.T) {
	e := testutil.NewEnv(t, "auth_apitoken")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("pm", "pm-password", user.RoleViewer)
	session := e.Login("ruby", "ruby-pass")
	for _, body := range []map[string]any{
		{"name": "", "read_only": true},
		{"name": strings.Repeat("字", 101), "read_only": true},
		{"name": "x"},
		{"name": "x", "read_only": true, "expires_in_days": 7},
	} {
		expectCode(t, e, "POST", "/api/tokens", session, body, http.StatusBadRequest)
	}

	pm := e.Login("pm", "pm-password")
	expectCode(t, e, "POST", "/api/tokens", pm, map[string]any{"name": "x", "read_only": false}, http.StatusBadRequest)
	ro := newAPIToken(t, e, pm, map[string]any{"name": "x", "read_only": true, "expires_in_days": 30})
	expectCode(t, e, "GET", "/api/issues", ro.Token, nil, http.StatusOK)
	expectCode(t, e, "DELETE", fmt.Sprintf("/api/tokens/%d", ro.APIToken.ID), pm, nil, http.StatusNoContent)

	// 隨便編的 iini_ token
	expectCode(t, e, "GET", "/api/issues", "iini_"+strings.Repeat("0", 64), nil, http.StatusUnauthorized)
}

// 管理員的 token 不能做管理動作（使用者決定）；重設密碼、停用帳號會撤銷 token（使用者決定）
func TestAPITokenAdminAndRevoke(t *testing.T) {
	e := testutil.NewEnv(t, "auth_apitoken")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	rubyID := e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	admin := e.Login("admin", "admin-pass")

	at := newAPIToken(t, e, admin, map[string]any{"name": "admin AI", "read_only": false})
	expectCode(t, e, "POST", "/api/issues", at.Token, map[string]any{"type": "task", "summary": "x"}, http.StatusCreated)
	expectCode(t, e, "GET", "/api/users", at.Token, nil, http.StatusForbidden)
	expectCode(t, e, "DELETE", "/api/issues/IINI-1", at.Token, nil, http.StatusForbidden)
	expectCode(t, e, "GET", "/api/issues?deleted=only", at.Token, nil, http.StatusForbidden)
	expectCode(t, e, "POST", "/api/sprints", at.Token, map[string]any{}, http.StatusForbidden)
	// 刪別人的留言也算管理動作（使用者決定）；/me 看到的角色是 member
	ruby0 := e.Login("ruby", "ruby-pass")
	expectCode(t, e, "POST", "/api/issues", ruby0, map[string]any{"type": "task", "summary": "y"}, http.StatusCreated)
	w := e.Do("POST", "/api/issues/IINI-2/comments", ruby0, map[string]any{"body": "ruby 的留言"})
	var cm struct {
		ID int64 `json:"id"`
	}
	testutil.Decode(t, w, &cm)
	expectCode(t, e, "DELETE", fmt.Sprintf("/api/comments/%d", cm.ID), at.Token, nil, http.StatusForbidden)
	var me struct {
		Role string `json:"role"`
	}
	testutil.Decode(t, e.Do("GET", "/api/me", at.Token, nil), &me)
	if me.Role != "member" {
		t.Errorf("admin token 的 /me 角色應為 member，實際 %q", me.Role)
	}
	expectCode(t, e, "DELETE", fmt.Sprintf("/api/comments/%d", cm.ID), admin, nil, http.StatusNoContent)
	expectCode(t, e, "DELETE", "/api/issues/IINI-1", admin, nil, http.StatusNoContent)

	ruby := e.Login("ruby", "ruby-pass")
	t1 := newAPIToken(t, e, ruby, map[string]any{"name": "a", "read_only": true})
	expectCode(t, e, "PATCH", fmt.Sprintf("/api/users/%d", rubyID), admin, map[string]any{"password": "new-password"}, http.StatusOK)
	expectCode(t, e, "GET", "/api/issues", t1.Token, nil, http.StatusUnauthorized)

	ruby = e.Login("ruby", "new-password")
	t2 := newAPIToken(t, e, ruby, map[string]any{"name": "b", "read_only": true})
	expectCode(t, e, "PATCH", fmt.Sprintf("/api/users/%d", rubyID), admin, map[string]any{"active": false}, http.StatusOK)
	expectCode(t, e, "GET", "/api/issues", t2.Token, nil, http.StatusUnauthorized)
}
