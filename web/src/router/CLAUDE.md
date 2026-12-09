# web/src/router/

前端路由表與登入守衛。

## 關鍵檔案

- `index.ts`：`/`（HomeView）、`/login`（LoginView，`meta.public`）、`/issues` 與 `/issues/:key`（都是 IssueListView，帶單號時打開詳細面板）、`/issues/:key/full`（IssueFullView，分享用的完整頁面）、`/city`、`/city/:key`（CityView，`meta.writer`：檢視者不能進；`meta.bleed`：S75 填滿頁首以下的視窗，`App.vue` 不加內距）、`/board`、`/board/:key`（BoardView）、`/backlog`、`/backlog/:key`（BacklogView）、`/members`（MembersView，`meta.admin`）、`/reviews`（ReviewView，S148 我的績效，`meta.writer`：檢視者導回首頁，API 也擋）、`/reviews/admin`（ReviewAdminView，S149 績效評核，`meta.admin`）、`/tokens`（TokensView，所有登入者）、`/api-docs`（ApiDocsView，所有登入者；路徑以 `/api` 開頭，dev proxy 要寫 `/api/` 才不會被轉走）；`beforeEach` 先 `auth.ensureUser()`，未登入導到 `login?redirect=<原路徑>`，非 admin 進 `meta.admin` 頁導回首頁，檢視者進 `meta.writer` 頁（城市）導回首頁或該單詳情，已登入進 `/login` 導回首頁

## 慣例與約束

- 頁面元件一律用 `() => import('@/views/...')` lazy 載入
- 每條路由都要給 `name`
- `RouteMeta` 的型別擴充（`public` 免登入、`admin` 只限管理員、`writer` 檢視者不能進、`bleed` 填滿視窗）寫在 `index.ts`；新增 meta 欄位要一起補
- 頁面開很久、期間重新部署過，點導覽會「沒反應」（2026-11-04 使用者回報）：頁面都是 lazy 載入、檔名帶 hash，舊版頁面要的程式檔已經不在伺服器上（`/assets/` 找不到），動態載入失敗、vue-router 取消整次導覽，畫面沒有任何提示。`router.onError`（`index.ts`）認得這類錯誤（`chunkReload.ts` 的 `isChunkLoadError`，Chrome、Firefox、Safari 訊息不同）就 `window.location.assign(to.fullPath)` 整頁重新載入到要去的網址，拿到新版；`sessionStorage` 記上次重新載入的時間，`RELOAD_GAP_MS` 10 秒內不再自動重新載入（伺服器真的壞了時才不會無限重新載入）；**讀或寫 `sessionStorage` 任何一個失敗（私密模式、封鎖網站資料）就不自動重新載入**——這個記錄是唯一的防無限重新載入保護，沒有它寧可維持「點了沒反應」。代價：重新載入會丟掉這頁還沒存的輸入（只在使用者點導覽、而且程式檔載不到時才發生）。驗證：playwright `page.route` 讓看板的程式檔第一次回 404，點「看板」要看到網址變成 /board 且頁面是看板（沒修之前網址停在原頁）。沒做：不主動偵測新版、不提示「有新版本」
- `/city`、`/city/:key` 帶 `meta.writer`：檢視者（`auth.canEdit` 為 false）進不了城市（2026-11-04 使用者決定，推翻 10-30 的「檢視者可以俯瞰」）。`/city` 導回首頁，`/city/:key`（別人分享的城市單號連結）改開 `/issues/:key` 詳情；`App.vue` 的「城市」導覽也對檢視者藏起來。只擋前端：城市用的單資料檢視者在其他頁本來就看得到

## 與上層的關係

由 `src/main.ts` 掛載；依賴 `stores/auth`。

- S225：從別頁進城市（`city`、`city-issue`）時 `beforeEach` 先 `auth.refreshUser()` 重讀 `/me`——進哪座城市照 `team_id` 決定，頁面開著時被分進團隊不重讀會一直進預設城市（2026-12-02 使用者回報）；城市內開關單、第一次載入不重讀

- S239：`/lab/records`（`lab-records`，`LabRecordsView`）排在 `/lab/:lesson?/:step?` 前面，不然 `records` 會被當成課 id。
