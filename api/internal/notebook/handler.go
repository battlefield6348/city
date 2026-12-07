package notebook

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/user"
)

func fail(c *gin.Context, status int, text string) {
	c.AbortWithStatusJSON(status, gin.H{"error": text})
}

func Register(g *gin.RouterGroup, db *gorm.DB) {
	app := service{store: repository{db: db}}
	g.GET("/city/notebook", func(c *gin.Context) {
		items, err := app.list(c.Request.Context())
		if err != nil {
			fail(c, 500, "讀取筆記本失敗")
			return
		}
		c.JSON(200, items)
	})
	g.POST("/city/notebook", func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 64<<10)
		var req struct {
			Body    string    `json:"body"`
			Drawing [][]int16 `json:"drawing"`
		}
		if c.ShouldBindJSON(&req) != nil {
			fail(c, 400, "留言格式錯誤")
			return
		}
		me := user.Current(c)
		e, err := app.create(c.Request.Context(), me.ID, me.DisplayName, req.Body, req.Drawing)
		var invalid invalidEntry
		switch {
		case errors.As(err, &invalid):
			fail(c, 400, invalid.Error())
		case err != nil:
			fail(c, 500, "留言失敗")
		default:
			c.JSON(201, e)
		}
	})
	// 本人或管理員才能撕掉
	g.DELETE("/city/notebook/:id", func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil || id < 1 {
			fail(c, 400, "留言編號錯誤")
			return
		}
		me := user.Current(c)
		err = app.remove(c.Request.Context(), id, me.ID, me.Role == user.RoleAdmin)
		switch {
		case errors.Is(err, errEntryNotFound):
			fail(c, 404, "留言不存在或不是你寫的")
		case err != nil:
			fail(c, 500, "刪除失敗")
		default:
			c.Status(204)
		}
	})
}
