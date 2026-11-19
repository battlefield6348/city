# deploy/

正式環境的 docker compose 設定（公司內部主機 `192.168.50.155`，放在 `/srv/iini-city/`）。資料庫用外部既有的 PostgreSQL，這裡不起資料庫容器。操作步驟寫在 `docs/deploy.md`。

## 關鍵檔案

- `docker-compose.yml`：三個服務
  - `api`：build `../api`，`GIN_MODE=release`，附件掛 `${IINI_DATA}/attachments`；不對外開 port，只讓 nginx 連。只能開一個（即時同步的連線清單在記憶體裡），不要 `--scale`
  - `web`：build context 是 repo 根目錄 `..`（API 說明頁要在 build 時讀 `docs/api.md`；送進 build 的檔案由根目錄 `.dockerignore` 白名單限制成 `web/`、`docs/api.md` 與 `deploy/assets/`），Dockerfile 是 `web.Dockerfile`，build arg `VITE_PLAY_MODE`（S52 遊玩模式，從 `deploy/.env` 帶，build 時寫進前端，改了要 `--build web`），nginx 提供前端並代理 API，對外開 `${HTTP_PORT:-80}`；設定檔 `nginx.conf` 用 volume 掛進去，改了只要 `docker compose restart web`（S73 起不再掛城市設定 `./config`：武器全有、子彈無限，沒東西可調）
  - `backup`：`postgres:${PG_CLIENT_VERSION}-alpine` 跑 busybox `crond`，`${BACKUP_CRON}`（預設每天 02:30，時區 Asia/Taipei）執行 `backup.sh`
- `backup.sh`：`pg_dump -Fc --no-owner` 與附件目錄 `tar.gz` 存到 `/backups`（主機 `${IINI_DATA}/backups`），先寫 `.tmp` 成功才改名，刪掉超過 `BACKUP_KEEP_DAYS` 天的
- `nginx.conf`：`/api/ws` 要 `proxy_http_version 1.1` + `Upgrade` / `Connection` 標頭 + `proxy_read_timeout 120s`（伺服器 30 秒 ping 一次）；`client_max_body_size 25m`（附件上限 20MB）；`/assets/` 長期快取；`/models/`、`/sprites/`（3D 模型與像素素材，檔名沒 hash）與 `/tv-media/`（S160 電視小屋的媒體）快取一天、找不到回 404（`/tv-media/` 原本沒設，找不到的檔被 `try_files` 回成首頁 HTML，電視一片黑）；其他路徑 `try_files` 回 `index.html` 且不快取；`gzip` 壓 js、css、json、svg、txt 與 `application/octet-stream`（glb 在 nginx 的 mime.types 裡沒有類型，就是它；沒開 `gzip_proxied`，API 的附件不壓）——實測城市頁 JS 1.3MB → 約 400KB、`trex.glb` 336KB → 121KB
- `web.Dockerfile`：`node:22-alpine` 在 `/src/web` 跑 `npm ci && npm run build`（`docs/api.md` 放 `/src/docs/`，跟 repo 的相對位置一樣，`../../../docs/api.md` 才 import 得到；`deploy/assets/` 放 `/src/deploy/assets/`，`vite.config.ts` 的 `tvMedia` 在 build 結束時從 `../deploy/assets` 複製到 `dist/tv-media`，**資料夾不在就靜靜略過**——2026-11-19 部署後電視看不了就是這樣，build 不會報錯），`ARG VITE_PLAY_MODE` 放在 `npm run build` 前（ARG 在 RUN 時就是環境變數），`nginx:1.27-alpine` 提供 `dist`
- `.env.example`：`deploy/.env` 的範本（`DATABASE_URL`、`IINI_DATA`、`HTTP_PORT`、`VITE_PLAY_MODE`、備份設定）；`.env` 有密碼，不進版控

## 慣例與約束

- compose 的變數從 `deploy/.env` 讀（compose 預設讀「compose 檔所在目錄」的 `.env`），不是根目錄的 `.env`（那是開發用的 `IINI_DB`）
- entrypoint 先 `export -p > /tmp/backup-env`，cron 那行先載入它，不依賴 crond 傳不傳環境變數（S9 審查時在 alpine 3.21 的 busybox 實測有傳，但這是保險）；手動備份 `docker compose -f deploy/docker-compose.yml exec backup sh /backup.sh`（exec 本來就帶容器的環境變數）
- 工作的輸出要導到 `/proc/1/fd/1`，`docker compose logs backup` 才看得到
- `pg_dump` 的版本不能比資料庫伺服器舊，`PG_CLIENT_VERSION` 要跟著伺服器調
- nginx 的 `proxy_pass http://api:8080` 只在啟動時解析一次：重建 api 容器後要 `docker compose restart web`，不然可能連舊 IP、`/api` 全部 502
- `.env` 的值裡有 `$` 會被 compose 當變數展開（`docker run --env-file` 不會），密碼要用 URL 編碼 `%24`
- `backup.sh` 失敗時 trap 會刪掉這次的 `.tmp`；保留天數用 `-mtime +$((keep - 1))`
- `api` 用的資料庫帳號若不是資料庫的 owner，要有 `public` schema 的 `CREATE` 權限，migration 才建得了表（PostgreSQL 15 起 `public` 預設不給 CREATE）

## 與上層的關係

根目錄的 `docker-compose.yml` 是開發環境（含資料庫、port 綁 127.0.0.1）；這裡是正式環境，兩者共用 `api/Dockerfile`。
- S130：`api` 多帶 `LLM_BASE_URL`／`LLM_API_KEY`／`LLM_MODEL`（公會 AI 擬稿，從 `deploy/.env` 讀，不設就用規則解析）；公會素材在 `/guild/`（不在 `/assets/`、`/models/` 的快取規則裡，照一般靜態檔每次驗證）
