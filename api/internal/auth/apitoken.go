package auth

import (
	"errors"
	"log"
	"net/http"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/user"
)

// APITokenPrefix 是 API token 原文的開頭；登入 session 的 token 是純 hex，靠這個分辨走哪一種驗證。
const APITokenPrefix = "iini_"

const apiTokenKey = "currentAPIToken"

// shownPrefixLen 是清單上顯示的原文長度（含 iini_），只夠人認，不夠拿來猜
const shownPrefixLen = len(APITokenPrefix) + 6

// 建立時可選的效期（天）；不給代表不過期（使用者決定）
var tokenLifetimes = []int{30, 90, 365}

type APIToken struct {
	ID        int64  `json:"id"`
	UserID    int64  `json:"-"`
	Name      string `json:"name"`
	TokenHash string `json:"-"`
	Prefix    string `json:"prefix"`
	ReadOnly  bool   `json:"read_only"`
	// Reviews 是績效評核 token（S152）：只有管理員能建，只能用在 /api/reviews/admin，其他 API 一律 403
	Reviews    bool       `json:"reviews"`
	ExpiresAt  *time.Time `json:"expires_at"`
	LastUsedAt *time.Time `json:"last_used_at"`
	CreatedAt  time.Time  `json:"created_at"`
	// ownerAdmin：token 的主人現在是不是管理員（authenticateAPIToken 把角色降成成員前記下來）；
	// 績效評核 token 的主人被改成成員後就不能再用
	ownerAdmin bool
}

// authenticateAPIToken 找出未過期的 API token 與啟用中的帳號，順便記下最後使用時間。
// 用 token 呼叫時管理員一律當成員：管理動作只能在網頁做（使用者決定），所有檢查 admin 的地方都會跟著擋。
func authenticateAPIToken(db *gorm.DB, raw string) (*user.User, *APIToken, error) {
	var t APIToken
	err := db.Where("token_hash = ? AND (expires_at IS NULL OR expires_at > now())", hashToken(raw)).First(&t).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil, nil, ErrInvalidToken
	}
	if err != nil {
		return nil, nil, err
	}
	var u user.User
	if err := db.First(&u, t.UserID).Error; err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil, ErrInvalidToken
		}
		return nil, nil, err
	}
	if !u.Active {
		return nil, nil, ErrInvalidToken
	}
	if u.Role == user.RoleAdmin {
		t.ownerAdmin = true
		u.Role = user.RoleMember
	}
	// 一分鐘內只寫一次，AI 連續呼叫時不會每個請求都寫 DB；寫失敗不影響這次請求
	if err := db.Model(&APIToken{}).Where("id = ? AND (last_used_at IS NULL OR last_used_at < now() - interval '1 minute')", t.ID).
		Update("last_used_at", gorm.Expr("now()")).Error; err != nil {
		log.Printf("更新 API token %d 最後使用時間失敗: %v", t.ID, err)
	}
	return &u, &t, nil
}

// currentAPIToken 回傳這次請求用的 API token；用登入 session 時回 nil。
func currentAPIToken(c *gin.Context) *APIToken {
	t, _ := c.Get(apiTokenKey)
	apiToken, _ := t.(*APIToken)
	return apiToken
}

// readOnlyToken 回報這次請求是不是用唯讀的 API token。
func readOnlyToken(c *gin.Context) bool {
	t := currentAPIToken(c)
	return t != nil && t.ReadOnly
}

// sessionOnly 擋下用 API token 的請求：登出、改密碼、管理 token 只能在網頁登入後做。
func sessionOnly(c *gin.Context) {
	if currentAPIToken(c) != nil {
		abort(c, http.StatusForbidden, "這個操作不能用 API token")
		return
	}
	c.Next()
}

func listTokens(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		tokens := []APIToken{}
		if err := db.Where("user_id = ?", user.Current(c).ID).Order("id DESC").Find(&tokens).Error; err != nil {
			abort(c, http.StatusInternalServerError, "讀取 token 失敗")
			return
		}
		c.JSON(http.StatusOK, tokens)
	}
}

func createToken(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			Name          string `json:"name"`
			ReadOnly      *bool  `json:"read_only"`
			Reviews       bool   `json:"reviews"`
			ExpiresInDays *int   `json:"expires_in_days"`
		}
		if err := c.ShouldBindJSON(&req); err != nil {
			abort(c, http.StatusBadRequest, "格式錯誤")
			return
		}
		name := strings.TrimSpace(req.Name)
		if name == "" || len([]rune(name)) > 100 {
			abort(c, http.StatusBadRequest, "名稱要 1～100 個字")
			return
		}
		if req.ReadOnly == nil {
			abort(c, http.StatusBadRequest, "請選擇唯讀或可讀寫")
			return
		}
		u := user.Current(c)
		if u.Role == user.RoleViewer && !*req.ReadOnly {
			abort(c, http.StatusBadRequest, "檢視者只能建立唯讀 token")
			return
		}
		// 建 token 只能網頁登入（sessionOnly），這裡的角色是真的
		if req.Reviews && u.Role != user.RoleAdmin {
			abort(c, http.StatusBadRequest, "只有管理員能建立績效評核 token")
			return
		}
		var expiresAt *time.Time
		if req.ExpiresInDays != nil {
			if !slices.Contains(tokenLifetimes, *req.ExpiresInDays) {
				abort(c, http.StatusBadRequest, "效期只能是 30、90、365 天或不過期")
				return
			}
			expires := time.Now().AddDate(0, 0, *req.ExpiresInDays)
			expiresAt = &expires
		}
		secret, err := newToken()
		if err != nil {
			abort(c, http.StatusInternalServerError, "建立 token 失敗")
			return
		}
		raw := APITokenPrefix + secret
		t := APIToken{UserID: u.ID, Name: name, TokenHash: hashToken(raw), Prefix: raw[:shownPrefixLen], ReadOnly: *req.ReadOnly, Reviews: req.Reviews, ExpiresAt: expiresAt}
		if err := db.Create(&t).Error; err != nil {
			abort(c, http.StatusInternalServerError, "建立 token 失敗")
			return
		}
		// 原文只在這裡回一次，之後查不到
		c.JSON(http.StatusCreated, gin.H{"token": raw, "api_token": t})
	}
}

func revokeToken(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		id, err := strconv.ParseInt(c.Param("id"), 10, 64)
		if err != nil {
			abort(c, http.StatusNotFound, "找不到這個 token")
			return
		}
		res := db.Where("id = ? AND user_id = ?", id, user.Current(c).ID).Delete(&APIToken{})
		if res.Error != nil {
			abort(c, http.StatusInternalServerError, "撤銷 token 失敗")
			return
		}
		// 別人的 token 也回 404，不透露存不存在
		if res.RowsAffected == 0 {
			abort(c, http.StatusNotFound, "找不到這個 token")
			return
		}
		c.Status(http.StatusNoContent)
	}
}
