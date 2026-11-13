package guild

import (
	"net/http"
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"iini-city/api/internal/realtime"
	"iini-city/api/internal/user"
)

// SummonCooldown：同一個管理員多久才能再召回一次（不擋的話一直按，大家的畫面一直被拉回公會）
const SummonCooldown = 10 * time.Second

// RegisterSummon 掛 POST /city/guild/summon（只有管理員，群組要掛 RequireAdmin）：
// 管理員在冒險者公會按「召回所有人」，伺服器發一則 summon 給所有登入中的分頁（User 是誰召回的，伺服器補的、冒充不了），
// 前端在城市裡的人自動進公會、在別頁的人跳通知。不存任何東西；冷卻中回 429。
func RegisterSummon(g *gin.RouterGroup, publish func(realtime.Event)) {
	var mu sync.Mutex
	last := map[int64]time.Time{}
	g.POST("/city/guild/summon", func(c *gin.Context) {
		me := user.Current(c)
		mu.Lock()
		if t, ok := last[me.ID]; ok && time.Since(t) < SummonCooldown {
			mu.Unlock()
			c.JSON(http.StatusTooManyRequests, gin.H{"error": "剛召回過，請稍候再試"})
			return
		}
		last[me.ID] = time.Now()
		mu.Unlock()
		publish(realtime.Event{Type: "summon", User: me.ID})
		c.Status(http.StatusNoContent)
	})
}
