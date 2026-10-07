// Package realtime 即時同步：資料改了就用 WebSocket 通知所有登入中的分頁。
// 通知只說「哪種資料、哪張單變了」，不帶內容；前端收到後自己重新抓這一頁要的資料（使用者決定）。
package realtime

import (
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// Event 是推給前端的訊息。Type：ready（登入成功）、changed（資料變了）。
type Event struct {
	Type string `json:"type"`
	// Resource：issues、links、comments、attachments、sprints、users
	Resource string `json:"resource,omitempty"`
	// Key：相關的單號（路由上有 :key 時才有）
	Key string `json:"key,omitempty"`
	// Origin：發出修改的分頁（請求標頭 X-Client-Id），前端用來忽略自己造成的通知
	Origin string `json:"origin,omitempty"`
}

const (
	// CloseUnauthorized 是登入失敗、逾時或 token 失效時的關閉碼
	CloseUnauthorized = 4401
	// AuthTimeout：連上後要在這段時間內送 {"type":"auth","token":"..."}
	AuthTimeout = 3 * time.Second
	// pingEvery：多久 ping 一次，同時重新檢查 token（登出、被停用就斷線）
	pingEvery = 30 * time.Second
	// sendBuffer：每條連線最多積幾則；塞滿代表對方太慢，直接斷掉，不拖慢其他人
	sendBuffer = 64
	writeWait  = 5 * time.Second
)

// Authenticator 驗證 token（由 auth 提供，避免 import 循環）。
type Authenticator func(token string) error

type client struct {
	send chan Event
	// send 可能被 Publish（太慢）與 remove（斷線）各關一次，用 once 只關一次
	once sync.Once
}

func (c *client) close() { c.once.Do(func() { close(c.send) }) }

type Hub struct {
	mu      sync.Mutex
	clients map[*client]struct{}
}

func NewHub() *Hub { return &Hub{clients: map[*client]struct{}{}} }

// Publish 把事件丟給所有已登入的連線；不會卡住呼叫端。
func (h *Hub) Publish(e Event) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		select {
		case c.send <- e:
		default:
			delete(h.clients, c)
			c.close()
		}
	}
}

func (h *Hub) add(c *client) {
	h.mu.Lock()
	h.clients[c] = struct{}{}
	h.mu.Unlock()
}

func (h *Hub) remove(c *client) {
	h.mu.Lock()
	delete(h.clients, c)
	h.mu.Unlock()
	c.close()
}

// 身分靠第一則訊息的 token，不靠 cookie，所以不檢查 Origin：別的網站拿不到 token 就連不進來。
// （開發時 vite proxy 會改 Host，檢查 Origin 反而會擋掉自己）
var upgrader = websocket.Upgrader{CheckOrigin: func(*http.Request) bool { return true }}

// Handler 是 GET /api/ws。token 用第一則訊息送，不放網址（網址會被 nginx 等記進 access log）。
func (h *Hub) Handler(authenticate Authenticator) gin.HandlerFunc {
	return func(c *gin.Context) {
		conn, err := upgrader.Upgrade(c.Writer, c.Request, nil)
		if err != nil {
			return // Upgrade 已回應錯誤
		}
		defer conn.Close()

		reject := func() {
			conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(CloseUnauthorized, "unauthorized"), time.Now().Add(writeWait))
		}
		conn.SetReadDeadline(time.Now().Add(AuthTimeout))
		var hello struct {
			Type  string `json:"type"`
			Token string `json:"token"`
		}
		if err := conn.ReadJSON(&hello); err != nil || hello.Type != "auth" || authenticate(hello.Token) != nil {
			reject()
			return
		}
		conn.SetReadDeadline(time.Time{})

		cl := &client{send: make(chan Event, sendBuffer)}
		h.add(cl)
		defer h.remove(cl)

		// 讀取：前端不送其他訊息，這裡只是為了處理 pong 與偵測斷線
		done := make(chan struct{})
		go func() {
			defer close(done)
			for {
				if _, _, err := conn.ReadMessage(); err != nil {
					return
				}
			}
		}()

		if err := writeJSON(conn, Event{Type: "ready"}); err != nil {
			return
		}
		ticker := time.NewTicker(pingEvery)
		defer ticker.Stop()
		for {
			select {
			case e, ok := <-cl.send:
				if !ok {
					return // 太慢被 hub 斷掉
				}
				if err := writeJSON(conn, e); err != nil {
					return
				}
			case <-ticker.C:
				if authenticate(hello.Token) != nil {
					reject()
					return
				}
				if err := conn.WriteControl(websocket.PingMessage, nil, time.Now().Add(writeWait)); err != nil {
					return
				}
			case <-done:
				return
			}
		}
	}
}

func writeJSON(conn *websocket.Conn, e Event) error {
	conn.SetWriteDeadline(time.Now().Add(writeWait))
	return conn.WriteJSON(e)
}

// Middleware 在修改類請求（POST / PATCH / PUT / DELETE）成功（< 400）後發通知；
// 依路由樣板判斷資料種類，所以 handler 不用各自呼叫 Publish。
func (h *Hub) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()
		if c.Request.Method == http.MethodGet || c.Writer.Status() >= 400 {
			return
		}
		res := resourceOf(c.FullPath())
		if res == "" {
			return
		}
		h.Publish(Event{Type: "changed", Resource: res, Key: strings.ToUpper(c.Param("key")), Origin: c.GetHeader("X-Client-Id")})
	}
}

// resourceOf 依路由樣板判斷是哪種資料；登入、改密碼這類不影響畫面的不通知。
func resourceOf(path string) string {
	switch {
	case strings.Contains(path, "/comments"):
		return "comments"
	case strings.Contains(path, "/attachments"):
		return "attachments"
	case strings.HasSuffix(path, "/links") || strings.Contains(path, "/links/"):
		return "links"
	case strings.HasPrefix(path, "/api/issues"):
		return "issues"
	case strings.HasPrefix(path, "/api/sprints"):
		return "sprints"
	case strings.HasPrefix(path, "/api/users"):
		// 成員名字、啟用狀態會影響負責人顯示與篩選
		return "users"
	}
	return ""
}
