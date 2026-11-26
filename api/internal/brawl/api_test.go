package brawl_test

import (
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func TestRecordsKeepBest(t *testing.T) {
	e := testutil.NewEnv(t, "brawl")
	e.SeedUser("light", "member-pass", user.RoleMember)
	e.SeedUser("ryuk", "member-pass", user.RoleMember)
	e.SeedUser("viewer", "viewer-pass", user.RoleViewer)
	light, ryuk, viewer := e.Login("light", "member-pass"), e.Login("ryuk", "member-pass"), e.Login("viewer", "viewer-pass")

	post := func(token string, stage, kills, combo int) (int, bool) {
		w := e.Do("POST", "/api/city/brawl/records", token, map[string]any{"stage": stage, "kills": kills, "max_combo": combo})
		var got struct {
			Best bool `json:"best"`
		}
		if w.Code == 200 {
			testutil.Decode(t, w, &got)
		}
		return w.Code, got.Best
	}
	for _, c := range []struct {
		name                string
		token               string
		stage, kills, combo int
		code                int
		best                bool
	}{
		{"檢視者", viewer, 3, 10, 5, 403, false},
		{"段數 0", light, 0, 0, 0, 400, false},
		{"擊倒太多", light, 2, 121, 0, 400, false},
		{"連擊負數", light, 2, 3, -1, 400, false},
		{"第一筆", light, 5, 40, 12, 200, true},
		{"比較差但連擊高", light, 4, 99, 50, 200, false},
		{"同段擊倒少", light, 5, 30, 20, 200, false},
		{"同段擊倒多、連擊低", light, 5, 41, 3, 200, true},
		{"別人", ryuk, 7, 20, 9, 200, true},
	} {
		code, best := post(c.token, c.stage, c.kills, c.combo)
		if code != c.code || best != c.best {
			t.Fatalf("%s：回 %d best=%v，要 %d best=%v", c.name, code, best, c.code, c.best)
		}
	}
	if w := e.Do("POST", "/api/city/brawl/records", light, map[string]any{"stage": 3}); w.Code != 400 {
		t.Fatalf("缺欄位 %d", w.Code)
	}
	w := e.Do("GET", "/api/city/brawl/records", light, nil)
	var got struct {
		Top []struct {
			Name     string `json:"name"`
			Stage    int    `json:"stage"`
			Kills    int    `json:"kills"`
			MaxCombo int    `json:"max_combo"`
		} `json:"top"`
		Mine *struct {
			Stage int `json:"stage"`
			Kills int `json:"kills"`
		} `json:"mine"`
	}
	testutil.Decode(t, w, &got)
	if len(got.Top) != 2 || got.Top[0].Stage != 7 || got.Top[1].Kills != 41 || got.Top[1].MaxCombo != 50 {
		t.Fatalf("排行 %+v", got.Top)
	}
	if got.Mine == nil || got.Mine.Stage != 5 || got.Mine.Kills != 41 {
		t.Fatalf("自己 %+v", got.Mine)
	}
	// 送成績只限網頁登入：可寫的 API token 也 403
	w = e.Do("POST", "/api/tokens", light, map[string]any{"name": "bot", "read_only": false})
	var tok struct {
		Token string `json:"token"`
	}
	testutil.Decode(t, w, &tok)
	if w := e.Do("POST", "/api/city/brawl/records", tok.Token, map[string]any{"stage": 99, "kills": 1, "max_combo": 1}); w.Code != 403 {
		t.Fatalf("API token 送成績應 403，實際 %d", w.Code)
	}
	w = e.Do("GET", "/api/city/brawl/records", viewer, nil)
	if w.Code != 200 || !strings.Contains(w.Body.String(), `"mine":null`) {
		t.Fatalf("沒紀錄的人 %d %s", w.Code, w.Body)
	}
}
