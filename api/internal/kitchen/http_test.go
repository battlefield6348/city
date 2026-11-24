package kitchen

import (
	"encoding/json"
	"net/http/httptest"
	"strconv"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"iini-city/api/internal/user"
)

func TestCityRoomMembershipAndReady(t *testing.T) {
	router := gin.New()
	group := router.Group("/kitchen", func(c *gin.Context) {
		// Model an identity supplied by the authenticated city session.
		id, _ := strconv.ParseInt(c.GetHeader("Test-Account"), 10, 64)
		user.SetCurrent(c, &user.User{ID: id, Username: "player-" + strconv.FormatInt(id, 10)})
		c.Next()
	})
	Register(group)
	do := func(method, path string, id int64, body string, want int) []byte {
		t.Helper()
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Header.Set("Test-Account", strconv.FormatInt(id, 10))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		router.ServeHTTP(w, r)
		if w.Code != want {
			t.Fatalf("%s %s: status %d, want %d: %s", method, path, w.Code, want, w.Body)
		}
		return w.Body.Bytes()
	}
	var created struct {
		ID string
	}
	if err := json.Unmarshal(do("POST", "/kitchen", 11, "", 201), &created); err != nil {
		t.Fatal(err)
	}
	path := "/kitchen/" + created.ID
	do("POST", path, 12, `{"action":"join"}`, 404)
	do("POST", path, 11, `{"action":"invite","target":"12"}`, 200)
	do("POST", path, 12, `{"action":"join"}`, 200)
	do("GET", path, 13, "", 404)
	do("POST", path, 12, `{"action":"room_start_casual","request":"guest-start","player":"11"}`, 409)
	do("POST", path, 11, `{"action":"room_start_casual","request":"not-ready"}`, 409)
	do("POST", path, 12, `{"action":"room_ready","kind":"true","request":"ready"}`, 200)
	do("POST", path, 11, `{"action":"room_start_casual","request":"start"}`, 200)
	do("POST", path, 12, `{"action":"move","x":2.910,"z":-1.742}`, 200)
	do("POST", path, 12, `{"action":"take","kind":"lettuce","request":"take"}`, 200)
	do("POST", path, 12, `{"action":"take","kind":"lettuce","request":"take"}`, 200)
	do("GET", path, 12, "", 200)
	do("POST", path, 11, `{"action":"leave"}`, 204)
	var resumed struct{ State KitchenSnapshot }
	if err := json.Unmarshal(do("GET", path, 12, "", 200), &resumed); err != nil {
		t.Fatal(err)
	}
	if resumed.State.HostID != "12" || resumed.State.Phase != "playing" || resumed.State.Players[0].Hand == nil {
		t.Fatalf("room did not survive host departure: %+v", resumed.State)
	}
}
