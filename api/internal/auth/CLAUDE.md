# api/internal/auth/

登入 session、驗證 middleware、本人帳號 API。

## 關鍵檔案

- `auth.go`
  - `Register(api, db)`：`POST /auth/login`（公開）；`POST /auth/logout`、`GET /me`、`PUT /me/password`（需登入）
  - `Middleware(db)`：讀 `Authorization: Bearer <token>`，查 `sessions`（未過期）→ 查 `users`（必須 active），把登入者用 `user.SetCurrent` 放進 context；任一不符回 401
  - `Authenticate(db, token)`：不走 HTTP 標頭時驗證 token（WebSocket 第一則訊息用），規則跟 `Middleware` 同一個 `authenticate`；token 無效回 `ErrInvalidToken`，資料庫出錯回其他錯誤（Middleware 對後者回 500，不當成 401）
  - `RequireAdmin`：非 admin 回 403，必須掛在 `Middleware` 之後
  - `RequireWriter`：檢視者（`viewer`）送 GET、HEAD 以外的請求回 403「檢視者只能查看」，必須掛在 `Middleware` 之後；登出與 `PUT /me/password` 掛在 `Register` 自己的群組，不受影響
  - `RevokeSessions(tx, userID)`：刪掉該帳號所有 session，交給 `user.Register` 在重設密碼、停用帳號時用
- `auth_test.go`：打真實路由（`server.NewRouter`，附件目錄用 `t.TempDir()`）+ 測試 DB `iini_test_auth`
- `viewer_test.go`（測試 DB `iini_test_auth_viewer`）：檢視者讀取 200；遍歷 `e.R.Routes()` 的每條非 GET 路由都要 403（白名單只有登入、登出、`PUT /me/password`），新加的寫入 API 沒擋到檢視者會在這裡失敗
- `export_test.go`：把 `checkPassword` 開放給外部測試替換（計算 bcrypt 呼叫次數）

## 慣例與約束

- token 是 32 bytes 隨機數的 hex（64 字元），DB 只存 SHA-256；有效期 `SessionTTL` = 7 天，不滑動延長
- 登入一律先跑一次 bcrypt 再判斷：帳號不存在或沒設密碼（Jira 匯入的停用帳號）就比對 `dummyHash`，最後才看 `active`；任何失敗都回 401「帳號或密碼錯誤」，回應時間不洩漏帳號狀態
- 停用帳號時刪掉該帳號全部 session（使用者 2026-10-06 決定：重新啟用後舊登入不會恢復，要重新登入）；middleware 也每次檢查 `active`
- 本人改密碼：舊密碼要對，新密碼過 `user.ValidatePassword`，成功後刪掉其他 session、保留目前這個
- 錯誤回應格式 `{"error": "<中文訊息>"}`

## 與上層的關係

由 `internal/server` 掛在 `/api` 下；依賴 `internal/user` 的模型與密碼函式（反向不依賴，避免循環 import）。
