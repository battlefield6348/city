# api/internal/attachment/

單底下的附件：檔案存在硬碟目錄，DB 只存中繼資料。

## 關鍵檔案

- `attachment.go`：`Register(g, db, dir)` 掛 `GET/POST /issues/:key/attachments`（POST 收 multipart 的 `file` 欄位）、`GET/DELETE /attachments/:id`；`MaxSize` = 20MB；`Store(dir, src)`（產生 storage_key、先寫 `.tmp` 再 rename、內容判斷類型）與 `CleanFilename` 匯出給 Jira 匯入共用；S151 再匯出 `ReadUpload(c)`（讀 multipart `file`、413／400）、`Serve(c, dir, key, filename, contentType, modtime)`（下載標頭）、`IsPreviewable`、`ValidKey` 給績效附件（`internal/review/attachments.go`）共用，改這些就是兩邊一起改
- `attachment_test.go`：超過 20MB 回 413、未登入下載 401 且下載標頭正確（測試 DB `iini_test_attachment`，存檔目錄用 `t.TempDir()`）

## 慣例與約束

- 上傳：`http.MaxBytesReader` 限制 MaxSize + 1MB（multipart 開銷），撞到回 413；類型用 `http.DetectContentType` 從內容判斷，不信任用戶端；檔名只留 base name、最長 200 字；先寫 `.tmp` 再 rename，DB 寫入失敗會刪檔
- 下載：一律 `Content-Disposition: attachment`、`X-Content-Type-Options: nosniff`、`Content-Security-Policy: default-src 'none'; sandbox`；只有 `previewable`（png / jpeg / gif / webp）加 `?inline=1` 才是 inline。svg 會被判成 `text/plain`（帶 `<?xml` 宣告時是 `text/xml`），都不在 `previewable` 裡，不能預覽（svg 可夾帶腳本）
- 下載需要 Bearer token，所以前端不能直接用 `<img src>`，要 fetch 成 blob 再顯示
- 刪除：上傳者或 admin；先刪 DB 再刪檔，刪檔失敗只記 log（使用者決定：刪了就沒了）
- `load` 會檢查 `storage_key` 符合 `^[0-9a-f]{32}$`（`newKey` 的格式），不符就 404 並記 log；DB 被直接寫入（S6 匯入）時也不會讀出 `ATTACHMENTS_DIR` 外的檔案
- 單已刪除時，它底下的附件一律 404
- 刪附件時用 `realtime.SetKeys` 補上所屬單號
- 回應 JSON 有 `url`（下載路徑）與 `previewable`；`storage_key` 不輸出

## 與上層的關係

由 `internal/server` 掛在 `/api` 的 `authed` 群組，存檔目錄來自 `server.Config.AttachmentsDir`（`cmd/server` 讀 `ATTACHMENTS_DIR`，預設 `/data/attachments`，docker compose 掛 `attachments` volume）。
