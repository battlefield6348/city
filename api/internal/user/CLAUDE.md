# api/internal/user/

帳號模型、密碼雜湊、admin 管理帳號的 API。

## 關鍵檔案

- `user.go`：`User`（`PasswordHash` 標 `json:"-"`，永不輸出）、`Role`（`admin` / `member`）、`HashPassword` / `CheckPassword`（bcrypt；`hash == nil` 一律不通過）、`SetCurrent` / `Current`（登入者存在 gin context）
- `handlers.go`：`Register(g, db, revoke)` 掛 `GET ""`、`POST ""`、`PATCH "/:id"`

## 慣例與約束

- 帳號存小寫，格式 `^[a-z0-9._-]{2,32}$`；密碼至少 `MinPasswordLength`（8）字元
- 帳號重複回 409（判斷 PostgreSQL 錯誤碼 23505）
- PATCH 只改有給的欄位；重設密碼時在同一個 transaction 呼叫 `revoke` 讓該帳號全部登入失效
- admin 不能把自己降成 member 或停用自己（回 400），避免系統沒有任何 admin
- 不 import `internal/auth`；session 失效邏輯由呼叫端用 `RevokeFunc` 注入
- 建立 `User` 時 `Active` 要明確給值：欄位沒有 gorm `default` tag，零值 false 會照實寫進 DB

## 與上層的關係

由 `internal/server` 掛在 `/api/users`，前面先掛 `auth.Middleware` 與 `auth.RequireAdmin`。
