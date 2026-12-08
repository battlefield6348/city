package user

import (
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// Team 團隊（S225）：照人分（users.team_id），每隊一座城市，Theme 是城市主題。
type Team struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	Theme     string    `json:"theme"`
	CreatedAt time.Time `json:"created_at"`
}

// Themes 可選的城市主題（S229 加 magic 魔法學院城、S231 加 titan 巨人城）；前端 web/src/city/cityThemes.ts 要有同名的設定，改一邊要改另一邊。
var Themes = []string{"default", "cyberpunk", "titan", "magic"}

// RegisterTeams 掛 GET /teams（所有登入者，城市選要去哪座用）。
func RegisterTeams(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/teams", func(c *gin.Context) {
		var teams []Team
		if err := db.Order("name").Find(&teams).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取團隊失敗")
			return
		}
		c.JSON(http.StatusOK, teams)
	})
}

// RegisterTeamAdmin 掛團隊的新增、修改、刪除；呼叫端要先掛好登入與 admin 檢查。
func RegisterTeamAdmin(g *gin.RouterGroup, db *gorm.DB) {
	g.POST("", saveTeam(db))
	g.PATCH("/:id", saveTeam(db))
	g.DELETE("/:id", func(c *gin.Context) {
		// 先轉數字：GORM 收到非數字字串會當成 SQL 條件
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil {
			abort(c, http.StatusNotFound, "找不到團隊")
			return
		}
		res := db.Delete(&Team{}, id)
		if res.Error != nil {
			abort(c, http.StatusInternalServerError, "刪除團隊失敗")
			return
		}
		if res.RowsAffected == 0 {
			abort(c, http.StatusNotFound, "找不到團隊")
			return
		}
		c.Status(http.StatusNoContent)
	})
}

// saveTeam 新增（沒有 :id）或修改；欄位沒給就不動，新增時 theme 預設 default。
func saveTeam(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Name  *string `json:"name"`
			Theme *string `json:"theme"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		t := Team{Theme: "default"}
		if id := c.Param("id"); id != "" {
			n, _ := strconv.ParseInt(id, 10, 64)
			if err := db.First(&t, n).Error; err != nil {
				abort(c, http.StatusNotFound, "找不到團隊")
				return
			}
		}
		if req.Name != nil {
			t.Name = strings.TrimSpace(*req.Name)
		}
		if req.Theme != nil {
			t.Theme = *req.Theme
		}
		if t.Name == "" {
			abort(c, http.StatusBadRequest, "請輸入團隊名稱")
			return
		}
		if !slices.Contains(Themes, t.Theme) {
			abort(c, http.StatusBadRequest, "主題只能是 "+strings.Join(Themes, "、"))
			return
		}
		code := http.StatusOK
		if t.ID == 0 {
			code = http.StatusCreated
		}
		if err := db.Save(&t).Error; err != nil {
			if isUniqueViolation(err) {
				abort(c, http.StatusConflict, "團隊名稱已存在")
				return
			}
			abort(c, http.StatusInternalServerError, "儲存團隊失敗")
			return
		}
		c.JSON(code, t)
	}
}
