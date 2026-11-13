# api/cmd/server/

API 伺服器的進入點（`main.go`）。

## 關鍵檔案

- `main.go`：讀 `DATABASE_URL`（必填，缺了直接 `log.Fatal`）、`PORT`（預設 8080）、`ATTACHMENTS_DIR`（預設 `/data/attachments`，啟動時 `MkdirAll`）→ `db.Open` → `migrations.Run` → `server.NewRouter(conn, server.Config{...}).Run`

## 慣例與約束

- 只做組裝與啟動，不放業務邏輯；路由一律加在 `internal/server`
- 啟動失敗（連不上 DB、migration 失敗）就讓程序結束，靠 compose 的 `restart: unless-stopped` 重起

## 與上層的關係

`api/Dockerfile` 編譯的就是這個套件（`go build ./cmd/server`）。
- S130：讀 `LLM_BASE_URL`／`LLM_API_KEY`／`LLM_MODEL` 組 `guild.LLM` 放進 `server.Config.LLM`（`llmConfig`；預設 OpenAI、`gpt-4o-mini`）。
