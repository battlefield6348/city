package issue_test

import (
	"net/http/httptest"
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

// S121：批次加上／移除部署環境、設為不需部署，只限同一個專案的已完成父工單。
func TestDeploymentBatch(t *testing.T) {
	e := testutil.NewEnv(t, "deployment_batch")
	e.SeedUser("batchmember", "password123", user.RoleMember)
	e.SeedUser("batchviewer", "password123", user.RoleViewer)
	token := e.Login("batchmember", "password123")
	viewer := e.Login("batchviewer", "password123")
	expect := func(w *httptest.ResponseRecorder, code int) {
		t.Helper()
		if w.Code != code {
			t.Fatalf("want %d got %d: %s", code, w.Code, w.Body)
		}
	}
	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "網站專案"})
	other := create(t, e, token, map[string]any{"type": "epic", "summary": "其他專案"})
	a := create(t, e, token, map[string]any{"type": "story", "summary": "A", "status": "done", "parent_key": epic.Key})
	b := create(t, e, token, map[string]any{"type": "bug", "summary": "B", "status": "done", "parent_key": epic.Key})
	todo := create(t, e, token, map[string]any{"type": "task", "summary": "未完成", "parent_key": epic.Key})
	elsewhere := create(t, e, token, map[string]any{"type": "task", "summary": "別的專案", "status": "done", "parent_key": other.Key})
	env := func(key, name string) int64 {
		w := e.Do("POST", "/api/issues/"+key+"/environments", token, map[string]any{"name": name})
		expect(w, 201)
		var v struct {
			ID int64 `json:"id"`
		}
		testutil.Decode(t, w, &v)
		return v.ID
	}
	test, prod, foreign := env(epic.Key, "測試站"), env(epic.Key, "正式站"), env(other.Key, "其他站")
	type row struct {
		Key         string  `json:"key"`
		NotRequired bool    `json:"not_required"`
		IDs         []int64 `json:"environment_ids"`
	}
	batch := func(tok string, body map[string]any, code int) []row {
		t.Helper()
		w := e.Do("POST", "/api/issues/deployments/batch", tok, body)
		expect(w, code)
		var rows []row
		if code == 200 {
			testutil.Decode(t, w, &rows)
		}
		return rows
	}
	keys := []string{a.Key, b.Key}
	// b 原本是不需部署：加上環境會一起取消不需部署
	expect(e.Do("PUT", "/api/issues/"+b.Key+"/deployments", token, map[string]any{"environment_ids": []int64{}, "not_required": true}), 200)
	rows := batch(token, map[string]any{"keys": keys, "add": []int64{test, prod}}, 200)
	if len(rows) != 2 || len(rows[0].IDs) != 2 || len(rows[1].IDs) != 2 || rows[1].NotRequired {
		t.Fatalf("add: %+v", rows)
	}
	// 重複加不報錯、移除只拿掉指定的
	rows = batch(token, map[string]any{"keys": keys, "add": []int64{test}, "remove": []int64{prod}}, 200)
	if len(rows[0].IDs) != 1 || rows[0].IDs[0] != test {
		t.Fatalf("remove: %+v", rows)
	}
	rows = batch(token, map[string]any{"keys": keys, "not_required": true}, 200)
	if !rows[0].NotRequired || len(rows[0].IDs) != 0 {
		t.Fatalf("not required: %+v", rows)
	}
	rows = batch(token, map[string]any{"keys": keys, "not_required": false}, 200)
	if rows[0].NotRequired || len(rows[0].IDs) != 0 {
		t.Fatalf("clear not required: %+v", rows)
	}
	// 同一張單大小寫不同只算一次，回應依單號由小到大
	rows = batch(token, map[string]any{"keys": []string{b.Key, strings.ToLower(a.Key), a.Key}, "add": []int64{prod}}, 200)
	if len(rows) != 2 || rows[0].Key != a.Key || rows[1].Key != b.Key {
		t.Fatalf("dedupe: %+v", rows)
	}
	batch(token, map[string]any{"keys": keys, "remove": []int64{prod}}, 200)
	batch(token, map[string]any{"keys": keys, "add": []int64{test}, "not_required": true}, 400)
	batch(token, map[string]any{"keys": keys, "add": []int64{test}, "remove": []int64{test}}, 400)
	batch(token, map[string]any{"keys": keys}, 400)
	batch(token, map[string]any{"keys": []string{}, "add": []int64{test}}, 400)
	batch(token, map[string]any{"keys": keys, "add": []int64{foreign}}, 400)
	batch(token, map[string]any{"keys": []string{a.Key, elsewhere.Key}, "add": []int64{test}}, 400)
	batch(token, map[string]any{"keys": []string{a.Key, "IINI-99999"}, "add": []int64{test}}, 404)
	batch(viewer, map[string]any{"keys": keys, "add": []int64{test}}, 403)
	// 失敗的那批整個不生效
	w := e.Do("GET", "/api/issues/"+a.Key+"/deployments", token, nil)
	var st struct {
		IDs []int64 `json:"environment_ids"`
	}
	testutil.Decode(t, w, &st)
	if len(st.IDs) != 0 {
		t.Fatalf("rolled back: %+v", st)
	}
	// S155：To Do 不能記錄，整批不生效
	batch(token, map[string]any{"keys": []string{a.Key, todo.Key}, "add": []int64{test}}, 400)
}

func TestDeploymentBatchRollsBackLateWriteFailure(t *testing.T) {
	e := testutil.NewEnv(t, "deployment_batch")
	e.SeedUser("member", "password123", user.RoleMember)
	token := e.Login("member", "password123")
	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "專案"})
	a := create(t, e, token, map[string]any{"type": "story", "summary": "先更新", "status": "done", "parent_key": epic.Key})
	b := create(t, e, token, map[string]any{"type": "story", "summary": "第二筆失敗", "status": "done", "parent_key": epic.Key})
	w := e.Do("POST", "/api/issues/"+epic.Key+"/environments", token, map[string]any{"name": "測試站"})
	if w.Code != 201 {
		t.Fatalf("建立環境 %d: %s", w.Code, w.Body)
	}
	var env struct {
		ID int64 `json:"id"`
	}
	testutil.Decode(t, w, &env)
	body := map[string]any{"keys": []string{b.Key, a.Key}, "add": []int64{env.ID}}
	w = e.Do("POST", "/api/issues/deployments/batch", token, body)
	if w.Code != 200 {
		t.Fatalf("初始批次 %d: %s", w.Code, w.Body)
	}

	// 在驗證通過且第一張已寫入後，讓第二張的 UPDATE 失敗。
	if err := e.DB.Exec(`ALTER TABLE issues ADD CONSTRAINT test_batch_reject_second
		CHECK (summary <> '第二筆失敗' OR NOT deployment_not_required)`).Error; err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if err := e.DB.Exec("ALTER TABLE issues DROP CONSTRAINT test_batch_reject_second").Error; err != nil {
			t.Error(err)
		}
	})
	w = e.Do("POST", "/api/issues/deployments/batch", token, map[string]any{"keys": []string{b.Key, a.Key}, "not_required": true})
	if w.Code != 500 {
		t.Fatalf("批次應失敗 %d: %s", w.Code, w.Body)
	}
	for _, key := range []string{a.Key, b.Key} {
		w = e.Do("GET", "/api/issues/"+key+"/deployments", token, nil)
		var row struct {
			NotRequired bool    `json:"not_required"`
			IDs         []int64 `json:"environment_ids"`
		}
		testutil.Decode(t, w, &row)
		if w.Code != 200 || row.NotRequired || len(row.IDs) != 1 || row.IDs[0] != env.ID {
			t.Fatalf("%s 應保留既有環境，實際 %d: %s", key, w.Code, w.Body)
		}
	}
}
