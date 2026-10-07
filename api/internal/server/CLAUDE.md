# api/internal/server/

組裝 gin 路由。

## 關鍵檔案

- `server.go`：`NewRouter(db, cfg)` 用 `gin.Default()` 建 router 並掛路由（`Config.AttachmentsDir` 是附件存檔目錄）；`healthz` 用 2 秒 timeout ping DB，成功回 200 `{"status":"ok","db":"ok"}`，失敗回 503 `{"status":"error","db":"unavailable"}`
  - 即時同步：`realtime.NewHub()`；`GET /api/ws` 掛在最前面（token 驗證用 `auth.Authenticate`，`auth.ErrInvalidToken` 轉成 `realtime.ErrUnauthorized`，其他錯誤原樣傳給 hub 當伺服器出錯），`/api` 群組 `Use(hub.Middleware())`，之後掛的修改類路由成功時都會發通知
  - `/api`：`auth.Register` 掛登入與本人 API；`/api/users` 先掛 `auth.Middleware` + `auth.RequireAdmin` 再交給 `user.Register`（注入 `auth.RevokeSessions`）
  - 其他需登入的 API 掛在 `authed := api.Group("", auth.Middleware(db))`：`user.RegisterDirectory`（`/api/people`）、`issue.Register`（`/api/issues`）、`sprint.Register`（`/api/sprints`）、`comment.Register`（`/api/issues/:key/comments`、`/api/comments/:id`）、`attachment.Register`（`/api/issues/:key/attachments`、`/api/attachments/:id`）

## 慣例與約束

- `/healthz` 不需登入，錯誤原文只能 `log.Printf`，不可放進回應
- gin 目前是 debug 模式、未設 trusted proxies；用到 `c.ClientIP()` 前要先處理（code review S1 Minor）

## 與上層的關係

由 `cmd/server/main.go` 建立並啟動；前端 dev server 把 `/healthz`、`/api` 代理到這裡。
