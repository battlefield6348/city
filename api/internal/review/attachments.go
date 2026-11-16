package review

// 績效附件（S151）：「一、工作績效」（work）與「三、困難、自評與發展方向」（notes）各一個附件區。
// 權限照自評（使用者 2026-11-16 決定）：成員只碰得到自己的，draft／submitted 時能上傳、刪除，主管開始評核後鎖住；
// 管理員看得到別人送出後的（草稿 403、自己的由 target 擋），不能上傳或刪除。
// 檔案存法、下載標頭跟工單附件共用 internal/attachment。

import (
	"errors"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"iini-city/api/internal/attachment"
	"iini-city/api/internal/user"
)

// maxFiles 是每一區最多幾個附件。
const maxFiles = 20

var fileSections = []string{"work", "notes", "item"}

// file 是 performance_review_attachments 的一列。
type file struct {
	ID          int64     `json:"id"`
	ReviewID    int64     `json:"-"`
	Section     string    `json:"section"`
	Filename    string    `json:"filename"`
	ContentType string    `json:"content_type"`
	Size        int64     `json:"size"`
	StorageKey  string    `json:"-"`
	CreatedAt   time.Time `json:"created_at"`
	// Previewable 為 true 時下載網址加 ?inline=1 可在頁面上顯示（png、jpeg、gif、webp）
	Previewable bool `json:"previewable" gorm:"-"`
}

func (file) TableName() string { return "performance_review_attachments" }

type files struct {
	db  *gorm.DB
	dir string
}

// review 找某人某年度那份的 id 與狀態；沒有就回 404。
func (f files) review(c *gin.Context, uid int64, year int) (id int64, status string, ok bool) {
	var rows []struct {
		ID     int64
		Status string
	}
	if err := f.db.Table("performance_reviews").Select("id, status").Where("user_id = ? AND year = ?", uid, year).Scan(&rows).Error; err != nil {
		abort(c, http.StatusInternalServerError, "讀取失敗")
		return 0, "", false
	}
	if len(rows) == 0 {
		abort(c, http.StatusNotFound, "這一年還沒有自評")
		return 0, "", false
	}
	return rows[0].ID, rows[0].Status, true
}

func (f files) mine(c *gin.Context) (id int64, status string, ok bool) {
	year, ok := parseYear(c)
	if !ok {
		return 0, "", false
	}
	return f.review(c, user.Current(c).ID, year)
}

// others 是管理員看別人那份；草稿送出前看不到（跟 getOne 一樣）。
func (f files) others(c *gin.Context) (int64, bool) {
	uid, year := targetOf(c)
	id, status, ok := f.review(c, uid, year)
	if ok && status == "draft" {
		abort(c, http.StatusForbidden, "成員還沒送出自評，送出前看不到內容")
		return 0, false
	}
	return id, ok
}

func (f files) list(c *gin.Context, reviewID int64) {
	list := []file{}
	if err := f.db.Where("review_id = ?", reviewID).Order("created_at, id").Find(&list).Error; err != nil {
		abort(c, http.StatusInternalServerError, "讀取附件失敗")
		return
	}
	for i := range list {
		list[i].Previewable = attachment.IsPreviewable(list[i].ContentType)
	}
	c.JSON(http.StatusOK, list)
}

func (f files) serve(c *gin.Context, reviewID int64) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		abort(c, http.StatusNotFound, "找不到這個附件")
		return
	}
	var a file
	err = f.db.Where("id = ? AND review_id = ?", id, reviewID).First(&a).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		abort(c, http.StatusNotFound, "找不到這個附件")
		return
	}
	if err != nil {
		abort(c, http.StatusInternalServerError, "讀取附件失敗")
		return
	}
	if !attachment.ValidKey(a.StorageKey) {
		log.Printf("review: 附件 storage_key 格式不對 id=%d", a.ID)
		abort(c, http.StatusNotFound, "附件檔案不存在")
		return
	}
	attachment.Serve(c, f.dir, a.StorageKey, a.Filename, a.ContentType, a.CreatedAt)
}

func (f files) listMine(c *gin.Context) {
	if id, _, ok := f.mine(c); ok {
		f.list(c, id)
	}
}

func (f files) serveMine(c *gin.Context) {
	if id, _, ok := f.mine(c); ok {
		f.serve(c, id)
	}
}

func (f files) listOthers(c *gin.Context) {
	if id, ok := f.others(c); ok {
		f.list(c, id)
	}
}

func (f files) serveOthers(c *gin.Context) {
	if id, ok := f.others(c); ok {
		f.serve(c, id)
	}
}

const lockedMsg = "主管已開始評核，附件不能再改"

// upload 收 multipart 的 file 與 section；要先有這一年的自評（前端沒存過會先存草稿）。
func (f files) upload(c *gin.Context) {
	fh, ok := attachment.ReadUpload(c)
	if !ok {
		return
	}
	section := c.PostForm("section")
	if !slices.Contains(fileSections, section) {
		abort(c, http.StatusBadRequest, "附件區只能是 work、notes 或 item")
		return
	}
	reviewID, status, ok := f.mine(c)
	if !ok {
		return
	}
	if status != "draft" && status != "submitted" {
		abort(c, http.StatusConflict, lockedMsg)
		return
	}
	var count int64
	if err := f.db.Model(&file{}).Where("review_id = ? AND section = ?", reviewID, section).Count(&count).Error; err != nil {
		abort(c, http.StatusInternalServerError, "上傳失敗")
		return
	}
	limit := int64(maxFiles)
	if section == "item" {
		limit = maxRows * maxFiles
	}
	if count >= limit {
		abort(c, http.StatusBadRequest, "每一區最多 20 個附件")
		return
	}

	src, err := fh.Open()
	if err != nil {
		abort(c, http.StatusBadRequest, "讀取檔案失敗")
		return
	}
	defer src.Close()
	key, size, contentType, err := attachment.Store(f.dir, src)
	if err != nil {
		log.Printf("review: 附件存檔失敗 %v", err)
		abort(c, http.StatusInternalServerError, "上傳失敗")
		return
	}
	// 鎖住的判斷寫在同一句 SQL：跟管理員按「開始評核」同時發生時不會在評核中多出附件
	if section == "item" && !attachment.IsPreviewable(contentType) {
		os.Remove(filepath.Join(f.dir, key))
		abort(c, http.StatusBadRequest, "工作績效項目只能上傳圖片（PNG、JPEG、GIF、WebP）")
		return
	}
	var saved []file
	err = f.db.Raw(`INSERT INTO performance_review_attachments (review_id, section, filename, content_type, size, storage_key)
SELECT id, ?, ?, ?, ?, ? FROM performance_reviews WHERE id = ? AND status IN ('draft', 'submitted')
RETURNING id, review_id, section, filename, content_type, size, storage_key, created_at`,
		section, attachment.CleanFilename(fh.Filename), contentType, size, key, reviewID).Scan(&saved).Error
	if err != nil || len(saved) == 0 {
		os.Remove(filepath.Join(f.dir, key))
		if err != nil {
			abort(c, http.StatusInternalServerError, "上傳失敗")
		} else {
			abort(c, http.StatusConflict, lockedMsg)
		}
		return
	}
	saved[0].Previewable = attachment.IsPreviewable(contentType)
	c.JSON(http.StatusCreated, saved[0])
}

// remove 刪自己的附件；評核中、完成後 409。DB 與檔案都刪（跟工單附件一樣，刪了就沒了）。
func (f files) remove(c *gin.Context) {
	reviewID, _, ok := f.mine(c)
	if !ok {
		return
	}
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil {
		abort(c, http.StatusNotFound, "找不到這個附件")
		return
	}
	var keys []string
	err = f.db.Raw(`DELETE FROM performance_review_attachments a USING performance_reviews r
WHERE a.id = ? AND a.review_id = ? AND r.id = a.review_id AND r.status IN ('draft', 'submitted')
RETURNING a.storage_key`, id, reviewID).Scan(&keys).Error
	if err != nil {
		abort(c, http.StatusInternalServerError, "刪除附件失敗")
		return
	}
	if len(keys) == 0 {
		var n int64
		if err := f.db.Model(&file{}).Where("id = ? AND review_id = ?", id, reviewID).Count(&n).Error; err != nil {
			abort(c, http.StatusInternalServerError, "刪除附件失敗")
		} else if n > 0 {
			abort(c, http.StatusConflict, lockedMsg)
		} else {
			abort(c, http.StatusNotFound, "找不到這個附件")
		}
		return
	}
	// DB 已刪，檔案刪失敗只記 log
	if attachment.ValidKey(keys[0]) {
		if err := os.Remove(filepath.Join(f.dir, keys[0])); err != nil {
			log.Printf("review: 刪附件檔失敗 %s: %v", keys[0], err)
		}
	}
	c.Status(http.StatusNoContent)
}

// cleanOrphanItems 刪掉這份自評裡已經不在任何工作績效項目 images 內的 item 附件（DB 與檔案一起刪）。
func (f files) cleanOrphanItems(reviewID int64, items []WorkItem) {
	keep := []int64{}
	for _, it := range items {
		keep = append(keep, it.Images...)
	}
	var keys []string
	q := f.db.Model(&file{}).Where("review_id = ? AND section = 'item'", reviewID)
	if len(keep) > 0 {
		q = q.Where("id NOT IN ?", keep)
	}
	if err := q.Pluck("storage_key", &keys).Error; err != nil || len(keys) == 0 {
		return
	}
	del := f.db.Where("review_id = ? AND section = 'item'", reviewID)
	if len(keep) > 0 {
		del = del.Where("id NOT IN ?", keep)
	}
	if err := del.Delete(&file{}).Error; err != nil {
		return
	}
	for _, k := range keys {
		if attachment.ValidKey(k) {
			_ = os.Remove(filepath.Join(f.dir, k))
		}
	}
}
