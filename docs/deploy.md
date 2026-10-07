# IINI City 部署手冊

把 IINI City 部署到公司內網給團隊共用的步驟、設定位置與要先決定的事。

> 狀態：S9（部署）開工前的規劃版，整理於 2026-10-07。標 **［等 S9-1］** 的步驟要等正式環境的 compose、nginx 設定做出來（`deploy/` 目錄目前還不存在）；其餘用 repo 裡已有的程式就能做。S9-1 完成後會更新這份文件。

## 架構

```
瀏覽器 ──http(s)──> nginx ──┬─ /            → web/dist（前端靜態檔）
                            ├─ /api/*       → API（Go，port 8080）
                            └─ /api/ws      → API（WebSocket）
                                                 │
                                    ┌────────────┴────────────┐
                               PostgreSQL               附件目錄（硬碟）
```

- **API 只能開一個程序。** 即時同步的連線清單存在記憶體裡，開兩台會收不到彼此的通知。
- **附件不在資料庫裡**，存在 `ATTACHMENTS_DIR` 指的目錄。備份要連這個目錄一起備。
- 資料表在 API 啟動時自動建立或升級（migration），不必手動跑 SQL。

## 設定一覽

所有設定都是環境變數，沒有另外的設定檔。開發環境目前寫在根目錄 `docker-compose.yml` 的 `api.environment`。

| 設定 | 誰讀 | 用途 | 預設 |
|---|---|---|---|
| `DATABASE_URL` | API、`cmd/admin`、`cmd/import-jira` | 連哪個資料庫；三支程式要設成同一個 | 必填 |
| `ATTACHMENTS_DIR` | API、`cmd/import-jira` | 附件存檔目錄；兩者要指同一個 | `/data/attachments` |
| `PORT` | API | API 聽的 port | `8080` |
| `JIRA_URL`、`JIRA_USERNAME`、`JIRA_API_TOKEN` | `cmd/import-jira` | 只有從 Jira 匯入時需要；API 本身不讀。不要寫進 repo | — |
| `IINI_DB` | 開發用 compose | 開發時切換資料庫名稱（根目錄 `.env`），正式環境不用 | `iini` |
| `VITE_API_ORIGIN` | 前端 dev server | 只在開發時用；正式環境前端一律打相對路徑 `/api`，由 nginx 轉發 | `http://localhost:8080` |

## 改用測試站資料庫

可以不在部署主機上另起 PostgreSQL，直接用測試站現有的那台，在上面開一個專用的資料庫。

### 1. 建資料庫與帳號

```sql
CREATE USER iini WITH PASSWORD '<強密碼>';
CREATE DATABASE iini OWNER iini;
```

**不要跟其他系統共用同一個資料庫。** 這套系統的資料表叫 `users`、`issues`、`sessions`、`migrations`，名稱很常見，很容易跟別的系統撞名。帳號要擁有這個資料庫（上面的 `OWNER`），API 啟動時才建得了表。

### 2. 把 DATABASE_URL 指過去

```
DATABASE_URL=postgres://iini:<密碼>@<測試站主機>:5432/iini?sslmode=disable
```

那台資料庫要求加密連線時，把 `sslmode=disable` 改成 `require`。

### 3. 建第一個管理員

密碼從 stdin 讀，不會留在指令紀錄裡。這支程式會先跑 migration，所以空的資料庫也能直接用。

```bash
cd api
echo -n '<強密碼>' | DATABASE_URL='postgres://...' go run ./cmd/admin -username <帳號> -name <顯示名稱>
```

### 4. 從 Jira 匯入

先試跑看報告，確認沒問題再拿掉 `-dry-run` 正式匯入。`ATTACHMENTS_DIR` 必須是 API 用的同一個目錄。

```bash
cd api
set -a; source ~/.config/jira.env; set +a
DATABASE_URL='postgres://...' ATTACHMENTS_DIR=<附件目錄> go run ./cmd/import-jira -dry-run
```

試跑報告要確認兩件事：

- **「撞號」是空的。** 有的話代表資料庫裡已經有新工具自己開的單佔了 Jira 的單號，匯入會整批中止，不寫任何資料。
- **「同名接上的成員」都是同一個人。** 匯入會用 Jira 顯示名稱對應帳號，Jira 使用者可以自己改顯示名稱。

> 版本：開發與測試都在 PostgreSQL 18 上跑。測試站若是較舊的版本，還沒驗證過，部署前先確認版本號。

## 部署步驟

1. **準備主機**：一台 Linux，裝 docker 與 docker compose。對內網開 80；用 https 再開 443。
2. **把程式放上去**：在主機上 `git clone` 這個 repo，或從 CI 拉 image。
3. **填正式環境設定 ［等 S9-1］**：在 `deploy/.env` 填 `DATABASE_URL`、附件目錄等。這個檔不進版控。
4. **啟動 ［等 S9-1］**：

   ```bash
   docker compose -f deploy/docker-compose.yml up -d --build
   ```

   會起 API 與 nginx。資料庫用測試站那台時，不起資料庫容器。
5. **建第一個管理員**：照上一節第 3 步。
6. **從 Jira 匯入**：照上一節第 4 步，先試跑再正式匯入。實測 IINI 匯入結果：841 張單、15 個 Sprint、151 則留言、100 個附件（約 32.7MB），首次匯入約 1 分半。
7. **啟用成員**：Jira 匯入的成員都是停用、沒有密碼的帳號。管理員到「成員管理」逐一啟用並設初始密碼，成員登入後從頁首選單自己改密碼。
8. **驗收**：
   - 從另一台電腦開網址登入，看得到城市、看板、Backlog、單清單
   - 開兩個分頁，一邊改單的狀態，另一邊的看板與城市 2 秒內更新（即時同步有通，代表 nginx 的 WebSocket 設定正確）
   - 隔天確認有產生備份檔
9. **過渡期與切換**：過渡期大家照常在 Jira 開單，新工具定期重新匯入（以 Jira 為準，新工具裡的修改會被覆寫）。確定好用之後切換，Jira 改唯讀。

## S9-1 會補上的東西

| 項目 | 內容 |
|---|---|
| `deploy/docker-compose.yml` | 正式環境的 API、nginx、附件 volume；資料庫容器可選 |
| `deploy/nginx.conf` | 提供前端靜態檔、轉發 `/api`；`/api/ws` 另外設 WebSocket（見下方） |
| 前端 Dockerfile | build 出 `web/dist` 交給 nginx |
| 每日備份 | `pg_dump` 加上附件目錄一起打包，保留天數待決定 |
| 上線前的加固 | API 改 release 模式、設定受信任的代理、登入失敗次數限制、清除過期的登入紀錄 |

nginx 給即時同步的設定（S8 code review 留下的備註）：

```nginx
map $http_upgrade $connection_upgrade { default upgrade; '' close; }

location /api/ws {
  proxy_pass http://api:8080;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection $connection_upgrade;
  proxy_set_header Host $host;
  proxy_read_timeout 120s;   # 伺服器每 30 秒 ping 一次，nginx 預設 60s 太緊
}
```

## 待決定

這四件事決定好，S9-1 才能開始：

- [ ] **部署在哪台主機**：主機名稱或 IP；能不能用 ssh 上去操作
- [ ] **資料庫用哪一台**：測試站現有的 PostgreSQL，或在部署主機上新起一個；用測試站的話確認版本
- [ ] **http 還是 https**：https 的話憑證從哪裡來（公司自己的、Let's Encrypt，或前面已有負載平衡器）
- [ ] **附件與備份放哪、留幾天**：附件目錄所在的磁碟、備份存放位置、保留天數
