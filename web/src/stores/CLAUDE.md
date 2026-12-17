# web/src/stores/

pinia store（setup 寫法）。

## 關鍵檔案

- `auth.ts`：`useAuthStore`，狀態 `token`、`user`、`isAdmin`、`canEdit`（不是檢視者；檢視者看不到所有修改入口）；動作 `login`、`logout`（不論後端成功與否都清掉）、`clear`、`ensureUser`（有 token 沒 user 時打 `/me`；401 由 `api()` 清掉 token，其他錯誤〔API 暫時連不上〕保留 token）、`setAvatar(avatar)`（`PUT /api/me/avatar`，用回應換掉 `user`，城市頁 watch 著它換角色）、`setColor(color)`（`PUT /api/me/color`，S35）、`setScoutUniform(on)`（`PUT /api/me/scout-uniform`，S237，沒解鎖調查兵團的人開會被後端 403）

## 慣例與約束

- token 存 `localStorage` 的 `iini.token`；讀寫都包 try/catch，存不了只是重新整理後要再登入
- `ensureUser` 只在還沒載入 user 時打 API；被停用的帳號要等下一次 API 回 401 才會被登出
- `theme.ts`：`useThemeStore`，`mode`（`system` / `light` / `dark`，預設 `system`，存 localStorage 的 `iini.theme`，讀寫包 try/catch）、`isDark`（`system` 時看 `matchMedia('(prefers-color-scheme: dark)')`，系統切換會跟著變）、`cycle()`（頁首按鈕：跟隨系統 → 淺色 → 深色）
- `people.ts`：`usePeopleStore`，`ensure()` 載入 `/api/people`（同一頁面生命週期只載一次，失敗會重試）；`refresh()`（清快取重抓；store 自己訂閱即時同步的 `users`，別人改名、停用、新增成員就重抓）；`assigneeOptions`（只列 `assignable`＝啟用中且不是檢視者，指派用）、`filterOptions`（啟用中＋停用但 `assigned_count > 0`，不含 `removed`〔成員管理移除的〕，標「（停用）」，篩選用；Jira 匯入的帳號都是停用）、`nameOf(id)`（null 顯示「未指派」，找不到顯示 `#id`）；`Person.color`（S35，自己選的顏色，null＝沒選過；城市用 `@/city/userColors` 的 `colorOf` 補預設）

## 與上層的關係

`router/index.ts` 的守衛每次換頁呼叫 `ensureUser`；`api/client.ts` 從這裡取 token。

- `labelColors.ts`：`useLabelColorsStore`（S59），`colors`（名稱→色票 id，只有設過的）、`ensure()`（同個頁面生命週期只載一次，失敗會重設才能重試）、`refresh()`、`set(name, color|null)`（伺服器回成功才更新畫面，null＝回到預設灰色）、`colorOf(label)`（照 `resolveLabelColor`：待確認回 null 用 warning 加粗，設過的用設的，否則預設灰色）；`rename(from, to)`（S60，POST `/labels/rename`，成功後 `refresh()` 重抓顏色——顏色怎麼搬是後端的規則，前端不複製一份（快取過期會算錯，而且自己的 realtime 通知被 origin 擋掉、沒東西修正）；回改到幾張單，失敗丟後端訊息）；`onDataChange(refresh, ['labels'])` 別人改了顏色或改名就重抓
- `sprints.ts`：`useSprintsStore`（S77），`list`（`/api/sprints`，後端順序是進行中、未開始、已結束）、`loaded`（成功載入過才是 true）、`ensure()`、`refresh()`；給詳情的 Sprint 欄位與新增單的 Sprint 下拉用，同個頁面生命週期只載一次，用請求序號只採用最後一次的結果（重抓時舊的回應晚到不能蓋掉新的）；別人改了（realtime `sprints`）或自己建立、開始、結束、改名、改日期（`BacklogView`、`StartSprintModal`、`CompleteSprintModal` 成功後直接呼叫 `sprintStore.refresh()`，因為自己造成的通知會被 origin 擋掉；**不用 `notifyLocalChange`**，那會讓 Backlog、看板自己的 `onDataChange` 又重抓一次整頁）就重抓。Backlog、看板、城市頁各自跟著單一起載入 Sprint，沒有用這個 store

- S195：`setAgeGate(adult | minor | null)` 打 `PUT /me/age-gate` 並更新 `user`。
- S225：`Person.team_id`（所屬團隊，null＝沒有），城市照它分哪些單在哪座城。

- S225：`auth.refreshUser()` 強制重讀 `/me`（`ensureUser` 只在沒有使用者時讀），router 進城市時用；失敗沿用舊的

- S250 unlockCloudCloak 和 setCloudCloak 以伺服器回傳的 User 更新帳號。
