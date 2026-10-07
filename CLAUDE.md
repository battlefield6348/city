# IINI City

把 Jira 專案 IINI（深耕計畫）搬進自建的 3D 城市風專案管理工具，部署在公司內部給團隊共用。設計與決策見 `docs/designs/2026-10-06-iini-city-design.md`。

進度以 docs/designs/2026-10-06-iini-city-design.md 的「進度表」為準：開工先讀表，照表下方的規則做。

## 技術棧

- 後端 `api/`：Go + gin，PostgreSQL 18
- 前端 `web/`：Vue 3 + Vite + TypeScript + naive-ui + pinia；3D 預計用 Three.js（S7 才加入，目前尚未安裝）
- Jira 連線設定在 `~/.config/jira.env`（`JIRA_URL`、`JIRA_USERNAME`、`JIRA_API_TOKEN`），不可複製進 repo

## 開發

- 起 DB + API：`docker compose up -d --build`，檢查 `curl localhost:8080/healthz`
- API 在容器裡、不會熱重載：改了後端一定要 `docker compose up -d --build api` 才生效（S8 曾因此打到舊版、`/api/ws` 回 404）
- API 連哪個庫由 `IINI_DB` 決定（預設 `iini`，是測試用的少量資料）；要用 Jira 匯入的真實資料就在根目錄 `.env`（已 gitignore）寫 `IINI_DB=iini_jira`。兩個庫共用 compose 的 `attachments` volume；匯入到 `iini_jira` 時 `ATTACHMENTS_DIR` 要指到這個 volume（或匯入後用 `docker compose cp <目錄>/. api:/data/attachments/` 複製進去）
- 前端：`cd web && npm install && npm run dev`，開 http://localhost:5173
- 匯入 Jira：`cd api && set -a && source ~/.config/jira.env && set +a && DATABASE_URL=... ATTACHMENTS_DIR=... go run ./cmd/import-jira -dry-run`（先試跑看報告，拿掉 `-dry-run` 才寫入）；開發 DB `iini` 有自己開的測試單，會被判定撞號，匯入的資料在另一個庫 `iini_jira`
- 截圖存 `.screenshots/`（已 gitignore）。本機沒有系統版 Chrome，playwright MCP 不能用；Chromium 裝在 `~/.cache/ms-playwright`（`npx playwright install chromium`）。WSL 沒有中文字型，截圖中文會變方塊，已把 Windows 的微軟正黑體 symlink 到 `~/.local/share/fonts`
