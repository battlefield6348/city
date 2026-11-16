// Package attachment 處理單底下的附件：檔案存在硬碟目錄，DB 存中繼資料。
package attachment

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"io"
	"log"
	"mime"
	"mime/multipart"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/issue"
	"iini-city/api/internal/realtime"
	"iini-city/api/internal/user"
)

// MaxSize 是單檔上限 20MB。
const MaxSize = 20 << 20

// previewable 是可以在頁面上直接預覽的類型；svg 可夾帶腳本，不在其中。
var previewable = []string{"image/png", "image/jpeg", "image/gif", "image/webp"}

// storageKeyPattern 是 newKey 產生的格式；讀檔前檢查，DB 被直接寫入（例如 S6 匯入）時也不會讀到目錄外
var storageKeyPattern = regexp.MustCompile(`^[0-9a-f]{32}$`)

type Attachment struct {
	ID          int64     `json:"id"`
	IssueID     int64     `json:"-"`
	UploaderID  *int64    `json:"uploader_id"`
	Filename    string    `json:"filename"`
	ContentType string    `json:"content_type"`
	Size        int64     `json:"size"`
	StorageKey  string    `json:"-"`
	CreatedAt   time.Time `json:"created_at"`
	// URL 是下載路徑（需登入）；Previewable 為 true 時可加 ?inline=1 在頁面上顯示
	URL         string `json:"url" gorm:"-"`
	Previewable bool   `json:"previewable" gorm:"-"`
}

func (a *Attachment) fill() *Attachment {
	a.URL = "/api/attachments/" + strconv.FormatInt(a.ID, 10)
	a.Previewable = IsPreviewable(a.ContentType)
	return a
}

// IsPreviewable 回傳這個類型能不能在頁面上直接顯示（png、jpeg、gif、webp）。績效附件（S151）也用。
func IsPreviewable(contentType string) bool { return slices.Contains(previewable, contentType) }

// ValidKey 檢查 storage_key 是 newKey 產生的格式，讀檔前用，DB 被直接寫入時也不會讀到目錄外。
func ValidKey(key string) bool { return storageKeyPattern.MatchString(key) }

func abort(c *gin.Context, code int, msg string) {
	c.AbortWithStatusJSON(code, gin.H{"error": msg})
}

type handler struct {
	db  *gorm.DB
	dir string
}

// Register 掛上 /issues/:key/attachments（列出、上傳）與 /attachments/:id（下載、刪除）；g 要先掛好登入。
// dir 是存檔目錄，必須已存在。
func Register(g *gin.RouterGroup, db *gorm.DB, dir string) {
	h := &handler{db: db, dir: dir}
	g.GET("/issues/:key/attachments", h.list)
	g.POST("/issues/:key/attachments", h.upload)
	g.GET("/attachments/:id", h.download)
	g.DELETE("/attachments/:id", h.remove)
}

func (h *handler) findIssue(c *gin.Context) (*issue.Issue, bool) {
	i, err := issue.FindActive(h.db, c.Param("key"))
	if errors.Is(err, issue.ErrNotFound) {
		abort(c, http.StatusNotFound, "找不到這張工單")
		return nil, false
	}
	if err != nil {
		abort(c, http.StatusInternalServerError, "讀取工單失敗")
		return nil, false
	}
	return i, true
}

func (h *handler) list(c *gin.Context) {
	i, ok := h.findIssue(c)
	if !ok {
		return
	}
	list := []Attachment{}
	if err := h.db.Where("issue_id = ?", i.ID).Order("created_at, id").Find(&list).Error; err != nil {
		abort(c, http.StatusInternalServerError, "讀取附件失敗")
		return
	}
	for k := range list {
		list[k].fill()
	}
	c.JSON(http.StatusOK, list)
}

// CleanFilename 只留檔名本身（去掉路徑），限制長度。匯入 Jira 附件也用這個。
func CleanFilename(name string) string {
	name = strings.TrimSpace(filepath.Base(strings.ReplaceAll(name, `\`, "/")))
	if name == "" || name == "." || name == "/" {
		name = "file"
	}
	if r := []rune(name); len(r) > 200 {
		name = string(r[len(r)-200:])
	}
	return name
}

func newKey() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}

// ReadUpload 讀 multipart 的 file 欄位；超過 MaxSize 回 413、沒有檔案回 400（已回應時 ok 是 false）。績效附件（S151）也用。
func ReadUpload(c *gin.Context) (*multipart.FileHeader, bool) {
	// 多留 1MB 給 multipart 的邊界與標頭
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, MaxSize+1<<20)
	fh, err := c.FormFile("file")
	var tooLarge *http.MaxBytesError
	switch {
	case errors.As(err, &tooLarge):
		abort(c, http.StatusRequestEntityTooLarge, "檔案太大，上限 20MB")
		return nil, false
	case err != nil:
		abort(c, http.StatusBadRequest, "請選擇要上傳的檔案")
		return nil, false
	case fh.Size > MaxSize:
		abort(c, http.StatusRequestEntityTooLarge, "檔案太大，上限 20MB")
		return nil, false
	}
	return fh, true
}

// upload 收 multipart 的 file 欄位；超過 MaxSize 回 413。
func (h *handler) upload(c *gin.Context) {
	fh, ok := ReadUpload(c)
	if !ok {
		return
	}
	i, ok := h.findIssue(c)
	if !ok {
		return
	}

	src, err := fh.Open()
	if err != nil {
		abort(c, http.StatusBadRequest, "讀取檔案失敗")
		return
	}
	defer src.Close()

	key, size, contentType, err := Store(h.dir, src)
	if err != nil {
		log.Printf("attachment: 存檔失敗 %v", err)
		abort(c, http.StatusInternalServerError, "上傳失敗")
		return
	}
	path := filepath.Join(h.dir, key)

	uploader := user.Current(c).ID
	a := Attachment{IssueID: i.ID, UploaderID: &uploader, Filename: CleanFilename(fh.Filename), ContentType: contentType, Size: size, StorageKey: key}
	if err := h.db.Create(&a).Error; err != nil {
		os.Remove(path)
		abort(c, http.StatusInternalServerError, "上傳失敗")
		return
	}
	c.JSON(http.StatusCreated, a.fill())
}

// Store 把內容存進 dir，回傳新產生的 storage_key、大小與從內容判斷的類型。
// 上傳與 Jira 匯入共用，storage_key 格式才會一致（下載時會檢查）。
func Store(dir string, src io.Reader) (key string, size int64, contentType string, err error) {
	if key, err = newKey(); err != nil {
		return "", 0, "", err
	}
	size, contentType, err = save(src, filepath.Join(dir, key))
	return key, size, contentType, err
}

// save 先寫到暫存檔再改名，回傳大小與從內容判斷的類型（不信任用戶端給的 Content-Type）。
func save(src io.Reader, path string) (int64, string, error) {
	head := make([]byte, 512)
	n, err := io.ReadFull(src, head)
	if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
		return 0, "", err
	}
	head = head[:n]
	contentType, _, _ := mime.ParseMediaType(http.DetectContentType(head))

	tmp := path + ".tmp"
	f, err := os.Create(tmp)
	if err != nil {
		return 0, "", err
	}
	size, err := io.Copy(f, io.MultiReader(bytes.NewReader(head), src))
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err == nil {
		err = os.Rename(tmp, path)
	}
	if err != nil {
		os.Remove(tmp)
		return 0, "", err
	}
	return size, contentType, nil
}

// load 找附件，並確認它所在的工單沒有被刪除。
func (h *handler) load(c *gin.Context) (*Attachment, bool) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		abort(c, http.StatusNotFound, "找不到這個附件")
		return nil, false
	}
	var a Attachment
	err = h.db.Where("id = ? AND issue_id IN (SELECT id FROM issues WHERE deleted_at IS NULL)", id).First(&a).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		abort(c, http.StatusNotFound, "找不到這個附件")
		return nil, false
	}
	if err != nil {
		abort(c, http.StatusInternalServerError, "讀取附件失敗")
		return nil, false
	}
	if !ValidKey(a.StorageKey) {
		log.Printf("attachment: storage_key 格式不對 id=%d", a.ID)
		abort(c, http.StatusNotFound, "附件檔案不存在")
		return nil, false
	}
	return &a, true
}

// download 一律以附件下載並禁止瀏覽器猜類型；只有可預覽的圖片加 ?inline=1 才在頁面上顯示。
func (h *handler) download(c *gin.Context) {
	a, ok := h.load(c)
	if !ok {
		return
	}
	Serve(c, h.dir, a.StorageKey, a.Filename, a.ContentType, a.CreatedAt)
}

// Serve 送出 dir 底下的 key 檔案：一律以附件下載並禁止瀏覽器猜類型，只有可預覽的圖片加 ?inline=1 才 inline。
// key 要先用 ValidKey 檢查過。績效附件（S151）也用。
func Serve(c *gin.Context, dir, key, filename, contentType string, modtime time.Time) {
	f, err := os.Open(filepath.Join(dir, key))
	if err != nil {
		log.Printf("attachment: 開檔失敗 %s: %v", key, err)
		abort(c, http.StatusNotFound, "附件檔案不存在")
		return
	}
	defer f.Close()

	disposition := "attachment"
	if c.Query("inline") == "1" && IsPreviewable(contentType) {
		disposition = "inline"
	}
	c.Header("Content-Type", contentType)
	c.Header("Content-Disposition", mime.FormatMediaType(disposition, map[string]string{"filename": filename}))
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Content-Security-Policy", "default-src 'none'; sandbox")
	http.ServeContent(c.Writer, c.Request, "", modtime, f)
}

// remove 上傳者或 admin 能刪；DB 與檔案都刪掉（使用者決定，不能救回）。
func (h *handler) remove(c *gin.Context) {
	a, ok := h.load(c)
	if !ok {
		return
	}
	u := user.Current(c)
	if (a.UploaderID == nil || *a.UploaderID != u.ID) && u.Role != user.RoleAdmin {
		abort(c, http.StatusForbidden, "只能刪除自己上傳的附件")
		return
	}
	// /attachments/:id 的路由上沒有單號，補給即時同步的通知
	var number int64
	if h.db.Table("issues").Select("number").Where("id = ?", a.IssueID).Scan(&number).Error == nil && number > 0 {
		realtime.SetKeys(c, issue.Key(number))
	}
	if err := h.db.Delete(a).Error; err != nil {
		abort(c, http.StatusInternalServerError, "刪除附件失敗")
		return
	}
	// DB 已刪，檔案刪失敗只記 log（之後可清孤兒檔）
	if err := os.Remove(filepath.Join(h.dir, a.StorageKey)); err != nil {
		log.Printf("attachment: 刪檔失敗 %s: %v", a.StorageKey, err)
	}
	c.Status(http.StatusNoContent)
}
