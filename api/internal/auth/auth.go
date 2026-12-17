// Package auth 處理登入 session、驗證 middleware 與本人帳號 API。
package auth

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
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
// token 不存在、過期或帳號已停用都回 401。iini_ 開頭的是 API token，其他是登入 session。
func Middleware(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		token, ok := strings.CutPrefix(c.GetHeader("Authorization"), "Bearer ")
		if !ok || token == "" {
			abort(c, http.StatusUnauthorized, "請先登入")
			return
		}
		var (
			u         *user.User
			sessionID int64
			apiToken  *APIToken
			err       error
		)
		if strings.HasPrefix(token, APITokenPrefix) {
			u, apiToken, err = authenticateAPIToken(db, token)
		} else {
			u, sessionID, err = authenticate(db, token)
		}
		if errors.Is(err, ErrInvalidToken) {
			abort(c, http.StatusUnauthorized, "登入已失效，請重新登入")
			return
		}
		if err != nil {
			abort(c, http.StatusInternalServerError, "驗證登入失敗")
			return
		}
		// 績效評核 token（S152）只能用在 /api/reviews/admin：在這裡統一擋，之後新加的路由（含 GET /me）也不會漏
		if apiToken != nil && apiToken.Reviews && !strings.HasPrefix(c.FullPath(), reviewAdminPath) {
			abort(c, http.StatusForbidden, "績效評核 token 只能用在 /api/reviews/admin")
			return
		}
		user.SetCurrent(c, u)
		if apiToken != nil {
			c.Set(apiTokenKey, apiToken)
		} else {
			c.Set(sessionKey, sessionID)
		}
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
	// 用 API token 時管理員已被當成員（authenticateAPIToken），這裡給比較清楚的訊息
	if currentAPIToken(c) != nil {
		abort(c, http.StatusForbidden, "管理動作只能在網頁操作，不能用 API token")
		return
	}
	if user.Current(c).Role != user.RoleAdmin {
		abort(c, http.StatusForbidden, "需要管理員權限")
		return
	}
	c.Next()
}

// reviewAdminPath 是績效評核 token 唯一能用的路徑前綴（server.go 掛 review.RegisterAdmin 的地方）。
const reviewAdminPath = "/api/reviews/admin"

// SessionOnly 擋下用 API token 的請求（任何 token 都 403）；給績效評核裡只能在網頁做的動作用（S152：改等級、狀態轉換）。
func SessionOnly(c *gin.Context) { sessionOnly(c) }

// RequireReviewAdmin 給 /api/reviews/admin（S152）：網頁登入的管理員，或管理員建的績效評核 token 能過；
// 其他 token 一律 403。唯讀的績效評核 token 只能讀。必須掛在 Middleware 之後。
func RequireReviewAdmin(c *gin.Context) {
	t := currentAPIToken(c)
	if t == nil {
		RequireAdmin(c)
		return
	}
	if !t.Reviews || !t.ownerAdmin {
		abort(c, http.StatusForbidden, "績效評核只能在網頁操作，或用管理員建立的績效評核 token")
		return
	}
	if t.ReadOnly && c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
		abort(c, http.StatusForbidden, "這個 API token 是唯讀的")
		return
	}
	c.Next()
}

// RequireMemberSession 只讓網頁登入的成員與管理員通過（S148 績效）：檢視者、任何 API token 都 403，讀取也擋。
// 必須掛在 Middleware 之後。
func RequireMemberSession(c *gin.Context) {
	if currentAPIToken(c) != nil {
		abort(c, http.StatusForbidden, "這個功能只能在網頁操作，不能用 API token")
		return
	}
	if user.Current(c).Role == user.RoleViewer {
		abort(c, http.StatusForbidden, "檢視者沒有績效功能")
		return
	}
	c.Next()
}

// RequireWriter 擋下檢視者與唯讀 API token 的寫入請求（GET、HEAD 以外）；必須掛在 Middleware 之後。
// 登出、改自己的密碼、管理 API token 掛在 Register 自己的群組，不受影響。
func RequireWriter(c *gin.Context) {
	isRead := c.Request.Method == http.MethodGet || c.Request.Method == http.MethodHead
	if user.Current(c).Role == user.RoleViewer && !isRead {
		abort(c, http.StatusForbidden, "檢視者只能查看")
		return
	}
	if readOnlyToken(c) && !isRead {
		abort(c, http.StatusForbidden, "這個 API token 是唯讀的")
		return
	}
	c.Next()
}

// RequireWritableToken 只擋唯讀 token 的修改，檢視者可以（S240：檢視者也會被標記，要能標成已讀）。
func RequireWritableToken(c *gin.Context) {
	if readOnlyToken(c) && c.Request.Method != http.MethodGet && c.Request.Method != http.MethodHead {
		abort(c, http.StatusForbidden, "這個 API token 是唯讀的")
		return
	}
	c.Next()
}

// RevokeSessions 讓該帳號所有登入 session 與 API token 失效（admin 重設密碼、停用帳號時用；token 一起撤銷是使用者決定）。
func RevokeSessions(tx *gorm.DB, userID int64) error {
	if err := tx.Where("user_id = ?", userID).Delete(&Session{}).Error; err != nil {
		return err
	}
	return tx.Where("user_id = ?", userID).Delete(&APIToken{}).Error
}

// Register 掛上 /auth/login（不需登入）與 /auth/logout、/me、/me/password、/me/avatar、/me/color、/me/age-gate、/me/titan-slain、/me/scout-uniform、/tokens（需登入）。
// 除了 /me，都只接受登入 session，不接受 API token。
func Register(api *gin.RouterGroup, db *gorm.DB) {
	api.POST("/auth/login", login(db))

	authed := api.Group("", Middleware(db))
	authed.POST("/auth/logout", sessionOnly, logout(db))
	authed.GET("/me", func(c *gin.Context) { c.JSON(http.StatusOK, user.Current(c)) })
	authed.PUT("/me/password", sessionOnly, changePassword(db))
	authed.PUT("/me/avatar", sessionOnly, changeAvatar(db))
	authed.PUT("/me/color", sessionOnly, changeColor(db))
	authed.PUT("/me/age-gate", sessionOnly, changeAgeGate(db))
	authed.POST("/me/titan-slain", sessionOnly, unlockReward(db, "titan_slayer"))
	authed.POST("/me/repulse-cast", sessionOnly, unlockReward(db, "repulse_cast"))
	authed.PUT("/me/cloud-cloak", sessionOnly, changeCloudCloak(db))
	authed.PUT("/me/scout-uniform", sessionOnly, changeScoutUniform(db))

	// 檢視者也能建 token（只能唯讀），所以不掛 RequireWriter
	tokens := authed.Group("/tokens", sessionOnly)
	tokens.GET("", listTokens(db))
	tokens.POST("", createToken(db))
	tokens.DELETE("/:id", revokeToken(db))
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

// changeAvatar 選本人的城市角色；avatar 送 null 清回預設（前端依 id 輪流）。是個人設定，檢視者也能選。
func changeAvatar(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 欄位要明確送：沒送（或欄位名打錯）回 400，不當成清除
		var req struct {
			Avatar json.RawMessage `json:"avatar"`
		}
		var avatar *string
		if err := c.ShouldBindJSON(&req); err != nil || len(req.Avatar) == 0 ||
			json.Unmarshal(req.Avatar, &avatar) != nil || (avatar != nil && !user.ValidAvatar(*avatar) && *avatar != user.ScoutAvatar) {
			abort(c, http.StatusBadRequest, "沒有這個角色")
			return
		}
		if avatar != nil && *avatar == user.ScoutAvatar && !user.Current(c).TitanSlayer {
			abort(c, http.StatusForbidden, "要先在城市裡砍倒一隻巨人才能選調查兵團")
			return
		}
		id := user.Current(c).ID
		var u user.User
		if err := db.Model(&user.User{}).Where("id = ?", id).Update("avatar", avatar).Error; err != nil ||
			db.First(&u, id).Error != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		c.JSON(http.StatusOK, u)
	}
}

// changeColor 選本人的顏色（S35：城市裡指派給他的工單，屋頂用這個顏色）；color 是 #rrggbb，送 null 清回預設（前端依 id 從色盤輪流）。
// 別人的城市要跟著變，所以 realtime 把這個路徑當成 users 的變更通知。是個人設定，檢視者也能選。
func changeColor(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 欄位要明確送：沒送（或欄位名打錯）回 400，不當成清除
		var req struct {
			Color json.RawMessage `json:"color"`
		}
		var color *string
		if err := c.ShouldBindJSON(&req); err != nil || len(req.Color) == 0 || json.Unmarshal(req.Color, &color) != nil {
			abort(c, http.StatusBadRequest, "顏色要是 #rrggbb")
			return
		}
		if color != nil {
			v, ok := user.NormalizeColor(*color)
			if !ok {
				abort(c, http.StatusBadRequest, "顏色要是 #rrggbb")
				return
			}
			color = &v
		}
		id := user.Current(c).ID
		var u user.User
		if err := db.Model(&user.User{}).Where("id = ?", id).Update("color", color).Error; err != nil ||
			db.First(&u, id).Error != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		c.JSON(http.StatusOK, u)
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

// unlockReward 記錄砍倒巨人或施放神羅天征，欄位由路由指定。
// 城市的戰鬥是各自電腦算的，後端沒辦法驗真的砍倒了（同其他城市玩法，信任登入的人）；重複送沒差。
func unlockReward(db *gorm.DB, column string) gin.HandlerFunc {
	return func(c *gin.Context) {
		id := user.Current(c).ID
		var u user.User
		if err := db.Model(&user.User{}).Where("id = ?", id).Update(column, true).Error; err != nil ||
			db.First(&u, id).Error != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		c.JSON(http.StatusOK, u)
	}
}

// changeScoutUniform 調查兵團制服開關（S237）：砍倒過巨人（TitanSlayer）才能打開，關掉不用；欄位要明確送，沒送回 400。
func changeScoutUniform(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			ScoutUniform *bool `json:"scout_uniform"`
		}
		if err := c.ShouldBindJSON(&req); err != nil || req.ScoutUniform == nil {
			abort(c, http.StatusBadRequest, "scout_uniform 要是 true 或 false")
			return
		}
		me := user.Current(c)
		if *req.ScoutUniform && !me.TitanSlayer {
			abort(c, http.StatusForbidden, "要先在城市裡砍倒一隻巨人才能穿調查兵團制服")
			return
		}
		id := me.ID
		var u user.User
		if err := db.Model(&user.User{}).Where("id = ?", id).Update("scout_uniform", *req.ScoutUniform).Error; err != nil ||
			db.First(&u, id).Error != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		c.JSON(http.StatusOK, u)
	}
}

func changeCloudCloak(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		var req struct {
			CloudCloak *bool `json:"cloud_cloak"`
		}
		if err := c.ShouldBindJSON(&req); err != nil || req.CloudCloak == nil {
			abort(c, http.StatusBadRequest, "cloud_cloak 要是 true 或 false")
			return
		}
		me := user.Current(c)
		if *req.CloudCloak && !me.RepulseCast {
			abort(c, http.StatusForbidden, "要先在城市裡施放神羅天征才能穿曉之披風")
			return
		}
		id := me.ID
		var u user.User
		if err := db.Model(&user.User{}).Where("id = ?", id).Update("cloud_cloak", *req.CloudCloak).Error; err != nil ||
			db.First(&u, id).Error != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		c.JSON(http.StatusOK, u)
	}
}

// changeAgeGate 城市夜店門口的年齡確認（S195 彩蛋）：age_gate 是 adult／minor，送 null 回到尚未確認。
// 只是遊戲彩蛋，不收生日或證件；是個人設定，檢視者也能改（檢視者進不了城市，只是不擋）。
func changeAgeGate(db *gorm.DB) gin.HandlerFunc {
	return func(c *gin.Context) {
		// 欄位要明確送：沒送（或欄位名打錯）回 400，不當成清除
		var req struct {
			AgeGate json.RawMessage `json:"age_gate"`
		}
		var v *string
		if err := c.ShouldBindJSON(&req); err != nil || len(req.AgeGate) == 0 || json.Unmarshal(req.AgeGate, &v) != nil ||
			(v != nil && *v != user.AgeAdult && *v != user.AgeMinor) {
			abort(c, http.StatusBadRequest, "年齡確認只能是 adult、minor 或 null")
			return
		}
		id := user.Current(c).ID
		var u user.User
		if err := db.Model(&user.User{}).Where("id = ?", id).Update("age_gate", v).Error; err != nil ||
			db.First(&u, id).Error != nil {
			abort(c, http.StatusInternalServerError, "儲存失敗")
			return
		}
		c.JSON(http.StatusOK, u)
	}
}
