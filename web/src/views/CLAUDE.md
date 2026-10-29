# web/src/views/

路由對應的頁面元件。

## 關鍵檔案

- `HomeView.vue`：mount 時 `fetch('/healthz')`，用 `NTag` 顯示「檢查中 / 正常 / 無法連線」三種狀態（網路錯誤也算無法連線）
- `LoginView.vue`：帳密登入，成功後跳到 `?redirect=`（沒有就回 `/`）；錯誤顯示後端訊息
- `IssueListView.vue`：單的清單（`/issues` 與 `/issues/:key` 共用）；欄位含點數（`story_points`，未估留空）；篩選關鍵字（停 300ms 才查）、狀態、類型、負責人（含「未指派」與停用但有單的帳號）、標籤、admin 的「只看已刪除」（可救回）；預設依大型工作分區塊（`groupByEpic`，子任務跟著父層的大型工作；每區一個 `n-data-table`、超過 20 列才分頁；左邊箭頭收合、名稱是 `router-link` 打開那張大型工作；開關與收合用 `useGroupPrefs('iini.issues')`），關掉是單一表格每頁 50 列；「只看已刪除」時不分區塊、開關停用（使用者決定）；沒有任何區塊（載入中、查無結果）時退回單一表格，才有轉圈與「無資料」；另外抓 `type=epic` 給區塊標題用（篩選後大型工作可能不在清單裡）；點列推到 `/issues/:key`，`n-drawer` 依路由參數打開 `IssueDetail`；`onUpdated` 要保留清單才有的 `epic_key` 與子項目數，不然那一列會跳到「未分類」；關掉面板時重新查一次（改過的單可能已不符合篩選）；`load()` 用遞增序號，只採用最後一次請求的結果
- `BoardView.vue`：進行中 Sprint 的看板（`/board` 與 `/board/:key` 共用）；標題顯示整個 Sprint 的「X 點／已完成 Y 點」（`sumPoints`，不受負責人篩選影響，`data-testid="sprint-points"`）；欄位照 `BOARD_COLUMNS`，標題列 sticky 固定在上面（`.board` 有 `overflow`，sticky 只認它自己的捲動，所以 `.board` 限高 `calc(100vh - 150px)`、在框裡捲；拿掉限高標題列就會跟著頁面捲走）；預設依大型工作分泳道（`groupByEpic`，每條泳道是 5 格、標題可收合；「依大型工作分區塊」開關與收合用 `useGroupPrefs('iini.board')`；另外抓 `type=epic` 給泳道標題用，大型工作本身不在看板上），關掉是單一 5 欄；拖到哪條泳道都只改狀態、不改所屬大型工作；只放 Story / Task / Bug / Feature，卡片顯示子任務 `children_done/children_total`；原生 HTML5 拖拉換欄，先改畫面再 PATCH，失敗移回（移回前確認卡片還是這次設的狀態，避免連拖兩次時蓋掉後來的結果）；標題顯示 `daysLeftLabel`；負責人篩選（全部 / 我的 / 某人〔含停用但有單的帳號〕，前端過濾）；「結束 Sprint」（只有管理員看得到，`auth.isAdmin`）開 `CompleteSprintModal`；沒有進行中的 Sprint 時顯示空狀態與「到 Backlog」
- `BacklogView.vue`：Backlog 規劃（`/backlog` 與 `/backlog/:key` 共用）；每個區塊標題右邊顯示「N 張 · X 點」，Sprint 區塊再加「／已完成 Y 點」（`sections` 每區帶 `points = sumPoints(issues)`，`data-testid="section-points"`）；區塊依序是進行中 / 未開始的 Sprint，最後是 Backlog（`inBacklog`：沒排 Sprint，或 sprint_id 不在進行中／未開始的 Sprint 裡〔停在已結束 Sprint〕，且未 Done）；每列在狀態前面顯示父層「單號 標題」（`data-testid="row-parent"`，沒有父層不顯示；最寬 220px 截斷，`title` 看全名；標題來自 `load()` 另外抓的 `type=epic`，存成 `epicSummaries` Map——Backlog 只有 Story 層級，父層照規則只會是大型工作；匯入後不合層級的父層查不到標題，只顯示單號），在狀態後面顯示點數（`story_points`，未估留空，`data-testid="row-points"`）；每列用下拉「移到」別的 Sprint，Backlog 的單下拉顯示 `BACKLOG`；Sprint 名稱與目標 blur 時存，輸入框不受控（`default-value`），所以 section 的 key 帶 `renderSeq`，每次 load 後重新掛載，存檔失敗時回到伺服器上的值；建立 Sprint（不給名稱，後端自動命名）、開始、結束只有管理員看得到（`auth.isAdmin`，後端也擋）；「開始 Sprint」開 `StartSprintModal` 選日期區間；Sprint 日期區間管理員看到的是 `n-date-picker`（`daterange`，`data-testid="sprint-range"`，`input-readonly` 只能點日曆——可打字時每打出一個完整日期就送一次 PATCH；點完兩天還要按面板的「確定」才 PATCH（naive-ui daterange 預設，playwright 也要點 `.n-date-panel-actions` 的按鈕） `start_date`、`end_date`，失敗重新載入；沒有完整區間時顯示空白），其他人只看文字；單依單號舊到新排（尚未支援手動排序）
- `CityView.vue`：3D 城市（`/city` 與 `/city/:key` 共用）；第三人稱的角色是登入者的 `avatarOf(auth.user)`（建立場景後先 `setAvatar` 一次，之後 watch 整個 `auth.user`——每次存檔都換新物件，再選一次同一個角色也會呼叫，上次載入失敗時才重試得到；只 watch 算出來的名稱的話值沒變不會觸發）；載入全部單（清單 API，才有子項目數）與 Sprint，`layoutCity` 後交給 `CityScene`；篩選 Sprint（進行中／某個；選「進行中」但現在沒有進行中的 Sprint 時全部退到背景）與負責人（我的／某人，含停用但有單的帳號），不符合的退到背景、標題顯示「顯示 N / 總棟數 棟」（總數是 `layout.buildings.length`）；hover 提示（`tipIssue` 是提示中那棟的清單資料，含點數，沒填顯示「未估」；靠右、靠下時翻到滑鼠另一側）、左下圖例（含「高度＝子任務數，占地＝點數」）、說明列有「改用清單」連結（3D 不能用鍵盤操作）；深色模式時呼叫 `scene.setTheme(true)` 變成夜晚（建立場景後先設一次，之後 watch `theme.isDark`）；`load()` 用遞增序號，`onUpdated` 也會把序號往前推，晚到的舊回應不會蓋掉剛改好的外觀；右上角「走進城市」（`data-testid="walk-enter"`）→ 選點提示與取消 → 行走時操作說明（含「V 切換第一／第三人稱」）與「回到俯瞰（Q）」（`walk-exit`），`cityMode` / `locked` 由場景的 `mode` 事件更新（回到俯瞰的飛行中仍是 `walk`），詳細面板開著（`openKey`，含直接開 `/city/:key` 進來）時呼叫 `scene.setPaused(true)`，行走時畫面中央有準心（`crosshair`），準心對準的建築浮框在準心右下；沒鎖游標時準心上方顯示「點一下繼續走」（`walk-resume`，`pointer-events: none`，點擊要穿到標籤層去鎖游標）；`.city-labels` 設 `z-index: 1` 自成一層，不然 CSS2DRenderer 給路牌的大 z-index 會蓋過圖例、提示、浮框；點建築推 `/city/:key` 開 `IssueDetail`，`onUpdated` 立刻重建城市（狀態改了外觀馬上變），關面板時重新載入（子任務改了樓層要更新），鏡頭不重設
- `MembersView.vue`：admin 的成員管理（角色：成員／管理員／檢視者；標籤文字與顏色查 `ROLE_LABELS`、`ROLE_TAG_TYPES`，選項也從 `ROLE_LABELS` 產生），`n-data-table` 列出帳號；新增與編輯共用一個 modal（`editing` 為 null 是新增）；編輯時密碼留空代表不重設；編輯自己時角色與啟用開關停用、不顯示重設密碼（改自己的密碼走頁首選單）；Email 清空時送空字串（送 null 後端會當成不改）；停用中、不是自己的列多一個「移除」（popconfirm；名下有單時提示張數，張數從 `people` store 的 `assigned_count` 取，所以 mount 時也 `people.ensure()`），移除後不再出現在清單與篩選，舊單仍顯示名字；移除成功要自己 `people.refresh()`（自己造成的即時通知會被忽略，不重抓的話同一個分頁的篩選還會有這個人）
- `TokensView.vue`：個人 API token（`/tokens`，頁首選單進來）；`n-data-table` 列名稱、開頭幾碼、權限、建立、最後使用、到期，撤銷用 popconfirm；建立 modal 選名稱、唯讀／可讀寫（檢視者停用、一律送唯讀）、效期（30 / 90 / 365 天、不過期，`NEVER`＝0 送 null）；建立後同一個 modal 改顯示原文（`data-testid="created-token"`，只顯示這一次）與「複製」，modal `@after-leave` 時清掉原文——http 部署（非 localhost）沒有 clipboard API，失敗時提示手動選取；頁面說明連到 `/api-docs`，建立後的對話框裡的連結開新分頁（`router.resolve` 取網址；在這裡跳頁會讓還沒存的 token 消失）
- `ApiDocsView.vue`：API 說明（`/api-docs`，所有登入者）；build 時用 `?raw` 讀 repo 根目錄的 `docs/api.md`，用 `renderMarkdown` 渲染，內容只維護那一份；`export IINI_URL=` 那行換成 `window.location.origin`；「複製全文」（http 部署沒有 clipboard API 時提示改用下載）、「下載 Markdown」（`iini-api.md`）——網址打開的是前端頁面，AI 抓不到內容，要給 AI 就複製或下載原文；表格與程式碼的樣式寫在本檔（用 `--iini-*` 變數）

## 慣例與約束

- 檢視者（`auth.canEdit` 為 false）：清單、Backlog 不顯示「新增單」，名稱目標與「移到」下拉停用，看板卡片不能拖（`:draggable` 關掉之外，`drop()` 開頭也擋：拖選取的文字仍會觸發卡片的 dragstart）；新增修改入口時要一起擋
- 建立／開始／結束 Sprint 只看 `auth.isAdmin`（成員也看不到；2026-10-29 使用者決定，成員常誤按）；「建立 Sprint」用一般按鈕、不用 `type="primary"`（UIUX 反映綠色太顯眼容易誤按）；Backlog 的「新增單」跟單清單一樣用 `type="primary"`
- `<script setup lang="ts">`；檔名 `XxxView.vue`
- 樣式裡的顏色用 `--iini-*` 變數，不寫死（深色模式，變數表見 `src/CLAUDE.md`）；看板固定的欄位標題列用 `--iini-page`，要跟頁面底色一樣
- 即時同步：Board、Backlog、City 訂閱 `issues`、`sprints`、`users`，IssueList 訂閱 `issues`、`users`；收到別人的變更就重抓（City 是 `load(false)` 鏡頭不動；Board、Backlog 是 `load(true)`＝quiet：不顯示載入遮罩，Backlog 也不重建 Sprint 名稱與目標的輸入框，正在打的字才不會不見），`onBeforeUnmount` 取消訂閱
- 所有頁面的 `load()` 都有遞增序號；自己改了資料（Board 拖卡片、Backlog 移單、面板 `onUpdated`）時把序號往前推，讓進行中、可能讀到舊資料的重抓作廢
- 子元件 emit 的事件要接 `load` 時寫 `() => load()`，不要直接 `@created="load"`（事件參數會被當成 `quiet`）

## 與上層的關係

由 `src/router/index.ts` lazy 載入，顯示在 `App.vue` 的 `<router-view />`。
