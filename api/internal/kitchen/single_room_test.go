package kitchen

import (
	"encoding/json"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
	"iini-city/api/internal/user"
)

// S186：住家廚房同時只開一局（單人也佔），離開後空房刪掉；位置要在廚房裡、移動太快只走到上限
func TestCityKitchenSingleRoomAndMoves(t *testing.T) {
	router := gin.New()
	group := router.Group("/kitchen", func(c *gin.Context) {
		id, _ := strconv.ParseInt(c.GetHeader("Test-Account"), 10, 64)
		user.SetCurrent(c, &user.User{ID: id, Username: "player-" + strconv.FormatInt(id, 10)})
		c.Next()
	})
	Register(group)
	do := func(method, path string, id int64, body string, want int) map[string]any {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Header.Set("Test-Account", strconv.FormatInt(id, 10))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %s: status %d, want %d: %s", method, path, w.Code, want, w.Body)
		}
		out := map[string]any{}
		_ = json.Unmarshal(w.Body.Bytes(), &out)
		return out
	}
	solo := do("POST", "/kitchen", 21, `{"solo":true}`, 201)
	if st := do("GET", "/kitchen", 22, "", 200); st["busy"] != true || st["solo"] != true || st["host"] != "player-21" {
		t.Fatalf("單人佔用要顯示使用中：%v", st)
	}
	do("POST", "/kitchen", 22, "", 409)
	do("POST", "/kitchen", 22, `{"solo":true}`, 409)
	soloPath := "/kitchen/" + solo["id"].(string)
	do("POST", soloPath, 21, `{"action":"invite","target":"22"}`, 403)
	do("POST", soloPath, 21, `{"action":"leave"}`, 204)
	if st := do("GET", "/kitchen", 22, "", 200); st["busy"] != false {
		t.Fatalf("離開後要空出來：%v", st)
	}

	room := do("POST", "/kitchen", 22, "", 201)
	path := "/kitchen/" + room["id"].(string)
	do("POST", "/kitchen", 21, `{"solo":true}`, 409)
	do("POST", path, 22, `{"action":"invite","target":"23"}`, 200)
	do("POST", path, 23, `{"action":"join"}`, 200)
	do("POST", path, 23, `{"action":"room_ready","kind":"true","request":"r1"}`, 200)
	do("POST", path, 22, `{"action":"room_start_casual","request":"s1"}`, 200)
	do("POST", path, 22, `{"action":"move","x":0,"z":3}`, 409) // 廚房外（客廳）
	do("POST", path, 22, `{"action":"move","x":2,"z":-1}`, 200)
	time.Sleep(10 * time.Millisecond)
	got := do("POST", path, 22, `{"action":"move","x":3.9,"z":-1}`, 200) // 一下子跳 1.9，只准走到上限
	for _, p := range got["state"].(map[string]any)["players"].([]any) {
		m := p.(map[string]any)
		if m["id"] == "22" && m["x"].(float64) > 2+cityMoveSlack+0.1 {
			t.Fatalf("移動太快沒被限制：x=%v", m["x"])
		}
	}
}
