package user

import (
	"errors"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// beforeUpdate 在通過權限檢查、寫入 DB 之前呼叫；只給測試插入同步點用。
var beforeUpdate = func() {}

// RevokeFunc 讓指定帳號的所有登入失效；由 auth 提供，避免兩個套件互相 import。
type RevokeFunc func(tx *gorm.DB, userID int64) error

// errBadRequest 是 transaction 內的驗證失敗，訊息直接回給使用者。
type errBadRequest struct{ msg string }

func (e errBadRequest) Error() string { return e.msg }

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// emptyToNil 把空字串轉成 nil，讓清空的 Email 存成 NULL。
func emptyToNil(s *string) *string {
	if s == nil || strings.TrimSpace(*s) == "" {
		return nil
	}
	v := strings.TrimSpace(*s)
	return &v
}

// Register 掛上帳號管理 API；呼叫端要先掛好登入與 admin 檢查。
func Register(g *gin.RouterGroup, db *gorm.DB, revoke RevokeFunc) {
	g.GET("", list(db))
	g.POST("", create(db))
	g.PATCH("/:id", update(db, revoke))
	g.DELETE("/:id", remove(db, revoke))
}

func list(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var users []User
		if err := db.Where("deleted_at IS NULL").Order("id").Find(&users).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取帳號失敗")
			return
		}
		for i := range users {
			users[i].AgeGate = nil // 年齡確認（S195）是本人的彩蛋設定，不給別人看
		}
		c.JSON(http.StatusOK, users)
	}
}

func create(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Username    string  `json:"username"`
			DisplayName string  `json:"display_name"`
			Email       *string `json:"email"`
			Password    string  `json:"password"`
			Role        Role    `json:"role"`
			Track       *string `json:"track"` // 新人職類（S246），空字串或沒給＝不設
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		username, err := NormalizeUsername(req.Username)
		if err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}
		req.DisplayName = strings.TrimSpace(req.DisplayName)
		if req.DisplayName == "" {
			abort(c, http.StatusBadRequest, "請輸入顯示名稱")
			return
		}
		if err := ValidatePassword(req.Password); err != nil {
			abort(c, http.StatusBadRequest, err.Error())
			return
		}
		if !req.Role.valid() {
			abort(c, http.StatusBadRequest, roleError)
			return
		}
		track := emptyToNil(req.Track)
		if track != nil && !ValidTrack(*track) {
			abort(c, http.StatusBadRequest, trackError)
			return
		}
		hash, err := HashPassword(req.Password)
		if err != nil {
			abort(c, http.StatusInternalServerError, "建立帳號失敗")
			return
		}
		u := User{Username: username, DisplayName: req.DisplayName, Email: emptyToNil(req.Email), PasswordHash: &hash, Role: req.Role, Active: true, Track: track}
		if err := db.Create(&u).Error; err != nil {
			if isUniqueViolation(err) {
				abort(c, http.StatusConflict, "帳號已存在（已移除的成員也會占用帳號名稱）")
				return
			}
			abort(c, http.StatusInternalServerError, "建立帳號失敗")
			return
		}
		c.JSON(http.StatusCreated, u)
	}
}

// update 修改帳號；欄位沒給就不動。重設密碼、停用帳號都會讓該帳號所有登入失效。
func update(db *gorm.DB, revoke RevokeFunc) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil {
			abort(c, http.StatusNotFound, "找不到帳號")
			return
		}
		var req struct {
			DisplayName *string `json:"display_name"`
			Email       *string `json:"email"`
			Role        *Role   `json:"role"`
			Active      *bool   `json:"active"`
			Password    *string `json:"password"`
			// 團隊（S225）：0 是移出團隊；null 跟沒給一樣不改
			TeamID *int64 `json:"team_id"`
			// 新人職類（S246）：空字串清掉；null 跟沒給一樣不改
			Track *string `json:"track"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}

		me := Current(c)
		// 不能拔掉自己的 admin 或停用自己；改自己的密碼要走 PUT /me/password（需舊密碼、不會登出自己）
		if id == me.ID {
			if (req.Role != nil && *req.Role != RoleAdmin) || (req.Active != nil && !*req.Active) {
				abort(c, http.StatusBadRequest, "不能移除自己的管理員權限或停用自己")
				return
			}
			if req.Password != nil {
				abort(c, http.StatusBadRequest, "修改自己的密碼請用「修改密碼」")
				return
			}
		}

		changes := map[string]any{"updated_at": time.Now()}
		if req.DisplayName != nil {
			name := strings.TrimSpace(*req.DisplayName)
			if name == "" {
				abort(c, http.StatusBadRequest, "請輸入顯示名稱")
				return
			}
			changes["display_name"] = name
		}
		if req.Email != nil {
			changes["email"] = emptyToNil(req.Email)
		}
		if req.Role != nil {
			if !req.Role.valid() {
				abort(c, http.StatusBadRequest, roleError)
				return
			}
			changes["role"] = *req.Role
		}
		if req.Active != nil {
			changes["active"] = *req.Active
		}
		if req.Track != nil {
			t := emptyToNil(req.Track)
			if t != nil && !ValidTrack(*t) {
				abort(c, http.StatusBadRequest, trackError)
				return
			}
			changes["track"] = t
		}
		if req.TeamID != nil {
			if *req.TeamID == 0 {
				changes["team_id"] = nil
			} else {
				changes["team_id"] = *req.TeamID
			}
		}
		if req.Password != nil {
			if err := ValidatePassword(*req.Password); err != nil {
				abort(c, http.StatusBadRequest, err.Error())
				return
			}
			hash, err := HashPassword(*req.Password)
			if err != nil {
				abort(c, http.StatusInternalServerError, "更新帳號失敗")
				return
			}
			changes["password_hash"] = hash
		}

		beforeUpdate()

		var u User
		err = db.Transaction(func(tx *gorm.DB) error {
			// 鎖住所有啟用中的 admin：同時有兩個 admin 互相降級或停用時，後到的會等前一個 commit 後重新判斷
			var admins []int64
			if err := tx.Model(&User{}).Clauses(clause.Locking{Strength: "UPDATE"}).
				Where("role = ? AND active", RoleAdmin).Order("id").Pluck("id", &admins).Error; err != nil {
				return err
			}
			// middleware 檢查之後，操作者可能已被別人降級或停用
			if !slices.Contains(admins, me.ID) {
				return errBadRequest{"你已不是啟用中的管理員"}
			}
			// 已移除的帳號當作不存在，不能再改（包括重新啟用）
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("deleted_at IS NULL").First(&u, id).Error; err != nil {
				return err
			}
			losesAdmin := slices.Contains(admins, u.ID) &&
				((req.Role != nil && *req.Role != RoleAdmin) || (req.Active != nil && !*req.Active))
			if losesAdmin && len(admins) <= 1 {
				return errBadRequest{"至少要保留一位啟用中的管理員"}
			}

			// 新人（S246）：設成新人清掉結業時間；新人被改回 member 就是結業
			if req.Role != nil && *req.Role != u.Role {
				if *req.Role == RoleNewcomer {
					changes["graduated_at"] = nil
				} else if u.Role == RoleNewcomer && *req.Role == RoleMember {
					changes["graduated_at"] = time.Now()
				}
			}
			if err := tx.Model(&u).Updates(changes).Error; err != nil {
				return err
			}
			if req.Password != nil || (req.Active != nil && !*req.Active) {
				if err := revoke(tx, u.ID); err != nil {
					return err
				}
			}
			return tx.First(&u, id).Error
		})
		var bad errBadRequest
		switch {
		case errors.As(err, &bad):
			abort(c, http.StatusBadRequest, bad.msg)
		case errors.Is(err, gorm.ErrRecordNotFound):
			abort(c, http.StatusNotFound, "找不到帳號")
		case isForeignKeyViolation(err):
			abort(c, http.StatusBadRequest, "找不到團隊")
		case err != nil:
			abort(c, http.StatusInternalServerError, "更新帳號失敗")
		default:
			c.JSON(http.StatusOK, u)
		}
	}
}

// remove 移除成員：只能移除停用中的帳號，資料保留、只是不出現在成員管理與篩選（使用者決定）。
// 停用時登入與 API token 已經撤銷，這裡再撤銷一次保險。
func remove(db *gorm.DB, revoke RevokeFunc) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil {
			abort(c, http.StatusNotFound, "找不到帳號")
			return
		}
		if id == Current(c).ID {
			abort(c, http.StatusBadRequest, "不能移除自己")
			return
		}
		err = db.Transaction(func(tx *gorm.DB) error {
			// 跟 update 一樣：middleware 檢查之後，操作者可能已被別人降級或停用
			// FOR SHARE：同時有人把操作者降級時（update 鎖 admins 用 FOR UPDATE），兩邊會排隊
			var me []int64
			if err := tx.Model(&User{}).Clauses(clause.Locking{Strength: "SHARE"}).
				Where("id = ? AND role = ? AND active", Current(c).ID, RoleAdmin).Pluck("id", &me).Error; err != nil {
				return err
			}
			if len(me) == 0 {
				return errBadRequest{"你已不是啟用中的管理員"}
			}
			var u User
			if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("deleted_at IS NULL").First(&u, id).Error; err != nil {
				return err
			}
			if u.Active {
				return errBadRequest{"要先停用才能移除"}
			}
			now := time.Now()
			if err := tx.Model(&u).Updates(map[string]any{"deleted_at": now, "updated_at": now}).Error; err != nil {
				return err
			}
			return revoke(tx, u.ID)
		})
		var bad errBadRequest
		switch {
		case errors.As(err, &bad):
			abort(c, http.StatusBadRequest, bad.msg)
		case errors.Is(err, gorm.ErrRecordNotFound):
			abort(c, http.StatusNotFound, "找不到帳號")
		case err != nil:
			abort(c, http.StatusInternalServerError, "移除帳號失敗")
		default:
			c.Status(http.StatusNoContent)
		}
	}
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func isForeignKeyViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23503"
}

// RegisterDirectory 掛上 GET /people：所有登入者都能看的成員清單（選負責人、顯示名字用）。
// 包含停用與已移除的帳號，舊單的負責人才顯示得出名字（removed 給前端從篩選拿掉）；不含 Email 等管理資訊。assigned_count 是指派給他的未刪除單數。
func RegisterDirectory(g *gin.RouterGroup, db *gorm.DB) {
	g.GET("/people", func(c *gin.Context) {
		type person struct {
			ID          int64  `json:"id"`
			Username    string `json:"username"`
			DisplayName string `json:"display_name"`
			Active      bool   `json:"active"`
			// 能不能被指派成負責人：啟用中且不是檢視者
			Assignable bool `json:"assignable"`
			// 成員管理移除了這個帳號；篩選不列，但名字照樣顯示
			Removed bool `json:"removed"`
			// 指派給他、還沒刪除的工單數；篩選時列出「停用但有單」的帳號用
			AssignedCount int64 `json:"assigned_count"`
			// 自己選的顏色（S35，城市屋頂用）；null＝沒選過
			Color *string `json:"color"`
			// 城市角色（S130：公會裡沒在線的人也照他的角色畫）；null＝沒選過
			Avatar *string `json:"avatar"`
			// 所屬團隊（S225）：城市照這個把工單分到各隊城市；null＝沒有團隊
			TeamID *int64 `json:"team_id"`
		}
		var people []person
		if err := db.Model(&User{}).Select("id, username, display_name, active, color, avatar, team_id, active AND role <> 'viewer' AS assignable, deleted_at IS NOT NULL AS removed, " +
			"(SELECT count(*) FROM issues i WHERE i.assignee_id = users.id AND i.deleted_at IS NULL) AS assigned_count").
			Order("display_name").Scan(&people).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取成員失敗")
			return
		}
		c.JSON(http.StatusOK, people)
	})
}
