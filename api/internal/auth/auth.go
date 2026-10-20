// Package auth 處理登入 session、驗證 middleware 與本人帳號 API。
package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/user"
)

// SessionTTL 是登入後 token 的有效期限。
const SessionTTL = 7 * 24 * time.Hour

const sessionKey = "currentSessionID"

type Session struct {
	ID        int64
	TokenHash string
	UserID    int64
	ExpiresAt time.Time
	CreatedAt time.Time
}

// dummyHash 讓帳號不存在、沒設密碼時也跑一次 bcrypt，回應時間不會洩漏帳號狀態。
var dummyHash, _ = user.HashPassword("dummy-password-for-timing")

// checkPassword 可在測試中替換，用來確認每條登入路徑都有比對密碼。
var checkPassword = user.CheckPassword

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

func newToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

// Middleware 驗證 Authorization: Bearer <token>，把登入者放進 context；
// token 不存在、過期或帳號已停用都回 401。
func Middleware(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, ok := strings.CutPrefix(c.GetHeader("Authorization"), "Bearer ")
		if !ok || token == "" {
			abort(c, http.StatusUnauthorized, "請先登入")
			return
		}
		u, sessionID, err := authenticate(db, token)
		if errors.Is(err, ErrInvalidToken) {
			abort(c, http.StatusUnauthorized, "登入已失效，請重新登入")
			return
		}
		if err != nil {
			abort(c, http.StatusInternalServerError, "驗證登入失敗")
			return
		}
		user.SetCurrent(c, u)
		c.Set(sessionKey, sessionID)
		c.Next()
	}
}

// ErrInvalidToken：token 不存在、過期或帳號已停用。其他錯誤（資料庫連不上）不是登入失效，呼叫端要分開處理。
var ErrInvalidToken = errors.New("登入已失效")

// authenticate 用 token 找出未過期的 session 與啟用中的帳號。
func authenticate(db *gorm.DB, token string) (*user.User, int64, error) {
	var s Session
	if err := db.Where("token_hash = ? AND expires_at > now()", hashToken(token)).First(&s).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, ErrInvalidToken
		}
		return nil, 0, err
	}
	var u user.User
	if err := db.First(&u, s.UserID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, 0, ErrInvalidToken
		}
		return nil, 0, err
	}
	if !u.Active {
		return nil, 0, ErrInvalidToken
	}
	return &u, s.ID, nil
}

// Authenticate 給不走 HTTP 標頭的地方（WebSocket 第一則訊息）驗證 token；規則跟 Middleware 相同。
// 登入失效回 ErrInvalidToken，資料庫出錯回其他錯誤。
func Authenticate(db *gorm.DB, token string) (*user.User, error) {
	u, _, err := authenticate(db, token)
	return u, err
}

// RequireAdmin 必須掛在 Middleware 之後。
func RequireAdmin(c *gin.Context) {
	if user.Current(c).Role != user.RoleAdmin {
		abort(c, http.StatusForbidden, "需要管理員權限")
		return
	}
	c.Next()
}

// RequireWriter 擋下檢視者的寫入請求（GET、HEAD 以外）；必須掛在 Middleware 之後。
// 登出與改自己的密碼掛在 Register 自己的群組，不受影響。
func RequireWriter(c *gin.Context) {
	isRead := c.Request.Method == http.MethodGet || c.Request.Method == http.MethodHead
	if user.Current(c).Role == user.RoleViewer && !isRead {
		abort(c, http.StatusForbidden, "檢視者只能查看")
		return
	}
	c.Next()
}

// RevokeSessions 讓該帳號所有已登入的 token 失效（admin 重設密碼、停用帳號時用）。
func RevokeSessions(tx *gorm.DB, userID int64) error {
	return tx.Where("user_id = ?", userID).Delete(&Session{}).Error
}

// Register 掛上 /auth/login（不需登入）與 /auth/logout、/me、/me/password（需登入）。
func Register(api *gin.RouterGroup, db *gorm.DB) {
	api.POST("/auth/login", login(db))

	authed := api.Group("", Middleware(db))
	authed.POST("/auth/logout", logout(db))
	authed.GET("/me", func(c *gin.Context) { c.JSON(http.StatusOK, user.Current(c)) })
	authed.PUT("/me/password", changePassword(db))
}

func login(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Username string `json:"username"`
			Password string `json:"password"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "請輸入帳號與密碼")
			return
		}
		var u user.User
		err := db.Where("username = ?", strings.ToLower(strings.TrimSpace(req.Username))).First(&u).Error
		found := err == nil
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			abort(c, http.StatusInternalServerError, "登入失敗")
			return
		}
		// 不論帳號存不存在、有沒有密碼、是否停用，都先跑一次 bcrypt 再判斷
		hash := u.PasswordHash
		if !found || hash == nil {
			hash = &dummyHash
		}
		passwordOK := checkPassword(hash, req.Password)
		if !found || u.PasswordHash == nil || !u.Active || !passwordOK {
			abort(c, http.StatusUnauthorized, "帳號或密碼錯誤")
			return
		}

		token, err := newToken()
		if err != nil {
			abort(c, http.StatusInternalServerError, "登入失敗")
			return
		}
		s := Session{TokenHash: hashToken(token), UserID: u.ID, ExpiresAt: time.Now().Add(SessionTTL)}
		if err := db.Create(&s).Error; err != nil {
			abort(c, http.StatusInternalServerError, "登入失敗")
			return
		}
		c.JSON(http.StatusOK, gin.H{"token": token, "expires_at": s.ExpiresAt, "user": u})
	}
}

func logout(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		if err := db.Delete(&Session{}, c.MustGet(sessionKey)).Error; err != nil {
			abort(c, http.StatusInternalServerError, "登出失敗")
			return
		}
		c.Status(http.StatusNoContent)
	}
}

// changePassword 改本人密碼；成功後其他裝置的登入失效，目前這個保留。
func changePassword(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			OldPassword string `json:"old_password"`
			NewPassword string `json:"new_password"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		u := user.Current(c)
		if !user.CheckPassword(u.PasswordHash, req.OldPassword) {
			abort(c, http.StatusBadRequest, "舊密碼錯誤")
			return
		}
		if err := user.ValidatePassword(req.NewPassword); err != nil {
			abort(c, http.StatusBadRequest, "新"+err.Error())
			return
		}
		hash, err := user.HashPassword(req.NewPassword)
		if err != nil {
			abort(c, http.StatusInternalServerError, "更新密碼失敗")
			return
		}
		err = db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Model(u).Updates(map[string]any{"password_hash": hash, "updated_at": time.Now()}).Error; err != nil {
				return err
			}
			return tx.Where("user_id = ? AND id <> ?", u.ID, c.MustGet(sessionKey)).Delete(&Session{}).Error
		})
		if err != nil {
			abort(c, http.StatusInternalServerError, "更新密碼失敗")
			return
		}
		c.Status(http.StatusNoContent)
	}
}
