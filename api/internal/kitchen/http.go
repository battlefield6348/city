package kitchen

import (
	"crypto/rand"
	"encoding/hex"
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"iini-city/api/internal/user"
)

type kitchenPoint struct {
	X float64 `json:"x"`
	Z float64 `json:"z"`
}

type kitchenToss struct {
	Item Item         `json:"item"`
	From kitchenPoint `json:"from"`
	To   kitchenPoint `json:"to"`
	At   int64        `json:"at"`
}

type cityRoom struct {
	toss    *kitchenToss
	game    *KitchenRoom
	invites map[string]bool
	touched map[string]time.Time
}

type roomService struct {
	mu    sync.Mutex
	rooms map[string]*cityRoom
}

const reconnectWindow = 2 * time.Minute

func Register(routes *gin.RouterGroup) {
	routes.Use(func(c *gin.Context) {
		if user.Current(c).Role == user.RoleViewer {
			c.AbortWithStatus(http.StatusForbidden)
			return
		}
		c.Next()
	})
	s := &roomService{rooms: make(map[string]*cityRoom)}
	routes.POST("", s.create)
	routes.GET("/:room", s.handle)
	routes.POST("/:room", s.handle)
}

func (s *roomService) prune(now time.Time) {
	for code, room := range s.rooms {
		for id, seen := range room.touched {
			if now.Sub(seen) > reconnectWindow {
				room.game.leave(id)
				delete(room.touched, id)
			}
		}
		if len(room.touched) == 0 {
			delete(s.rooms, code)
		}
	}
}

func (s *roomService) create(c *gin.Context) {
	now := time.Now()
	u := user.Current(c)
	id := strconv.FormatInt(u.ID, 10)
	s.mu.Lock()
	defer s.mu.Unlock()
	s.prune(now)
	for code, room := range s.rooms {
		if _, exists := room.touched[id]; exists {
			room.touched[id] = now
			c.JSON(http.StatusOK, gin.H{"id": code, "player": id, "state": room.game.Snapshot(now)})
			return
		}
	}
	var secret [16]byte
	if _, err := rand.Read(secret[:]); err != nil {
		c.Status(http.StatusInternalServerError)
		return
	}
	code := hex.EncodeToString(secret[:])
	game := NewKitchenRoom()
	game.cityLayout = true
	game.join(id, u.Username)
	_, _ = game.Apply(id, "create", "room_lobby", "", "", 0, 0, 0, now)
	s.rooms[code] = &cityRoom{game: game, invites: make(map[string]bool), touched: map[string]time.Time{id: now}}
	c.JSON(http.StatusCreated, gin.H{"id": code, "player": id, "state": game.Snapshot(now)})
}

type cityAction struct {
	Request    string  `json:"request"`
	Action     string  `json:"action"`
	Kind       string  `json:"kind"`
	Target     string  `json:"target"`
	X          float64 `json:"x"`
	Z          float64 `json:"z"`
	Yaw        float64 `json:"yaw"`
	Positioned bool    `json:"positioned"`
}

func (s *roomService) handle(c *gin.Context) {
	now := time.Now()
	u := user.Current(c)
	id := strconv.FormatInt(u.ID, 10)
	code := c.Param("room")
	var a cityAction
	if c.Request.Method == http.MethodPost {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 2048)
		if err := c.ShouldBindJSON(&a); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "料理指令格式錯誤"})
			return
		}
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.prune(now)
	room := s.rooms[code]
	if room == nil {
		c.Status(http.StatusNotFound)
		return
	}
	game := room.game
	_, member := room.touched[id]
	if !member && !(a.Action == "join" && room.invites[id] && game.phase == "lobby") {
		c.Status(http.StatusNotFound)
		return
	}
	switch a.Action {
	case "invite":
		target, err := strconv.ParseInt(a.Target, 10, 64)
		if id != game.hostID || game.phase != "lobby" || err != nil || target <= 0 || len(room.invites) >= 64 {
			c.Status(http.StatusForbidden)
			return
		}
		room.invites[strconv.FormatInt(target, 10)] = true
	case "join":
		if !member {
			for _, other := range s.rooms {
				if _, exists := other.touched[id]; exists {
					c.JSON(http.StatusConflict, gin.H{"error": "已在另一個料理房間"})
					return
				}
			}
			if !game.join(id, u.Username) {
				c.JSON(http.StatusConflict, gin.H{"error": "房間已滿"})
				return
			}
			delete(room.invites, id)
		}
	case "room_lobby", "round_casual", "round_challenge":
		c.Status(http.StatusForbidden)
		return
	case "leave":
		game.leave(id)
		delete(room.touched, id)
		if len(room.touched) == 0 {
			delete(s.rooms, code)
		}
		c.Status(http.StatusNoContent)
		return
	case "":
		if c.Request.Method != http.MethodGet {
			c.Status(http.StatusBadRequest)
			return
		}
	default:
		if a.Positioned && a.Action != "move" {
			if _, err := game.Apply(id, "", "move", "", "", a.X, a.Z, a.Yaw, now); err != nil {
				c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
				return
			}
		}
		if (a.Action == "room_start_challenge" || a.Action == "room_start_casual") && len(room.touched) < 2 {
			c.JSON(http.StatusConflict, gin.H{"error": "需要至少兩位玩家"})
			return
		}
		var toss *kitchenToss
		if p := game.players[id]; p != nil && p.Hand != nil && (a.Action == "throw" || a.Action == "drop") {
			from := kitchenPoint{p.X, p.Z}
			to := kitchenPoint{p.X, p.Z + .35}
			if target := game.players[a.Target]; target != nil {
				to = kitchenPoint{target.X, target.Z}
			} else if target, ok := cityStations[a.Target]; ok {
				to = kitchenPoint{target[0], target[1]}
				if a.Target == "pan" {
					to.Z -= .35
				} else {
					to.Z += .4
				}
			}
			toss = &kitchenToss{*p.Hand, from, to, now.UnixMilli()}
		}
		if _, err := game.Apply(id, a.Request, a.Action, a.Kind, a.Target, a.X, a.Z, a.Yaw, now); err != nil {
			c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
			return
		}
		if toss != nil && game.players[id].Hand == nil {
			room.toss = toss
		}
	}
	room.touched[id] = now
	c.JSON(http.StatusOK, gin.H{"id": code, "player": id, "state": game.Snapshot(now), "toss": room.toss})
}
