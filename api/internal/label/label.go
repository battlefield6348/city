// Package label 處理標籤顏色（S59）：同名標籤全站同色，沒設過的由前端用預設灰色。
package label

import (
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// Colors 是可選的色票 id，前端依 id 對應淺色／深色主題的實際顏色；
// 不含橘與紅：醒目只給「待確認」一個標籤（S42 既有邏輯，前端用 warning 加粗），一般標籤才不會看起來像它。
var Colors = []string{"blue", "sky", "teal", "green", "lime", "purple", "indigo", "pink", "brown", "gray"}

// maxNameLen 與工單標籤的上限一致（每個標籤最多 50 個字）。
const maxNameLen = 50

func validColor(id string) bool {
	for _, c := range Colors {
		if c == id {
			return true
		}
	}
	return false
}

type labelColor struct {
	Name  string `gorm:"primaryKey"`
	Color string
}

func (labelColor) TableName() string { return "label_colors" }

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// Register 掛上標籤顏色 API；g 要先掛好登入與檢視者唯讀檢查，所以檢視者只能 GET。
func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/colors", list(db))
	g.PUT("/colors", set(db))
}

// list 回傳 {名稱: 色票 id}，沒設過顏色的標籤不在裡面。
func list(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var rows []labelColor
		if err := db.Find(&rows).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取標籤顏色失敗")
			return
		}
		out := make(map[string]string, len(rows))
		for _, r := range rows {
			out[r.Name] = r.Color
		}
		c.JSON(http.StatusOK, out)
	}
}

// set 設定或清除一個標籤的顏色：body {"name": "...", "color": "blue" | null}，null 回到預設灰色。
func set(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body struct {
			Name  string  `json:"name"`
			Color *string `json:"color"`
		}
		if err := c.ShouldBindJSON(&body); err != nil {
			abort(c, http.StatusBadRequest, "格式不正確")
			return
		}
		name := strings.TrimSpace(body.Name)
		if name == "" || utf8.RuneCountInString(name) > maxNameLen {
			abort(c, http.StatusBadRequest, "標籤名稱需為 1 到 50 個字")
			return
		}
		if body.Color == nil {
			if err := db.Where("name = ?", name).Delete(&labelColor{}).Error; err != nil {
				abort(c, http.StatusInternalServerError, "儲存標籤顏色失敗")
				return
			}
			c.JSON(http.StatusOK, gin.H{"name": name, "color": nil})
			return
		}
		if !validColor(*body.Color) {
			abort(c, http.StatusBadRequest, "不支援的標籤顏色")
			return
		}
		row := labelColor{Name: name, Color: *body.Color}
		if err := db.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "name"}},
			DoUpdates: clause.Assignments(map[string]any{"color": row.Color, "updated_at": gorm.Expr("now()")}),
		}).Create(&row).Error; err != nil {
			abort(c, http.StatusInternalServerError, "儲存標籤顏色失敗")
			return
		}
		c.JSON(http.StatusOK, gin.H{"name": name, "color": row.Color})
	}
}
