package review_test

import (
	"bytes"
	"fmt"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"iini-city/api/internal/testutil"
	"iini-city/api/internal/user"
)

// 1x1 PNG
var pngBytes = []byte{0x89, 'P', 'N', 'G', 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 'I', 'H', 'D', 'R', 0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0, 0x1f, 0x15, 0xc4, 0x89}

func uploadFile(e *testutil.Env, path, token, section, filename string, content []byte) *httptest.ResponseRecorder {
	var buf bytes.Buffer
	mw := multipart.NewWriter(&buf)
	fw, _ := mw.CreateFormFile("file", filename)
	fw.Write(content)
	mw.WriteField("section", section)
	mw.Close()
	req := httptest.NewRequest("POST", path, &buf)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	e.R.ServeHTTP(w, req)
	return w
}

type fileView struct {
	ID          int64  `json:"id"`
	Section     string `json:"section"`
	Filename    string `json:"filename"`
	Previewable bool   `json:"previewable"`
}

func TestAttachments(t *testing.T) {
	a := setupAdmin(t)
	e := a.e
	e.SeedUser("bob", "bob-pass", user.RoleMember)
	bob := e.Login("bob", "bob-pass")
	mine := path(a.year) + "/attachments"
	admin := adminPath(a.annID, a.year, "attachments")

	// 還沒寫自評不能上傳
	if w := uploadFile(e, mine, a.ann, "work", "a.png", pngBytes); w.Code != http.StatusNotFound {
		t.Fatalf("沒有自評時上傳應回 404，實際 %d: %s", w.Code, w.Body)
	}
	a.expect(t, "PUT", path(a.year), a.ann, selfBody("M"), http.StatusOK)

	if w := uploadFile(e, mine, a.ann, "other", "a.png", pngBytes); w.Code != http.StatusBadRequest {
		t.Fatalf("section 不對應回 400，實際 %d", w.Code)
	}
	w := uploadFile(e, mine, a.ann, "work", "a.png", pngBytes)
	var img fileView
	testutil.Decode(t, w, &img)
	if w.Code != http.StatusCreated || !img.Previewable || img.Section != "work" {
		t.Fatalf("上傳圖片應回 201 且可預覽，實際 %d: %s", w.Code, w.Body)
	}
	w = uploadFile(e, mine, a.ann, "notes", "b.txt", []byte("hello"))
	var txt fileView
	testutil.Decode(t, w, &txt)
	if w.Code != http.StatusCreated || txt.Previewable {
		t.Fatalf("上傳文字檔應回 201 且不能預覽，實際 %d: %s", w.Code, w.Body)
	}
	if body := a.expect(t, "GET", mine, a.ann, nil, http.StatusOK); !strings.Contains(body, "a.png") || !strings.Contains(body, "b.txt") {
		t.Fatalf("列表應有兩個附件：%s", body)
	}
	one := fmt.Sprintf("%s/%d", mine, txt.ID)
	if body := a.expect(t, "GET", one, a.ann, nil, http.StatusOK); body != "hello" {
		t.Fatalf("下載內容不對：%q", body)
	}

	// 別人拿不到：bob 沒有自評 404；有自評也只看得到自己那份
	a.expect(t, "GET", one, bob, nil, http.StatusNotFound)
	a.expect(t, "PUT", path(a.year), bob, selfBody("M"), http.StatusOK)
	a.expect(t, "GET", fmt.Sprintf("%s/%d", mine, txt.ID), bob, nil, http.StatusNotFound)
	a.expect(t, "DELETE", fmt.Sprintf("%s/%d", mine, txt.ID), bob, nil, http.StatusNotFound)
	if body := a.expect(t, "GET", mine, bob, nil, http.StatusOK); body != "[]" {
		t.Fatalf("bob 的列表應是空的：%s", body)
	}

	// 管理員：草稿看不到、不能看自己的；送出後看得到、能下載
	a.expect(t, "GET", admin, a.boss, nil, http.StatusForbidden)
	a.expect(t, "GET", adminPath(a.bossID, a.year, "attachments"), a.boss, nil, http.StatusForbidden)
	a.expect(t, "GET", admin, a.ann, nil, http.StatusForbidden)
	a.expect(t, "POST", path(a.year)+"/submit", a.ann, nil, http.StatusOK)
	if body := a.expect(t, "GET", admin, a.boss, nil, http.StatusOK); !strings.Contains(body, "b.txt") {
		t.Fatalf("管理員應看得到附件：%s", body)
	}
	if body := a.expect(t, "GET", fmt.Sprintf("%s/%d", admin, txt.ID), a.boss, nil, http.StatusOK); body != "hello" {
		t.Fatalf("管理員下載內容不對：%q", body)
	}

	// 評核中鎖住：不能上傳、不能刪
	a.expect(t, "POST", adminPath(a.annID, a.year, "start"), a.boss, nil, http.StatusOK)
	if w := uploadFile(e, mine, a.ann, "work", "c.png", pngBytes); w.Code != http.StatusConflict {
		t.Fatalf("評核中上傳應回 409，實際 %d", w.Code)
	}
	a.expect(t, "DELETE", one, a.ann, nil, http.StatusConflict)

	// 退回後又能刪；刪了就下載不到
	a.expect(t, "POST", adminPath(a.annID, a.year, "return"), a.boss, nil, http.StatusOK)
	a.expect(t, "DELETE", one, a.ann, nil, http.StatusNoContent)
	a.expect(t, "GET", one, a.ann, nil, http.StatusNotFound)
	a.expect(t, "DELETE", one, a.ann, nil, http.StatusNotFound)

	// 工作績效項目圖片（section=item）：只收圖片，刪項目存檔時一併清理孤兒圖片
	if w := uploadFile(e, mine, a.ann, "item", "bad.txt", []byte("not-an-image")); w.Code != http.StatusBadRequest {
		t.Fatalf("item 上傳非圖片應回 400，實際 %d", w.Code)
	}
	w = uploadFile(e, mine, a.ann, "item", "item.png", pngBytes)
	var itemImg fileView
	testutil.Decode(t, w, &itemImg)
	if w.Code != http.StatusCreated || itemImg.Section != "item" || !itemImg.Previewable {
		t.Fatalf("item 上傳圖片應回 201，實際 %d: %s", w.Code, w.Body)
	}
	itemPath := fmt.Sprintf("%s/%d", mine, itemImg.ID)
	a.expect(t, "PUT", path(a.year), a.ann, map[string]any{"self": map[string]any{"items": []map[string]any{{"content": "成果", "grade": "E", "images": []int64{itemImg.ID}}}}}, http.StatusOK)
	a.expect(t, "GET", itemPath, a.ann, nil, http.StatusOK)
	// 刪掉該項目再存檔，圖片也跟著刪掉
	a.expect(t, "PUT", path(a.year), a.ann, selfBody("M"), http.StatusOK)
	a.expect(t, "GET", itemPath, a.ann, nil, http.StatusNotFound)
}
