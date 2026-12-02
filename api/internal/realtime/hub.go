// Package realtime 即時同步：資料改了就用 WebSocket 通知所有登入中的分頁。
// 通知只說「哪種資料、哪張工單變了」，不帶內容；前端收到後自己重新抓這一頁要的資料（使用者決定）。
// 另外轉發城市裡的狀態（S32 多人在線）：前端送 city，伺服器補上連線編號與帳號後轉給其他連線。
package realtime

import (
	"encoding/json"
	"errors"
	"log"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/gorilla/websocket"
)

// Event 是推給前端的訊息。Type：ready（登入成功）、changed（資料變了）、city（別人在城市裡的狀態）、left（某條連線斷了）、
// brawl（S190 公會地下城：同一房的人互傳，From、User 同 city）、
// summon（管理員在冒險者公會召回所有人，User 是誰召回的；S136，見 internal/guild/summon.go，送給所有登入中的連線）。
type Event struct {
	Type string `json:"type"`
	// Resource：issues、links、comments、attachments、sprints、users
	Resource string `json:"resource,omitempty"`
	// Key：相關的單號（路由上有 :key 時才有）
	Key string `json:"key,omitempty"`
	// Origin：發出修改的分頁（請求標頭 X-Client-Id），前端用來忽略自己造成的通知
	Origin string `json:"origin,omitempty"`
	// ID：ready 時告訴前端自己這條連線的編號（從 1 起）
	ID int64 `json:"id,omitempty"`
	// From、User：city、left 是哪條連線、哪個帳號送的（伺服器補的，前端冒充不了）
	From int64 `json:"from,omitempty"`
	User int64 `json:"user,omitempty"`
	// Data：city 時前端送來的物件，原樣轉發，伺服器不解讀
	Data json.RawMessage `json:"data,omitempty"`
}

const (
	// CloseUnauthorized 是登入失敗、逾時或 token 失效時的關閉碼
	CloseUnauthorized = 4401
	// CloseAuthTimeout：連上後沒在 AuthTimeout 內送登入訊息（網路慢也會碰到，前端要重連）
	CloseAuthTimeout = 4408
	// AuthTimeout：連上後要在這段時間內送 {"type":"auth","token":"..."}
	AuthTimeout = 3 * time.Second
	// pingEvery：多久 ping 一次，同時重新檢查 token（登出、被停用就斷線）
	pingEvery = 30 * time.Second
	// sendBuffer：每條連線最多積幾則；塞滿代表對方太慢，直接斷掉，不拖慢其他人
	sendBuffer = 64
	writeWait  = 5 * time.Second
	// maxMessage：前端只會送登入訊息與城市狀態，超過就斷線；不設的話 gorilla 會把整則訊息讀進記憶體（實測能灌爆）
	// 城市的車流主機每則帶整個車流（約 57 bytes 一台，前端最多打包 150 台），4KB 只夠六十幾台
	maxMessage = 32 << 10
	// pongWait：這段時間內沒收到 pong 就當對方斷線（斷電、斷網的半開連線）
	pongWait = pingEvery * 2
	// maxOrigin：X-Client-Id 會廣播給所有人，限制長度
	maxOrigin = 64
)

// CityBurst、cityPerSecond：每條連線的 city 最多一口氣轉發 CityBurst 則、之後每秒補 cityPerSecond 則，超過的丟掉
// （前端約每秒 10 則；不擋的話一個分頁就能讓所有人的 sendBuffer 塞滿被斷線）
const (
	CityBurst     = 40 // S207 合體駕駛另外每秒 30 則（駕駛艙要即時看到另外兩人在幹嘛），加上一般狀態每秒 10 則
	cityPerSecond = 40
)

// ErrUnauthorized 是 Authenticator 在「token 無效」時要回的錯誤；其他錯誤當成伺服器暫時有問題（前端會重連）。
var ErrUnauthorized = errors.New("unauthorized")

// Authenticator 驗證 token，回傳帳號 id（由 auth 提供，避免 import 循環）。
type Authenticator func(token string) (int64, error)

type client struct {
	id int64
	// inCity：送過 city、還沒送 city-leave（在城市頁）；只有這些連線收 city、left。用 Hub.mu 保護
	inCity bool
	// room：公會地下城（S190）的房號，0 是沒在房裡；brawl 只轉給同房的連線。用 Hub.mu 保護
	room int64
	// cityRoom：在哪座團隊城市（S225，團隊 id，0 是預設城市）；city 只轉給同一座城市的連線。每則 city 帶來，用 Hub.mu 保護
	cityRoom int64
	send     chan Event
	// send 可能被 Publish（太慢）與 remove（斷線）各關一次，用 once 只關一次
	once sync.Once
}

func (c *client) close() { c.once.Do(func() { close(c.send) }) }

type Hub struct {
	mu      sync.Mutex
	clients map[*client]struct{}
	lastID  int64
}

func NewHub() *Hub { return &Hub{clients: map[*client]struct{}{}} }

// Publish 把事件丟給所有已登入的連線；不會卡住呼叫端。
func (h *Hub) Publish(e Event) { h.publishExcept(e, nil) }

// publishExcept 同 Publish，但不送給 skip（送出 city 的那條連線）；city、left 只送給在城市頁的連線
// （車流主機每則帶整個車流，看板、Backlog 頁收了也只是丟掉，連線慢的還會因此塞滿 sendBuffer 被斷線）。
func (h *Hub) publishExcept(e Event, skip *client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for c := range h.clients {
		if c == skip || (e.Type == "city" && (!c.inCity || skip == nil || c.cityRoom != skip.cityRoom)) || (e.Type == "left" && !c.inCity && c.room == 0) {
			continue
		}
		h.deliver(c, e)
	}
}

// publishRoom 只送給同一個地下城房間的其他連線（S190：主機每秒十包快照，不灌給沒參加的人）。
func (h *Hub) publishRoom(e Event, from *client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if from.room == 0 {
		return
	}
	for c := range h.clients {
		if c != from && c.room == from.room {
			h.deliver(c, e)
		}
	}
}

func (h *Hub) setRoom(c *client, room int64) {
	h.mu.Lock()
	c.room = room
	h.mu.Unlock()
}

// deliver 要在持有 h.mu 時呼叫；對方積滿就斷掉它。
func (h *Hub) deliver(c *client, e Event) {
	select {
	case c.send <- e:
	default:
		delete(h.clients, c)
		c.close()
	}
}

func (h *Hub) add(c *client) {
	h.mu.Lock()
	h.lastID++
	c.id = h.lastID
	h.clients[c] = struct{}{}
	h.mu.Unlock()
}

func (h *Hub) setInCity(c *client, in bool, cityRoom int64) bool {
	h.mu.Lock()
	changed := c.inCity != in
	c.inCity = in
	c.cityRoom = cityRoom
	h.mu.Unlock()
	return changed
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
		conn.SetReadLimit(maxMessage)

		closeWith := func(code int, reason string) {
			conn.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, reason), time.Now().Add(writeWait))
		}
		// 關閉碼：4401 token 無效（前端不重連）、4408 登入逾時、1011 伺服器出錯（這兩種前端會重連）
		closeForAuth := func(err error) {
			if errors.Is(err, ErrUnauthorized) {
				closeWith(CloseUnauthorized, "unauthorized")
				return
			}
			log.Printf("realtime: 驗證 token 失敗: %v", err)
			closeWith(websocket.CloseInternalServerErr, "server error")
		}

		conn.SetReadDeadline(time.Now().Add(AuthTimeout))
		var hello struct {
			Type  string `json:"type"`
			Token string `json:"token"`
		}
		if err := conn.ReadJSON(&hello); err != nil {
			var ne net.Error
			switch {
			case errors.Is(err, websocket.ErrReadLimit):
				// gorilla 已回 1009 關閉
			case errors.As(err, &ne) && ne.Timeout():
				closeWith(CloseAuthTimeout, "auth timeout")
			default:
				closeWith(CloseUnauthorized, "unauthorized")
			}
			return
		}
		if hello.Type != "auth" {
			closeWith(CloseUnauthorized, "unauthorized")
			return
		}
		userID, err := authenticate(hello.Token)
		if err != nil {
			closeForAuth(err)
			return
		}
		conn.SetReadDeadline(time.Now().Add(pongWait))
		conn.SetPongHandler(func(string) error { return conn.SetReadDeadline(time.Now().Add(pongWait)) })

		cl := &client{send: make(chan Event, sendBuffer)}
		h.add(cl)
		// 讀取：轉發 city，其他訊息略過；同時處理 pong 與偵測斷線
		done := make(chan struct{})
		// 先關連線、等讀取停下才發 left：寫入那邊先結束時讀取還活著，可能在 left 之後再轉發一則 city，別人又把這條連線加回去
		defer func() {
			conn.Close()
			<-done
			h.remove(cl)
			h.Publish(Event{Type: "left", From: cl.id})
		}()
		go func() {
			defer close(done)
			limit, brawlLimit := newBucket(), newBucket()
			for {
				_, raw, err := conn.ReadMessage()
				if err != nil {
					return
				}
				var msg struct {
					Type string          `json:"type"`
					Data json.RawMessage `json:"data"`
					Room int64           `json:"room"`
				}
				if json.Unmarshal(raw, &msg) != nil {
					continue
				}
				if msg.Type == "city-leave" {
					if h.setInCity(cl, false, 0) {
						h.publishExcept(Event{Type: "left", From: cl.id}, cl)
					}
					continue
				}
				// 公會地下城（S190）：brawl-room 進房（0 離開），brawl 只轉同房、自己一個限流額度
				if msg.Type == "brawl-room" {
					if msg.Room >= 0 {
						h.setRoom(cl, msg.Room)
					}
					continue
				}
				if msg.Type == "brawl" {
					if len(msg.Data) > 0 && msg.Data[0] == '{' && brawlLimit.take() {
						h.publishRoom(Event{Type: "brawl", From: cl.id, User: userID, Data: msg.Data}, cl)
					}
					continue
				}
				// 只轉發物件；不合格的略過、不斷線。伺服器不解讀內容，前端要當成不可信的資料
				if msg.Type != "city" || len(msg.Data) == 0 || msg.Data[0] != '{' || !limit.take() {
					continue
				}
				h.setInCity(cl, true, msg.Room)
				h.publishExcept(Event{Type: "city", From: cl.id, User: userID, Data: msg.Data}, cl)
			}
		}()

		if err := writeJSON(conn, Event{Type: "ready", ID: cl.id}); err != nil {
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
				// 只有 token 真的失效才斷線；資料庫暫時出錯就等下一輪
				if _, err := authenticate(hello.Token); errors.Is(err, ErrUnauthorized) {
					closeWith(CloseUnauthorized, "unauthorized")
					return
				} else if err != nil {
					log.Printf("realtime: 重新驗證 token 失敗，下一輪再試: %v", err)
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

// bucket 是讀取那個 goroutine 自己用的 token bucket，不用鎖。
type bucket struct {
	tokens float64
	last   time.Time
}

func newBucket() *bucket { return &bucket{tokens: CityBurst, last: time.Now()} }

func (b *bucket) take() bool {
	now := time.Now()
	b.tokens = min(CityBurst, b.tokens+now.Sub(b.last).Seconds()*cityPerSecond)
	b.last = now
	if b.tokens < 1 {
		return false
	}
	b.tokens--
	return true
}

func writeJSON(conn *websocket.Conn, e Event) error {
	conn.SetWriteDeadline(time.Now().Add(writeWait))
	return conn.WriteJSON(e)
}

const keysKey = "realtime.keys"

// SetKeys 讓 handler 補上路由沒有的相關單號（例如 PATCH /comments/:id 的那張工單、關聯的另一端、新建的工單與它的父層），
// middleware 會每個單號各發一則通知。
func SetKeys(c *gin.Context, keys ...string) {
	if prev, ok := c.Get(keysKey); ok {
		keys = append(prev.([]string), keys...)
	}
	c.Set(keysKey, keys)
}

// Middleware 在修改類請求（POST / PATCH / PUT / DELETE）成功（< 400）後發通知；
// 依路由樣板判斷資料種類，所以 handler 不用各自呼叫 Publish（相關單號用 SetKeys 補）。
func (h *Hub) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()
		if c.Request.Method == http.MethodGet || c.Writer.Status() >= 400 {
			return
		}
		resources := resourcesOf(c.FullPath())
		if len(resources) == 0 {
			return
		}
		origin := c.GetHeader("X-Client-Id")
		if len(origin) > maxOrigin {
			origin = origin[:maxOrigin]
		}
		var keys []string
		seen := map[string]bool{}
		add := func(k string) {
			if k = strings.ToUpper(k); k != "" && !seen[k] {
				seen[k] = true
				keys = append(keys, k)
			}
		}
		add(c.Param("key"))
		if extra, ok := c.Get(keysKey); ok {
			for _, k := range extra.([]string) {
				add(k)
			}
		}
		if len(keys) == 0 {
			keys = []string{""}
		}
		// 第一個是主要資源（照單號各發一則）；其餘是同一個請求順便影響的資源，不帶單號各發一則
		for _, k := range keys {
			h.Publish(Event{Type: "changed", Resource: resources[0], Key: k, Origin: origin})
		}
		for _, extra := range resources[1:] {
			h.Publish(Event{Type: "changed", Resource: extra, Origin: origin})
		}
	}
}

// pathResources：一個請求影響不只一種資料的路由，直接列出要通知的資源（第一個是主要資源）。
// 標籤改名（S60）改的是所有工單上的標籤字串，畫面要重抓單（issues），顏色那列也跟著搬（labels）。
var pathResources = map[string][]string{
	"/api/labels/rename": {"issues", "labels"},
}

func resourcesOf(path string) []string {
	if r, ok := pathResources[path]; ok {
		return r
	}
	if r := resourceOf(path); r != "" {
		return []string{r}
	}
	return nil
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
	case strings.HasPrefix(path, "/api/city/rebuilds"):
		// 大樓擺盪重蓋（S189）：別人蓋完，城市裡那棟跟著變歪
		return "rebuilds"
	case strings.HasPrefix(path, "/api/labels"):
		// 標籤顏色（S59）：別人改了顏色，列表與詳情的標籤要跟著變
		return "labels"
	case strings.HasPrefix(path, "/api/users"), strings.HasPrefix(path, "/api/teams"), path == "/api/me/color":
		// 成員名字、啟用狀態會影響負責人顯示與篩選；自己的顏色（S35）會改別人城市裡的屋頂顏色；刪團隊會清掉成員的 team_id（S225）
		return "users"
	}
	return ""
}
