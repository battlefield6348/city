# IINI City

把 Jira 專案 IINI（深耕計畫）搬進自建的專案管理工具，用 SimCity 風的 3D 方塊城市呈現進度，部署在公司內網給團隊共用。

- Epic 是街區，Story / Task / Bug / Feature 是建築，點數是樓層數（1 點 1 層）；To Do 是空地，開工後還沒 Done 的建築畫成半透明的「藍圖樓層」
- 狀態決定外觀：To Do 空地、Idea 鷹架、In Progress 施工中（起重機）、In Review 驗收中（旗子）、Done 完工

## 功能

| 頁面 | 網址 | 做什麼 |
|---|---|---|
| 城市 | `/city` | 3D 城市；拖曳旋轉、滾輪縮放、點建築看單；依 Sprint 或負責人篩選 |
| 看板 | `/board` | 進行中 Sprint 的 5 欄看板，拖卡片改狀態、直接編輯點數；管理員可從「⋯」查看每人接單與點數 |
| Backlog | `/backlog` | 規劃 Sprint、把單移進移出、依優先度排序並可在列上改狀態、優先度、負責人與點數；可依負責人分區塊；建立／開始／結束 Sprint、調整 Sprint 日期（後四項只有管理員） |
| 工單 | `/issues` | 清單與複選篩選，可直接改狀態／優先度／負責人／點數；詳細面板可改欄位、Sub-task 點數與狀態、留言、附件、關聯 |
| Sprint 紀錄 | `/sprint-history` | 選月份查那個月進行過的 Sprint 做了哪些工單，按專案分組加總點數（預設只看自己的），填每月工時表時對照；跨月的 Sprint 會標出來 |
| 統計 | `/stats` | 只有管理員：兩個頁籤——專案進度（每個 Epic 的完成張數、完成點數、完成比例）、成員進度（依 Sprint 選統計期間，看參與 Sprint 數、平均每 Sprint 完成點數／張數、完成點數／張數、手上工單、開單，參與少於 3 個 Sprint 標「資料較少」，點名字看是哪些工單）；用來追蹤團隊和專案的進度，頁面附「資料怎麼算」 |
| 成員管理 | `/members` | admin 建帳號、改角色、停用、重設密碼；停用的帳號可以移除（不再出現在清單與篩選，舊單仍顯示名字） |

角色：**管理員**（全部，含成員管理、刪單與救回、建立／開始／結束 Sprint、改 Sprint 日期）、**成員**（看與改單、把單排進 Sprint、改 Sprint 名稱與目標、留言、附件）、**檢視者**（只能看與下載附件，可改自己的密碼；看不到 3D 城市；開給 PM 等團隊外的人；不能被指派成負責人）。成員可在頁首選單「API Token」建立個人 token，讓自己的 AI 或服務呼叫 API（唯讀或可讀寫、可選效期；不能做管理動作），用法見網站上的「API 說明」（`/api-docs`，內容就是 [`docs/api.md`](docs/api.md)）。

改了某人的角色，對方要重新整理頁面，畫面上的編輯入口才會跟著變（後端立刻生效）。

- 「部署追蹤」（`/deployments`）查看已完成父工單的環境紀錄：工單總覽未選專案時依 Epic（專案）分區、可下拉複選；環境對照表要先選專案，只顯示結果。環境名稱與選填網址由各專案管理，Sub-task 不另選。詳見 [`docs/designs/2026-11-09-deployment-tracking.md`](docs/designs/2026-11-09-deployment-tracking.md)。
- 右上角書本圖示是「工作指南」（`/guide`），寫給沒用過 Jira、不一定是工程師的新人：目錄分「從這裡開始／把工作說清楚／安排和追蹤／遇到問題／參考」，第一篇講整個流程（團隊領導者開單放 Backlog → 自己接單拖進 Sprint → 看板拖卡片推進度 → Review 會議確認後改 Done），另有怎麼接單、名詞解釋與疑難排解。新手教學區三個主按鈕（新手導覽、怎麼接單、名詞解釋），排序與部署的互動導覽在「更多教學」。文章裡有逐步示意動畫（接單、開單、寫描述、看板拖卡片、更新進度、拆 Sub-task、找單、排 Sprint、拖曳、附件與貼圖、記錄部署與環境對照表），只是示意畫面、不會改資料（[`docs/designs/2026-11-09-guide-e2e-improvements.md`](docs/designs/2026-11-09-guide-e2e-improvements.md)）。團隊以 Epic 區分專案，詳見 [`docs/designs/2026-11-09-guide-center.md`](docs/designs/2026-11-09-guide-center.md)。
- 工單清單與 Backlog 可點表頭排序，並保存每位使用者在目前瀏覽器的自訂排列；改過排序時表格右上角有「恢復預設排序」，互動式教學在工作指南的「更多教學」。兩頁都可拖整列排列，Backlog 僅限同一區塊內；Backlog 跨 Sprint 拖曳仍會修改團隊排程。
- 工單清單、Backlog、看板的負責人篩選可多選；工單清單提供「指派給我」「未指派」快捷篩選、清除與依帳號記住條件。
- 新增工單可展開選填負責人、優先度、Sprint，並可「建立並繼續新增」。負責人選單首項「指派給我」可一鍵指派自己；人名前的圓點沿用個人配色，工單類型則用固定彩色標籤。
- 工單標籤可搜尋並複選既有標籤，也能輸入建立；點擊列表或 Backlog 列上的標籤，可直接套用標籤篩選。
- 列表、Backlog 與看板點數可點擊編輯：Enter 或離開欄位儲存、Esc 取消，清空設為未估（與 0 點不同）。父子點數不一致時，儲存成功後顯示短暫提醒，不阻擋操作；詳情頁主點數欄位維持原本的 ＋／－ 輸入方式。
- Backlog「依負責人分區塊」（預設關閉，可手動開啟並記住選擇）與看板管理員統計共用個人點數規則：有 Sub-task 時計 Sub-task 負責人，未拆才計父工單；未指派獨立列出。Sprint 總點數仍計父工單，父子差額不自動歸給任何人。Backlog 的「點數待確認」點開才列明細；看板統計點人名可看實際計入的工單。
- 在詳情、列表、Backlog 或看板把父工單改成 Done，若有未完成的直接 Sub-task，會列出明細並詢問「仍設為 Done／取消」；可繼續完成，Sub-task 狀態不連動。
- 有人改了資料，其他人的畫面會即時更新（WebSocket）
- 可以從 Jira 匯入、重複匯入（以 Jira 為準），過渡期兩邊並行

## 技術棧

- 後端 `api/`：Go 1.26、gin、gorm、PostgreSQL 18、gorilla/websocket
- 前端 `web/`：Vue 3、Vite、TypeScript、naive-ui、pinia、Three.js
- 開發環境用 docker compose 起 PostgreSQL 與 API

## 目錄

```
api/                Go 後端
  cmd/server/       API 伺服器
  cmd/admin/        建立第一個管理員
  cmd/import-jira/  從 Jira 匯入
  internal/         各功能套件（每個資料夾的 CLAUDE.md 說明職責與慣例）
  migrations/       資料庫結構（API 啟動時自動套用）
web/                Vue 前端
  src/city/         3D 城市
docs/
  deploy.md         部署手冊
  designs/          設計文件與段落進度表
docker-compose.yml  開發環境
```

## 本機開發

需要：docker 與 docker compose、Go 1.26.10 以上（本機較舊的 Go 會自動下載）、Node.js 22 或 24。

1. 起資料庫與 API：

   ```bash
   docker compose up -d --build
   curl localhost:8080/healthz      # {"db":"ok","status":"ok"}
   ```

   API 在容器裡、不會熱重載：改了後端要再跑一次 `docker compose up -d --build api`。

2. 建第一個管理員（密碼從 stdin 讀）：

   ```bash
   cd api
   echo -n '<密碼>' | DATABASE_URL='postgres://iini:iini@localhost:5432/iini?sslmode=disable' \
     go run ./cmd/admin -username <帳號> -name <顯示名稱>
   ```

3. 起前端：

   ```bash
   cd web
   npm install
   npm run dev                      # http://localhost:5173
   ```

   城市預設只能俯瞰看單；要開遊玩模式（走進城市、開車、武器、多人在線）就在 `web/.env.local`（已 gitignore）寫 `VITE_PLAY_MODE=on`，或 `VITE_PLAY_MODE=on npm run dev`，改了要重開 dev server。

### 用 Jira 的真實資料開發

預設的資料庫 `iini` 只有少量測試資料。要用 Jira 匯入的資料，先匯入到另一個資料庫（例如 `iini_jira`），再在根目錄 `.env`（已 gitignore）寫：

```
IINI_DB=iini_jira
```

然後 `docker compose up -d api`。刪掉 `.env` 再重啟就切回 `iini`。

## 測試

```bash
docker compose up -d postgres        # 後端測試連真實資料庫
cd api && go vet ./... && go test ./...
cd web && npm test && npm run build  # build 會同時做型別檢查
```

後端測試每個套件用自己的測試資料庫（`iini_test_<套件>`），會自動建立與清空。

## 從 Jira 匯入

Jira 連線設定放在 `~/.config/jira.env`（`JIRA_URL`、`JIRA_USERNAME`、`JIRA_API_TOKEN`），不要放進 repo。只讀 Jira，不會改 Jira 上的資料。

```bash
cd api
set -a; source ~/.config/jira.env; set +a
DATABASE_URL='postgres://...' ATTACHMENTS_DIR=<附件目錄> go run ./cmd/import-jira -dry-run
```

先試跑看報告，確認「撞號」是空的、「同名接上的成員」都是同一個人，再拿掉 `-dry-run` 正式匯入。細節見 [`docs/deploy.md`](docs/deploy.md)。

## 部署

正式環境：http://192.168.50.155:8090 。設定與步驟見 [`docs/deploy.md`](docs/deploy.md)：架構、`deploy/.env`、第一次部署、從 Jira 同步、撞號處理、更新程式、備份與還原。

## 其他文件

- [架構重構入口](docs/refactoring/README.md)：遊戲、前端、後端模組邊界與分階段驗收。

- [`docs/designs/2026-11-03-issue-ui.md`](docs/designs/2026-11-03-issue-ui.md)：工單詳情、Backlog 與列表的介面調整及共用元件規則

- [`docs/designs/2026-10-06-iini-city-design.md`](docs/designs/2026-10-06-iini-city-design.md)：需求來源、所有設計決定、段落進度表、測試清單
- 各資料夾的 `CLAUDE.md`：該層的職責、關鍵檔案與慣例（給 Claude Code 與接手的人看）

工單清單以父單與 Sub-task 階層呈現，預設展開、可逐張或整批收合；上方提供分頁。到期日顯示完整年月日，未完成的逾期單標紅；已完成列維持正常明暗。
