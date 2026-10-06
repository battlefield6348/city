package comment_test

import (
	"fmt"
	"net/http"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func TestOnlyAuthorEditsComment(t *testing.T) {
	e := testutil.NewEnv(t, "comment")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("henry", "henry-pass", user.RoleMember)
	admin, ruby, henry := e.Login("admin", "admin-pass"), e.Login("ruby", "ruby-pass"), e.Login("henry", "henry-pass")

	w := e.Do("POST", "/api/issues", ruby, map[string]any{"type": "task", "summary": "x"})
	var issue struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, w, &issue)

	w = e.Do("POST", "/api/issues/"+issue.Key+"/comments", ruby, map[string]any{"body": "第一則留言"})
	if w.Code != http.StatusCreated {
		t.Fatalf("留言應回 201，實際 %d: %s", w.Code, w.Body)
	}
	var c struct {
		ID   int64  `json:"id"`
		Body string `json:"body"`
	}
	testutil.Decode(t, w, &c)
	path := fmt.Sprintf("/api/comments/%d", c.ID)

	for name, token := range map[string]string{"其他成員": henry, "admin": admin} {
		if w := e.Do("PATCH", path, token, map[string]any{"body": "被改掉"}); w.Code != http.StatusForbidden {
			t.Errorf("%s改別人的留言應回 403，實際 %d: %s", name, w.Code, w.Body)
		}
	}
	if w := e.Do("PATCH", path, ruby, map[string]any{"body": "改過的留言"}); w.Code != http.StatusOK {
		t.Fatalf("作者改自己的留言應回 200，實際 %d: %s", w.Code, w.Body)
	}

	var list []struct {
		Body string `json:"body"`
	}
	testutil.Decode(t, e.Do("GET", "/api/issues/"+issue.Key+"/comments", henry, nil), &list)
	if len(list) != 1 || list[0].Body != "改過的留言" {
		t.Fatalf("留言應為作者改過的內容，實際 %+v", list)
	}

	// 刪除：本人或 admin（使用者決定）
	if w := e.Do("DELETE", path, henry, nil); w.Code != http.StatusForbidden {
		t.Errorf("其他成員刪別人的留言應回 403，實際 %d", w.Code)
	}
	if w := e.Do("DELETE", path, admin, nil); w.Code != http.StatusNoContent {
		t.Errorf("admin 刪留言應回 204，實際 %d: %s", w.Code, w.Body)
	}
}
