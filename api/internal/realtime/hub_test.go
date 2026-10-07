package realtime_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"

	"iini-city/api/internal/realtime"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func dial(t *testing.T, srv *httptest.Server) *websocket.Conn {
	t.Helper()
	conn, _, err := websocket.DefaultDialer.Dial("ws"+strings.TrimPrefix(srv.URL, "http")+"/api/ws", nil)
	if err != nil {
		t.Fatalf("連線 /api/ws 失敗: %v", err)
	}
	t.Cleanup(func() { conn.Close() })
	return conn
}

func read(t *testing.T, conn *websocket.Conn) (realtime.Event, error) {
	t.Helper()
	conn.SetReadDeadline(time.Now().Add(2 * time.Second))
	var e realtime.Event
	err := conn.ReadJSON(&e)
	return e, err
}

// 登入的連線，在別人改單之後收得到「哪張單變了」
func TestSubscriberReceivesChange(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	var issue struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, e.Do("POST", "/api/issues", token, map[string]any{"type": "task", "summary": "x"}), &issue)

	conn := dial(t, srv)
	if err := conn.WriteJSON(map[string]string{"type": "auth", "token": token}); err != nil {
		t.Fatal(err)
	}
	if ev, err := read(t, conn); err != nil || ev.Type != "ready" {
		t.Fatalf("登入後應收到 ready，實際 %+v %v", ev, err)
	}

	// 另一個分頁（X-Client-Id 不同）改了狀態
	req, _ := http.NewRequest("PATCH", srv.URL+"/api/issues/"+issue.Key, strings.NewReader(`{"status":"done"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Client-Id", "tab-2")
	res, err := http.DefaultClient.Do(req)
	if err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("修改單應回 200，實際 %v %v", res, err)
	}
	ev, err := read(t, conn)
	if err != nil || ev.Type != "changed" || ev.Resource != "issues" || ev.Key != issue.Key || ev.Origin != "tab-2" {
		t.Fatalf("應收到 %s 的變更通知（origin tab-2），實際 %+v %v", issue.Key, ev, err)
	}

	// 失敗的修改不通知
	req, _ = http.NewRequest("PATCH", srv.URL+"/api/issues/"+issue.Key, strings.NewReader(`{"status":"blocked"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	if res, _ := http.DefaultClient.Do(req); res.StatusCode != http.StatusBadRequest {
		t.Fatalf("不合法的狀態應回 400，實際 %d", res.StatusCode)
	}
	if ev, err := read(t, conn); err == nil {
		t.Fatalf("失敗的修改不應通知，實際收到 %+v", ev)
	}
}

// 沒登入或 token 錯的連線會被關掉，收不到任何變更
func TestUnauthenticatedRejected(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	conn := dial(t, srv)
	conn.WriteJSON(map[string]string{"type": "auth", "token": "not-a-real-token"})
	_, err := read(t, conn)
	if !websocket.IsCloseError(err, realtime.CloseUnauthorized) {
		t.Fatalf("token 錯應被關閉（%d），實際 %v", realtime.CloseUnauthorized, err)
	}

	// 連上後一直不送登入訊息，逾時後用 4408 關掉（跟 token 錯分開，前端遇到逾時會重連）
	conn2 := dial(t, srv)
	conn2.SetReadDeadline(time.Now().Add(realtime.AuthTimeout + 2*time.Second))
	_, _, err = conn2.ReadMessage()
	if !websocket.IsCloseError(err, realtime.CloseAuthTimeout) {
		t.Fatalf("沒送登入訊息應在逾時後以 %d 關閉，實際 %v", realtime.CloseAuthTimeout, err)
	}
}

// 沒登入就送很大的訊息：超過上限立刻斷線，不會整則讀進記憶體
func TestOversizedMessageRejected(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	conn := dial(t, srv)
	big := fmt.Sprintf(`{"type":"auth","token":"%s"}`, strings.Repeat("x", 1<<20))
	conn.WriteMessage(websocket.TextMessage, []byte(big))
	_, err := read(t, conn)
	if !websocket.IsCloseError(err, websocket.CloseMessageTooBig) {
		t.Fatalf("超過上限的訊息應以 %d 關閉，實際 %v", websocket.CloseMessageTooBig, err)
	}
}

// 資料庫出錯不是「登入失效」：用 1011 關閉，前端會照常重連（4401 才不重連）
func TestDBErrorNotUnauthorized(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	sqlDB, _ := e.DB.DB()
	sqlDB.Close()
	conn := dial(t, srv)
	conn.WriteJSON(map[string]string{"type": "auth", "token": token})
	_, err := read(t, conn)
	if !websocket.IsCloseError(err, websocket.CloseInternalServerErr) {
		t.Fatalf("資料庫出錯應以 %d 關閉（不是 4401），實際 %v", websocket.CloseInternalServerErr, err)
	}
}

// 改留言、刪留言、刪附件、加關聯：通知要帶到相關的單號（路由上沒有 :key 也一樣）
func TestNotifyKeysWithoutPathKey(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	var a, b struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, e.Do("POST", "/api/issues", token, map[string]any{"type": "story", "summary": "A"}), &a)
	testutil.Decode(t, e.Do("POST", "/api/issues", token, map[string]any{"type": "task", "summary": "B"}), &b)
	var c struct {
		ID int64 `json:"id"`
	}
	testutil.Decode(t, e.Do("POST", "/api/issues/"+a.Key+"/comments", token, map[string]any{"body": "hi"}), &c)

	conn := dial(t, srv)
	conn.WriteJSON(map[string]string{"type": "auth", "token": token})
	if ev, err := read(t, conn); err != nil || ev.Type != "ready" {
		t.Fatalf("應收到 ready，實際 %+v %v", ev, err)
	}
	do := func(method, path string, body any) {
		t.Helper()
		b, _ := json.Marshal(body)
		req, _ := http.NewRequest(method, srv.URL+path, strings.NewReader(string(b)))
		req.Header.Set("Authorization", "Bearer "+token)
		req.Header.Set("Content-Type", "application/json")
		res, err := http.DefaultClient.Do(req)
		if err != nil || res.StatusCode >= 400 {
			t.Fatalf("%s %s 失敗 %v %v", method, path, res, err)
		}
	}
	keysOf := func(n int) []string {
		t.Helper()
		var keys []string
		for range n {
			ev, err := read(t, conn)
			if err != nil {
				t.Fatalf("應再收到通知，實際 %v（已收到 %v）", err, keys)
			}
			keys = append(keys, ev.Resource+":"+ev.Key)
		}
		return keys
	}

	do("PATCH", fmt.Sprintf("/api/comments/%d", c.ID), map[string]any{"body": "改過"})
	if got := keysOf(1); got[0] != "comments:"+a.Key {
		t.Errorf("改留言應通知 %s，實際 %v", a.Key, got)
	}
	do("POST", "/api/issues/"+a.Key+"/links", map[string]any{"type": "relates", "target_key": b.Key})
	if got := keysOf(2); !(contains(got, "links:"+a.Key) && contains(got, "links:"+b.Key)) {
		t.Errorf("加關聯應通知兩端 %s、%s，實際 %v", a.Key, b.Key, got)
	}
	do("DELETE", fmt.Sprintf("/api/comments/%d", c.ID), nil)
	if got := keysOf(1); got[0] != "comments:"+a.Key {
		t.Errorf("刪留言應通知 %s，實際 %v", a.Key, got)
	}
}

func contains(list []string, s string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}
