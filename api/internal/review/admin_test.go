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

func adminPath(uid int64, year int, action string) string {
	p := fmt.Sprintf("/api/reviews/admin/%d/%d", uid, year)
	if action != "" {
		p += "/" + action
	}
	return p
}

func managerBody(secret string) map[string]any {
	return map[string]any{
		"prep":      map[string]any{"overall": "prep-" + secret, "feedback": []map[string]any{{"kind": "good", "example": "x", "impact": "y"}}},
		"interview": map[string]any{"date": "2027-01-10", "questions": "interview-" + secret},
		"rating":    map[string]any{"overall": map[string]any{"grade": "E", "evidence": "rating-" + secret}},
		"goals":     map[string]any{"items": []map[string]any{{"goal": "goal-" + secret, "measure": "m", "due": "Q1", "support": "s"}}, "follow_up": "3 月"},
		"confirm":   map[string]any{"sent": true, "replied": false, "calendar": true},
	}
}

type adminEnv struct {
	e                 *testutil.Env
	boss, boss2, ann  string
	bossID, annID     int64
	boss2ID, viewerID int64
	year              int
}

func setupAdmin(t *testing.T) adminEnv {
	e := testutil.NewEnv(t, "review")
	a := adminEnv{e: e, year: review.CurrentYear()}
	a.bossID = e.SeedUser("boss", "boss-pass", user.RoleAdmin)
	a.boss2ID = e.SeedUser("boss2", "boss2-pass", user.RoleAdmin)
	a.annID = e.SeedUser("ann", "ann-pass", user.RoleMember)
	a.viewerID = e.SeedUser("vic", "vic-pass", user.RoleViewer)
	a.boss, a.boss2, a.ann = e.Login("boss", "boss-pass"), e.Login("boss2", "boss2-pass"), e.Login("ann", "ann-pass")
	return a
}

func (a adminEnv) expect(t *testing.T, method, path, token string, body any, code int) string {
	t.Helper()
	w := a.e.Do(method, path, token, body)
	if w.Code != code {
		t.Fatalf("%s %s 應回 %d，實際 %d: %s", method, path, code, w.Code, w.Body)
	}
	return w.Body.String()
}

func TestAdminAccess(t *testing.T) {
	a := setupAdmin(t)
	a.expect(t, "GET", "/api/reviews/admin", a.ann, nil, http.StatusForbidden)
	a.expect(t, "GET", adminPath(a.bossID, a.year, ""), a.ann, nil, http.StatusForbidden)
	a.expect(t, "GET", "/api/reviews/admin", "", nil, http.StatusUnauthorized)
	// 管理員的 API token 也擋
	w := a.e.Do("POST", "/api/tokens", a.boss, map[string]any{"name": "ai", "read_only": false})
	var tok struct {
		Token string `json:"token"`
	}
	testutil.Decode(t, w, &tok)
	a.expect(t, "GET", "/api/reviews/admin", tok.Token, nil, http.StatusForbidden)

	// 不能評自己：自己那份連讀都不行
	a.e.Do("PUT", path(a.year), a.boss, selfBody("O"))
	a.e.Do("POST", path(a.year)+"/submit", a.boss, nil)
	for _, c := range []struct{ method, action string }{{"GET", ""}, {"PUT", "manager"}, {"POST", "start"}, {"POST", "complete"}} {
		a.expect(t, c.method, adminPath(a.bossID, a.year, c.action), a.boss, managerBody("s"), http.StatusForbidden)
	}
}

func TestAdminList(t *testing.T) {
	a := setupAdmin(t)
	deleted := a.e.SeedUser("gone", "gone-pass", user.RoleMember)
	a.e.DB.Exec(`UPDATE users SET active = false, deleted_at = now() WHERE id = ?`, deleted)
	body := selfBody("M")
	body["self"].(map[string]any)["ratings"] = map[string]any{"overall": map[string]any{"grade": "M", "evidence": "x"}}
	a.e.Do("PUT", path(a.year), a.ann, body)
	a.e.Do("POST", path(a.year)+"/submit", a.ann, nil)

	var res struct {
		Year  int `json:"year"`
		Items []struct {
			UserID      int64   `json:"user_id"`
			Status      *string `json:"status"`
			SelfOverall string  `json:"self_overall"`
		} `json:"items"`
	}
	testutil.Decode(t, a.e.Do("GET", fmt.Sprintf("/api/reviews/admin?year=%d", a.year), a.boss, nil), &res)
	list := res.Items
	if res.Year != a.year {
		t.Fatalf("年度應是 %d，實際 %d", a.year, res.Year)
	}
	ids := map[int64]bool{}
	for _, m := range list {
		ids[m.UserID] = true
		if m.UserID == a.annID && (m.Status == nil || *m.Status != "submitted" || m.SelfOverall != "M") {
			t.Fatalf("ann 應是 submitted，實際 %+v", m)
		}
		if m.UserID == a.boss2ID && m.Status != nil {
			t.Fatalf("boss2 還沒寫，status 應是 null，實際 %v", *m.Status)
		}
	}
	if !ids[a.annID] || !ids[a.boss2ID] || ids[a.bossID] || ids[a.viewerID] || ids[deleted] {
		t.Fatalf("列表應有 ann、boss2，不含自己、檢視者、已刪除：%+v", list)
	}
	a.expect(t, "GET", "/api/reviews/admin?year=abc", a.boss, nil, http.StatusBadRequest)
}

func TestAdminFlow(t *testing.T) {
	a := setupAdmin(t)
	ann := adminPath(a.annID, a.year, "")

	// 沒寫、沒送出都不能開始
	a.expect(t, "POST", ann+"/start", a.boss, nil, http.StatusNotFound)
	a.e.Do("PUT", path(a.year), a.ann, selfBody("M"))
	a.expect(t, "POST", ann+"/start", a.boss, nil, http.StatusConflict)
	// 還沒開始評核不能填主管欄位
	a.e.Do("POST", path(a.year)+"/submit", a.ann, nil)
	a.expect(t, "PUT", ann+"/manager", a.boss, managerBody("s"), http.StatusConflict)

	a.expect(t, "POST", ann+"/start", a.boss, nil, http.StatusOK)
	// 開始評核後成員不能改
	a.expect(t, "PUT", path(a.year), a.ann, selfBody("O"), http.StatusConflict)
	// 退回後成員可以再改
	a.expect(t, "POST", ann+"/return", a.boss, nil, http.StatusOK)
	a.expect(t, "PUT", path(a.year), a.ann, selfBody("O"), http.StatusOK)
	a.expect(t, "POST", ann+"/start", a.boss, nil, http.StatusOK)

	// 主管填內容；評分驗證
	bad := managerBody("s")
	bad["rating"] = map[string]any{"overall": map[string]any{"grade": "X"}}
	a.expect(t, "PUT", ann+"/manager", a.boss, bad, http.StatusBadRequest)
	a.expect(t, "PUT", ann+"/manager", a.boss, managerBody("SECRET"), http.StatusOK)
	full := a.expect(t, "GET", ann, a.boss, nil, http.StatusOK)
	for _, want := range []string{"prep-SECRET", "interview-SECRET", "rating-SECRET", "goal-SECRET", `"grade":"O"`} {
		if !strings.Contains(full, want) {
			t.Fatalf("管理員應看得到 %s：%s", want, full)
		}
	}

	// 完成面談前，成員看不到主管任何內容、不能確認
	mine := a.expect(t, "GET", path(a.year), a.ann, nil, http.StatusOK)
	if strings.Contains(mine, "SECRET") {
		t.Fatalf("面談完成前成員不應看到主管內容：%s", mine)
	}
	a.expect(t, "POST", path(a.year)+"/confirm", a.ann, nil, http.StatusConflict)

	a.expect(t, "POST", ann+"/complete", a.boss, nil, http.StatusOK)
	a.expect(t, "PUT", ann+"/manager", a.boss, managerBody("s"), http.StatusConflict)
	mine = a.expect(t, "GET", path(a.year), a.ann, nil, http.StatusOK)
	for _, want := range []string{"rating-SECRET", "goal-SECRET", `"calendar":true`, `"reviewer_name":"boss"`} {
		if !strings.Contains(mine, want) {
			t.Fatalf("面談完成後成員應看得到 %s：%s", want, mine)
		}
	}
	for _, hidden := range []string{"prep-SECRET", "interview-SECRET"} {
		if strings.Contains(mine, hidden) {
			t.Fatalf("成員永遠不應看到 %s：%s", hidden, mine)
		}
	}
	list := a.expect(t, "GET", "/api/reviews/me", a.ann, nil, http.StatusOK)
	if strings.Contains(list, "prep-SECRET") || strings.Contains(list, "interview-SECRET") {
		t.Fatalf("列表也不應有主管準備與面談紀錄：%s", list)
	}
	confirmed := a.expect(t, "POST", path(a.year)+"/confirm", a.ann, nil, http.StatusOK)
	if !strings.Contains(confirmed, "member_confirmed_at") {
		t.Fatalf("確認後應有時間：%s", confirmed)
	}

	// 重開：回到評核中、成員確認清掉，成員又看不到
	a.expect(t, "POST", ann+"/reopen", a.boss, nil, http.StatusOK)
	mine = a.expect(t, "GET", path(a.year), a.ann, nil, http.StatusOK)
	if strings.Contains(mine, "SECRET") || strings.Contains(mine, "member_confirmed_at") {
		t.Fatalf("重開後成員不應看到主管內容與確認：%s", mine)
	}
	// 狀態不對的動作 409
	a.expect(t, "POST", ann+"/reopen", a.boss, nil, http.StatusConflict)
	a.expect(t, "POST", ann+"/start", a.boss, nil, http.StatusConflict)
}

// 管理員之間可以互評
func TestAdminsReviewEachOther(t *testing.T) {
	a := setupAdmin(t)
	a.e.Do("PUT", path(a.year), a.boss2, selfBody("E"))
	a.e.Do("POST", path(a.year)+"/submit", a.boss2, nil)
	b2 := adminPath(a.boss2ID, a.year, "")
	a.expect(t, "POST", b2+"/start", a.boss, nil, http.StatusOK)
	a.expect(t, "PUT", b2+"/manager", a.boss, managerBody("s"), http.StatusOK)
	a.expect(t, "POST", b2+"/complete", a.boss, nil, http.StatusOK)
	// boss2 自己那份的主管準備，在自己的管理員頁也看不到（不能評自己）
	a.expect(t, "GET", b2, a.boss2, nil, http.StatusForbidden)
}
