package review_test

import (
	"net/http"
	"regexp"
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
)

// newToken 用網頁登入的 session 建 token；reviews 是績效評核 token（S152）。
func newToken(t *testing.T, e *testutil.Env, session string, readOnly, reviews bool) (string, int) {
	t.Helper()
	w := e.Do("POST", "/api/tokens", session, map[string]any{"name": "ai", "read_only": readOnly, "reviews": reviews})
	var tok struct {
		Token string `json:"token"`
	}
	testutil.Decode(t, w, &tok)
	return tok.Token, w.Code
}

func notesBody(secret string) map[string]any {
	return map[string]any{
		"prep":      map[string]any{"overall": "prep-" + secret, "feedback": []map[string]any{{"kind": "good", "example": "ex-" + secret, "impact": "im"}}},
		"interview": map[string]any{"date": "2027-01-10", "questions": "q-" + secret},
		"goals":     map[string]any{"items": []map[string]any{{"goal": "goal-" + secret}}, "follow_up": "3 月"},
		"comments":  map[string]any{"items": []string{"c-item-" + secret}, "overall": "c-overall-" + secret},
	}
}

func TestReviewsToken(t *testing.T) {
	a := setupAdmin(t)
	e := a.e
	ann := adminPath(a.annID, a.year, "")

	// 成員不能建績效評核 token；一般 token 照舊 403
	if _, code := newToken(t, e, a.ann, false, true); code != http.StatusBadRequest {
		t.Fatalf("成員建績效 token 應回 400，實際 %d", code)
	}
	plain, _ := newToken(t, e, a.boss, false, false)
	a.expect(t, "GET", "/api/reviews/admin", plain, nil, http.StatusForbidden)
	a.expect(t, "PATCH", ann+"/notes", plain, notesBody("x"), http.StatusForbidden)

	tok, code := newToken(t, e, a.boss, false, true)
	if code != http.StatusCreated {
		t.Fatalf("管理員建績效 token 應回 201，實際 %d", code)
	}
	ro, _ := newToken(t, e, a.boss, true, true)
	tok2, _ := newToken(t, e, a.boss2, false, true)

	// 績效 token 只能用在 /api/reviews/admin
	a.expect(t, "GET", "/api/issues", tok, nil, http.StatusForbidden)
	a.expect(t, "GET", "/api/reviews/me", tok, nil, http.StatusForbidden)
	a.expect(t, "GET", "/api/tokens", tok, nil, http.StatusForbidden)

	// 讀：列表、草稿 403、自己的 403
	a.expect(t, "GET", "/api/reviews/admin", tok, nil, http.StatusOK)
	a.expect(t, "PUT", path(a.year), a.ann, selfBody("M"), http.StatusOK)
	a.expect(t, "GET", ann, tok, nil, http.StatusForbidden)
	a.expect(t, "GET", adminPath(a.bossID, a.year, ""), tok, nil, http.StatusForbidden)
	a.expect(t, "POST", path(a.year)+"/submit", a.ann, nil, http.StatusOK)
	a.expect(t, "GET", ann, tok, nil, http.StatusOK)
	a.expect(t, "GET", ann+"/attachments", ro, nil, http.StatusOK)

	// 開始評核、改等級只能網頁
	a.expect(t, "POST", ann+"/start", tok, nil, http.StatusForbidden)
	a.expect(t, "PUT", ann+"/manager", tok, managerBody("s"), http.StatusForbidden)
	// 還沒開始評核不能填
	a.expect(t, "PATCH", ann+"/notes", tok, notesBody("x"), http.StatusConflict)

	a.expect(t, "POST", ann+"/start", a.boss, nil, http.StatusOK)
	// 主管先在網頁打等級
	graded := managerBody("web")
	a.expect(t, "PUT", ann+"/manager", a.boss, graded, http.StatusOK)

	// 唯讀 token、不是主管的 token 不能寫
	a.expect(t, "PATCH", ann+"/notes", ro, notesBody("x"), http.StatusForbidden)
	a.expect(t, "PATCH", ann+"/notes", tok2, notesBody("x"), http.StatusForbidden)
	// 空 body、主管意見比工作績效多
	a.expect(t, "PATCH", ann+"/notes", tok, map[string]any{}, http.StatusBadRequest)
	a.expect(t, "PATCH", ann+"/notes", tok, map[string]any{"comments": map[string]any{"items": []string{"a", "b"}}}, http.StatusBadRequest)

	body := a.expect(t, "PATCH", ann+"/notes", tok, notesBody("AI"), http.StatusOK)
	for _, want := range []string{"prep-AI", "ex-AI", "q-AI", "goal-AI", "c-item-AI", "c-overall-AI", `"grade":"E"`, `"grade":"M"`} {
		if !strings.Contains(body, want) {
			t.Fatalf("回應應含 %s：%s", want, body)
		}
	}
	// 等級保留；確認勾選沒被動到
	if !strings.Contains(body, `"sent":true`) {
		t.Fatalf("沒帶的欄位不該被動到：%s", body)
	}
	// 只帶 interview：其他不動
	body = a.expect(t, "PATCH", ann+"/notes", tok, map[string]any{"interview": map[string]any{"questions": "only-interview"}}, http.StatusOK)
	if !strings.Contains(body, "only-interview") || !strings.Contains(body, "prep-AI") || !strings.Contains(body, "c-overall-AI") {
		t.Fatalf("只帶 interview 時其他欄位應保留：%s", body)
	}
	// 想偷改等級：comments 沒有等級欄位，送了也不理
	body = a.expect(t, "PATCH", ann+"/notes", tok, map[string]any{"comments": map[string]any{"overall": "x", "grade": "O"}}, http.StatusOK)
	if !strings.Contains(body, `"overall":{"grade":"E","evidence":"x"}`) {
		t.Fatalf("等級應保留 E：%s", body)
	}

	// 完成面談後不能寫
	a.expect(t, "POST", ann+"/complete", a.boss, nil, http.StatusOK)
	a.expect(t, "PATCH", ann+"/notes", tok, notesBody("late"), http.StatusConflict)

	// 主人被改成成員後，績效 token 失效
	e.DB.Exec("UPDATE users SET role = 'member' WHERE id = ?", a.bossID)
	a.expect(t, "GET", "/api/reviews/admin", tok, nil, http.StatusForbidden)
}

// 績效評核 token 打 /api/reviews/admin 以外的每一條要登入的路由都 403（之後新加的路由漏擋會在這裡失敗）。
func TestReviewsTokenOnlyReviewAdmin(t *testing.T) {
	a := setupAdmin(t)
	tok, _ := newToken(t, a.e, a.boss, false, true)
	// 不經過 auth.Middleware 的公開路由
	public := map[string]bool{"POST /api/auth/login": true, "GET /healthz": true, "GET /api/ws": true}
	param := regexp.MustCompile(`:[A-Za-z]+|\*[A-Za-z]+`)
	for _, r := range a.e.R.Routes() {
		if strings.HasPrefix(r.Path, "/api/reviews/admin") || public[r.Method+" "+r.Path] || !strings.HasPrefix(r.Path, "/api/") {
			continue
		}
		p := param.ReplaceAllString(r.Path, "1")
		if w := a.e.Do(r.Method, p, tok, map[string]any{}); w.Code != http.StatusForbidden {
			t.Errorf("績效 token %s %s 應回 403，實際 %d", r.Method, p, w.Code)
		}
	}
}
