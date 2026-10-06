# api/internal/db/

建立 PostgreSQL 連線。

## 關鍵檔案

- `db.go`：`Open(dsn string) (*gorm.DB, error)`，用 `gorm.io/driver/postgres`，DSN 可為 `postgres://...` 或 key=value 格式

## 慣例與約束

- 只負責開連線；schema 變更一律寫在 `api/migrations/`，不用 gorm `AutoMigrate`

## 與上層的關係

由 `cmd/server/main.go` 呼叫，取得的 `*gorm.DB` 再交給 `internal/server`。
