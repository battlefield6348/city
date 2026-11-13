package guild_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"iini-city/api/internal/guild"
	"iini-city/api/internal/server"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func TestDraftWithoutLLM(t *testing.T) {
	e := testutil.NewEnv(t, "guild")
	e.SeedUser("member", "member-pass", user.RoleMember)
	e.SeedUser("viewer", "viewer-pass", user.RoleViewer)
	if w := e.Do("POST", "/api/city/guild/draft", "", map[string]any{"text": "x"}); w.Code != 401 {
		t.Fatalf("沒登入 %d", w.Code)
	}
	if w := e.Do("POST", "/api/city/guild/draft", e.Login("viewer", "viewer-pass"), map[string]any{"text": "x"}); w.Code != 403 {
		t.Fatalf("檢視者 %d", w.Code)
	}
	w := e.Do("POST", "/api/city/guild/draft", e.Login("member", "member-pass"), map[string]any{"text": "開一張單"})
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"llm":false`) {
		t.Fatalf("沒設定 LLM 要回 llm false：%d %s", w.Code, w.Body)
	}
}

func TestDraftCallsLLM(t *testing.T) {
	var got struct {
		Model    string `json:"model"`
		Messages []struct{ Role, Content string }
	}
	auth := ""
	calls := 0
	fake := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		auth = r.Header.Get("Authorization")
		json.NewDecoder(r.Body).Decode(&got)
		w.Write([]byte(`{"choices":[{"message":{"content":"好的 {\"reply\":\"收到\",\"actions\":[{\"op\":\"create\",\"fields\":{\"summary\":\"修登入\"}}],\"notes\":[]}"}}]}`))
	}))
	defer fake.Close()

	e := testutil.NewEnv(t, "guild")
	e.R = server.NewRouter(e.DB, server.Config{AttachmentsDir: t.TempDir(), LLM: guild.LLM{BaseURL: fake.URL, APIKey: "k", Model: "m"}})
	e.SeedUser("member", "member-pass", user.RoleMember)
	tok := e.Login("member", "member-pass")
	w := e.Do("POST", "/api/city/guild/draft", tok, map[string]any{"text": "修登入", "context": "## 可指派成員\n1: member"})
	if w.Code != 200 {
		t.Fatalf("擬稿 %d %s", w.Code, w.Body)
	}
	var out struct {
		LLM     bool              `json:"llm"`
		Reply   string            `json:"reply"`
		Actions []json.RawMessage `json:"actions"`
	}
	testutil.Decode(t, w, &out)
	if !out.LLM || out.Reply != "收到" || len(out.Actions) != 1 {
		t.Fatalf("回應 %+v", out)
	}
	if auth != "Bearer k" || got.Model != "m" || len(got.Messages) != 2 || !strings.Contains(got.Messages[0].Content, "1: member") || got.Messages[1].Content != "修登入" {
		t.Fatalf("送給 LLM 的內容不對：%s %+v", auth, got)
	}
	// 一次寫好幾張：連發 5 次都過，第 6 次被擋
	for i := 2; i <= 5; i++ {
		if w := e.Do("POST", "/api/city/guild/draft", tok, map[string]any{"text": "再一張"}); w.Code != 200 {
			t.Fatalf("第 %d 張 %d", i, w.Code)
		}
	}
	if w := e.Do("POST", "/api/city/guild/draft", tok, map[string]any{"text": "再一張"}); w.Code != 429 || calls != 5 {
		t.Fatalf("節流 %d calls=%d", w.Code, calls)
	}
	// LLM 壞掉：回固定訊息，不帶內部網址
	fake.Close()
	e.SeedUser("other", "other-pass", user.RoleMember)
	w = e.Do("POST", "/api/city/guild/draft", e.Login("other", "other-pass"), map[string]any{"text": "x"})
	if w.Code != 502 || strings.Contains(w.Body.String(), "127.0.0.1") {
		t.Fatalf("LLM 壞掉 %d %s", w.Code, w.Body)
	}
}

// 召回所有人（S136）：只有管理員；成員、檢視者 403；冷卻內再按 429
func TestSummon(t *testing.T) {
	e := testutil.NewEnv(t, "guild_summon")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	e.SeedUser("member", "member-pass", user.RoleMember)
	e.SeedUser("viewer", "viewer-pass", user.RoleViewer)
	if w := e.Do("POST", "/api/city/guild/summon", "", nil); w.Code != 401 {
		t.Fatalf("沒登入 %d", w.Code)
	}
	for _, who := range []string{"member", "viewer"} {
		if w := e.Do("POST", "/api/city/guild/summon", e.Login(who, who+"-pass"), nil); w.Code != 403 {
			t.Fatalf("%s 要 403：%d", who, w.Code)
		}
	}
	admin := e.Login("admin", "admin-pass")
	if w := e.Do("POST", "/api/city/guild/summon", admin, nil); w.Code != 204 {
		t.Fatalf("管理員要 204：%d %s", w.Code, w.Body)
	}
	if w := e.Do("POST", "/api/city/guild/summon", admin, nil); w.Code != 429 {
		t.Fatalf("冷卻內要 429：%d", w.Code)
	}
}
