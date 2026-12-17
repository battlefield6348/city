package auth_test

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/auth"
	"iini-city/api/internal/server"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

type env struct {
	t  *testing.T
	db *gorm.DB
	r  *gin.Engine
}

func setup(t *testing.T) *env {
	gin.SetMode(gin.TestMode)
	db := testutil.NewDB(t, "auth")
	return &env{t: t, db: db, r: server.NewRouter(db, server.Config{AttachmentsDir: t.TempDir()})}
}

func (e *env) seedUser(username, password string, role user.Role, active bool) {
	e.t.Helper()
	hash, err := user.HashPassword(password)
	if err != nil {
		e.t.Fatal(err)
	}
	u := user.User{Username: username, DisplayName: username, PasswordHash: &hash, Role: role, Active: active}
	if err := e.db.Create(&u).Error; err != nil {
		e.t.Fatal(err)
	}
}

func (e *env) do(method, path, token string, body any) *httptest.ResponseRecorder {
	e.t.Helper()
	var buf bytes.Buffer
	if body != nil {
		if err := json.NewEncoder(&buf).Encode(body); err != nil {
			e.t.Fatal(err)
		}
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	w := httptest.NewRecorder()
	e.r.ServeHTTP(w, req)
	return w
}

func (e *env) login(username, password string) string {
	e.t.Helper()
	w := e.do("POST", "/api/auth/login", "", map[string]string{"username": username, "password": password})
	if w.Code != http.StatusOK {
		e.t.Fatalf("登入 %s 應回 200，實際 %d: %s", username, w.Code, w.Body)
	}
	var res struct {
		Token string `json:"token"`
	}
	json.Unmarshal(w.Body.Bytes(), &res)
	if res.Token == "" {
		e.t.Fatalf("登入回應沒有 token: %s", w.Body)
	}
	return res.Token
}

func TestLoginSuccess(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)

	token := e.login("alice", "correct-horse")

	w := e.do("GET", "/api/me", token, nil)
	if w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"username":"alice"`) {
		t.Fatalf("GET /api/me 應回 alice，實際 %d: %s", w.Code, w.Body)
	}
	if strings.Contains(w.Body.String(), "password") {
		t.Fatalf("回應不可包含密碼欄位: %s", w.Body)
	}
}

func TestLoginWrongPassword(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)

	for _, c := range []struct{ name, username, password string }{
		{"密碼錯", "alice", "wrong-password"},
		{"帳號不存在", "nobody", "correct-horse"},
	} {
		w := e.do("POST", "/api/auth/login", "", map[string]string{"username": c.username, "password": c.password})
		if w.Code != http.StatusUnauthorized {
			t.Errorf("%s應回 401，實際 %d: %s", c.name, w.Code, w.Body)
		}
	}
}

func TestLoginDisabledUser(t *testing.T) {
	e := setup(t)
	e.seedUser("bob", "correct-horse", user.RoleMember, false)

	w := e.do("POST", "/api/auth/login", "", map[string]string{"username": "bob", "password": "correct-horse"})
	if w.Code != http.StatusUnauthorized {
		t.Fatalf("停用帳號登入應回 401，實際 %d: %s", w.Code, w.Body)
	}
}

func TestOnlyAdminCanCreateUser(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, true)
	e.seedUser("member", "member-pass", user.RoleMember, true)
	newUser := map[string]string{"username": "carol", "display_name": "Carol", "password": "carol-pass", "role": "member"}

	if w := e.do("POST", "/api/users", "", newUser); w.Code != http.StatusUnauthorized {
		t.Errorf("未登入建帳號應回 401，實際 %d", w.Code)
	}
	if w := e.do("POST", "/api/users", e.login("member", "member-pass"), newUser); w.Code != http.StatusForbidden {
		t.Errorf("member 建帳號應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("POST", "/api/users", e.login("admin", "admin-pass"), newUser); w.Code != http.StatusCreated {
		t.Errorf("admin 建帳號應回 201，實際 %d: %s", w.Code, w.Body)
	}
	e.login("carol", "carol-pass")
}

func TestPasswordIsHashed(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, true)
	newUser := map[string]string{"username": "dave", "display_name": "Dave", "password": "dave-plain-pass", "role": "member"}
	if w := e.do("POST", "/api/users", e.login("admin", "admin-pass"), newUser); w.Code != http.StatusCreated {
		t.Fatalf("admin 建帳號應回 201，實際 %d: %s", w.Code, w.Body)
	}

	var hash string
	if err := e.db.Raw(`SELECT password_hash FROM users WHERE username = 'dave'`).Scan(&hash).Error; err != nil {
		t.Fatal(err)
	}
	if hash == "dave-plain-pass" || !strings.HasPrefix(hash, "$2") {
		t.Fatalf("DB 應存 bcrypt 雜湊，實際 %q", hash)
	}
}

func TestLoginAlwaysChecksPassword(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)
	e.seedUser("bob", "correct-horse", user.RoleMember, false)
	// Jira 匯入的帳號沒有密碼
	if err := e.db.Create(&user.User{Username: "jira", DisplayName: "jira", Role: user.RoleMember, Active: false}).Error; err != nil {
		t.Fatal(err)
	}

	orig := *auth.CheckPasswordFunc
	t.Cleanup(func() { *auth.CheckPasswordFunc = orig })
	calls := 0
	*auth.CheckPasswordFunc = func(hash *string, password string) bool {
		calls++
		return orig(hash, password)
	}

	// 每種登入失敗都要跑一次密碼比對，回應時間才不會洩漏帳號狀態
	for _, username := range []string{"alice", "nobody", "bob", "jira"} {
		calls = 0
		w := e.do("POST", "/api/auth/login", "", map[string]string{"username": username, "password": "wrong-password"})
		if w.Code != http.StatusUnauthorized {
			t.Errorf("%s 登入應回 401，實際 %d", username, w.Code)
		}
		if calls != 1 {
			t.Errorf("%s 登入應比對密碼 1 次，實際 %d 次", username, calls)
		}
	}
}

func TestPasswordTooLong(t *testing.T) {
	e := setup(t)
	e.seedUser("admin", "admin-pass", user.RoleAdmin, true)
	token := e.login("admin", "admin-pass")
	long := strings.Repeat("密", 25) // 75 bytes，超過 bcrypt 的 72 bytes 上限

	w := e.do("POST", "/api/users", token, map[string]string{"username": "erin", "display_name": "Erin", "password": long, "role": "member"})
	if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), "72") {
		t.Errorf("建帳號密碼過長應回 400 並說明上限，實際 %d: %s", w.Code, w.Body)
	}
	w = e.do("PUT", "/api/me/password", token, map[string]string{"old_password": "admin-pass", "new_password": long})
	if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), "72") {
		t.Errorf("改密碼過長應回 400 並說明上限，實際 %d: %s", w.Code, w.Body)
	}
}

// 城市角色：存在帳號上，/me 帶回來；只收清單裡的名稱；null 清回預設；只接受登入 session；檢視者也能選
func TestAvatar(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)
	e.seedUser("vera", "viewer-pass", user.RoleViewer, true)
	token := e.login("alice", "correct-horse")

	if w := e.do("PUT", "/api/me/avatar", token, map[string]any{"avatar": "female-b"}); w.Code != http.StatusOK {
		t.Fatalf("選角色應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("GET", "/api/me", token, nil); !strings.Contains(w.Body.String(), `"avatar":"female-b"`) {
		t.Fatalf("/me 應帶回選的角色: %s", w.Body)
	}

	for _, bad := range []any{"robot", "", "FEMALE-B", 3} {
		if w := e.do("PUT", "/api/me/avatar", token, map[string]any{"avatar": bad}); w.Code != http.StatusBadRequest {
			t.Fatalf("角色 %v 應回 400，實際 %d: %s", bad, w.Code, w.Body)
		}
	}
	if w := e.do("GET", "/api/me", token, nil); !strings.Contains(w.Body.String(), `"avatar":"female-b"`) {
		t.Fatalf("不合法的名稱不該改掉原本的角色: %s", w.Body)
	}

	if w := e.do("PUT", "/api/me/avatar", token, map[string]any{"avatar": nil}); w.Code != http.StatusOK {
		t.Fatalf("送 null 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("GET", "/api/me", token, nil); !strings.Contains(w.Body.String(), `"avatar":null`) {
		t.Fatalf("送 null 應清回預設: %s", w.Body)
	}

	w := e.do("POST", "/api/tokens", token, map[string]any{"name": "ai", "read_only": false, "expires_in_days": nil})
	var created struct {
		Token string `json:"token"`
	}
	json.Unmarshal(w.Body.Bytes(), &created)
	if created.Token == "" {
		t.Fatalf("建 API token 失敗 %d: %s", w.Code, w.Body)
	}
	if w := e.do("PUT", "/api/me/avatar", created.Token, map[string]any{"avatar": "male-c"}); w.Code != http.StatusForbidden {
		t.Fatalf("API token 選角色應回 403，實際 %d: %s", w.Code, w.Body)
	}

	viewer := e.login("vera", "viewer-pass")
	if w := e.do("PUT", "/api/me/avatar", viewer, map[string]any{"avatar": "male-f"}); w.Code != http.StatusOK {
		t.Fatalf("檢視者應能選角色，實際 %d: %s", w.Code, w.Body)
	}
}

// 自己的顏色（S35）：#rrggbb 存成小寫、/me 與 /people 帶回來；格式不對 400 不改；null 清回預設；只接受登入 session
func TestColor(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)
	token := e.login("alice", "correct-horse")

	if w := e.do("PUT", "/api/me/color", token, map[string]any{"color": "#12AB34"}); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"color":"#12ab34"`) {
		t.Fatalf("選顏色應回 200 並存成小寫，實際 %d: %s", w.Code, w.Body)
	}
	for _, bad := range []any{"12ab34", "#12ab3", "#12ab345", "#12ag34", "red", 3, ""} {
		if w := e.do("PUT", "/api/me/color", token, map[string]any{"color": bad}); w.Code != http.StatusBadRequest {
			t.Fatalf("顏色 %v 應回 400，實際 %d: %s", bad, w.Code, w.Body)
		}
	}
	if w := e.do("PUT", "/api/me/color", token, map[string]any{}); w.Code != http.StatusBadRequest {
		t.Fatalf("沒送 color 應回 400（不當成清除），實際 %d", w.Code)
	}
	if w := e.do("GET", "/api/people", token, nil); !strings.Contains(w.Body.String(), `"color":"#12ab34"`) {
		t.Fatalf("/people 應帶每個人的顏色: %s", w.Body)
	}
	if w := e.do("PUT", "/api/me/color", token, map[string]any{"color": nil}); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"color":null`) {
		t.Fatalf("送 null 應清回預設，實際 %d: %s", w.Code, w.Body)
	}

	w := e.do("POST", "/api/tokens", token, map[string]any{"name": "ai", "read_only": false, "expires_in_days": nil})
	var created struct {
		Token string `json:"token"`
	}
	json.Unmarshal(w.Body.Bytes(), &created)
	if w := e.do("PUT", "/api/me/color", created.Token, map[string]any{"color": "#000000"}); w.Code != http.StatusForbidden {
		t.Fatalf("API token 改顏色應回 403，實際 %d: %s", w.Code, w.Body)
	}
}

// 夜店年齡確認（S195）：預設 null；只收 adult／minor／null；/me 帶回來；只接受登入 session
func TestAgeGate(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)
	token := e.login("alice", "correct-horse")

	if w := e.do("GET", "/api/me", token, nil); strings.Contains(w.Body.String(), `"age_gate"`) {
		t.Fatalf("新帳號應是尚未確認（不帶欄位）: %s", w.Body)
	}
	for _, v := range []string{"adult", "minor"} {
		if w := e.do("PUT", "/api/me/age-gate", token, map[string]any{"age_gate": v}); w.Code != http.StatusOK {
			t.Fatalf("設 %s 應回 200，實際 %d: %s", v, w.Code, w.Body)
		}
		if w := e.do("GET", "/api/me", token, nil); !strings.Contains(w.Body.String(), `"age_gate":"`+v+`"`) {
			t.Fatalf("/me 應帶回 %s: %s", v, w.Body)
		}
	}
	for _, bad := range []any{"unknown", "", "ADULT", 18} {
		if w := e.do("PUT", "/api/me/age-gate", token, map[string]any{"age_gate": bad}); w.Code != http.StatusBadRequest {
			t.Fatalf("%v 應回 400，實際 %d: %s", bad, w.Code, w.Body)
		}
	}
	if w := e.do("PUT", "/api/me/age-gate", token, map[string]any{}); w.Code != http.StatusBadRequest {
		t.Fatalf("沒送欄位應回 400，實際 %d", w.Code)
	}
	if w := e.do("PUT", "/api/me/age-gate", token, map[string]any{"age_gate": nil}); w.Code != http.StatusOK {
		t.Fatalf("送 null 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("GET", "/api/me", token, nil); strings.Contains(w.Body.String(), `"age_gate"`) {
		t.Fatalf("送 null 應回到尚未確認: %s", w.Body)
	}
}

// 砍倒巨人的獎勵（S197）：沒砍過不能選 scout（403）；POST /me/titan-slain 之後可以選，/me 帶 titan_slayer
func TestTitanSlayerAvatar(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)
	token := e.login("alice", "correct-horse")

	if w := e.do("PUT", "/api/me/avatar", token, map[string]any{"avatar": "scout"}); w.Code != http.StatusForbidden {
		t.Fatalf("沒砍過巨人選 scout 應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("GET", "/api/me", token, nil); !strings.Contains(w.Body.String(), `"titan_slayer":false`) {
		t.Fatalf("新帳號應是 titan_slayer false: %s", w.Body)
	}
	if w := e.do("POST", "/api/me/titan-slain", token, nil); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"titan_slayer":true`) {
		t.Fatalf("記下砍倒巨人應回 200 並帶 true，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("PUT", "/api/me/avatar", token, map[string]any{"avatar": "scout"}); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"avatar":"scout"`) {
		t.Fatalf("砍過巨人選 scout 應回 200，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("PUT", "/api/me/avatar", token, map[string]any{"avatar": "titan"}); w.Code != http.StatusBadRequest {
		t.Fatalf("不認得的角色照樣 400，實際 %d", w.Code)
	}
}

// 調查兵團制服開關（S237）：沒砍過巨人不能打開（403，關掉可以）；砍過之後打開，/me 帶 scout_uniform；沒送欄位 400
func TestScoutUniform(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)
	token := e.login("alice", "correct-horse")

	if w := e.do("PUT", "/api/me/scout-uniform", token, map[string]any{"scout_uniform": true}); w.Code != http.StatusForbidden {
		t.Fatalf("沒砍過巨人打開制服應回 403，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("PUT", "/api/me/scout-uniform", token, map[string]any{"scout_uniform": false}); w.Code != http.StatusOK {
		t.Fatalf("關掉制服不用解鎖，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("PUT", "/api/me/scout-uniform", token, map[string]any{}); w.Code != http.StatusBadRequest {
		t.Fatalf("沒送欄位應回 400，實際 %d", w.Code)
	}
	if w := e.do("POST", "/api/me/titan-slain", token, nil); w.Code != http.StatusOK {
		t.Fatalf("記下砍倒巨人失敗 %d", w.Code)
	}
	if w := e.do("PUT", "/api/me/scout-uniform", token, map[string]any{"scout_uniform": true}); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"scout_uniform":true`) {
		t.Fatalf("砍過巨人打開制服應回 200 並帶 true，實際 %d: %s", w.Code, w.Body)
	}
	if w := e.do("GET", "/api/me", token, nil); !strings.Contains(w.Body.String(), `"scout_uniform":true`) {
		t.Fatalf("/me 應帶 scout_uniform true: %s", w.Body)
	}
}

func TestCloudCloak(t *testing.T) {
	e := setup(t)
	e.seedUser("alice", "correct-horse", user.RoleMember, true)
	token := e.login("alice", "correct-horse")
	toggle := func(on bool, code int) {
		w := e.do("PUT", "/api/me/cloud-cloak", token, map[string]any{"cloud_cloak": on})
		if w.Code != code {
			t.Fatal(w.Code, w.Body.String())
		}
	}
	toggle(true, 403)
	for i := 0; i < 2; i++ {
		if w := e.do("POST", "/api/me/repulse-cast", token, nil); w.Code != 200 {
			t.Fatal(w.Body.String())
		}
		toggle(true, 200)
	}
	if w := e.do("GET", "/api/me", token, nil); !strings.Contains(w.Body.String(), `"cloud_cloak":true`) {
		t.Fatal(w.Body.String())
	}
	toggle(false, 200)
}
