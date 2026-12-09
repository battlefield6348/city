# api/internal/server/

組裝 gin 路由。

## 關鍵檔案

- `server.go`：`NewRouter(db, cfg)` 用 `gin.Default()` 建 router 並掛路由（`Config.AttachmentsDir` 是附件存檔目錄）；`healthz` 用 2 秒 timeout ping DB，成功回 200 `{"status":"ok","db":"ok"}`，失敗回 503 `{"status":"error","db":"unavailable"}`
  - 即時同步：`realtime.NewHub()`；`GET /api/ws` 掛在最前面（token 驗證用 `auth.Authenticate`、回傳帳號 id 給 hub 標記城市狀態是誰送的，`auth.ErrInvalidToken` 轉成 `realtime.ErrUnauthorized`，其他錯誤原樣傳給 hub 當伺服器出錯），`/api` 群組 `Use(hub.Middleware())`，之後掛的修改類路由成功時都會發通知
  - `/api`：`auth.Register` 掛登入與本人 API；`/api/users` 先掛 `auth.Middleware` + `auth.RequireAdmin` 再交給 `user.Register`（注入 `auth.RevokeSessions`）
  - `/api/reviews`（S148 績效）掛 `auth.Middleware` + `auth.RequireMemberSession`，不在 `authed` 群組（檢視者連讀都不行、API token 一律擋）；`/api/reviews/admin`（S149 評核）掛 `auth.Middleware` + `auth.RequireReviewAdmin`（S152：網頁管理員或績效評核 token；S149 時是 `RequireAdmin`）再交給 `review.RegisterAdmin`；兩個都多傳 `cfg.AttachmentsDir`（S151 績效附件跟工單附件同目錄）
  - 其他需登入的 API 掛在 `authed := api.Group("", auth.Middleware(db), auth.RequireWriter)`（檢視者在這群組裡只能讀；之後新加的寫入 API 掛這裡就自動擋）：`user.RegisterDirectory`（`/api/people`）、`issue.Register`（`/api/issues`）、`sprint.Register`（`/api/sprints`；跟 `issue.Register` 一樣傳入 `auth.RequireAdmin`，建立／開始／結束 Sprint 用）、`label.Register`（`/api/labels`，S59 標籤顏色與改名）、`comment.Register`（`/api/issues/:key/comments`、`/api/comments/:id`）、`attachment.Register`（`/api/issues/:key/attachments`、`/api/attachments/:id`）

## 慣例與約束

- `/healthz` 不需登入，錯誤原文只能 `log.Printf`，不可放進回應
- debug / release 由環境變數 `GIN_MODE` 決定（gin 自己讀；正式環境 `deploy/docker-compose.yml` 設 `release`）
- `SetTrustedProxies(nil)`：不信任任何代理，`c.ClientIP()` 拿到的是直接連進來的位址（正式環境就是 nginx 容器）；目前沒有程式用 `ClientIP`，之後要用（例如登入次數限制）要改成信任 nginx 並讀 `X-Real-IP`

## 與上層的關係

由 `cmd/server/main.go` 建立並啟動；前端 dev server 把 `/healthz`、`/api` 代理到這裡。
- S130：`Config.LLM`（`guild.LLM`）給 `guild.Register(authed, cfg.LLM)`，公會 AI 擬稿 `POST /api/city/guild/draft`。
- S225：`user.RegisterTeams(authed, db)`（`GET /api/teams`）；`/api/teams` 的新增、改名、刪除另外掛 `auth.Middleware` + `auth.RequireAdmin` 給 `user.RegisterTeamAdmin`。

- S239：`labprogress.Register` 掛在 `api.Group("", auth.Middleware(db), auth.SessionOnly)`（檢視者也能記自己的、API token 不能用），`/all` 帶 `auth.RequireAdmin`。

- S240：`mention.Register` 掛在 `auth.Middleware` + `auth.RequireWritableToken` 的群組（不掛 `RequireWriter`：檢視者也要能標已讀）。
