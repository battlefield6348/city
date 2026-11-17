package issue_test

import (
	"fmt"
	"net/http/httptest"
	"testing"
	"time"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func TestDeploymentTracking(t *testing.T) {
	e := testutil.NewEnv(t, "deployment_tracking")
	member := e.SeedUser("deploymember", "password123", user.RoleMember)
	e.SeedUser("deployviewer", "password123", user.RoleViewer)
	token := e.Login("deploymember", "password123")
	viewer := e.Login("deployviewer", "password123")
	expect := func(w *httptest.ResponseRecorder, code int) {
		t.Helper()
		if w.Code != code {
			t.Fatalf("want %d got %d: %s", code, w.Code, w.Body)
		}
	}
	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "網站專案"})
	other := create(t, e, token, map[string]any{"type": "epic", "summary": "其他專案"})
	done := create(t, e, token, map[string]any{"type": "story", "summary": "已完成功能", "assignee_id": member, "status": "done", "parent_key": epic.Key})
	todo := create(t, e, token, map[string]any{"type": "task", "summary": "未完成", "parent_key": epic.Key})
	child := create(t, e, token, map[string]any{"type": "subtask", "summary": "已完成 Sub-task", "status": "done", "parent_key": done.Key})
	type envJSON struct {
		ID   int64  `json:"id"`
		Name string `json:"name"`
		URL  string `json:"url"`
	}
	add := func(key, name, address string) envJSON {
		w := e.Do("POST", "/api/issues/"+key+"/environments", token, map[string]any{"name": name, "url": address})
		expect(w, 201)
		var env envJSON
		testutil.Decode(t, w, &env)
		return env
	}
	testEnv := add(epic.Key, "測試站", "test.example.com")
	prodEnv := add(epic.Key, "正式站", "")
	otherEnv := add(other.Key, "其他站", "")
	projectList := e.Do("GET", "/api/issues?type=epic", token, nil)
	expect(projectList, 200)
	var projects []struct {
		Key   string `json:"key"`
		Count *int64 `json:"deployment_environment_count"`
	}
	testutil.Decode(t, projectList, &projects)
	for _, project := range projects {
		want := int64(2)
		if project.Key == other.Key {
			want = 1
		}
		if project.Count == nil || *project.Count != want {
			t.Fatalf("wrong environment count %+v", project)
		}
	}
	if testEnv.URL != "https://test.example.com" {
		t.Fatal(testEnv.URL)
	}
	expect(e.Do("POST", "/api/issues/"+epic.Key+"/environments", token, map[string]any{"name": " 測試站 ", "url": ""}), 400)
	expect(e.Do("POST", "/api/issues/"+epic.Key+"/environments", token, map[string]any{"name": "x", "url": "javascript://alert(1)"}), 400)
	expect(e.Do("POST", "/api/issues/"+epic.Key+"/environments", token, map[string]any{"name": "x", "url": "https://user:secret@example.com"}), 400)
	expect(e.Do("POST", "/api/issues/"+done.Key+"/environments", token, map[string]any{"name": "x"}), 400)
	put := func(key string, ids []int64) *httptest.ResponseRecorder {
		return e.Do("PUT", "/api/issues/"+key+"/deployments", token, map[string]any{"environment_ids": ids})
	}
	expect(put(todo.Key, []int64{testEnv.ID}), 400) // S155：只有 In Review、Done 能記錄
	review := create(t, e, token, map[string]any{"type": "bug", "summary": "審查中", "status": "in_review", "parent_key": epic.Key})
	expect(put(review.Key, []int64{testEnv.ID}), 200)
	expect(put(review.Key, []int64{}), 200)
	expect(put(done.Key, []int64{otherEnv.ID}), 400)
	expect(put(epic.Key, []int64{testEnv.ID}), 400)
	expect(put(done.Key, nil), 400)
	expect(put(done.Key, []int64{testEnv.ID, prodEnv.ID, testEnv.ID}), 200)
	expect(put(child.Key, []int64{testEnv.ID}), 400)
	type stateJSON struct {
		EpicKey     *string `json:"epic_key"`
		IDs         []int64 `json:"environment_ids"`
		NotRequired bool    `json:"not_required"`
	}
	getState := func(key string) stateJSON {
		w := e.Do("GET", "/api/issues/"+key+"/deployments", token, nil)
		expect(w, 200)
		var state stateJSON
		testutil.Decode(t, w, &state)
		return state
	}
	if got := getState(done.Key); got.EpicKey == nil || *got.EpicKey != epic.Key || len(got.IDs) != 2 {
		t.Fatalf("wrong state %+v", got)
	}
	type trackingJSON struct {
		Environments []envJSON `json:"environments"`
		Issues       []struct {
			Key        string  `json:"key"`
			Type       string  `json:"type"`
			Status     string  `json:"status"`
			AssigneeID *int64  `json:"assignee_id"`
			IDs        []int64 `json:"environment_ids"`
		} `json:"issues"`
	}
	tracking := func(key string) trackingJSON {
		w := e.Do("GET", "/api/issues/"+key+"/deployment-tracking", viewer, nil)
		expect(w, 200)
		var got trackingJSON
		testutil.Decode(t, w, &got)
		return got
	}
	all := e.Do("GET", "/api/issues/deployment-tracking", viewer, nil)
	expect(all, 200)
	var groups []struct {
		Key    string `json:"key"`
		Issues []struct {
			Key  string `json:"key"`
			Type string `json:"type"`
		} `json:"issues"`
		Environments []envJSON `json:"environments"`
	}
	testutil.Decode(t, all, &groups)
	found := false
	for _, g := range groups {
		if g.Key == epic.Key {
			found = true
			if len(g.Issues) != 2 || g.Issues[0].Key != done.Key || g.Issues[0].Type != "story" || g.Issues[1].Key != review.Key || len(g.Environments) != 2 {
				t.Fatalf("wrong all-project group %+v", g)
			}
		}
	}
	if !found {
		t.Fatal("missing project group")
	}
	expect(e.Do("GET", "/api/issues/deployment-tracking", "", nil), 401)
	got := tracking(epic.Key)
	if len(got.Environments) != 2 || len(got.Issues) != 2 || got.Issues[0].Status != "done" || got.Issues[1].Status != "in_review" {
		t.Fatalf("wrong tracking %+v", got)
	}
	if got.Issues[0].Key != done.Key || got.Issues[0].Type != "story" || got.Issues[0].AssigneeID == nil || *got.Issues[0].AssigneeID != member {
		t.Fatalf("wrong scope %+v", got)
	}
	expect(e.Do("PUT", "/api/issues/"+done.Key+"/deployments", token, map[string]any{"environment_ids": []int64{testEnv.ID}, "not_required": true}), 400)
	expect(e.Do("PUT", "/api/issues/"+done.Key+"/deployments", token, map[string]any{"environment_ids": []int64{}, "not_required": true}), 200)
	if state := getState(done.Key); !state.NotRequired || len(state.IDs) != 0 {
		t.Fatalf("wrong not required state %+v", state)
	}
	expect(put(done.Key, []int64{testEnv.ID, prodEnv.ID}), 200)
	if getState(done.Key).NotRequired {
		t.Fatal("selecting environment should clear not required")
	}
	expect(e.Do("GET", "/api/issues/"+epic.Key+"/deployment-tracking", "", nil), 401)
	expect(e.Do("PUT", "/api/issues/"+done.Key+"/deployments", viewer, map[string]any{"environment_ids": []int64{}}), 403)
	expect(e.Do("POST", "/api/issues/"+epic.Key+"/environments", viewer, map[string]any{"name": "x"}), 403)
	expect(e.Do("PATCH", fmt.Sprintf("/api/issues/%s/environments/%d", epic.Key, testEnv.ID), token, map[string]any{"name": "新版測試站"}), 200)
	if env := tracking(epic.Key).Environments[0]; env.Name != "新版測試站" || env.URL != "https://test.example.com" {
		t.Fatal("rename not reflected")
	}
	expect(e.Do("DELETE", fmt.Sprintf("/api/issues/%s/environments/%d", epic.Key, testEnv.ID), token, nil), 400)
	expect(e.Do("PATCH", fmt.Sprintf("/api/issues/%s/environments/%d", other.Key, testEnv.ID), token, map[string]any{"name": "wrong"}), 404)
	expect(e.Do("PATCH", "/api/issues/"+epic.Key, token, map[string]any{"type": "task"}), 400)
	// Reopening keeps history but hides the issue until it is back in review (S155).
	expect(e.Do("PATCH", "/api/issues/"+done.Key, token, map[string]any{"status": "todo"}), 200)
	if got := tracking(epic.Key).Issues; len(got) != 1 || got[0].Key != review.Key || len(getState(done.Key).IDs) != 2 {
		t.Fatal("reopen must keep history and hide the parent")
	}
	expect(e.Do("PATCH", "/api/issues/"+done.Key, token, map[string]any{"status": "in_review"}), 200)
	if got := tracking(epic.Key).Issues; len(got) != 2 || got[0].Status != "in_review" || len(got[0].IDs) != 2 {
		t.Fatal("in review parent must be listed with its history")
	}
	expect(e.Do("PATCH", "/api/issues/"+done.Key, token, map[string]any{"status": "done"}), 200)
	// Moving the parent to another project clears previous environment assignments for parent and children.
	expect(e.Do("PATCH", "/api/issues/"+done.Key, token, map[string]any{"parent_key": other.Key}), 200)
	if len(getState(done.Key).IDs) != 0 || len(getState(child.Key).IDs) != 0 {
		t.Fatal("old project selections leaked after move")
	}
	if len(tracking(epic.Key).Issues) != 1 || len(tracking(other.Key).Issues) != 1 {
		t.Fatal("project scope incorrect after move")
	}
	expect(put(done.Key, []int64{testEnv.ID}), 400)
	expect(put(done.Key, []int64{otherEnv.ID}), 200)
	expect(put(done.Key, []int64{}), 200)
	expect(e.Do("DELETE", fmt.Sprintf("/api/issues/%s/environments/%d", epic.Key, testEnv.ID), token, nil), 204)
}

// 重新儲存時，原本就勾著的環境保留加上時間；拿掉再勾回來才換新時間
func TestDeploymentTimestamps(t *testing.T) {
	e := testutil.NewEnv(t, "deployment_timestamps")
	e.SeedUser("deploytime", "password123", user.RoleMember)
	token := e.Login("deploytime", "password123")
	epic := create(t, e, token, map[string]any{"type": "epic", "summary": "專案"})
	done := create(t, e, token, map[string]any{"type": "story", "summary": "完成", "status": "done", "parent_key": epic.Key})
	env := func(name string) int64 {
		w := e.Do("POST", "/api/issues/"+epic.Key+"/environments", token, map[string]any{"name": name})
		var got struct{ ID int64 }
		testutil.Decode(t, w, &got)
		return got.ID
	}
	a, b := env("A"), env("B")
	put := func(ids ...int64) map[string]time.Time {
		w := e.Do("PUT", "/api/issues/"+done.Key+"/deployments", token, map[string]any{"environment_ids": ids})
		if w.Code != 200 {
			t.Fatalf("%d %s", w.Code, w.Body)
		}
		var got struct {
			DeployedAt map[string]time.Time `json:"deployed_at"`
		}
		testutil.Decode(t, w, &got)
		return got.DeployedAt
	}
	ka, kb := fmt.Sprint(a), fmt.Sprint(b)
	first := put(a)
	if first[ka].IsZero() || len(first) != 1 {
		t.Fatalf("missing time %v", first)
	}
	time.Sleep(10 * time.Millisecond)
	second := put(a, b)
	if !second[ka].Equal(first[ka]) || second[kb].IsZero() {
		t.Fatalf("time not kept %v → %v", first, second)
	}
	if third := put(b); len(third) != 1 || !third[kb].Equal(second[kb]) {
		t.Fatalf("removed env kept or time changed %v", third)
	}
	w := e.Do("GET", "/api/issues/"+epic.Key+"/deployment-tracking", token, nil)
	var tracking struct {
		Issues []struct {
			DeployedAt map[string]time.Time `json:"deployed_at"`
		} `json:"issues"`
	}
	testutil.Decode(t, w, &tracking)
	if len(tracking.Issues) != 1 || !tracking.Issues[0].DeployedAt[kb].Equal(second[kb]) {
		t.Fatalf("tracking %+v", tracking)
	}
}
