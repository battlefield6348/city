package importer_test

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"gorm.io/gorm"

	"iini-city/api/internal/importer"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

// fakeSource 讀 testdata 的假資料；測試可以直接改 issues / sprints 模擬 Jira 上的變動。
type fakeSource struct {
	issues  []importer.JiraIssue
	sprints []importer.JiraSprint
	// 附件內容（Jira 附件 id → 內容）與下載次數
	files     map[string][]byte
	downloads int
}

func (f *fakeSource) Issues(context.Context) ([]importer.JiraIssue, error)   { return f.issues, nil }
func (f *fakeSource) Sprints(context.Context) ([]importer.JiraSprint, error) { return f.sprints, nil }
func (f *fakeSource) Attachment(_ context.Context, id string) (io.ReadCloser, error) {
	b, ok := f.files[id]
	if !ok {
		return nil, errors.New("fakeSource 沒有附件 " + id)
	}
	f.downloads++
	return io.NopCloser(bytes.NewReader(b)), nil
}

// 1x1 PNG
var pngBytes, _ = base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==")

func newSource(t *testing.T) *fakeSource {
	t.Helper()
	f := &fakeSource{files: map[string][]byte{"30001": pngBytes, "30002": []byte("<html><script>alert(1)</script></html>")}}
	for name, dst := range map[string]any{"testdata/issues.json": &f.issues, "testdata/sprints.json": &f.sprints} {
		b, err := os.ReadFile(name)
		if err != nil {
			t.Fatal(err)
		}
		if err := json.Unmarshal(b, dst); err != nil {
			t.Fatal(err)
		}
	}
	return f
}

func (f *fakeSource) issue(key string) *importer.JiraIssue {
	for k := range f.issues {
		if f.issues[k].Key == key {
			return &f.issues[k]
		}
	}
	return nil
}

func run(t *testing.T, db *gorm.DB, src importer.Source) *importer.Report {
	t.Helper()
	return runIn(t, db, src, t.TempDir())
}

func runIn(t *testing.T, db *gorm.DB, src importer.Source, dir string) *importer.Report {
	t.Helper()
	rep, err := importer.Run(context.Background(), db, src, importer.Options{AttachmentsDir: dir})
	if err != nil {
		t.Fatalf("匯入失敗: %v（報告 %+v）", err, rep)
	}
	return rep
}

func count(t *testing.T, db *gorm.DB, table string) int64 {
	t.Helper()
	var n int64
	if err := db.Table(table).Count(&n).Error; err != nil {
		t.Fatal(err)
	}
	return n
}

type issueRow struct {
	Number      int64
	Type        string
	Status      string
	Summary     string
	Description string
	ParentID    *int64
	SprintID    *int64
	AssigneeID  *int64
	DeletedAt   *string
}

func getIssue(t *testing.T, db *gorm.DB, number int64) issueRow {
	t.Helper()
	var r issueRow
	if err := db.Raw(`SELECT number, type, status, summary, description, parent_id, sprint_id, assignee_id, deleted_at::text FROM issues WHERE number = ?`, number).Scan(&r).Error; err != nil {
		t.Fatal(err)
	}
	return r
}

func TestADFToMarkdown(t *testing.T) {
	for _, c := range []struct{ name, adf, want string }{
		{"段落與粗斜體、程式碼、刪除線、連結",
			`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"粗","marks":[{"type":"strong"}]},{"type":"text","text":"斜","marks":[{"type":"em"}]},{"type":"text","text":"x := 1","marks":[{"type":"code"}]},{"type":"text","text":"刪","marks":[{"type":"strike"}]},{"type":"text","text":"官網","marks":[{"type":"link","attrs":{"href":"https://example.com"}}]},{"type":"text","text":"紅字","marks":[{"type":"textColor","attrs":{"color":"#f00"}}]}]}]}`,
			"**粗***斜*`x := 1`~~刪~~[官網](https://example.com)紅字"},
		{"標題與換行",
			`{"type":"doc","content":[{"type":"heading","attrs":{"level":2},"content":[{"type":"text","text":"目標"}]},{"type":"paragraph","content":[{"type":"text","text":"第一行"},{"type":"hardBreak"},{"type":"text","text":"第二行"}]}]}`,
			"## 目標\n\n第一行\n第二行"},
		{"巢狀清單與編號清單",
			`{"type":"doc","content":[{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"A"}]},{"type":"bulletList","content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"A1"}]}]}]}]}]},{"type":"orderedList","attrs":{"order":3},"content":[{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"三"}]}]},{"type":"listItem","content":[{"type":"paragraph","content":[{"type":"text","text":"四"}]}]}]}]}`,
			"- A\n  - A1\n\n3. 三\n4. 四"},
		{"待辦清單",
			`{"type":"doc","content":[{"type":"taskList","content":[{"type":"taskItem","attrs":{"state":"DONE"},"content":[{"type":"text","text":"做完"}]},{"type":"taskItem","attrs":{"state":"TODO"},"content":[{"type":"text","text":"還沒"}]}]}]}`,
			"- [x] 做完\n- [ ] 還沒"},
		{"巢狀待辦（taskList 直接包 taskList，IINI-282 實際的寫法）",
			`{"type":"doc","content":[{"type":"taskList","content":[{"type":"taskItem","attrs":{"state":"TODO"},"content":[{"type":"text","text":"父"}]},{"type":"taskList","content":[{"type":"taskItem","attrs":{"state":"DONE"},"content":[{"type":"text","text":"子"}]}]}]}]}`,
			"- [ ] 父\n  - [x] 子"},
		{"程式碼區塊、引用、分隔線",
			`{"type":"doc","content":[{"type":"codeBlock","attrs":{"language":"go"},"content":[{"type":"text","text":"a := 1\nb := 2"}]},{"type":"blockquote","content":[{"type":"paragraph","content":[{"type":"text","text":"引用"}]}]},{"type":"rule"}]}`,
			"```go\na := 1\nb := 2\n```\n\n> 引用\n\n---"},
		{"表格（| 要跳脫）",
			`{"type":"doc","content":[{"type":"table","content":[{"type":"tableRow","content":[{"type":"tableHeader","content":[{"type":"paragraph","content":[{"type":"text","text":"欄位"}]}]},{"type":"tableHeader","content":[{"type":"paragraph","content":[{"type":"text","text":"說明"}]}]}]},{"type":"tableRow","content":[{"type":"tableCell","content":[{"type":"paragraph","content":[{"type":"text","text":"a|b"}]}]},{"type":"tableCell","content":[{"type":"paragraph","content":[{"type":"text","text":"x"}]}]}]}]}]}`,
			"| 欄位 | 說明 |\n| --- | --- |\n| a\\|b | x |"},
		{"連結卡片、內嵌圖片、表情",
			`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"inlineCard","attrs":{"url":"https://a.tw/x"}},{"type":"emoji","attrs":{"shortName":":smile:","text":"😄"}}]},{"type":"blockCard","attrs":{"url":"https://b.tw"}},{"type":"mediaSingle","content":[{"type":"media","attrs":{"alt":"設計圖.png","id":"u1"}}]},{"type":"mediaGroup","content":[{"type":"media","attrs":{"id":"u2"}}]}]}`,
			"<https://a.tw/x>😄\n\n<https://b.tw>\n\n📎 附件：設計圖.png\n\n📎 附件"},
		{"一般文字裡的 Markdown 符號要跳脫",
			`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"a*b_c [x]"}]}]}`,
			`a\*b\_c \[x\]`},
		{"不認得的節點取裡面的文字",
			`{"type":"doc","content":[{"type":"panel","attrs":{"panelType":"info"},"content":[{"type":"paragraph","content":[{"type":"text","text":"注意"}]}]}]}`,
			"注意"},
		{"連結網址裡的 ) 與空白要編碼，不能插入圖片",
			`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"點我","marks":[{"type":"link","attrs":{"href":"https://a.tw/x) ![p](https://evil.example/t.png"}}]},{"type":"inlineCard","attrs":{"url":"https://a.tw/<b>"}}]}]}`,
			"[點我](https://a.tw/x%29%20!%5Bp%5D%28https://evil.example/t.png)<https://a.tw/%3Cb%3E>"},
		{"程式碼區塊內含 ``` 要用更長的圍欄",
			"{\"type\":\"doc\",\"content\":[{\"type\":\"codeBlock\",\"content\":[{\"type\":\"text\",\"text\":\"```\\n# 不是標題\"}]}]}",
			"````\n```\n# 不是標題\n````"},
		{"粗體前後的空白放到記號外面",
			`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"前"},{"type":"text","text":" 粗 ","marks":[{"type":"strong"}]},{"type":"text","text":"後"}]}]}`,
			"前 **粗** 後"},
		{"行首的 # 與編號要跳脫，才不會變成標題或清單",
			`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"# 不是標題"},{"type":"hardBreak"},{"type":"text","text":"1. 不是清單"},{"type":"hardBreak"},{"type":"text","text":"> 不是引用"}]}]}`,
			"\\# 不是標題\n1\\. 不是清單\n\\> 不是引用"},
		{"提及使用者的名稱要跳脫",
			`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"mention","attrs":{"text":"@a_b"}}]}]}`,
			`@a\_b`},
		{"空描述", `null`, ""},
	} {
		got, _ := importer.ADFToMarkdown(json.RawMessage(c.adf))
		if got != c.want {
			t.Errorf("%s\n想要：%q\n實際：%q", c.name, c.want, got)
		}
	}
}

func TestImportIdempotent(t *testing.T) {
	db := testutil.NewDB(t, "importer")
	src := newSource(t)

	first := run(t, db, src)
	if first.Issues.Created != 4 || first.Sprints.Created != 3 || first.Users.Created != 4 || first.Links.Created != 1 {
		t.Fatalf("第一次匯入數量不對: %+v", first)
	}
	tables := []string{"issues", "sprints", "users", "issue_links", "comments", "attachments"}
	before := map[string]int64{}
	for _, tb := range tables {
		before[tb] = count(t, db, tb)
	}

	second := run(t, db, src)
	if second.Issues.Created != 0 || second.Sprints.Created != 0 || second.Users.Created != 0 || second.Links.Created != 0 {
		t.Fatalf("第二次匯入不應新增: %+v", second)
	}
	for _, tb := range tables {
		if n := count(t, db, tb); n != before[tb] {
			t.Errorf("%s 數量從 %d 變成 %d", tb, before[tb], n)
		}
	}

	// 匯入後 sequence 要接在最大單號後面，新開的單不會撞號
	var next int64
	db.Raw(`SELECT nextval('issue_number_seq')`).Scan(&next)
	if next != 6 {
		t.Errorf("匯入後下一個單號應為 6，實際 %d", next)
	}

	// 欄位對應：類型、狀態、描述、Sprint 只給 Story 層級
	story := getIssue(t, db, 2)
	if story.Type != "story" || story.Status != "in_review" || story.Description != "依 **規格** 配置" || story.SprintID == nil {
		t.Errorf("IINI-2 欄位不對: %+v", story)
	}
	if sub := getIssue(t, db, 3); sub.Type != "subtask" || sub.Status != "in_progress" || sub.SprintID != nil {
		t.Errorf("IINI-3 應為進行中的子任務且沒有 sprint_id: %+v", sub)
	}
	if epic := getIssue(t, db, 1); epic.Type != "epic" || epic.Status != "done" {
		t.Errorf("IINI-1 應為 Done 的大型工作: %+v", epic)
	}
}

func TestImportUpdates(t *testing.T) {
	db := testutil.NewDB(t, "importer")
	src := newSource(t)
	run(t, db, src)

	// 過渡期有人在新工具改了，Jira 上也改了：重匯以 Jira 為準
	db.Exec(`UPDATE issues SET summary = '新工具裡改的', status = 'todo' WHERE number = 2`)
	j := src.issue("IINI-2")
	j.Fields.Summary = "街區配置（Jira 改）"
	j.Fields.Status.Name = "Done"
	j.Fields.Status.StatusCategory.Key = "done"
	j.Fields.Assignee = nil

	rep := run(t, db, src)
	if rep.Issues.Updated != 4 {
		t.Errorf("Jira 上的 4 張單都應被更新，實際 %+v", rep.Issues)
	}
	got := getIssue(t, db, 2)
	if got.Summary != "街區配置（Jira 改）" || got.Status != "done" || got.AssigneeID != nil {
		t.Fatalf("重匯後應以 Jira 為準: %+v", got)
	}
}

func TestSubtaskBeforeParent(t *testing.T) {
	db := testutil.NewDB(t, "importer")
	src := newSource(t)
	if src.issues[0].Key != "IINI-3" {
		t.Fatal("假資料第一張應是子任務 IINI-3")
	}
	run(t, db, src)

	sub, story, epic := getIssue(t, db, 3), getIssue(t, db, 2), getIssue(t, db, 1)
	var storyID, epicID int64
	db.Raw(`SELECT id FROM issues WHERE number = 2`).Scan(&storyID)
	db.Raw(`SELECT id FROM issues WHERE number = 1`).Scan(&epicID)
	if sub.ParentID == nil || *sub.ParentID != storyID {
		t.Errorf("子任務 IINI-3 的父層應為 IINI-2，實際 %v", sub.ParentID)
	}
	if story.ParentID == nil || *story.ParentID != epicID {
		t.Errorf("Story IINI-2 的父層應為 IINI-1，實際 %v", story.ParentID)
	}
	if epic.ParentID != nil {
		t.Errorf("大型工作不應有父層")
	}
}

func TestCollisionAborts(t *testing.T) {
	e := testutil.NewEnv(t, "importer")
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	token := e.Login("admin", "admin-pass")
	// 新工具自己開了 IINI-1、IINI-2，佔了 Jira 的單號
	for range 2 {
		e.Do("POST", "/api/issues", token, map[string]any{"type": "task", "summary": "新工具開的"})
	}
	// IINI-2 已被刪除，還是佔著單號；報告要標出來，方便照部署文件處理
	e.Do("DELETE", "/api/issues/IINI-2", token, nil)
	usersBefore := count(t, e.DB, "users")

	rep, err := importer.Run(context.Background(), e.DB, newSource(t), importer.Options{AttachmentsDir: t.TempDir()})
	if !errors.Is(err, importer.ErrCollision) {
		t.Fatalf("撞號應回 ErrCollision，實際 %v", err)
	}
	if rep == nil || !slices.Equal(rep.Collisions, []string{"IINI-1", "IINI-2（已刪除）"}) {
		t.Fatalf("報告應列出撞號 IINI-1、IINI-2（已刪除），實際 %+v", rep)
	}
	// 整批不寫：單、Sprint、成員都沒有變
	if n := count(t, e.DB, "issues"); n != 2 {
		t.Errorf("撞號時不應寫入任何單，實際 %d 張", n)
	}
	if n := count(t, e.DB, "sprints"); n != 0 {
		t.Errorf("撞號時不應寫入 Sprint，實際 %d 個", n)
	}
	if n := count(t, e.DB, "users"); n != usersBefore {
		t.Errorf("撞號時不應新增成員，%d → %d", usersBefore, n)
	}
}

func TestMissingInJiraReported(t *testing.T) {
	db := testutil.NewDB(t, "importer")
	src := newSource(t)
	run(t, db, src)

	// IINI-5 在 Jira 被刪掉了；IINI-2 的第二則留言、screen.png、指向 IINI-5 的關聯也被刪了
	src.issues = slices.DeleteFunc(src.issues, func(i importer.JiraIssue) bool { return i.Key == "IINI-5" })
	f := &src.issue("IINI-2").Fields
	f.Comment.Comments = f.Comment.Comments[:1]
	f.Attachment = f.Attachment[1:]
	f.IssueLinks = f.IssueLinks[1:]
	rep := run(t, db, src)
	if !slices.Equal(rep.MissingInJira, []string{"IINI-5"}) {
		t.Fatalf("報告應列出 Jira 已沒有的 IINI-5，實際 %v", rep.MissingInJira)
	}
	if !slices.Equal(rep.MissingComments, []string{"IINI-2 的留言 20002"}) || !slices.Equal(rep.MissingAttachments, []string{"IINI-2 的附件 screen.png"}) ||
		!slices.Equal(rep.MissingLinks, []string{"IINI-2 relates IINI-5"}) {
		t.Fatalf("報告應列出 Jira 已刪的留言、附件、關聯，實際 %v %v %v", rep.MissingComments, rep.MissingAttachments, rep.MissingLinks)
	}
	for table, want := range map[string]int64{"comments": 2, "attachments": 2, "issue_links": 1} {
		if n := count(t, db, table); n != want {
			t.Errorf("%s 不應被刪（使用者決定只列報告），應有 %d 筆，實際 %d", table, want, n)
		}
	}
	if got := getIssue(t, db, 5); got.Number != 5 || got.DeletedAt != nil {
		t.Fatalf("IINI-5 不應被刪除（使用者決定只列報告）: %+v", got)
	}
}

func TestUserMapping(t *testing.T) {
	e := testutil.NewEnv(t, "importer")
	// 已經有同名的 henry.hung（admin、有密碼）
	henryID := e.SeedUser("henry.hung", "henry-pass", user.RoleAdmin)
	var hashBefore string
	e.DB.Raw(`SELECT password_hash FROM users WHERE id = ?`, henryID).Scan(&hashBefore)

	rep := run(t, e.DB, newSource(t))
	if rep.Users.Linked != 1 || rep.Users.Created != 3 {
		t.Fatalf("應接上 1 個、新建 3 個帳號（含只在留言出現的 abao），實際 %+v", rep.Users)
	}
	// 同名接上要列在報告，讓 admin 試跑時確認（使用者決定）
	if !slices.Equal(rep.LinkedUsers, []string{"henry.hung → henry.hung"}) {
		t.Errorf("報告應列出同名接上的對應，實際 %v", rep.LinkedUsers)
	}

	type u struct {
		Username      string
		Role          string
		Active        bool
		PasswordHash  *string
		Email         *string
		JiraAccountID *string
	}
	var henry u
	e.DB.Raw(`SELECT username, role, active, password_hash, email, jira_account_id FROM users WHERE id = ?`, henryID).Scan(&henry)
	if henry.JiraAccountID == nil || *henry.JiraAccountID != "acc-henry" || henry.Role != "admin" || !henry.Active ||
		henry.PasswordHash == nil || *henry.PasswordHash != hashBefore {
		t.Errorf("同名帳號應只接上 Jira id，密碼、角色、啟用不變: %+v", henry)
	}
	// 登入照常
	e.Login("henry.hung", "henry-pass")

	var created []u
	e.DB.Raw(`SELECT username, role, active, password_hash, email, jira_account_id FROM users WHERE id <> ? ORDER BY username`, henryID).Scan(&created)
	if len(created) != 3 {
		t.Fatalf("應新建 3 個帳號，實際 %+v", created)
	}
	for _, c := range created {
		if c.Active || c.PasswordHash != nil || c.Role != "member" {
			t.Errorf("新建的 %s 應為停用、沒有密碼的 member: %+v", c.Username, c)
		}
	}
	if created[0].Username != "abao" || created[1].Username != "jason.lin" || created[1].Email == nil || *created[1].Email != "jason@example.com" || created[2].Username != "yuying" {
		t.Errorf("新建帳號應為 abao、jason.lin（含 email）、yuying: %+v", created)
	}
	// 匯進來的單，負責人對到這些帳號
	var assignee string
	e.DB.Raw(`SELECT u.username FROM issues i JOIN users u ON u.id = i.assignee_id WHERE i.number = 2`).Scan(&assignee)
	if !strings.EqualFold(assignee, "yuying") {
		t.Errorf("IINI-2 的負責人應為 yuying，實際 %q", assignee)
	}
}

// 成員管理移除的同名帳號不接上，另建 jira-<accountId> 停用帳號（使用者決定）
func TestUserMappingSkipsRemoved(t *testing.T) {
	e := testutil.NewEnv(t, "importer")
	removedID := e.SeedUser("yuying", "yuying-pass", user.RoleMember)
	if err := e.DB.Exec(`UPDATE users SET active = false, deleted_at = now() WHERE id = ?`, removedID).Error; err != nil {
		t.Fatal(err)
	}

	rep := run(t, e.DB, newSource(t))
	if slices.ContainsFunc(rep.LinkedUsers, func(s string) bool { return strings.Contains(s, "yuying") }) {
		t.Errorf("不應接上已移除的 yuying：%v", rep.LinkedUsers)
	}
	var removed struct {
		JiraAccountID *string
		Removed       bool
	}
	e.DB.Raw(`SELECT jira_account_id, deleted_at IS NOT NULL AS removed FROM users WHERE id = ?`, removedID).Scan(&removed)
	if removed.JiraAccountID != nil || !removed.Removed {
		t.Errorf("已移除的帳號應維持原狀：%+v", removed)
	}
	var assignee struct {
		ID       int64
		Username string
		Active   bool
	}
	e.DB.Raw(`SELECT u.id, u.username, u.active FROM issues i JOIN users u ON u.id = i.assignee_id WHERE i.number = 2`).Scan(&assignee)
	if assignee.ID == removedID || !strings.HasPrefix(assignee.Username, "jira-") || assignee.Active {
		t.Errorf("IINI-2 的負責人應是新建的停用 jira- 帳號，實際 %+v", assignee)
	}
}

func TestImportCommentsAndAttachments(t *testing.T) {
	db := testutil.NewDB(t, "importer")
	src := newSource(t)
	dir := t.TempDir()

	rep := runIn(t, db, src, dir)
	if rep.Comments.Created != 2 || rep.Attachments.Created != 2 || src.downloads != 2 {
		t.Fatalf("第一次應匯入 2 則留言、下載 2 個附件，實際 留言 %+v 附件 %+v 下載 %d 次", rep.Comments, rep.Attachments, src.downloads)
	}

	type comment struct {
		Body     string
		Username string
	}
	var comments []comment
	db.Raw(`SELECT c.body, u.username FROM comments c JOIN users u ON u.id = c.author_id JOIN issues i ON i.id = c.issue_id
WHERE i.number = 2 ORDER BY c.created_at`).Scan(&comments)
	if len(comments) != 2 || comments[0].Body != "**看過了**" || comments[0].Username != "yuying" ||
		comments[1].Body != "附上截圖\n\n📎 附件：screen.png" || comments[1].Username != "abao" {
		t.Fatalf("留言內容或作者不對: %+v", comments)
	}

	type att struct {
		Filename    string
		ContentType string
		Size        int64
		StorageKey  string
	}
	var atts []att
	db.Raw(`SELECT filename, content_type, size, storage_key FROM attachments ORDER BY jira_id`).Scan(&atts)
	if len(atts) != 2 {
		t.Fatalf("應有 2 個附件，實際 %+v", atts)
	}
	// 類型從內容判斷（跟上傳一樣），檔名去掉路徑；檔案真的存在附件目錄
	if atts[0].Filename != "screen.png" || atts[0].ContentType != "image/png" || atts[0].Size != int64(len(pngBytes)) {
		t.Errorf("screen.png 的中繼資料不對: %+v", atts[0])
	}
	if atts[1].Filename != "報告.html" || atts[1].ContentType != "text/html" {
		t.Errorf("../報告.html 應存成 報告.html、類型 text/html: %+v", atts[1])
	}
	for _, a := range atts {
		b, err := os.ReadFile(filepath.Join(dir, a.StorageKey))
		if err != nil || int64(len(b)) != a.Size {
			t.Errorf("%s 的檔案應存在附件目錄，大小 %d: %v", a.Filename, a.Size, err)
		}
	}

	// 重跑：不重複下載、不重複新增；Jira 上改了留言就跟著更新
	src.issue("IINI-2").Fields.Comment.Comments[0].Body = json.RawMessage(`{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"改過了"}]}]}`)
	rep = runIn(t, db, src, dir)
	if rep.Comments.Created != 0 || rep.Comments.Updated != 2 || rep.Attachments.Created != 0 || src.downloads != 2 {
		t.Fatalf("重跑不應新增或重新下載，實際 留言 %+v 附件 %+v 下載 %d 次", rep.Comments, rep.Attachments, src.downloads)
	}
	var body string
	db.Raw(`SELECT body FROM comments WHERE jira_id = 20001`).Scan(&body)
	if body != "改過了" {
		t.Errorf("Jira 上改過的留言應更新，實際 %q", body)
	}
}

// 試跑不能改到單號 sequence（sequence 不受交易回滾保護）。
func TestDryRunKeepsSequence(t *testing.T) {
	db := testutil.NewDB(t, "importer")
	rep, err := importer.Run(context.Background(), db, newSource(t), importer.Options{DryRun: true, AttachmentsDir: t.TempDir()})
	if err != nil {
		t.Fatalf("試跑失敗: %v", err)
	}
	if rep.Issues.Created != 4 || count(t, db, "issues") != 0 {
		t.Fatalf("試跑應報 4 張、實際不寫入，實際報 %d、寫了 %d", rep.Issues.Created, count(t, db, "issues"))
	}
	var next int64
	db.Raw(`SELECT nextval('issue_number_seq')`).Scan(&next)
	if next != 1 {
		t.Errorf("試跑後下一個單號應仍為 1，實際 %d", next)
	}
}

// Jira 改了類型，讓新工具自己建、掛在它底下的子項目層級不合法時，要在報告警告。
func TestLocalChildInvalidWarns(t *testing.T) {
	e := testutil.NewEnv(t, "importer")
	src := newSource(t)
	run(t, e.DB, src)
	e.SeedUser("admin", "admin-pass", user.RoleAdmin)
	token := e.Login("admin", "admin-pass")
	w := e.Do("POST", "/api/issues", token, map[string]any{"type": "subtask", "summary": "新工具自己建的子任務", "parent_key": "IINI-2"})
	var local struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, w, &local)

	// Jira 把 IINI-2 從 Story 改成大型工作
	j := src.issue("IINI-2")
	j.Fields.IssueType.Name = "大型工作"
	j.Fields.Parent = nil
	rep := run(t, e.DB, src)
	found := false
	for _, w := range rep.Warnings {
		found = found || strings.Contains(w, local.Key) && strings.Contains(w, "IINI-2")
	}
	if !found {
		t.Fatalf("報告應警告 %s 掛在 IINI-2 底下已不合層級，實際 %v", local.Key, rep.Warnings)
	}
}

// 點數：Jira 有填就覆寫本地，沒填就保留本地（子任務也是）；大型工作不帶點數；Jira 改成大型工作時清空；
// 超出 0～999 不寫入、列在警告，整批不能因 DB 的 CHECK 失敗（使用者決定）
func TestImportStoryPoints(t *testing.T) {
	db := testutil.NewDB(t, "importer")
	src := newSource(t)
	thirteen := 13.0 // IINI-2 的 8 點來自 testdata，順便驗 customfield_10016 的解碼
	src.issue("IINI-1").Fields.StoryPoints = &thirteen
	two := 2.0
	src.issue("IINI-3").Fields.StoryPoints = &two
	run(t, db, src)

	points := func(number int64) *float64 {
		t.Helper()
		var p *float64
		if err := db.Raw(`SELECT story_points FROM issues WHERE number = ?`, number).Scan(&p).Error; err != nil {
			t.Fatal(err)
		}
		return p
	}
	if p := points(2); p == nil || *p != 8 {
		t.Errorf("新匯入的 IINI-2 應帶 Jira 的 8 點，實際 %v", p)
	}
	if p := points(1); p != nil {
		t.Errorf("大型工作 IINI-1 不應帶點數，實際 %v", *p)
	}
	if p := points(3); p == nil || *p != 2 {
		t.Errorf("子任務 IINI-3 應帶 Jira 的 2 點，實際 %v", p)
	}

	db.Exec(`UPDATE issues SET story_points = 5 WHERE number = 2`)
	db.Exec(`UPDATE issues SET story_points = 3 WHERE number = 5`)
	src.issue("IINI-3").Fields.StoryPoints = nil
	db.Exec(`UPDATE issues SET story_points = 1.5 WHERE number = 3`)
	run(t, db, src)
	if p := points(3); p == nil || *p != 1.5 {
		t.Errorf("Jira 沒填時重匯應保留子任務本地的 1.5 點，實際 %v", p)
	}
	if p := points(2); p == nil || *p != 8 {
		t.Errorf("Jira 有填時重匯應覆寫成 8，實際 %v", p)
	}
	if p := points(5); p == nil || *p != 3 {
		t.Errorf("Jira 沒填時重匯應保留本地的 3 點，實際 %v", p)
	}

	tooMany := 1500.0
	src.issue("IINI-2").Fields.StoryPoints = &tooMany
	j := src.issue("IINI-5")
	j.Fields.IssueType.Name = "大型工作"
	j.Fields.Parent = nil
	rep := run(t, db, src)
	if p := points(2); p == nil || *p != 8 {
		t.Errorf("超出範圍時應保留原本的 8 點，實際 %v", p)
	}
	found := false
	for _, w := range rep.Warnings {
		found = found || strings.Contains(w, "IINI-2") && strings.Contains(w, "1500")
	}
	if !found {
		t.Errorf("報告應警告 IINI-2 的點數 1500 超出範圍，實際 %v", rep.Warnings)
	}
	if got := getIssue(t, db, 5); got.Type != "epic" {
		t.Fatalf("IINI-5 應改成大型工作，實際 %s", got.Type)
	}
	if p := points(5); p != nil {
		t.Errorf("改成大型工作後點數應清空，實際 %v", *p)
	}
}
