# web/src/router/

前端路由表與登入守衛。

## 關鍵檔案

- `index.ts`：`/`（HomeView）、`/login`（LoginView，`meta.public`）、`/issues` 與 `/issues/:key`（都是 IssueListView，帶單號時打開詳細面板）、`/issues/:key/full`（IssueFullView，分享用的完整頁面）、`/city`、`/city/:key`（CityView，`meta.bleed`：S75 填滿頁首以下的視窗，`App.vue` 不加內距）、`/board`、`/board/:key`（BoardView）、`/backlog`、`/backlog/:key`（BacklogView）、`/members`（MembersView，`meta.admin`）、`/tokens`（TokensView，所有登入者）、`/api-docs`（ApiDocsView，所有登入者；路徑以 `/api` 開頭，dev proxy 要寫 `/api/` 才不會被轉走）；`beforeEach` 先 `auth.ensureUser()`，未登入導到 `login?redirect=<原路徑>`，非 admin 進 `meta.admin` 頁導回首頁，已登入進 `/login` 導回首頁

## 慣例與約束

- 頁面元件一律用 `() => import('@/views/...')` lazy 載入
- 每條路由都要給 `name`
- `RouteMeta` 的型別擴充（`public`、`admin`、`bleed`）寫在本檔；新增 meta 欄位要一起補
- `/city` 沒有角色限制：檢視者可以看城市、只是不能走進去（2026-10-30 使用者決定），擋在 `views/CityView.vue` 的「走進城市」按鈕，不要在路由擋

## 與上層的關係

由 `src/main.ts` 掛載；依賴 `stores/auth`。
