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

// 改自己的顏色（S35）：別人城市裡的屋頂要跟著變，所以當成 users 的變更通知
func TestColorChangeNotifiesUsers(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	srv := httptest.NewServer(e.R)
	defer srv.Close()
	conn := dial(t, srv)
	conn.WriteJSON(map[string]string{"type": "auth", "token": token})
	if ev, err := read(t, conn); err != nil || ev.Type != "ready" {
		t.Fatalf("登入後應收到 ready，實際 %+v %v", ev, err)
	}
	req, _ := http.NewRequest("PUT", srv.URL+"/api/me/color", strings.NewReader(`{"color":"#12ab34"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Client-Id", "tab-2")
	if res, err := http.DefaultClient.Do(req); err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("改顏色應回 200，實際 %v %v", res, err)
	}
	if ev, err := read(t, conn); err != nil || ev.Type != "changed" || ev.Resource != "users" {
		t.Fatalf("改顏色應發 users 的變更通知，實際 %+v %v", ev, err)
	}
}

// 標籤改名一個請求影響兩種資料：主要是 issues（所有單的標籤字串變了），顏色那列也搬了所以另發 labels
func TestLabelRenameNotifiesIssuesAndLabels(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	srv := httptest.NewServer(e.R)
	defer srv.Close()
	if w := e.Do("POST", "/api/issues", token, map[string]any{"type": "story", "summary": "A", "labels": []string{"舊名"}}); w.Code != http.StatusCreated {
		t.Fatalf("建立單失敗 %d: %s", w.Code, w.Body)
	}
	conn := dial(t, srv)
	conn.WriteJSON(map[string]string{"type": "auth", "token": token})
	if ev, err := read(t, conn); err != nil || ev.Type != "ready" {
		t.Fatalf("應收到 ready，實際 %+v %v", ev, err)
	}
	req, _ := http.NewRequest("POST", srv.URL+"/api/labels/rename", strings.NewReader(`{"from":"舊名","to":"新名"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Client-Id", "tab-2")
	if res, err := http.DefaultClient.Do(req); err != nil || res.StatusCode != http.StatusOK {
		t.Fatalf("改名應回 200，實際 %v %v", res, err)
	}
	got := map[string]bool{}
	for range 2 {
		ev, err := read(t, conn)
		if err != nil || ev.Type != "changed" || ev.Origin != "tab-2" {
			t.Fatalf("應收到帶 origin 的變更通知，實際 %+v %v", ev, err)
		}
		got[ev.Resource] = true
	}
	if !got["issues"] || !got["labels"] {
		t.Fatalf("改名應同時通知 issues 與 labels，實際 %v", got)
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

func authed(t *testing.T, srv *httptest.Server, token string) (*websocket.Conn, int64) {
	t.Helper()
	conn := dial(t, srv)
	conn.WriteJSON(map[string]string{"type": "auth", "token": token})
	ev, err := read(t, conn)
	if err != nil || ev.Type != "ready" || ev.ID == 0 {
		t.Fatalf("應收到帶連線編號的 ready，實際 %+v %v", ev, err)
	}
	return conn, ev.ID
}

// 城市裡的位置：轉發給其他連線、補上是哪條連線與哪個帳號，自己收不到；斷線時通知其他人
func TestCityRelay(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	rubyID := e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("sam", "sam-pass", user.RoleViewer)
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	a, aID := authed(t, srv, e.Login("ruby", "ruby-pass"))
	b, bID := authed(t, srv, e.Login("sam", "sam-pass"))
	if aID == bID {
		t.Fatalf("兩條連線的編號應不同，實際都是 %d", aID)
	}
	// 只有在城市頁（送過 city）的連線才收得到別人的 city；c 在看板頁
	c, _ := authed(t, srv, e.Login("ruby", "ruby-pass"))
	joinCity(t, a)
	joinCity(t, b, a)

	a.WriteJSON(map[string]any{"type": "city", "data": map[string]any{"x": 1.5}})
	ev, err := read(t, b)
	if err != nil || ev.Type != "city" || ev.From != aID || ev.User != rubyID || string(ev.Data) != `{"x":1.5}` {
		t.Fatalf("應收到 ruby 的位置（from %d、user %d），實際 %+v data=%s %v", aID, rubyID, ev, ev.Data, err)
	}
	if ev, err := read(t, a); err == nil {
		t.Fatalf("自己送的不應收到，實際 %+v", ev)
	}
	if ev, err := read(t, c); err == nil {
		t.Fatalf("沒在城市頁的連線不應收到 city，實際 %+v", ev)
	}

	// data 不是物件、亂碼都不轉發，也不斷線
	a.WriteJSON(map[string]any{"type": "city", "data": 5})
	a.WriteMessage(websocket.TextMessage, []byte("not json"))
	a.WriteJSON(map[string]any{"type": "city", "data": map[string]any{"ok": true}})
	if ev, err := read(t, b); err != nil || string(ev.Data) != `{"ok":true}` {
		t.Fatalf("不合格的訊息應被略過，下一則照常轉發，實際 %+v data=%s %v", ev, ev.Data, err)
	}

	// 車流主機每 0.1 秒帶整個車流（S32-3），比登入訊息大很多
	big := strings.Repeat("x", 8000)
	a.WriteJSON(map[string]any{"type": "city", "data": map[string]any{"t": big}})
	if ev, err := read(t, b); err != nil || !strings.Contains(string(ev.Data), big) {
		t.Fatalf("8KB 的城市狀態應照常轉發，實際 %v", err)
	}

	a.Close()
	if ev, err := read(t, b); err != nil || ev.Type != "left" || ev.From != aID {
		t.Fatalf("ruby 斷線應收到 left（from %d），實際 %+v %v", aID, ev, err)
	}

	// 離開城市頁（city-leave）後不再收到
	b.WriteJSON(map[string]string{"type": "city-leave"})
	d, _ := authed(t, srv, e.Login("ruby", "ruby-pass"))
	time.Sleep(100 * time.Millisecond) // city-leave 跟 d 的 city 走不同連線，先讓伺服器處理完
	d.WriteJSON(map[string]any{"type": "city", "data": map[string]any{"x": 1}})
	if ev, err := read(t, b); err == nil {
		t.Fatalf("離開城市頁後不應再收到 city，實際 %+v", ev)
	}
}

// joinCity 讓 conn 送一則 city（進城市頁），其他人收到的那則讀掉
func joinCity(t *testing.T, conn *websocket.Conn, others ...*websocket.Conn) {
	t.Helper()
	conn.WriteJSON(map[string]any{"type": "city", "data": map[string]any{"m": "orbit"}})
	// 每條連線各自一個 goroutine 讀：等伺服器設好「在城市頁」，接下來別人送的才一定收得到
	time.Sleep(100 * time.Millisecond)
	for _, o := range others {
		if ev, err := read(t, o); err != nil || ev.Type != "city" {
			t.Fatalf("應收到進城的 city，實際 %+v %v", ev, err)
		}
	}
}

// 送太快的部分丟掉，不轉發給所有人
func TestCityRateLimit(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("sam", "sam-pass", user.RoleMember)
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	a, _ := authed(t, srv, e.Login("ruby", "ruby-pass"))
	b, _ := authed(t, srv, e.Login("sam", "sam-pass"))
	joinCity(t, b)
	for i := range 100 {
		a.WriteJSON(map[string]any{"type": "city", "data": map[string]any{"i": i}})
	}
	got := 0
	for {
		b.SetReadDeadline(time.Now().Add(300 * time.Millisecond))
		var ev realtime.Event
		if b.ReadJSON(&ev) != nil {
			break
		}
		got++
	}
	if got == 0 || got > realtime.CityBurst+5 {
		t.Fatalf("一口氣送 100 則應只轉發約 %d 則，實際 %d", realtime.CityBurst, got)
	}
}

// 離開城市頁要立即通知其他人，不依賴限流的 off 狀態或五秒逾時。
func TestCityLeaveNotifiesPeers(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("leave", "pass", user.RoleMember)
	srv := httptest.NewServer(e.R)
	defer srv.Close()
	token := e.Login("leave", "pass")
	a, aID := authed(t, srv, token)
	b, _ := authed(t, srv, token)
	joinCity(t, a)
	joinCity(t, b, a)
	a.WriteJSON(map[string]string{"type": "city-leave"})
	if ev, err := read(t, b); err != nil || ev.Type != "left" || ev.From != aID {
		t.Fatalf("離開城市頁應立即收到 left，實際 %+v %v", ev, err)
	}
}

// 公會地下城（S190）：brawl 只轉給同一房的連線，不在房裡、別房、在城市頁沒進房的都收不到
func TestBrawlRoomRelay(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	rubyID := e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("sam", "sam-pass", user.RoleMember)
	srv := httptest.NewServer(e.R)
	defer srv.Close()
	ruby, sam := e.Login("ruby", "ruby-pass"), e.Login("sam", "sam-pass")

	a, aID := authed(t, srv, ruby)
	b, _ := authed(t, srv, sam)
	other, _ := authed(t, srv, sam)
	city, _ := authed(t, srv, sam)
	joinCity(t, city)
	a.WriteJSON(map[string]any{"type": "brawl-room", "room": aID})
	b.WriteJSON(map[string]any{"type": "brawl-room", "room": aID})
	other.WriteJSON(map[string]any{"type": "brawl-room", "room": aID + 100})
	time.Sleep(100 * time.Millisecond)

	a.WriteJSON(map[string]any{"type": "brawl", "data": map[string]any{"w": 1}})
	if ev, err := read(t, b); err != nil || ev.Type != "brawl" || ev.From != aID || ev.User != rubyID || string(ev.Data) != `{"w":1}` {
		t.Fatalf("同房應收到 brawl，實際 %+v data=%s %v", ev, ev.Data, err)
	}
	for name, c := range map[string]*websocket.Conn{"自己": a, "別房": other, "城市頁": city} {
		if ev, err := read(t, c); err == nil {
			t.Fatalf("%s不應收到，實際 %+v", name, ev)
		}
	}
	// 不是物件不轉；離開房間（0）就收不到
	a.WriteJSON(map[string]any{"type": "brawl", "data": 5})
	b.WriteJSON(map[string]any{"type": "brawl-room", "room": 0})
	time.Sleep(100 * time.Millisecond)
	a.WriteJSON(map[string]any{"type": "brawl", "data": map[string]any{"w": 2}})
	if ev, err := read(t, b); err == nil {
		t.Fatalf("離房後不應收到，實際 %+v", ev)
	}
	// 同房的人斷線，沒在城市頁也要收到 left（主機換手用；讀逾時過的連線不能再讀，另開一條）
	d, _ := authed(t, srv, sam)
	d.WriteJSON(map[string]any{"type": "brawl-room", "room": aID})
	time.Sleep(100 * time.Millisecond)
	a.Close()
	if ev, err := read(t, d); err != nil || ev.Type != "left" || ev.From != aID {
		t.Fatalf("同房斷線應收到 left，實際 %+v %v", ev, err)
	}
}

// 團隊城市（S225）：city 帶 room（團隊 id，0 預設城市），只轉給同一座城市的連線
func TestCityRoomRelay(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	srv := httptest.NewServer(e.R)
	defer srv.Close()
	tok := e.Login("ruby", "ruby-pass")

	a, aID := authed(t, srv, tok)
	same, _ := authed(t, srv, tok)
	other, _ := authed(t, srv, tok)
	// a 先進城（same、other 還沒進城收不到），再讓另外兩條進城；它們的進城訊息只有 a 會收到，a 不讀
	a.WriteJSON(map[string]any{"type": "city", "room": 7, "data": map[string]any{"m": "orbit"}})
	time.Sleep(100 * time.Millisecond)
	same.WriteJSON(map[string]any{"type": "city", "room": 7, "data": map[string]any{"m": "orbit"}})
	other.WriteJSON(map[string]any{"type": "city", "data": map[string]any{"m": "orbit"}})
	time.Sleep(100 * time.Millisecond)

	a.WriteJSON(map[string]any{"type": "city", "room": 7, "data": map[string]any{"x": 1}})
	if ev, err := read(t, same); err != nil || ev.From != aID || string(ev.Data) != `{"x":1}` {
		t.Fatalf("同城應收到，實際 %+v data=%s %v", ev, ev.Data, err)
	}
	if ev, err := read(t, other); err == nil {
		t.Fatalf("別座城市不應收到，實際 %+v", ev)
	}
}

func TestCityReconnectEntersSelectedRoomWithNewConnection(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	playerID := e.SeedUser("traveler", "pass", user.RoleMember)
	e.SeedUser("observer", "pass", user.RoleMember)
	srv := httptest.NewServer(e.R)
	defer srv.Close()

	playerToken := e.Login("traveler", "pass")
	observerToken := e.Login("observer", "pass")
	original, originalID := authed(t, srv, playerToken)
	home, homeID := authed(t, srv, observerToken)
	destination, destinationID := authed(t, srv, observerToken)
	defer original.Close()
	defer home.Close()
	defer destination.Close()

	send := func(conn *websocket.Conn, room int64, stage string) {
		t.Helper()
		if err := conn.WriteJSON(map[string]any{"type": "city", "room": room, "data": map[string]string{"stage": stage}}); err != nil {
			t.Fatal(err)
		}
	}
	expect := func(conn *websocket.Conn, kind string, from int64, stage string) realtime.Event {
		t.Helper()
		ev, err := read(t, conn)
		if err != nil || ev.Type != kind || ev.From != from ||
			(stage != "" && string(ev.Data) != fmt.Sprintf(`{"stage":%q}`, stage)) {
			t.Fatalf("預期 %s from=%d stage=%q，實際 %+v: %v", kind, from, stage, ev, err)
		}
		return ev
	}

	// 同一 socket 的 Pong 確認伺服器已處理前一個城市封包。
	joinAndObserve := func(player, observer *websocket.Conn, observerID, room int64, enter, observation string) {
		t.Helper()
		send(player, room, enter)
		pong := make(chan struct{}, 1)
		player.SetPongHandler(func(string) error { pong <- struct{}{}; return nil })
		if err := player.WriteControl(websocket.PingMessage, nil, time.Now().Add(time.Second)); err != nil {
			t.Fatal(err)
		}
		received := make(chan error, 1)
		go func() {
			ev, err := read(t, player)
			if err == nil && (ev.Type != "city" || ev.From != observerID || string(ev.Data) != fmt.Sprintf(`{"stage":%q}`, observation)) {
				err = fmt.Errorf("進城觀察封包不符: %+v", ev)
			}
			received <- err
		}()
		select {
		case <-pong:
		case <-time.After(3 * time.Second):
			t.Fatal("未收到進城確認 Pong")
		}
		send(observer, room, observation)
		if err := <-received; err != nil {
			t.Fatal(err)
		}
	}
	joinAndObserve(original, home, homeID, 0, "original", "home")
	send(original, 0, "before-disconnect")
	expect(home, "city", originalID, "before-disconnect")
	if err := original.Close(); err != nil {
		t.Fatal(err)
	}
	expect(home, "left", originalID, "")

	reconnected, newID := authed(t, srv, playerToken)
	defer reconnected.Close()
	if newID == originalID {
		t.Fatalf("重連應取得新連線編號，仍為 %d", newID)
	}
	joinAndObserve(reconnected, destination, destinationID, 7, "new-city", "destination")
	send(reconnected, 7, "reconnected")
	if ev := expect(destination, "city", newID, "reconnected"); ev.User != playerID {
		t.Fatalf("重連後應維持同一帳號 %d，實際 %d", playerID, ev.User)
	}

	// 原城市收到後續同房標記前，不應先收到重連玩家的任何封包。
	marker, markerID := authed(t, srv, observerToken)
	defer marker.Close()
	send(marker, 0, "home-marker")
	expect(home, "city", markerID, "home-marker")
}

// 標記（S240）只推給被標記的人
func TestMentionOnlyToTarget(t *testing.T) {
	e := testutil.NewEnv(t, "realtime")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	e.SeedUser("henry", "henry-pass", user.RoleMember)
	ruby, henry := e.Login("ruby", "ruby-pass"), e.Login("henry", "henry-pass")
	srv := httptest.NewServer(e.R)
	defer srv.Close()
	connect := func(token string) *websocket.Conn {
		conn := dial(t, srv)
		conn.WriteJSON(map[string]string{"type": "auth", "token": token})
		if ev, err := read(t, conn); err != nil || ev.Type != "ready" {
			t.Fatalf("登入後應收到 ready，實際 %+v %v", ev, err)
		}
		return conn
	}
	rc, hc := connect(ruby), connect(henry)

	e.Do("POST", "/api/issues", ruby, map[string]any{"type": "task", "summary": "x", "description": "@henry"})
	for {
		ev, err := read(t, hc)
		if err != nil {
			t.Fatalf("henry 應收到 mention: %v", err)
		}
		if ev.Type == "mention" {
			break
		}
	}
	for {
		ev, err := read(t, rc)
		if err != nil {
			break // 讀到逾時代表沒有更多訊息
		}
		if ev.Type == "mention" {
			t.Fatalf("ruby 不應收到 mention")
		}
	}
}
