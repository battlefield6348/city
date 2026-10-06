# api/internal/testutil/

連真實 PostgreSQL 的測試輔助，只給 `_test.go` 用。

## 關鍵檔案

- `testutil.go`：`NewDB(t, name)` 建立（若不存在）資料庫 `iini_test_<name>`、跑 migration、TRUNCATE 所有表（`migrations` 表除外），並在測試結束時關閉連線
- `http.go`：`NewEnv(t, name)` 回傳 `Env{DB, R}`（R 是 `server.NewRouter`，附件目錄用 `t.TempDir()`）；`Env.SeedUser`、`Env.Do`（送 JSON）、`Env.Login`（回 token）、`Decode`

## 慣例與約束

- 每個測試套件傳不同的 `name`（例如 `auth`），`go test ./...` 平行跑套件時才不會互相清資料
- 連線取 `TEST_DATABASE_URL`，預設 `postgres://iini:iini@localhost:5432/iini?sslmode=disable`；跑測試前要先 `docker compose up -d postgres`
- 同一套件內的測試函式依序執行，每個測試開頭呼叫 `NewDB` 就會拿到乾淨的表

## 與上層的關係

依賴 `internal/db`、`api/migrations`、`internal/server`、`internal/user`；只給 `_test.go` 用，正式程式碼不可 import（否則 server → testutil 會循環）。auth、user 的測試是在 `http.go` 之前寫的，各自有一份同樣的輔助函式，新測試用 `Env`
