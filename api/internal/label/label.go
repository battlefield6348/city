// Package label 處理標籤顏色（S59）：同名標籤全站同色，沒設過的由前端用預設灰色。
package label

import (
	"encoding/json"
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

// reserved 是「待確認」：S42 起它是唯一醒目的標籤，前端的醒目邏輯照名稱判斷，所以不能被改名。
const reserved = "待確認"

// Register 掛上標籤顏色 API；g 要先掛好登入與檢視者唯讀檢查，所以檢視者只能 GET。
func Register(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/colors", list(db))
	g.PUT("/colors", set(db))
	g.POST("/rename", rename(db))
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

// rename 把所有工單上的標籤 from 改成 to（S60）。標籤是存在每張單上的字串、沒有獨立字典，所以是一次改掉全部
// （含已刪除的單，救回時才不會冒出舊名稱）；to 已經有人在用就擋下（409），不自動合併（使用者決定）。
// 標籤在單上的順序不變；顏色那一列跟著改名。body {"from": "...", "to": "..."}，回 {"from","to","updated"}。
func rename(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var body struct {
			From string `json:"from"`
			To   string `json:"to"`
		}
		if err := c.ShouldBindJSON(&body); err != nil {
			abort(c, http.StatusBadRequest, "格式不正確")
			return
		}
		from, to := strings.TrimSpace(body.From), strings.TrimSpace(body.To)
		switch {
		case from == "" || to == "":
			abort(c, http.StatusBadRequest, "標籤名稱不能空白")
			return
		case utf8.RuneCountInString(to) > maxNameLen:
			abort(c, http.StatusBadRequest, "標籤名稱需為 1 到 50 個字")
			return
		case from == to:
			abort(c, http.StatusBadRequest, "新名稱跟原本一樣")
			return
		case from == reserved:
			abort(c, http.StatusBadRequest, "「待確認」是固定的醒目標籤，不能改名")
			return
		case to == reserved:
			// 改成待確認等於把這些單全部標成待確認，而且之後 UI 不給改名改色、回不去
			abort(c, http.StatusBadRequest, "「待確認」是固定的醒目標籤，不能改成這個名稱")
			return
		}
		fromJSON, _ := json.Marshal([]string{from})
		toJSON, _ := json.Marshal([]string{to})

		var updated int64
		var conflict bool
		err := db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Raw(`SELECT EXISTS (SELECT 1 FROM issues WHERE deleted_at IS NULL AND labels @> ?::jsonb)`, string(toJSON)).Scan(&conflict).Error; err != nil || conflict {
				return err
			}
			// 保留順序、同一張單上改名後重複的只留一個
			res := tx.Exec(`
UPDATE issues SET labels = (
	SELECT COALESCE(jsonb_agg(s.e ORDER BY s.o), '[]'::jsonb) FROM (
		SELECT e, min(ord) AS o FROM (
			SELECT CASE WHEN t.v = ? THEN ? ELSE t.v END AS e, t.ord
			FROM jsonb_array_elements_text(issues.labels) WITH ORDINALITY AS t(v, ord)
		) m GROUP BY e
	) s
)
WHERE labels @> ?::jsonb`, from, to, string(fromJSON))
			if res.Error != nil {
				return res.Error
			}
			updated = res.RowsAffected
			// 新名稱殘留的舊顏色（標籤沒人用時顏色列不會刪）要清掉，不然沒設過顏色的標籤改名後會憑空有色
			if err := tx.Where("name = ?", to).Delete(&labelColor{}).Error; err != nil {
				return err
			}
			// 顏色跟著走：原本有設就搬給新名稱
			var old labelColor
			if err := tx.Where("name = ?", from).Limit(1).Find(&old).Error; err != nil {
				return err
			}
			if old.Name != "" {
				if err := tx.Clauses(clause.OnConflict{
					Columns:   []clause.Column{{Name: "name"}},
					DoUpdates: clause.Assignments(map[string]any{"color": old.Color, "updated_at": gorm.Expr("now()")}),
				}).Create(&labelColor{Name: to, Color: old.Color}).Error; err != nil {
					return err
				}
				return tx.Where("name = ?", from).Delete(&labelColor{}).Error
			}
			return nil
		})
		switch {
		case err != nil:
			abort(c, http.StatusInternalServerError, "標籤改名失敗")
		case conflict:
			abort(c, http.StatusConflict, "標籤「"+to+"」已經存在，請改用別的名稱")
		case updated == 0:
			abort(c, http.StatusNotFound, "找不到使用「"+from+"」的工單")
		default:
			c.JSON(http.StatusOK, gin.H{"from": from, "to": to, "updated": updated})
		}
	}
}
