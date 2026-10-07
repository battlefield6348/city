package realtime_test

import (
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

	// 連上後一直不送登入訊息，也會被關掉
	conn2 := dial(t, srv)
	conn2.SetReadDeadline(time.Now().Add(realtime.AuthTimeout + 2*time.Second))
	_, _, err = conn2.ReadMessage()
	if !websocket.IsCloseError(err, realtime.CloseUnauthorized) {
		t.Fatalf("沒送登入訊息應在逾時後被關閉，實際 %v", err)
	}
}
