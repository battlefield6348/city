package realtime

import (
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

// X-Client-Id 會廣播給所有人，限制長度。
const maxOrigin = 64

const keysKey = "realtime.keys"

const mentionedKey = "realtime.mentioned"

// SetMentioned 讓 handler 標出這個請求成功後要收到 mention 通知的帳號（S240：被標記的人、改了已讀的本人）。
func SetMentioned(c *gin.Context, users ...int64) {
	if prev, ok := c.Get(mentionedKey); ok {
		users = append(prev.([]int64), users...)
	}
	c.Set(mentionedKey, users)
}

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
		origin := c.GetHeader("X-Client-Id")
		if len(origin) > maxOrigin {
			origin = origin[:maxOrigin]
		}
		if users, ok := c.Get(mentionedKey); ok {
			h.publishToUsers(Event{Type: "mention", Origin: origin}, users.([]int64))
		}
		resources := resourcesOf(c.FullPath())
		if len(resources) == 0 {
			return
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
