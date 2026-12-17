// Package user 定義帳號模型、密碼雜湊，以及 admin 管理帳號的 API。
package user

import (
	"errors"
	"fmt"
	"regexp"
	"slices"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

type Role string

const (
	RoleAdmin  Role = "admin"
	RoleMember Role = "member"
	// RoleViewer 只能看、不能改（開給團隊外的人）
	RoleViewer Role = "viewer"
	// RoleNewcomer 新人（S246）：權限同 member；城市裡結業前只能待在新人村，必修課完成或管理員改回 member 就結業
	RoleNewcomer Role = "newcomer"
)

func (r Role) valid() bool {
	return r == RoleAdmin || r == RoleMember || r == RoleViewer || r == RoleNewcomer
}

// roleError 是角色不合法時給使用者看的訊息。
const roleError = "角色只能是 admin、member、viewer 或 newcomer"

const (
	// MinPasswordLength 是密碼最短長度（字元數）。
	MinPasswordLength = 8
	// MaxPasswordBytes 是 bcrypt 能處理的上限，超過會回 ErrPasswordTooLong。
	MaxPasswordBytes = 72
)

var usernamePattern = regexp.MustCompile(`^[a-z0-9._-]{2,32}$`)

// NormalizeUsername 去空白、轉小寫，並檢查格式。
func NormalizeUsername(username string) (string, error) {
	username = strings.ToLower(strings.TrimSpace(username))
	if !usernamePattern.MatchString(username) {
		return "", errors.New("帳號限 2–32 個小寫英數字或 . _ -")
	}
	return username, nil
}

// ValidatePassword 回傳給使用者看的錯誤訊息；nil 代表可用。
func ValidatePassword(password string) error {
	if utf8.RuneCountInString(password) < MinPasswordLength {
		return fmt.Errorf("密碼至少 %d 個字元", MinPasswordLength)
	}
	if len(password) > MaxPasswordBytes {
		return fmt.Errorf("密碼太長：最多 %d bytes（中文字一個佔 3 bytes）", MaxPasswordBytes)
	}
	return nil
}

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
	// 城市行走的角色（Avatars 之一）；nil＝沒選過，前端依 id 輪流給一個
	Avatar *string `json:"avatar"`
	// 自己的顏色（#rrggbb 小寫，S35）：城市裡指派給他的工單屋頂用這個顏色；nil＝沒選過，前端依 id 從色盤輪流給一個
	Color *string `json:"color"`
	// 城市夜店門口的年齡確認（S195 彩蛋，不是真的年齡驗證）：AgeAdult／AgeMinor；nil＝尚未確認（不輸出欄位）。只有本人 /me 看得到，成員管理清單清掉
	AgeGate *string `json:"age_gate,omitempty"`
	// 城市裡砍倒過巨人（S197 獎勵）：true 才能選調查兵團角色 ScoutAvatar
	TitanSlayer bool `json:"titan_slayer"`
	// 調查兵團制服開關（S237）：TitanSlayer 才能打開；打開後選任何角色都套上制服（ScoutAvatar 本來就穿）
	ScoutUniform bool `json:"scout_uniform"`
	RepulseCast  bool `json:"repulse_cast"`
	CloudCloak   bool `json:"cloud_cloak"`
	// 所屬團隊（S225，一人一隊）；nil＝沒有團隊，他的工單蓋在預設城市
	TeamID *int64 `json:"team_id"`
	// 新人職類（S246，Tracks 之一）；nil＝沒設。結業後保留
	Track *string `json:"track"`
	// 結業時間（S246）：新人完成必修或被管理員改回 member 時記下；nil＝不是從新人結業的
	GraduatedAt *time.Time `json:"graduated_at"`
	// 移除時間；移除的帳號不出現在成員管理，但單、留言仍指向它（不用 gorm.DeletedAt，查詢要自己過濾）
	DeletedAt *time.Time `json:"-"`
}

// 年齡確認（S195）的兩個值；沒確認是 nil。
const (
	AgeAdult = "adult"
	AgeMinor = "minor"
)

// Avatars 是可選的城市角色（Kenney Mini Characters，前端 web/public/models/mini-characters/ 放了同一批）
var Avatars = []string{"male-a", "male-b", "male-c", "male-d", "male-e", "male-f",
	"female-a", "female-b", "female-c", "female-d", "female-e", "female-f"}

// NormalizeColor 把 #RRGGBB（大小寫都收）轉成小寫；不是這個格式回 false。
func NormalizeColor(s string) (string, bool) {
	if len(s) != 7 || s[0] != '#' {
		return "", false
	}
	for _, ch := range s[1:] {
		if !(ch >= '0' && ch <= '9' || ch >= 'a' && ch <= 'f' || ch >= 'A' && ch <= 'F') {
			return "", false
		}
	}
	return strings.ToLower(s), true
}

// ScoutAvatar 是砍倒過巨人才能選的調查兵團角色（S197），不在 Avatars 裡（前端用一般角色加制服畫）。
const ScoutAvatar = "scout"

// ValidAvatar 檢查是不是 Avatars 裡的名稱。
func ValidAvatar(name string) bool {
	return slices.Contains(Avatars, name)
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
