# api/

Go 後端（gin + gorm + PostgreSQL），提供 IINI City 的 REST API。

## 關鍵檔案

- 環境變數：`DATABASE_URL`（必填）、`PORT`、`ATTACHMENTS_DIR`（附件存檔目錄，compose 掛 `attachments` volume）、`LLM_BASE_URL`／`LLM_API_KEY`／`LLM_MODEL`（S130 公會 AI 擬稿，見 `internal/guild/CLAUDE.md`；預設 OpenAI、`gpt-4o-mini`，沒金鑰就不啟用）
- `cmd/import-jira/`：從 Jira 匯入（可重複執行，Jira 為準，只讀 Jira）
- `cmd/admin/`：建立第一個 admin 的 CLI（密碼走 stdin）
- `cmd/server/main.go`：進入點。讀環境變數 `DATABASE_URL`（必填）、`PORT`（預設 8080）、`ATTACHMENTS_DIR`（預設 `/data/attachments`），連 DB、跑 migration、啟動 gin
- `internal/db/db.go`：`Open(dsn)` 建立 gorm 連線
- `internal/server/server.go`：`NewRouter(db, cfg)` 掛路由；`/healthz` 會 ping DB，連不上回 503 並固定回 `"db":"unavailable"`（錯誤原文只寫 log；此端點不需登入，不可回傳連線細節）
- `migrations/migrations.go`：gormigrate 清單 `all`；ID 格式 `YYYYMMDDHHMM_描述`，依時間順序往後加；`users.role` 的 CHECK 叫 `users_role_check`（`202610201000_add_viewer_role` 改過一次），加角色要 DROP 再 ADD；`202610201100_create_api_tokens` 建 `api_tokens`；`202610201400_add_user_deleted_at` 加 `users.deleted_at`（移除成員）；`202610301800_add_user_color` 加 `users.color`（S35，每個人的顏色）；`202611101200_create_city_gossip` 建八卦表、`202611111200_drop_city_gossip_author` 刪掉作者與時間欄位（八卦必須匿名）；`202611191200_create_city_notebook` 建住家筆記本留言表（S171，署名）；`202612021200_create_teams` 建 `teams` 並加 `users.team_id`（S225 團隊城市，刪團隊 SET NULL）；`202611121200_add_issue_deployment_created_at` 記部署環境加上的時間（舊紀錄 NULL）；`202611031500_create_label_colors` 建 `label_colors`（S59，標籤名稱→色票 id，同名標籤全站同色；標籤本身仍存 `issues.labels`，這張表不是標籤字典）；`202610281700_allow_subtask_story_points` 把點數的類型 CHECK 從 Postgres 自動命名的 `issues_check` 換成 `issues_story_points_type_check`（只擋大型工作）
- `Dockerfile`：`golang:1.26-alpine` 編譯、`alpine:3.21` 執行，時區 Asia/Taipei

## 慣例與約束

- migration 寫法跟團隊其他專案一樣用 gormigrate；清單為空時 gormigrate 會回 `ErrNoMigrationDefined`，所以 `Run` 遇到空清單直接跳過
- go.mod 宣告 `go 1.26.10`（2026-10-29 因 Go crypto/x509 的 eMudhra 憑證修補升級，1.25 已停止支援；修補在編譯期生效，升版後要重新 build 部署，部署要帶 `--pull`，見 `docs/deploy.md`「更新程式」）；本機 Go 1.22 靠 `GOTOOLCHAIN=auto` 自動下載工具鏈；官方 golang 映像是 `GOTOOLCHAIN=local`，映像版本低於 go.mod 會直接 build 失敗，所以 `api/Dockerfile` 與 `docs/deploy.md` 的 `golang:` 映像要跟著升
- 檢查：`go vet ./...`；測試：`go test ./...`（要先 `docker compose up -d postgres`；每個套件用 `testutil.NewDB` 拿獨立的測試資料庫）
- 加依賴後用 `GOTOOLCHAIN=go1.26.10 go mod tidy`：`go get` 抓最新版時可能把 go.mod 的 `go` 拉到比 Dockerfile 映像新的版本（1.25 時實際發生過，x/crypto v0.57 需要 1.26），映像就 build 不過

- S120：`internal/stats` 管理員統計 API（`/api/stats`，`RequireAdmin`），見該目錄 CLAUDE.md 與 `docs/api.md`。
- S148：`internal/review` 績效自評 API（`/api/reviews`，`RequireMemberSession`；S149 管理員評核 `/api/reviews/admin`，`RequireAdmin`），`202611161200_create_performance_reviews` 建 `performance_reviews`（每人每年一份，`UNIQUE (user_id, year)`）；S151 `202611171200_create_performance_review_attachments` 建績效附件表（檔案存 `ATTACHMENTS_DIR`）；S152 `202611171300_add_api_token_reviews` 加 `api_tokens.reviews`（績效評核 token，見 `internal/auth`），見該目錄 CLAUDE.md；S161 成員 `/me` 在面談完成後多回 `overall_comment`、`member_questions`（只讀 `prep`／`interview` 的這兩個鍵，沒有 migration）。
- 工單查詢 S51：`GET /api/issues?assignee=12,34,none` 以 OR 篩多個負責人與未指派，與其他篩選仍為 AND，單值相容；見 `internal/issue/CLAUDE.md` 與 `docs/api.md`。

## 與上層的關係

由根目錄 `docker-compose.yml` 的 `api` 服務 build 與啟動，等 `postgres` healthy 後才起；`restart: unless-stopped`。開發用 compose 的 5432、8080 只綁 127.0.0.1。

- 八卦 API 發文只需 body；資料庫不存作者與時間（`city_gossips` 只有 id、body），節流只在記憶體；姓名／帳號檢查與管理員刪除規則見 internal/gossip/CLAUDE.md。
- 住家筆記本（S171）`/api/city/notebook`：署名留言、最新 50 則、本人或管理員刪，見 internal/notebook/CLAUDE.md。
- 公會地下城（S190）`/api/city/brawl/records`：GET 前 10 名與自己、POST 一局成績（比原紀錄好才蓋），migration `202611261200_create_brawl_records`，見 internal/brawl/CLAUDE.md；同步走 `internal/realtime` 的地下城房間（只轉同房）。
- 大樓擺盪重蓋（S189）`/api/city/rebuilds`：GET 全部、PUT 一棟（Done、層數、錯開上限），migration `202611251200_create_city_rebuilds`，見 internal/rebuild/CLAUDE.md。

- S130：`internal/guild` 公會布告欄 AI 擬稿（`POST /api/city/guild/draft`，LLM 代理、不寫入），`server.Config.LLM` 由 `cmd/server` 照環境變數給。

- S195：migration `202611261800_add_user_age_gate` 加 `users.age_gate`（CHECK adult／minor），`PUT /api/me/age-gate`，見 internal/auth、internal/user 的 CLAUDE.md。
- S197：migration `202611261900_add_user_titan_slayer` 加 `users.titan_slayer`（預設 false），`POST /api/me/titan-slain`、`PUT /api/me/avatar` 收 `scout`，見 internal/auth、internal/user 的 CLAUDE.md。

- S239：`internal/labprogress` 實驗室學習紀錄（`/api/lab/progress`、管理員 `/api/lab/progress/all`，API token 不能用），migration `202612081300_create_lab_progress` 建 `lab_progress`（每人每課一列），見該目錄 CLAUDE.md。
- S240：`internal/mention` 工單標記（`/api/me/mentions`、`/api/me/mentions/read`，檢視者可用、唯讀 token 只能讀），migration `202612081500_create_mentions` 建 `mentions`，見該目錄 CLAUDE.md。

- S250 城市獎勵使用登入工作階段，施放神羅天征解鎖曉之披風。與砍倒巨人相同，施放由玩家端判定。

- S250 魔法城 element 事件由 internal/realtime 處理。只比對同城不同連線，離房與斷線取消對波，不落資料庫。
