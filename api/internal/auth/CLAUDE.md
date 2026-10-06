# api/internal/auth/

登入 session、驗證 middleware、本人帳號 API。

## 關鍵檔案

- `auth.go`
  - `Register(api, db)`：`POST /auth/login`（公開）；`POST /auth/logout`、`GET /me`、`PUT /me/password`（需登入）
  - `Middleware(db)`：讀 `Authorization: Bearer <token>`，查 `sessions`（未過期）→ 查 `users`（必須 active），把登入者用 `user.SetCurrent` 放進 context；任一不符回 401
  - `RequireAdmin`：非 admin 回 403，必須掛在 `Middleware` 之後
  - `RevokeSessions(tx, userID)`：刪掉該帳號所有 session，交給 `user.Register` 在重設密碼時用
- `auth_test.go`：打真實路由（`server.NewRouter`）+ 測試 DB `iini_test_auth`

## 慣例與約束

- token 是 32 bytes 隨機數的 hex（64 字元），DB 只存 SHA-256；有效期 `SessionTTL` = 7 天，不滑動延長
- 帳號不存在時也跑一次 bcrypt（`dummyHash`），密碼錯與帳號不存在一律回 401「帳號或密碼錯誤」
- 停用帳號不刪 session，靠 middleware 每次檢查 `active` 擋下
- 本人改密碼：舊密碼要對，成功後刪掉其他 session、保留目前這個
- 錯誤回應格式 `{"error": "<中文訊息>"}`

## 與上層的關係

由 `internal/server` 掛在 `/api` 下；依賴 `internal/user` 的模型與密碼函式（反向不依賴，避免循環 import）。
