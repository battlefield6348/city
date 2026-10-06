package attachment_test

import (
	"bytes"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"iini-city/api/internal/attachment"
	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

func upload(e *testutil.Env, key, token, filename string, content []byte) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	fw, _ := mw.CreateFormFile("file", filename)
	fw.Write(content)
	mw.Close()
	req := httptest.NewRequest("POST", "/api/issues/"+key+"/attachments", &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	e.R.ServeHTTP(w, req)
	return w
}

func newIssue(t *testing.T, e *testutil.Env, token string) string {
	t.Helper()
	var i struct {
		Key string `json:"key"`
	}
	testutil.Decode(t, e.Do("POST", "/api/issues", token, map[string]any{"type": "task", "summary": "x"}), &i)
	return i.Key
}

func TestAttachmentTooLarge(t *testing.T) {
	e := testutil.NewEnv(t, "attachment")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	key := newIssue(t, e, token)

	if w := upload(e, key, token, "big.bin", make([]byte, attachment.MaxSize+1)); w.Code != http.StatusRequestEntityTooLarge {
		t.Fatalf("超過 20MB 應回 413，實際 %d: %s", w.Code, w.Body)
	}
	if w := upload(e, key, token, "ok.bin", make([]byte, 1024)); w.Code != http.StatusCreated {
		t.Fatalf("1KB 檔案應回 201，實際 %d: %s", w.Code, w.Body)
	}
}

func TestDownloadRequiresLogin(t *testing.T) {
	e := testutil.NewEnv(t, "attachment")
	e.SeedUser("ruby", "ruby-pass", user.RoleMember)
	token := e.Login("ruby", "ruby-pass")
	key := newIssue(t, e, token)

	content := []byte("<html><script>alert(1)</script></html>")
	w := upload(e, key, token, "報告 v2.html", content)
	if w.Code != http.StatusCreated {
		t.Fatalf("上傳應回 201，實際 %d: %s", w.Code, w.Body)
	}
	var a struct {
		ID  int64  `json:"id"`
		URL string `json:"url"`
	}
	testutil.Decode(t, w, &a)

	if w := e.Do("GET", a.URL, "", nil); w.Code != http.StatusUnauthorized {
		t.Fatalf("未登入下載應回 401，實際 %d", w.Code)
	}
	w = e.Do("GET", a.URL, token, nil)
	if w.Code != http.StatusOK || !bytes.Equal(w.Body.Bytes(), content) {
		t.Fatalf("登入後下載應回 200 且內容相同，實際 %d", w.Code)
	}
	// HTML 不能在瀏覽器裡直接執行
	if cd := w.Header().Get("Content-Disposition"); !strings.HasPrefix(cd, "attachment") {
		t.Errorf("下載應以附件形式回傳，實際 Content-Disposition=%q", cd)
	}
	if w.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Errorf("下載應帶 X-Content-Type-Options: nosniff")
	}
}
