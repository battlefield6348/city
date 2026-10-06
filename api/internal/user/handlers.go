package user

import (
	"errors"
	"net/http"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"gorm.io/gorm"
)

var usernamePattern = regexp.MustCompile(`^[a-z0-9._-]{2,32}$`)

// RevokeFunc 讓指定帳號的所有登入失效；由 auth 提供，避免兩個套件互相 import。
type RevokeFunc func(tx *gorm.DB, userID int64) error

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// Register 掛上帳號管理 API；呼叫端要先掛好登入與 admin 檢查。
func Register(g *gin.RouterGroup, db *gorm.DB, revoke RevokeFunc) {
	g.GET("", list(db))
	g.POST("", create(db))
	g.PATCH("/:id", update(db, revoke))
}

func list(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var users []User
		if err := db.Order("id").Find(&users).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取帳號失敗")
			return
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
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		req.Username = strings.ToLower(strings.TrimSpace(req.Username))
		req.DisplayName = strings.TrimSpace(req.DisplayName)
		switch {
		case !usernamePattern.MatchString(req.Username):
			abort(c, http.StatusBadRequest, "帳號限 2–32 個小寫英數字或 . _ -")
			return
		case req.DisplayName == "":
			abort(c, http.StatusBadRequest, "請輸入顯示名稱")
			return
		case len(req.Password) < MinPasswordLength:
			abort(c, http.StatusBadRequest, "密碼至少 8 個字元")
			return
		case req.Role != RoleAdmin && req.Role != RoleMember:
			abort(c, http.StatusBadRequest, "角色只能是 admin 或 member")
			return
		}
		hash, err := HashPassword(req.Password)
		if err != nil {
			abort(c, http.StatusInternalServerError, "建立帳號失敗")
			return
		}
		u := User{Username: req.Username, DisplayName: req.DisplayName, Email: req.Email, PasswordHash: &hash, Role: req.Role, Active: true}
		if err := db.Create(&u).Error; err != nil {
			if isUniqueViolation(err) {
				abort(c, http.StatusConflict, "帳號已存在")
				return
			}
			abort(c, http.StatusInternalServerError, "建立帳號失敗")
			return
		}
		c.JSON(http.StatusCreated, u)
	}
}

// update 修改帳號；欄位沒給就不動。重設密碼會讓該帳號所有登入失效。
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
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}

		var u User
		if err := db.First(&u, id).Error; err != nil {
			abort(c, http.StatusNotFound, "找不到帳號")
			return
		}
		// 不能拔掉自己的 admin 或停用自己，避免系統沒有任何 admin
		if u.ID == Current(c).ID && ((req.Role != nil && *req.Role != RoleAdmin) || (req.Active != nil && !*req.Active)) {
			abort(c, http.StatusBadRequest, "不能移除自己的管理員權限或停用自己")
			return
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
			changes["email"] = req.Email
		}
		if req.Role != nil {
			if *req.Role != RoleAdmin && *req.Role != RoleMember {
				abort(c, http.StatusBadRequest, "角色只能是 admin 或 member")
				return
			}
			changes["role"] = *req.Role
		}
		if req.Active != nil {
			changes["active"] = *req.Active
		}
		if req.Password != nil {
			if len(*req.Password) < MinPasswordLength {
				abort(c, http.StatusBadRequest, "密碼至少 8 個字元")
				return
			}
			hash, err := HashPassword(*req.Password)
			if err != nil {
				abort(c, http.StatusInternalServerError, "更新帳號失敗")
				return
			}
			changes["password_hash"] = hash
		}

		err = db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Model(&u).Updates(changes).Error; err != nil {
				return err
			}
			if req.Password != nil {
				return revoke(tx, u.ID)
			}
			return nil
		})
		if err != nil {
			abort(c, http.StatusInternalServerError, "更新帳號失敗")
			return
		}
		if err := db.First(&u, id).Error; err != nil {
			abort(c, http.StatusInternalServerError, "更新帳號失敗")
			return
		}
		c.JSON(http.StatusOK, u)
	}
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
