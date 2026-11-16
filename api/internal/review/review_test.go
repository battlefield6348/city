package review_test

import (
	"fmt"
	"net/http"
	"strings"
	"testing"

	"iini-city/api/internal/review"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func path(year int) string { return fmt.Sprintf("/api/reviews/me/%d", year) }

func selfBody(grade string) map[string]any {
	return map[string]any{"self": map[string]any{
		"title":        "後端工程師",
		"items":        []map[string]any{{"content": "完成部署追蹤，準時上線", "grade": grade}},
		"difficulties": []string{"測試環境不穩"},
	}}
}

type memberView struct {
	Year   int            `json:"year"`
	Status string         `json:"status"`
	Self   map[string]any `json:"self"`
}

func TestAccess(t *testing.T) {
	e := testutil.NewEnv(t, "review")
	e.SeedUser("ann", "ann-pass", user.RoleMember)
	e.SeedUser("vic", "vic-pass", user.RoleViewer)
	year := review.CurrentYear()

	if w := e.Do("GET", "/api/reviews/me", "", nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("沒登入應回 401，實際 %d", w.Code)
	}
	vic := e.Login("vic", "vic-pass")
	for _, c := range []struct{ method, path string }{{"GET", "/api/reviews/me"}, {"GET", path(year)}, {"PUT", path(year)}} {
		if w := e.Do(c.method, c.path, vic, selfBody("M")); w.Code != http.StatusForbidden {
			t.Fatalf("檢視者 %s %s 應回 403，實際 %d", c.method, c.path, w.Code)
		}
	}
	// API token（就算不是唯讀）也擋：績效只能網頁登入使用
	w := e.Do("POST", "/api/tokens", e.Login("ann", "ann-pass"), map[string]any{"name": "ai", "read_only": false})
	var tok struct {
		Token string `json:"token"`
	}
	testutil.Decode(t, w, &tok)
	if tok.Token == "" {
		t.Fatalf("建 token 失敗：%d %s", w.Code, w.Body)
	}
	for _, c := range []struct{ method, path string }{{"GET", "/api/reviews/me"}, {"PUT", path(year)}} {
		if w := e.Do(c.method, c.path, tok.Token, selfBody("M")); w.Code != http.StatusForbidden {
			t.Fatalf("API token %s %s 應回 403，實際 %d", c.method, c.path, w.Code)
		}
	}
}

func TestYears(t *testing.T) {
	e := testutil.NewEnv(t, "review")
	e.SeedUser("ann", "ann-pass", user.RoleMember)
	ann := e.Login("ann", "ann-pass")
	year := review.CurrentYear()

	for _, y := range []int{year, year + 1} {
		if w := e.Do("PUT", path(y), ann, selfBody("E")); w.Code != http.StatusOK {
			t.Fatalf("新增 %d 年應回 200，實際 %d: %s", y, w.Code, w.Body)
		}
	}
	for _, y := range []int{year - 1, year + 2} {
		if w := e.Do("PUT", path(y), ann, selfBody("E")); w.Code != http.StatusBadRequest {
			t.Fatalf("新增 %d 年應回 400，實際 %d", y, w.Code)
		}
	}
	if w := e.Do("PUT", "/api/reviews/me/abc", ann, selfBody("E")); w.Code != http.StatusBadRequest {
		t.Fatalf("年份格式錯應回 400，實際 %d", w.Code)
	}

	var list []memberView
	testutil.Decode(t, e.Do("GET", "/api/reviews/me", ann, nil), &list)
	if len(list) != 2 || list[0].Year != year+1 || list[1].Year != year {
		t.Fatalf("歷年列表應由新到舊列出今年、明年，實際 %+v", list)
	}
	if w := e.Do("GET", path(year-1), ann, nil); w.Code != http.StatusNotFound {
		t.Fatalf("沒寫過的年度應回 404，實際 %d", w.Code)
	}
}

func TestEditAndLock(t *testing.T) {
	e := testutil.NewEnv(t, "review")
	annID := e.SeedUser("ann", "ann-pass", user.RoleMember)
	ann := e.Login("ann", "ann-pass")
	year := review.CurrentYear()

	if w := e.Do("POST", path(year)+"/submit", ann, nil); w.Code != http.StatusNotFound {
		t.Fatalf("還沒寫就送出應回 404，實際 %d", w.Code)
	}
	e.Do("PUT", path(year), ann, selfBody("M"))
	if w := e.Do("POST", path(year)+"/submit", ann, nil); w.Code != http.StatusOK {
		t.Fatalf("送出應回 200，實際 %d: %s", w.Code, w.Body)
	}
	// 送出後主管開始評核前還能改
	if w := e.Do("PUT", path(year), ann, selfBody("O")); w.Code != http.StatusOK {
		t.Fatalf("送出後仍可改，實際 %d: %s", w.Code, w.Body)
	}
	var got memberView
	testutil.Decode(t, e.Do("GET", path(year), ann, nil), &got)
	if got.Status != "submitted" || !strings.Contains(fmt.Sprint(got.Self["items"]), "grade:O") {
		t.Fatalf("應維持已送出且存到新評分，實際 %+v", got)
	}

	// 主管開始評核後鎖住
	e.DB.Exec(`UPDATE performance_reviews SET status = 'reviewing' WHERE user_id = ?`, annID)
	if w := e.Do("PUT", path(year), ann, selfBody("I")); w.Code != http.StatusConflict {
		t.Fatalf("評核中修改應回 409，實際 %d", w.Code)
	}
	if w := e.Do("POST", path(year)+"/submit", ann, nil); w.Code != http.StatusConflict {
		t.Fatalf("評核中送出應回 409，實際 %d", w.Code)
	}

	// 已存在的往年自評，主管還沒開始評核就能改（使用者決定 B）
	e.DB.Exec(`INSERT INTO performance_reviews (user_id, year, status) VALUES (?, ?, 'submitted')`, annID, year-1)
	if w := e.Do("PUT", path(year-1), ann, selfBody("E")); w.Code != http.StatusOK {
		t.Fatalf("往年未評核的自評應能改，實際 %d: %s", w.Code, w.Body)
	}
}

func TestValidation(t *testing.T) {
	e := testutil.NewEnv(t, "review")
	e.SeedUser("ann", "ann-pass", user.RoleMember)
	ann := e.Login("ann", "ann-pass")
	year := review.CurrentYear()

	for _, g := range []string{"A", "o", "OE"} {
		if w := e.Do("PUT", path(year), ann, selfBody(g)); w.Code != http.StatusBadRequest {
			t.Fatalf("評分 %q 應回 400，實際 %d", g, w.Code)
		}
	}
	for _, g := range []string{"", "O", "E", "M", "I"} {
		if w := e.Do("PUT", path(year), ann, selfBody(g)); w.Code != http.StatusOK {
			t.Fatalf("評分 %q 應回 200，實際 %d: %s", g, w.Code, w.Body)
		}
	}
	long := map[string]any{"self": map[string]any{"items": []map[string]any{{"content": strings.Repeat("字", review.MaxText+1)}}}}
	if w := e.Do("PUT", path(year), ann, long); w.Code != http.StatusBadRequest {
		t.Fatalf("超過字數應回 400，實際 %d", w.Code)
	}
	// 條列最多 20 項（S150）
	many := make([]map[string]any, 21)
	for i := range many {
		many[i] = map[string]any{"content": "x"}
	}
	if w := e.Do("PUT", path(year), ann, map[string]any{"self": map[string]any{"items": many}}); w.Code != http.StatusBadRequest {
		t.Fatalf("工作績效超過 20 項應回 400，實際 %d", w.Code)
	}
	tooMany := make([]string, 21)
	if w := e.Do("PUT", path(year), ann, map[string]any{"self": map[string]any{"direction": tooMany}}); w.Code != http.StatusBadRequest {
		t.Fatalf("條列超過 20 點應回 400，實際 %d", w.Code)
	}
}

// 成員的回應永遠不含主管寫的欄位，也只拿得到自己的
func TestMemberSeesOnlyOwnSelf(t *testing.T) {
	e := testutil.NewEnv(t, "review")
	annID := e.SeedUser("ann", "ann-pass", user.RoleMember)
	e.SeedUser("bob", "bob-pass", user.RoleMember)
	ann := e.Login("ann", "ann-pass")
	year := review.CurrentYear()

	e.Do("PUT", path(year), ann, selfBody("M"))
	e.DB.Exec(`UPDATE performance_reviews SET prep = '{"overall":"秘密"}', interview = '{"questions":"秘密"}', rating = '{"overall":{"grade":"I","evidence":"秘密"}}' WHERE user_id = ?`, annID)
	for _, p := range []string{"/api/reviews/me", path(year)} {
		w := e.Do("GET", p, ann, nil)
		if strings.Contains(w.Body.String(), "秘密") {
			t.Fatalf("%s 不應出現主管的內容：%s", p, w.Body)
		}
	}
	bob := e.Login("bob", "bob-pass")
	if w := e.Do("GET", path(year), bob, nil); w.Code != http.StatusNotFound {
		t.Fatalf("別人只拿得到自己的，應回 404，實際 %d", w.Code)
	}
}
