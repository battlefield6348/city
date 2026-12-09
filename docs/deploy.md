# IINI City 部署手冊

IINI City 部署在公司內網給團隊共用的設定、步驟與日常操作。

> 狀態：2026-10-07 照這份文件在 `192.168.50.155` 部署完成並匯入 Jira；每日備份 2026-10-08 02:30 起自動產生（實測一天一組約 30MB：資料庫約 270KB、附件約 29MB）。

## 目前的正式環境

| 項目 | 值 |
|---|---|
| 網址 | http://192.168.50.155:8090 （先用 http，有網域再補 https） |
| 主機 | `192.168.50.155`，程式在 `/srv/iini-city/app`（git clone） |
| 資料庫 | 測試站 PostgreSQL `192.168.50.149`，資料庫 `iini`（owner `pd`），API 用帳號 `dev` 連 |
| 附件 | `/srv/iini-city/attachments` |
| 備份 | `/srv/iini-city/backups`，每天 02:30，保留 30 天 |

## 架構

```
瀏覽器 ──http──> web（nginx，:8090）──┬─ /         → 前端靜態檔
                                     ├─ /api/*    → api（Go，容器內 8080，不對外）
                                     └─ /api/ws   → api（WebSocket，即時同步）
                                                       │
                                        ┌──────────────┴──────────────┐
                                PostgreSQL（192.168.50.149）   /srv/iini-city/attachments
                                        ▲                              ▲
                                        └──── backup（每日 pg_dump + 打包附件）
```

- **API 只能開一個程序。** 即時同步的連線清單存在記憶體裡，開兩個會收不到彼此的通知。
- **附件不在資料庫裡**，存在附件目錄。備份兩個都要備。
- 資料表在 API 啟動時自動建立或升級（migration），不必手動跑 SQL。

設定檔在 repo 的 `deploy/`：`docker-compose.yml`、`nginx.conf`、`web.Dockerfile`、`backup.sh`、`.env.example`。前端的 build context 是 repo 根目錄（網站上的 API 說明頁會在 build 時讀 `docs/api.md`），根目錄的 `.dockerignore` 限制只送 `web/`、`docs/api.md` 與 `deploy/assets/`（電視小屋的影片、GIF、圖片，build 時複製到網站的 `/tv-media/`；少了它部署後電視全黑），主機上要是完整的 repo。換了 `deploy/assets` 裡的檔案要 `docker compose up -d --build web` 才會進網站。

## 設定（`deploy/.env`）

從 `deploy/.env.example` 複製。這個檔有資料庫密碼，不進版控。

| 設定 | 用途 | 目前的值 |
|---|---|---|
| `DATABASE_URL` | API 與備份連的資料庫。密碼有 `@ : / ? # % $` 要先 URL 編碼（例如 `$` 寫成 `%24`）；**不要加引號**（`docker run --env-file` 會把引號當成值）。`$` 特別要注意：compose 會把它當成變數展開，api 拿到截斷的密碼一直重啟，`docker run` 跑的管理員與匯入卻正常，很難查 | `postgres://dev:<密碼>@192.168.50.149:5432/iini?sslmode=disable` |
| `IINI_DATA` | 附件與備份的上層目錄（`$IINI_DATA/attachments`、`$IINI_DATA/backups`） | `/srv/iini-city` |
| `HTTP_PORT` | 對外的 port。主機有防火牆的話要放行 | `8090` |
| `BACKUP_KEEP_DAYS` | 備份保留天數 | `30` |
| `BACKUP_CRON` | 備份時間（cron 格式，時區 Asia/Taipei） | `30 2 * * *` |
| `VITE_PLAY_MODE` | 遊玩模式：`on` 才開走進城市、開車、武器、商店、手機、聊天、多人在線、郊區聖地；不寫或其他值是關，城市只能俯瞰看單（房子、城裡道路、樹照常；沒有車、高架、機場、郊區）。**build 時寫進前端**，改了要 `docker compose -f deploy/docker-compose.yml up -d --build web`，只 restart 不會變 | 照需要 |
| `LLM_BASE_URL`、`LLM_API_KEY`、`LLM_MODEL` | 市政大樓冒險者公會布告欄的 AI 擬稿（S130，OpenAI 相容 API；預設 `https://api.openai.com/v1`、`gpt-4o-mini`）。`LLM_API_KEY`、`LLM_BASE_URL` 都不設就不啟用，布告欄改用規則解析；只設金鑰是 OpenAI，內網的 Ollama 只設 `LLM_BASE_URL=http://<主機 IP>:11434/v1`（API 在容器裡，不能寫 localhost）；金鑰只在 API 容器，不會送到瀏覽器。改了要 `docker compose -f deploy/docker-compose.yml up -d api`（再 `restart web`，見下方 nginx 的注意事項） | 照需要 |
| `PG_CLIENT_VERSION` | 備份用的 `pg_dump` 版本，**不能比資料庫伺服器舊** | 照 149 的主版本號填 |

匯入 Jira 另外需要 `JIRA_URL`、`JIRA_USERNAME`、`JIRA_API_TOKEN`，放在主機上的 `/root/jira.env`（`chmod 600`，不要放進 repo）。

## 第一次部署

### 1. 資料庫

資料庫 `iini` 要事先建好，不要跟其他系統共用：這套系統的表叫 `users`、`issues`、`sessions`、`migrations`，很容易撞名。

**API 用的帳號不是資料庫 owner 時，要先授權**，不然 API 啟動時建表會失敗（`permission denied for schema public`），然後一直重啟。PostgreSQL 15 起 `public` schema 預設不給 CREATE。用 owner（`pd`）或 DBA 在 `iini` 裡跑：

```sql
GRANT USAGE, CREATE ON SCHEMA public TO dev;
```

### 2. 主機

- 裝 docker 與 docker compose，主機要能從 Docker Hub 拉映像（golang、alpine、node、nginx、postgres）。
  公司網路的 Fortinet 會檢查加密連線，沒裝公司憑證的機器（例如開發用的 WSL）會在下載映像時出現 `x509: certificate signed by unknown authority`。155 拉得到映像，代表沒有這個問題
- 建目錄並取得程式：

  ```bash
  sudo mkdir -p /srv/iini-city && cd /srv/iini-city
  git clone git@github.com:abao99/iini-city.git app
  cp app/deploy/.env.example app/deploy/.env    # 填值，見上一節
  ```

### 3. 啟動

```bash
cd /srv/iini-city/app/deploy
docker compose up -d --build api web
curl localhost:8090/healthz      # {"db":"ok","status":"ok"}
```

compose 會讀同目錄的 `deploy/.env`。`attachments` 目錄不存在時 docker 會自己建。

> 目前只起 `api`、`web`。之後指令都要帶服務名稱；只打 `docker compose up -d` 會連 `backup` 一起起來。

nginx log 裡的 `can not modify /etc/nginx/conf.d/default.conf (read-only file system?)` 不用理：設定檔是唯讀掛進去的，只是沒自動加 IPv6 監聽。

### 4. 建第一個管理員

主機上不用裝 Go，用 `golang` 映像跑。在 `/srv/iini-city/app/api` 底下：

```bash
read -rs P && printf '%s' "$P" | docker run --rm -i --env-file ../deploy/.env -v "$PWD":/src -v iini-gomod:/go/pkg/mod -w /src golang:1.26-alpine go run ./cmd/admin -username jason.lin -name jason.lin; unset P
```

執行後輸入密碼（不顯示）按 Enter，密碼不會留在指令紀錄裡。`iini-gomod` volume 存 Go 套件，第二次跑就不用重抓。

**要在匯入 Jira 之前做。** 匯入用「Jira 顯示名稱轉小寫」對應帳號：先建好的同名帳號會接上、保留密碼與角色；先匯入的話它會變成停用、沒密碼的帳號。

### 5. 從 Jira 匯入

見下一節「從 Jira 同步」。第一次匯入的實際結果（2026-10-07）：成員 9（新增 8、接上 `jason.lin`）、Sprint 15、單 841、關聯 149、留言 152、附件 107。

### 6. 啟用成員與驗收

- 管理員到「成員管理」逐一啟用 Jira 匯入的成員並設初始密碼，成員登入後從頁首選單自己改密碼
- 從另一台電腦開網址登入，看得到城市、看板、Backlog、工單清單，附件打得開
- 開兩個分頁，一邊改單的狀態，另一邊的看板與城市 2 秒內更新（即時同步有通，代表 nginx 的 WebSocket 設定正確）

## 從 Jira 同步（過渡期）

第一次匯入與之後的同步都是同一個指令，每次都**先試跑、看報告、再正式匯入**。在 `/srv/iini-city/app/api` 底下：

```bash
# 試跑：跑完整流程但不寫入
docker run --rm --env-file ../deploy/.env --env-file /root/jira.env -e ATTACHMENTS_DIR=/data/attachments -v /srv/iini-city/attachments:/data/attachments -v "$PWD":/src -v iini-gomod:/go/pkg/mod -w /src golang:1.26-alpine go run ./cmd/import-jira -dry-run

# 正式匯入：同一行拿掉 -dry-run
```

附件直接寫進 API 用的附件目錄，不用另外搬。試跑報告要確認：

- **「撞號」是空的**（沒有這一行就是空的）。有的話匯入會整批中止、不寫任何資料，處理方式見下面
- **「同名接上的成員」都是同一個人**。Jira 使用者可以自己改顯示名稱
- 數量跟上次差不多（只會因為 Jira 有新資料而變多）

同步的規則（設計時的決定）：

- **以 Jira 為準**：新工具裡改過的 Jira 單會被 Jira 的內容蓋掉（點數例外：Jira 沒填、或超出 0～999 時保留新工具裡填的，超出的會列在警告；所以在 Jira 清掉點數不會清掉新工具裡的）；新工具裡刪掉的 Jira 單會回來；Jira 上已刪除的只列在報告，不會刪本地資料。所以過渡期大家照常在 Jira 改單
- **已對上 Jira 的成員不會被改**：啟用狀態、密碼、角色都保留
- **過渡期不要在新工具裡開新單**：新單會佔掉單號，Jira 之後開到同一號就會撞號

### 撞號的處理

撞號 = Jira 的某個單號在本地已經被別的單佔走，通常是新工具自己開的單（包括已軟刪除的）。報告會列成 `IINI-842`、`IINI-843（已刪除）`，把數字填進下面的 `IN (...)`。

把那些單改成不會撞的號碼（加 100000）。父子、關聯、留言、附件都是用內部 id 連，改號不會斷；軟刪除的單也會一起改到：

```sql
-- jira_id IS NULL 確保只動新工具自己開的單
UPDATE issues SET number = number + 100000 WHERE jira_id IS NULL AND number IN (842, 843);
```

改完再跑一次試跑確認撞號是空的，再正式匯入。

- **改號之後，新工具新開的單會從 100000 以上編號**：正式匯入完會把單號計數器設成目前最大的單號（例如 100843），之後新單是 IINI-100844、100845…。這樣也就不會再跟 Jira 撞號
- 上面的 SQL 改了號碼還是撞號的話，代表佔著那個號碼的是一張對到「另一張 Jira 單」的單（Jira 上搬過專案或改過號），不要用 SQL 硬改，先停下來查

## 更新程式

```bash
cd /srv/iini-city/app && git pull
cd deploy && docker compose build --pull api web && docker compose up -d api web && docker compose restart web
```

`--pull` 不能省：沒有它會沿用主機快取的舊 `golang`、`alpine`、`node`、`nginx` 映像，Go 或系統憑證的安全修補就不會進到新建的映像裡，而且不會有任何錯誤訊息。上面兩段用 `docker run golang:1.26-alpine` 的指令也一樣，Go 升版後先 `docker pull golang:1.26-alpine`。

最後的 `restart web` 不能省：api 容器重建後可能換了 IP，nginx 只在啟動時查一次 `api` 的位址，不重啟會一直連舊的、整個 `/api` 回 502。只改了 `deploy/nginx.conf` 的話，`docker compose restart web` 就好。

## 備份與還原

### 啟動備份

先把 `deploy/.env` 的 `PG_CLIENT_VERSION` 改成 149 的 PostgreSQL 主版本號（版本可以在 149 上用 `SELECT version();` 查）。然後：

```bash
cd /srv/iini-city/app/deploy
docker compose up -d backup
docker compose exec backup date               # 要看到 CST（台北時間）；看到 UTC 代表時區沒生效，備份會在台北 10:30 才跑
docker compose exec backup sh /backup.sh      # 立刻手動跑一次確認可用
ls -l /srv/iini-city/backups
docker compose logs backup                    # 之後每天的結果也在這裡
```

每次產生兩個檔：`db-<時間>.dump`（`pg_dump -Fc --no-owner`）與 `attachments-<時間>.tar.gz`，超過 `BACKUP_KEEP_DAYS` 天的自動刪掉。失敗時只會出現在 `docker compose logs backup`，沒有其他通知，偶爾看一下備份目錄最新檔案的日期。備份只放在同一台主機上，主機壞了會一起不見；需要的話再定期複製到別台。

### 還原

```bash
# 資料庫：還原到一個空的資料庫（先建好、授權同第一次部署的第 1 步）
# 映像版本用 .env 的 PG_CLIENT_VERSION（不能比產生備份的 pg_dump 舊）；密碼用 read 輸入，不留在指令紀錄
read -rs PGPASSWORD && export PGPASSWORD && docker run --rm -e PGPASSWORD -v /srv/iini-city/backups:/b:ro postgres:<PG_CLIENT_VERSION>-alpine pg_restore --no-owner -d 'postgres://dev@192.168.50.149:5432/<空的資料庫>?sslmode=disable' /b/db-<時間>.dump; unset PGPASSWORD
# 附件：解到附件目錄的上一層
tar -xzf /srv/iini-city/backups/attachments-<時間>.tar.gz -C /srv/iini-city
```

還原後把 `DATABASE_URL` 指到新的資料庫，再 `docker compose up -d api backup && docker compose restart web`。`backup` 也要一起重建，不然它會繼續備份舊的資料庫而且不報錯（還沒啟用備份時只寫 `api`）。

## GitHub Pages 靜態展示版

`.github/workflows/pages.yml` 在 push 到 main 時把前端以 `VITE_STATIC=on VITE_PLAY_MODE=on VITE_BASE=/<repo>/` 建置並發布到 GitHub Pages（repo 的 Settings → Pages → Source 要選 GitHub Actions）。沒有後端與資料庫：API 改由 `web/src/api/demo.ts` 在瀏覽器回假資料，工單（城市建築）每次開頁面隨機生成，改動只在記憶體；城市右上角「城市風格」切換一般／AI（賽博龐克）／巨人城／魔法學院城（網址 `?team=0/2/3/4`，不靠資料庫，所有工單都跟著到選的那座城）；多人、留言、上傳等要後端的功能不能用。`dist/404.html` 複製 `index.html`，直接開深層網址才不會 404。本機試：`cd web && VITE_STATIC=on VITE_PLAY_MODE=on npm run dev`。

## 之後要補的

- https：有網域之後，在 nginx 加憑證（或放在既有的負載平衡器後面）
- 登入失敗次數限制：要用到來源 IP，得先把 API 的 trusted proxies 改成信任 nginx（見 `api/internal/server/CLAUDE.md`）
- 清理過期的登入紀錄（session 有效期 7 天，過期的不會自動刪）

## 部署追蹤功能的資料表更新（S112）

API 啟動會自動套用 `202611091200_create_deployment_tracking`，建立 `deployment_environments` 與 `issue_deployments`，再套用 `202611091300_add_deployment_not_required`，新增預設 false 的 `issues.deployment_not_required`。此次更新先更新 API，確認服務正常後再更新前端。migration 失敗時 API 不會啟動；正常升級不需要手動執行 SQL。追蹤頁選擇環境只是記錄，不會執行服務部署或 migration。
