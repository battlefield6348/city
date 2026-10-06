// Package user 定義帳號模型、密碼雜湊，以及 admin 管理帳號的 API。
package user

import (
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type Role string

const (
	RoleAdmin  Role = "admin"
	RoleMember Role = "member"
)

// MinPasswordLength 是密碼最短長度。
const MinPasswordLength = 8

type User struct {
	ID           int64     `json:"id"`
	Username     string    `json:"username"`
	DisplayName  string    `json:"display_name"`
	Email        *string   `json:"email"`
	PasswordHash *string   `json:"-"`
	Role         Role      `json:"role"`
	Active       bool      `json:"active"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

func HashPassword(password string) (string, error) {
	h, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	return string(h), err
}

// CheckPassword 比對密碼；沒有設定密碼的帳號一律不通過。
func CheckPassword(hash *string, password string) bool {
	if hash == nil {
		return false
	}
	return bcrypt.CompareHashAndPassword([]byte(*hash), []byte(password)) == nil
}

// contextKey 是登入者存放在 gin.Context 的鍵，由 auth middleware 寫入。
const contextKey = "currentUser"

func SetCurrent(c *gin.Context, u *User) { c.Set(contextKey, u) }

// Current 取得登入者；只能用在掛了 auth middleware 的路由。
func Current(c *gin.Context) *User { return c.MustGet(contextKey).(*User) }
