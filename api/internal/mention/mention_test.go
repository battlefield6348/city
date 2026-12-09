package mention_test

import (
	"fmt"
	"net/http"
	"reflect"
	"testing"

	"iini-city/api/internal/mention"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func TestUsernames(t *testing.T) {
	got := mention.Usernames("@Ruby 請看，cc @henry.wu. 寄到 a@ruby.com，(@ruby) @x @me_2 https://medium.com/@ruby")
	want := []string{"ruby", "henry.wu", "me_2"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("應為 %v，實際 %v", want, got)
	}
}

type list struct {
	Unread int64 `json:"unread"`
	Items  []struct {
		ID        int64  `json:"id"`
		IssueKey  string `json:"issue_key"`
		CommentID *int64 `json:"comment_id"`
		AuthorID  *int64 `json:"author_id"`
	} `json:"items"`
}

func TestMentions(t *testing.T) {
	e := testutil.NewEnv(t, "mention")
	rubyID := e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("henry", "henry-pass", user.RoleMember)
	e.SeedUser("vera", "vera-pass", user.RoleViewer)
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	ruby, henry, vera := e.Login("ruby", "ruby-pass"), e.Login("henry", "henry-pass"), e.Login("vera", "vera-pass")
	mine := func(token string) list {
		var l list
		testutil.Decode(t, e.Do("GET", "/api/me/mentions", token, nil), &l)
		return l
	}

	// 描述標記：自己、不存在的帳號、email 都不算
	var issue struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, e.Do("POST", "/api/issues", ruby, map[string]any{"type": "task", "summary": "x", "description": "@henry @ruby @nobody vera@x.com"}), &issue)
	if l := mine(henry); l.Unread != 1 || len(l.Items) != 1 || l.Items[0].IssueKey != issue.Key || l.Items[0].CommentID != nil || *l.Items[0].AuthorID != rubyID {
		t.Fatalf("henry 應有 1 則描述標記，實際 %+v", l)
	}
	if l := mine(ruby); l.Unread != 0 || len(l.Items) != 0 {
		t.Fatalf("標記自己不算，實際 %+v", l)
	}
	if l := mine(vera); len(l.Items) != 0 {
		t.Fatalf("email 不算標記，實際 %+v", l)
	}

	// 改描述只通知新加的人
	e.Do("PATCH", "/api/issues/"+issue.Key, ruby, map[string]any{"description": "@henry 跟 @vera"})
	if l := mine(henry); len(l.Items) != 1 {
		t.Fatalf("henry 已標記過，不應重複，實際 %+v", l)
	}
	if l := mine(vera); l.Unread != 1 {
		t.Fatalf("vera 是新加的，應有 1 則，實際 %+v", l)
	}

	// 留言標記、改留言只通知新加的人
	var c struct {
		ID int64 `json:"id"`
	}
	testutil.Decode(t, e.Do("POST", "/api/issues/"+issue.Key+"/comments", ruby, map[string]any{"body": "@henry 看一下"}), &c)
	e.Do("PATCH", fmt.Sprintf("/api/comments/%d", c.ID), ruby, map[string]any{"body": "@henry @vera 看一下"})
	l := mine(henry)
	if l.Unread != 2 || l.Items[0].CommentID == nil || *l.Items[0].CommentID != c.ID {
		t.Fatalf("henry 應有 2 則未讀、最新的是留言，實際 %+v", l)
	}
	if l := mine(vera); l.Unread != 2 {
		t.Fatalf("vera 應有 2 則，實際 %+v", l)
	}

	// 只標一則已讀、再全部已讀；檢視者也能標
	if w := e.Do("POST", "/api/me/mentions/read", henry, map[string]any{"ids": []int64{l.Items[0].ID}}); w.Code != http.StatusNoContent {
		t.Fatalf("標已讀應回 204，實際 %d: %s", w.Code, w.Body)
	}
	if l := mine(henry); l.Unread != 1 {
		t.Fatalf("henry 應剩 1 則未讀，實際 %+v", l)
	}
	// 別人的標記 id 動不到
	e.Do("POST", "/api/me/mentions/read", ruby, map[string]any{"ids": []int64{l.Items[1].ID}})
	if l := mine(henry); l.Unread != 1 {
		t.Fatalf("別人不能幫 henry 標已讀，實際 %+v", l)
	}
	if w := e.Do("POST", "/api/me/mentions/read", vera, map[string]any{}); w.Code != http.StatusNoContent {
		t.Fatalf("檢視者全部標已讀應回 204，實際 %d: %s", w.Code, w.Body)
	}
	if l := mine(vera); l.Unread != 0 || len(l.Items) != 2 {
		t.Fatalf("vera 應全部已讀、紀錄還在，實際 %+v", l)
	}

	// 唯讀 token 能看、不能標已讀
	var tok struct {
		Token string `json:"token"`
	}
	testutil.Decode(t, e.Do("POST", "/api/tokens", henry, map[string]any{"name": "ro", "read_only": true}), &tok)
	if w := e.Do("GET", "/api/me/mentions", tok.Token, nil); w.Code != http.StatusOK {
		t.Fatalf("唯讀 token 讀標記應回 200，實際 %d", w.Code)
	}
	if w := e.Do("POST", "/api/me/mentions/read", tok.Token, map[string]any{}); w.Code != http.StatusForbidden {
		t.Fatalf("唯讀 token 標已讀應回 403，實際 %d", w.Code)
	}

	// 刪留言，留言的標記跟著消失；刪單，標記不顯示
	e.Do("DELETE", fmt.Sprintf("/api/comments/%d", c.ID), ruby, nil)
	if l := mine(henry); len(l.Items) != 1 {
		t.Fatalf("刪留言後 henry 應剩描述那則，實際 %+v", l)
	}
	e.Do("DELETE", "/api/issues/"+issue.Key, e.Login("admin", "admin-pass"), nil)
	if l := mine(henry); l.Unread != 0 || len(l.Items) != 0 {
		t.Fatalf("單刪了不應顯示，實際 %+v", l)
	}
}
