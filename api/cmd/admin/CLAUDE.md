# api/cmd/admin/

建立管理員帳號的 CLI，用來建第一個 admin。

## 關鍵檔案

- `main.go`：`echo -n '<密碼>' | DATABASE_URL=... go run ./cmd/admin -username <帳號> -name <顯示名稱>`；帳號過 `user.NormalizeUsername`（去空白、轉小寫、檢查格式）、密碼過 `user.ValidatePassword`，接著跑 migration，建立 role=admin、active=true 的帳號

## 慣例與約束

- 密碼只從 stdin 讀，不可改成 flag（會留在 shell 歷史與 process 列表）
- 帳號已存在時直接失敗（不覆寫）

## 與上層的關係

與 `cmd/server` 共用 `internal/db`、`internal/user`、`api/migrations`；本機開發 DB 的 DSN 是 `postgres://iini:iini@localhost:5432/iini?sslmode=disable`。
