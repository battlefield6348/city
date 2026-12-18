# web/src/views/

- S251 外部展示版（`STATIC`）：`CityView` 加 `city-page--demo`，不顯示篩選與統計、圖例、工單提示框（`hover` 不設 `tip`）、子母畫面、鍵盤說明，`pick` 不開工單。靜態版無帳號後端與角色選單，施放神羅天征不送披風解鎖請求。
- S251：`CityView` 在 `TOUCH`、走路假鎖、沒死時掛 `CityTouchControls`（`z-index: 3`，只蓋下方七成，右上工具列照常點得到）；窄／矮螢幕（`max-width: 700px`、`max-height: 500px`）城市頁高度用 `100dvh`、不設最小高度，工具列橫向捲動、篩選往下讓、說明文字與圖例收掉；觸控裝置藏鍵盤說明（保留 `walk-hint--choose`）。

- 城市頁建立場景前透過 `cityRuntime.ts` 設定團隊主題。HUD 型別從 `cityEvents.ts` 匯入。
- Backlog 勾選工單後在視窗底部顯示懸浮批次操作列，清空選取後收起。

- S225 團隊城市：`CityView` 照網址 `?team=`（沒帶就自己的 `team_id`，`0`／空是預設城市）定 `cityTeam`，`setCityRoom` 讓城市即時訊息只轉同城的人；`?team=` 不是正整數當預設城市；開單、關單（`open`／`close`／場景的 `pick`）帶著 `route.query`，網址的 `team` 變了（導覽列「城市」、上一頁）就整頁重新載入；`load()` 用 `teamIssues` 只留這座城的單（手機任務、地圖標記也只有這座城的，使用者決定）；`onMounted` 先抓 `/teams` 取主題、`setCityTheme` 後才建場景（主題是編譯期常數）；主題 `night` 時 `setTheme` 一律深色。`MembersView` 多團隊欄、編輯表單的團隊下拉（新增成員時先建帳號再 PATCH `team_id`），「團隊」按鈕開管理視窗（改名、主題、刪除、新增）。
- S225 團隊城市：`CityView` 照網址 `?team=`（沒帶就自己的 `team_id`，`0`／空是預設城市）定 `cityTeam`，`setCityRoom` 讓城市即時訊息只轉同城的人；`?team=` 不是正整數當預設城市；開單、關單（`open`／`close`／場景的 `pick`）帶著 `route.query`，網址的 `team` 變了（導覽列「城市」、上一頁）就整頁重新載入；`load()` 用 `teamIssues` 只留這座城的單（手機任務、地圖標記也只有這座城的，使用者決定）；`onMounted` 先抓 `/teams` 取主題、`setCityTheme` 後才建場景（主題是編譯期常數）；主題 `night` 時 `setTheme` 一律深色。`MembersView` 多團隊欄、編輯表單的團隊下拉（新增成員時先建帳號再 PATCH `team_id`），「團隊」按鈕開管理視窗（改名、主題、刪除、新增；主題名稱查 `THEME_LABELS`，S231 多「巨人」）。S231：場景 `flight(coach)` 事件帶是不是巨人城驛馬車站，`flightCoach` 傳給 `CityFlight` 的 `coach`（只列其他團隊城市）；`CAR_HINT_TEXT` 多 `coach`。S233：`WHEEL_ITEMS`／`SUMMON_ITEMS` 帶 `cityTheme.walled`（巨人城武器盤只有立體機動裝置、叫車輪盤只有馬，中間寫「放開：叫馬」）。S234：主機廣播多帶 `rd`（`scene.raidSnapshot()`，跟車流同一段）；收到的打擊另外照 `scene.raidPeerIds()`（只有主機有，不是主機這段迴圈不跑）每隻 `parseHits` → `allowHit`（`連線編號:rd編號:武器`）→ `scene.hitRaidTitan`；場景 `raidAlarm` 跳「城牆上敲鐘了」警告。S236：`CAR_HINT_TEXT` 多 `city-gate`（城門口按 E 開門）。S237：`setScoutUniform` 照「角色是調查兵團，或 `auth.user.scout_uniform`」給場景、`setScoutKit` 只照角色是調查兵團（跟 `WHEEL_ITEMS`／`SUMMON_ITEMS` 同條件），都 watch 帶 `immediate`。

- S226：`CityCarMod` 多 `light`（`carModLight` 用 `setClockOverride` 暫時固定時間，`restoreCarModClock` 在關掉、儲存時放回 `clockFixed` 記下的）與 `focus`（`scene.setShowroomFocus`）事件；我的機車 `myMoto`／`pickMoto`（`saveMyMoto` + `scene.setMyMoto`），改裝存檔回傳兩輪的車款走 `pickMoto`
- S224：`CityView` 的 `carModOpen` 改成 `{ vehicle, mods }`（每款車一份），`CityCarMod` 的 `preview`／`save` 帶車款名稱；面板開著時藏準心

- S223：`CityView` 接 `quitCalc` 事件開 `CityQuitCalc`（`quitCalcOpen`），納入城市暫停與 `closeOverlays`；`onPhoneKey` 的 Esc 關它（輸入框裡的 Esc 由面板自己收）；提示文字 `home-calc`。

- S222：`CityView` 收 `garageLift` 事件，升降平台上顯示「升降平台 · 按 E 下到地下車庫／回到地面車庫」（`garage-lift-hint`）

- S204：`CityView` 接 `CitySceneEvents.arcade` 保存 `ArcadeSession`，交給 `CityArcade` 顯示；session 存在時納入城市暫停，鍵盤事件全部留給遊戲，關閉一定呼叫 `scene.closeHomeArcade()` 還原鏡頭與 pointer lock。

- S191事故紅邊：hurtByCrash由hp重置、hopCrash設定，事故紅邊圖層6／5秒，手機4下方；pointer-events:none，減少動態保留單段停留。

- S194：城市玩法視窗由CityView開關並納入暫停，GuideView更多教學移除city-sea，說明內容改city/help.ts。

- S191 事故：Scene hopCrash事件自動開／解鎖手機並切Hop，使用CityPhone公開openApp清除覆蓋層；一般hopNotice不觸發。

- S191 後續待遊玩驗收：普通 taxi／尊爵 SUV／阿伯 AE86；轉彎與速度修正、手機開著亦可 E 上下車。阿伯雨雪增加事故風險，事故扣血強制下車、車輛低速離場，7 秒暈車。細節與未完成驗證見主設計文件 S191 後續。

- S191：開發時網址 `?hopcrash` 呼叫 `scene.setHopForceCrash(true)`，阿伯每趟必定出事（測事故畫面；只在掛載時讀，改網址要重新整理）。
- S191：`CityView` 掛載 Hop App／通知，傳遞驗過伺服器來源的使用者及連線識別；只接受當選車流主機的 Hop 快照與回覆，指令重送以 nonce 去重。

路由對應的頁面元件。

## 關鍵檔案

- 城市右上工具列（S90）：行走、回俯瞰、取消選點、臨場模式與聲音按鈕共用 `cityButtonTheme`，正常／hover／按下／聚焦均有介面主題底色，不能用透明底讓淺色主題文字直接疊夜空；只套 `walk-bar`，不改全站按鈕。CSS 變數跟著介面深淺色，與遊戲時間分開；保留陰影與鍵盤焦點。

- S89 點數與完成操作：單清單、Backlog、看板使用 `EditablePoints`；詳情保留原主點數欄位，只在子任務區塊加入點數／狀態編輯。改 Done 的各入口呼叫 `confirmCompletion`，取消不 PATCH；看板取消時還原樂觀移動。點數儲存後 `onUpdated` 要同步子任務工作量快取，自己造成的 realtime 通知不會再重抓。
- Backlog S89：各 Sprint／Backlog 內「依負責人分區塊」預設關（只在儲存值為 1 時開），偏好 key `backlog.groupAssignee.s100`（S100 推版時換 key 讓所有人重設一次回關閉，舊 key 不再讀）；先套原父單篩選，再用 `assigneeWork` 將有子任務的父單替換成子任務並歸組，按子任務直接負責人篩選，未指派獨立。區塊標題張數／點數／未估張數針對顯示的個人工作項；頁首與 Sprint 摘要仍算父單。子任務列不能獨立拖移、複選搬移或調整 Sprint。「點數待確認」只放數量入口，popover 列單號，可開詳情。
- Backlog S95：分組時列表改畫 `withParents` 的結果——帶 `kids` 的 Story 列，展開鈕改切換頁內 `toggledKids`（key 由 `kidsKey(區塊, 人, 單號)` 組，不存偏好）；展開與否 = `kidsOpen`：跟「展開子任務」開關（`expandAll`）走，逐張點過的翻轉，切開關時清掉，底下用 `SubtaskRow` 只列這個人的子任務（不走 `subs` 的展開快取），Story 列另標「本人 n／總數 · x 點」（`row-mine`）。Story 列可照常拖移、勾選、改 Sprint；子任務唯讀，點開詳情改。
- Backlog S100：分區塊的 `SubtaskRow` 把 `IssueStatusMenu`／`EditablePoints`／`IssueAssigneeSelect` 塞進 `#status`／`#points`／`#assignee` slot，列上可改（使用者決定，外觀仍由 SubtaskRow 統一，不顯示優先度、類型、標籤）。標頭文字用 `withParents` 的 `count`（本人張數）。自己負責、子任務卻沒有一張是自己的單（`ownedWithoutWork`）也在自己區塊放 count 0 的標頭、`kids` 是全部子任務（使用者決定，篩「我的」時才不會整張消失），不算進區塊統計。分區塊結果每區只在 `sections` computed 算一次（`sec.groups`），模板不要再呼叫 `personGroups`；全空時顯示 `group-empty` 提示。
- 看板 S89：保留大型工作泳道，沒有依負責人分組。`auth.isAdmin` 才顯示篩選列右側「⋯」及統計 modal；全 Sprint 父單與子任務每批 200 個 parent key 載入，以 `assigneeWork` + `workloadByAssignee` 統計，不受看板篩選影響。點人名在 modal 內列實際計入工單，點工單開詳情；一般成員原有的讀單權限不變，沒有新增統計 API。

- `IssueFullView.vue`：`/issues/:key/full` 的完整頁面，沿用 `IssueDetail`；點子項目或關聯工單時留在完整頁面，刪除後回單清單。

- `HomeView.vue`：mount 時 `fetch('/healthz')`，用 `NTag` 顯示「檢查中 / 正常 / 無法連線」三種狀態（網路錯誤也算無法連線）
- `LoginView.vue`：帳密登入，成功後跳到 `?redirect=`（沒有就回 `/`）；錯誤顯示後端訊息
- `IssueListView.vue`：單的清單（`/issues` 與 `/issues/:key` 共用）；欄位含點數（`story_points`，用 `PointsBadge`：沒估點是虛線「－」、大型工作不畫；欄位標題與內容置中，S62）；篩選關鍵字（停 300ms 才查）、狀態、類型、負責人（含「未指派」與停用但有單的帳號）、標籤、「包含已完成」開關（S68，預設不含，見下）；admin 的「⋯」選單裡有「查看已刪除的單（可救回）」（S68 起不再是篩選列上的開關）；預設依大型工作分區塊（`groupByEpic`，子任務跟著父層的大型工作；每區一個 `n-data-table`、超過 20 列才分頁；左邊箭頭收合、名稱是 `router-link` 打開那張大型工作；開關與收合用 `useGroupPrefs('iini.issues')`），關掉是單一表格每頁 50 列；「查看已刪除的單」時不分區塊、分區塊開關停用（使用者決定）；沒有任何區塊（載入中、查無結果）時退回單一表格，才有轉圈與「無資料」；另外抓 `type=epic` 給區塊標題用（篩選後大型工作可能不在清單裡）；點列推到 `/issues/:key`，`n-drawer` 依路由參數打開 `IssueDetail`；`onUpdated` 要保留清單才有的 `epic_key` 與子項目數，不然那一列會跳到「未分類」；關掉面板時重新查一次（改過的單可能已不符合篩選）；`load()` 用遞增序號，只採用最後一次請求的結果；直接修改（S51-1）：狀態、優先度、負責人三欄是下拉（`quickCell`，點下拉不開詳情；檢視者、只看已刪除時是純文字），選值就 PATCH 那一欄（`quickPatch`，`savingKeys` 防重送、成功原地更新、失敗提示後重抓伺服器的值）；下拉開著（`editing`）或儲存中時背景重抓先記著（`pendingLoad`），收起或存完才 `flushLoad`；負責人停用的照樣顯示名字但不能選回去；新增單（S51-2）的 `created(issue, keepOpen)`，繼續新增時不打開那張；篩選（S51-4）：負責人改複選（`filters.assignee` 陣列，含 `none`，多人是 OR、跟其他條件 AND，API 送逗號分隔），「指派給我」（檢視者不顯示）、「未指派」按鈕切換對應選項不清掉其他、「清除篩選」清掉所有條件（含只看已刪除）但保留分區塊與收合偏好；條件依帳號存在 localStorage `iini.issues.filters.<帳號 id>`，重新整理後恢復，人員名單載入後不存在的人自動移除
- `BoardView.vue`：進行中 Sprint 的看板（`/board` 與 `/board/:key` 共用）；標題顯示整個 Sprint 的「X 點／已完成 Y 點」（`sumPoints`，不受負責人篩選影響，`data-testid="sprint-points"`）；欄位照 `BOARD_COLUMNS`，標題列 sticky 固定在上面（`.board` 有 `overflow`，sticky 只認它自己的捲動，所以 `.board` 限高 `calc(100vh - 150px)`、在框裡捲；拿掉限高標題列就會跟著頁面捲走）；預設依大型工作分泳道（`groupByEpic`，每條泳道是 5 格、標題可收合；「依大型工作分區塊」開關與收合用 `useGroupPrefs('iini.board')`；另外抓 `type=epic` 給泳道標題用，大型工作本身不在看板上），關掉是單一 5 欄；拖到哪條泳道都只改狀態、不改所屬大型工作；只放 Story / Task / Bug / Feature；卡片固定三區（S67，Jira 式，每一排都不換行、卡片高度才穩定）：標題（`.summary` 最多 3 行，超出省略號，`title` 看全文）、`.card-meta`（左：單號加類型標籤；右：子任務 `children_done/children_total`，靠右）、`.card-foot`（左：負責人選單，右：非 Medium 才顯示的 `PriorityTag` 加 `PointsBadge`）；`IssueAssigneeSelect` 預設固定 140px，卡片裡用 `:deep(.assignee-editor)` 覆寫成跟剩餘空間縮小（名稱超出顯示省略號），Backlog 與單清單的寬度不受影響；原生 HTML5 拖拉換欄（拖曳中由 `issues/liftDrag` 讓整張卡片跟著游標、原位留空，檢視者不呼叫），先改畫面再 PATCH，失敗移回（移回前確認卡片還是這次設的狀態，避免連拖兩次時蓋掉後來的結果）；卡片底部負責人用 `IssueAssigneeSelect` 直接改（檢視者只看名字；元件 `@click.stop`，點了不會開詳細面板），同拖拉先改畫面再 PATCH `assignee_id`、失敗改回，`savingAssignee` 擋送出中重複改；標題顯示 `daysLeftLabel`；負責人篩選（全部 / 我的 / 某人〔含停用但有單的帳號〕，前端過濾）；「結束 Sprint」（只有管理員看得到，`auth.isAdmin`）開 `CompleteSprintModal`；沒有進行中的 Sprint 時顯示空狀態與「到 Backlog」
- `BacklogView.vue`：Backlog 規劃（`/backlog` 與 `/backlog/:key` 共用）；頁面標題「Backlog」旁有總覽（S79，`data-testid="backlog-summary"`，`summary` computed）：沒篩選是「共 N 張（另有 M 個子任務）」（M＝各單 `children_total` 的總和，沒有就不顯示），篩選中是「符合 n 張（其中 k 張是子任務符合）· 共 N 張」（k＝`viaChildren` 的張數，沒有就不顯示；篩選時不顯示子任務總數，那跟結果無關）；張數只算 Story 層級（這頁不列子任務），滑鼠停上去有說明；每個區塊標題右邊顯示「N 張 · X 點」，Sprint 區塊再加「／已完成 Y 點」（`sections` 每區帶 `points = sumPoints(issues)`，`data-testid="section-points"`）；區塊依序是進行中 / 未開始的 Sprint，最後是 Backlog（`inBacklog`：沒排 Sprint，或 sprint_id 不在進行中／未開始的 Sprint 裡〔停在已結束 Sprint〕，且未 Done）；每列的單號固定 62px、類型標籤欄 66px（S79：66px 是最寬的 Feature 標籤；標籤維持原寬、靠左，跟全站其他地方一樣，共用的 `IssueTypeTag` 不要為了某一頁撐寬——試過撐滿欄寬，Bug 太厚、整列變重，沒採用）；每列在狀態前面顯示父層「單號 標題」（`data-testid="row-parent"`，沒有父層不顯示；最寬 220px 截斷，`title` 看全名；標題來自 `load()` 另外抓的 `type=epic`，存成 `epicSummaries` Map——Backlog 只有 Story 層級，父層照規則只會是大型工作；匯入後不合層級的父層查不到標題，只顯示單號），在狀態後面顯示點數（`PointsBadge`，S62：36px 固定寬度靠右，沒估點是虛線「－」，`data-testid="row-points"`）；每列用下拉「移到」別的 Sprint，Backlog 的單下拉顯示 `BACKLOG`；也可以把列拖到別的區塊（原生 HTML5 拖拉，`drop()` 走跟下拉同一個 `move` → `patchRow`，檢視者由 `patchRow` 擋；停在已結束 Sprint 的單拖回 Backlog 不算移動）；左邊勾選框（只有 `auth.canEdit` 顯示，`selected` 存單號）勾了之後拖其中一張就整批移（只搬現在看得到的勾選：區塊收合、被篩選隱藏的留在 `selected`、展開後還在，但計數與搬移不算它們，標題寫「另有 M 張被收合或篩選隱藏，不會一起移」，邏輯在 `sprints/selection.ts` 的 `visibleSelection`）、放下後只清掉搬走的那些勾選；重抓後不在清單裡的單號自動從勾選移除；拖曳中由 `issues/liftDrag` 讓列跟著游標、所有要移的列原位留空，放下時先把 `sprint_id` 改到目標區塊、不等 PATCH 回來（失敗時 `patchRow` 收尾重抓會回到伺服器上的值），標題列顯示「已勾選 N 張」、「複製單號與標題」（2026-11-04 使用者要貼到會議議程：`copySelected` 把看得到的勾選照畫面順序輸出成「單號 標題」一張一行，走 `copyText`，`data-testid="copy-selected"`）與「取消勾選」；Sprint 名稱與目標 blur 時存，輸入框不受控（`default-value`），所以 section 的 key 帶 `renderSeq`，每次 load 後重新掛載，存檔失敗時回到伺服器上的值；建立 Sprint（不給名稱，後端自動命名）、開始、結束只有管理員看得到（`auth.isAdmin`，後端也擋）；「開始 Sprint」開 `StartSprintModal` 選日期區間；Sprint 日期區間管理員看到的是 `n-date-picker`（`daterange`，`data-testid="sprint-range"`，`input-readonly` 只能點日曆——可打字時每打出一個完整日期就送一次 PATCH；點完兩天還要按面板的「確定」才 PATCH（naive-ui daterange 預設，playwright 也要點 `.n-date-panel-actions` 的按鈕） `start_date`、`end_date`，失敗重新載入；沒有完整區間時顯示空白），其他人只看文字；每個區塊的單依優先度高到低（`PRIORITY_LABELS` 的 key 順序）、同優先度依單號舊到新排（2026-10-30 使用者決定，尚未支援手動排序；排序函式在 `sprints/order.ts`）；S69 起進行中、未開始的 Sprint 區塊裡，已完成的單沉到區塊最下面（`byDoneLast`，各自照優先度、單號排）並整列淡化（`.row--done` opacity 0.6，hover 或聚焦恢復，操作選單才看得清楚），Backlog 區塊本來就不顯示已完成，沒有開關；每列狀態前面有優先度下拉（`data-testid="row-priority"`，檢視者停用），改了就 PATCH `priority`、那一列立刻重新排序；狀態標籤包在固定 92px 的 `.status` 裡，不然 To Do／IN REVIEW 寬度不一，前面的優先度下拉各列對不齊；每列標題後面顯示標籤（S42，`data-testid="row-labels"`，最寬 240px 截斷、`title` 看全部；「待確認」排第一個才不會被截掉，`confirmFirst`）；有「待確認」（`needsConfirm`）的列加 `.row--confirm`：整列左邊 4px 邊線；標籤是 `warning` 加粗（S59 起由 `IssueLabelTag` 統一畫，行為不變）（`inset box-shadow`，顏色是 `useThemeVars().warningColor` 經 `n-spin` 上的 `--confirm-color` 傳下來，深色模式跟著換；全域沒有 warning 的 `--iini-*` 變數）；上方篩選（S26，S61 起跟單清單同一組版面：搜尋框、狀態、類型、負責人、標籤，下面一排「指派給我」「未指派」「清除篩選」；`data-testid="backlog-filters"`，前端過濾；條件依帳號記在 localStorage `iini.backlog.filters.<帳號 id>`，還原用 `parseBacklogFilter`，載入成員後再 `pruneAssignee`：負責人不在成員清單時移除，沒有編輯權限的人也丟掉「我的」）：關鍵字（`q`，標題或單號、不分大小寫）、類型多選（只列 `SPRINT_TYPES`）、狀態多選、負責人（我的／未指派／某人〔`people.filterOptions`〕）、標籤多選（S42，選項是 `sections` 各區塊裡的單用到的標籤——不含 Backlog 不顯示的已完成單，「待確認」排最前面；選了的標籤之後沒單用了仍留在篩選裡，跟類型、狀態一樣要手動清），條件判斷在 `sprints/filter.ts` 的 `matchesFilter`；每區 `shown` 是符合的單，標題的張數與點數仍算整個區塊（跟看板一樣），篩選中多顯示「符合 n 張」（`data-testid="section-shown"`）；有單但都不符合時空狀態是「沒有符合的單」
- `CityView.vue`：3D 城市（`/city` 與 `/city/:key` 共用）；S75 起填滿頁首以下整個視窗（路由 `meta.bleed`），篩選與統計浮在左上角 `.top-left`（俯瞰時才有，下面接在線名單），第一次載入時 `.boot` 載入畫面蓋住城市直到工單抓完、場景 `loading` 事件報模型全部完成（`booted` 之後不再出現，重抓才用 `n-spin`）；第三人稱的角色是登入者的 `avatarOf(auth.user)`（建立場景後先 `setAvatar` 一次，之後 watch 整個 `auth.user`——每次存檔都換新物件，再選一次同一個角色也會呼叫，上次載入失敗時才重試得到；只 watch 算出來的名稱的話值沒變不會觸發）；載入全部單（清單 API，才有子項目數）與 Sprint，`layoutCity` 後交給 `CityScene`；篩選 Sprint（進行中／某個；選「進行中」但現在沒有進行中的 Sprint 時全部退到背景）與負責人（我的／某人，含停用但有單的帳號），不符合的退到背景、標題顯示「顯示 N / 總棟數 棟」（總數是 `layout.buildings.length`）；hover 提示（`tipIssue` 是提示中那棟的清單資料，含點數，沒填顯示「未估」；靠右、靠下時翻到滑鼠另一側）、左下圖例（`CityLegend`，只在俯瞰時；含「高度＝點數（1 點 1 層，沒估點 1 層；To Do 是空地）」，S178）、說明列有「改用清單」連結（3D 不能用鍵盤操作）；屋頂照負責人上色（S35）：`ownerColors`（成員名單每人 `colorOf`）建立場景後先給一次、之後 watch 交給 `scene.setOwnerColors`（成員名單有即時同步，別人改顏色會跟著變）；深色模式時呼叫 `scene.setTheme(true)` 變成夜晚（建立場景後先設一次，之後 watch `theme.isDark`）；`load()` 用遞增序號，`onUpdated` 也會把序號往前推，晚到的舊回應不會蓋掉剛改好的外觀；右上角「走進城市（Q）」（`data-testid="walk-enter"`；俯瞰時按 Q 也行〔`onPhoneKey` 聽，詳細面板開著時不理；行走時 Q 回俯瞰由場景處理，同一個鍵來回切〕；只給 `auth.canEdit`（2026-11-04 起檢視者進不了城市頁、由路由擋，這裡只是保險）——條件放在按鈕上、外層 `v-if` 只判斷 `cityMode`，併進外層的話沒權限的人俯瞰時會掉到行走的 `v-else`，看到行走說明與「回到俯瞰」）→ 選點提示與取消 → 行走時操作說明（含「空白鍵 跳」「V 切換第一／第三人稱」「T 手機」「M 地圖」；開車時含「空白鍵 手煞車」，S30；「H 閃大燈」）與「回到俯瞰（Q）」（`walk-exit`），`cityMode` / `locked` 由場景的 `mode` 事件更新（回到俯瞰的飛行中仍是 `walk`），詳細面板開著（`openKey`，含直接開 `/city/:key` 進來）時呼叫 `scene.setPaused(true)`，行走時畫面中央有準心（`crosshair`），準心對準的建築浮框在準心右下；靠近車時準心下方 120px 顯示「按 F 上車」（避開準心右下的建築浮框，太近會被蓋住一半，審查抓到）、開車中顯示駕駛按鍵（S28，`car-hint`，照場景的 `car` 事件，文字查 `CAR_HINT_TEXT`〔S35 多了直升機旁的「按 F 上直升機」、開直升機的按鍵與乘客（直升機、汽車共用）的提示；S40 多了小飛機旁的「按 F 上飛機」與開飛機的按鍵（`plane`／`flying`，`flying` 也算 `piloting`）；`piloting`＝開車、開直升機或坐直升機，藏血條與槍、按鍵說明只顯示一陣子；2026-11-05 車上開槍起 `inCar`＝`drive` 或 `carride`〔坐汽車機車〕，車上照樣顯示武器與彈藥、準心加 `.crosshair--car` 移到 top 30%〔跟場景的 `CAR_AIM` 一致〕、`drive`／`carride` 提示多「左鍵 開槍 · Tab 換槍」〕，`pointer-events: none`；使用者回報擋住前方，改成每次上車只顯示 `DRIVE_HINT_MS` 5 秒，`driveHintShown` 控制、`fade` 淡出，「按 F 上車」照舊）；沒鎖游標時準心上方顯示「點一下繼續走」（`walk-resume`，`pointer-events: none`，點擊要穿到標籤層去鎖游標）；`.city-labels` 設 `z-index: 1` 自成一層，不然 CSS2DRenderer 給路牌的大 z-index 會蓋過圖例、提示、浮框；攻擊（S35-1）：場景的 `hp` 事件設 `hp`（下方中間的血條 `data-testid="city-hp"`，`role=meter`，40 以下變紅），被打時 `hurtFlash` 加一（畫面邊緣閃紅，換 key 重播動畫）；`scene.takeHits()` 先進 `pendingHits` 放進狀態的 `hit`（一則最多 4 個，送出去才清；有打擊時一定送，不照「沒變就不送」），收到別人的用 `parseHits(data, 自己的連線編號)` 取打給自己的，`parseTires` 取別人射爆自己車的輪胎給 `flatTires`（S35）；主機狀態多帶直升機 `hl`（`scene.heliSync()`），不是主機收到主機的交給 `scene.applyHeli`（S35）；`parseCollapses` 取別人開飛機撞倒的樓給 `scene.collapse(key, 連線編號)`、自己的 `takeCollapses()` 進 `pendingCollapses` 放進狀態 `cl`（S63，有倒塌時一定送）；`parseBooms` 取別人火箭的爆炸位置給 `scene.boom`、自己的 `takeBooms()` 進 `pendingBooms` 放進狀態 `bm`（有爆炸時一定送），`parseShots` 取別人火箭、手榴彈的彈道給 `scene.ghostShot`、自己的 `takeShots()` 進 `pendingShots` 放進狀態 `sh`（S35，有彈道時一定送），`allowHit` 照 `lastHits`（連線編號:武器 → 額度 `HitBudget`，`dropPeer` 時清掉那個人的）擋太快的；被打的人不檢查距離、對方狀態、有沒有隔牆（使用者決定：內部使用相信大家，所以改過前端的人可以隔空打人）；血條、槍在開車時藏起來，再 `scene.takeHit`；行走說明多了「左鍵 出拳 · E 準心對到的建築開單」；命中標記（S35 射擊回饋）：場景的 `hitMarker(kill)` 事件把 `hitMark` 的 `n` 加一（換 key 重播），準心上閃紅色 ✕（`data-testid="city-hit"`），打倒時 `.hit-mark--kill` 大一點、停久一點；`prefers-reduced-motion` 時命中標記與被打閃紅改成 `steps(1, end)` 不漸變但照樣停留（原本縮成 0.01 秒等於看不到）；開槍與選盤（S35-3）：場景的 `wheel` 事件設 `wheel`（開著時是指到的那格、還沒指是 null、關著 undefined），畫面中央七格（`WHEEL_ITEMS`，照 `wheelAngle` 排一圈，跟 `wheelSlot` 一樣：拳頭、小刀、手槍、步槍、狙擊槍、火箭筒、手榴彈，盤 380px、格子 84px 才不會疊在一起，S73 起七種都一直有、不再灰掉，`data-testid="city-wheel"`；S35 拿掉 1～4 快捷鍵，說明改成「按住 Tab 換武器」）；`scope` 事件設 `scoped`，狙擊鏡是圓外塗黑加十字的 `.scope`；行走說明改成「左鍵 攻擊 · 按住 Tab／1～4 換武器 · 右鍵 狙擊鏡」；槍（S35-2）：場景的 `weapon` 事件設 `weapon`、`ammo`、`reloading`，拿著武器時血條上方顯示「名稱 · 彈匣 / ∞」（S73 起備彈無限）（`WEAPON_LABELS`；小刀只有名稱；換彈匣時「換彈匣中…」），選盤每格也是「彈匣 / ∞ 發」；行走說明 R 寫「電梯／換彈」、E 縮成「開對到的單」（加了換彈後擠成兩行）（`data-testid="city-weapon"`）；`applyTrafficEvent(ev, 連線編號)`（撿槍要知道是誰）；被撞死（S33）：場景的 `death` 事件設 `dead`（S36 起是設 `deathCause`、`dead` 由它算），死亡期間 `.stage--dead` 讓 canvas 轉灰變暗（`filter` 1.2 秒轉過去），中間一條半透明黑帶浮出大字（`data-testid="city-wasted"`，`aria-hidden`，自己設計的樣式，0.7 秒後淡入縮放；`prefers-reduced-motion` 時大字與轉灰都不動畫）；螢幕閱讀器靠一直存在的 `.sr-only` `aria-live` 區塊換文字（`v-if` 整塊插進來大部分不念），準心、上車提示、「點一下繼續走」都藏起來，按 T 也開不了手機（「前往」會把屍體瞬移走）；補血零食（S36-6）：主機的廣播多帶 `sn`（`snackState`），不是主機收到主機的就 `parseSnacks` 後 `applySnacks`；`hp` 事件一次補 5 以上（回血每次只補一點）時 `healFlash` 加一，畫面邊緣閃綠（`.heal-flash`，跟 `.hurt-flash` 共用動畫、減少動態時一樣縮短）；頂樓跳傘（S36）：`death` 事件改成給怎麼死的（`deathCause`：`hit` 被車撞或被打倒、`fall` 摔死；`dead` 是它不是 null），朗讀文字摔死是「你摔死了」、其他照 S35 的「你倒下了」；場景的 `tower` 事件設 `towerHint`：門口、頂樓、空中的提示（自由落體含「WASD 微調方向」、開傘後含「空白鍵 收傘」）在上下車提示再下面 40px（`tower-hint`，兩個可能同時出現；自由落體時變紅提醒開傘），搭電梯（`riding`）時 `.stage--elevator` 讓 canvas 變暗模糊（0.3 秒）、中間是電梯樓層顯示（`data-testid="city-elevator"`，`aria-hidden`），樓層數字用 `requestAnimationFrame` 照 `ELEVATOR_SECONDS` 的真實時間從 1F 跳到頂樓（下樓反過來，頭尾慢）；搭電梯、頂樓、空中不能開手機和地圖（同死掉，「前往」會把人瞬移走），門口可以；多人在線（S32）：`onCity` 收到的用 `parsePeer` 驗過，記在 `online`（一般的 Map，連線編號 → 帳號、模式、在不在背景、最後收到時間、這秒收了幾個車流事件；同一人兩個分頁算兩個；有人進出、換模式、切背景才加 `onlineVersion` 讓名單重算，`seen` 每則都變，放進響應式會每秒重排幾十次），名字用 `people.nameOf(user)`（伺服器補的 id，不信對方送的名字），角色用對方送的、不認得就 `avatarOf({ id: user, avatar: null })`，再 `scene.setPeer`；`left`、`off`、`STALE_AFTER` 秒沒消息就 `dropPeer`（對方最後一則是背景分頁 `bg: 1` 時等 `HIDDEN_STALE_AFTER` 90 秒：Chrome 把背景分頁節流到約每分鐘送一次，照 5 秒算名單會一直跳出沒在玩的人，2026-11-25 使用者回報）；`setInterval(SEND_EVERY)` 送 `scene.myState()`，跟上次一樣而且不到 `IDLE_EVERY` 就不送；分頁在背景時狀態多帶 `bg: 1`（照樣顯示，使用者決定）；離開頁面送 `{m:'off'}` 再 `leaveCity()`；車流主機（S32-3，`trafficHost()`）：`online` 裡不在背景的人加上自己（自己在背景就不算）裡連線編號最小的——背景分頁不跑畫面也不跑車流，當主機的話大家的車每秒被拉回凍住的那包；每次送之前、收到別人的狀態時都 `scene.setTrafficHost(主機, online 是空的)`（第二個參數是「城裡只有自己」，死亡慢動作用），主機而且有別人在時每次都帶 `t: scene.trafficSnapshot()`；不是主機時收到主機的 `t` 就 `scene.applyTraffic`，主機收到別人的 `e`（一則最多 `MAX_EVENTS` 10 個、每人每秒最多 `EVENTS_PER_SECOND` 5 個）逐一 `scene.applyTrafficEvent`；自己的 `scene.takeTrafficEvents()` 先進 `pending`，`sendCity` 真的送出才移掉（斷線重連中不會丟）；擊殺通知（使用者要像 CS 那樣，`CityKillFeed`）：場景的 `kill` 事件（自己死了）`sendCity(packKill(k))` 送給大家、自己也加一則；收到時先 `parseKill`（在 `parseChat` 前面，是擊殺就不交給 `parsePeer`），死者名字照 `e.user`、兇手照連線編號在 `online` 找帳號（`nameOfConn`，是自己就用自己的名字，找不到是「？」），兇手或死者是自己就 `mine`；只留最近 `KILL_KEEP` 5 則；聊天（S35，`CityChat`，使用者決定不保存）：Enter 開輸入框（在 `onPhoneKey` 聽；焦點在按鈕、連結上不攔，不然鍵盤按不了「走進城市」；詳細面板開著、選落腳點時不開），打字時跟手機一樣 `setPaused`；送出是另一則 `sendCity({ chat })`（不併進狀態），伺服器照城市訊息轉給在城市頁的人、不存；收到時先 `parseChat`，是聊天就不交給 `parsePeer`（聊天那則沒有位置，交給它會被當成壞資料把人移掉），名字照樣用 `people.nameOf(user)`；送出、收到都再 `scene.say` 在說話的人頭上冒泡泡；`chatLines` 只在記憶體留最近 `CHAT_KEEP` 50 則，離開頁面就沒了；送不出去（斷線）提示、不加進自己的紀錄；左上角在線名單（`data-testid="city-online"`，名字＋俯瞰／走路／開車／直升機／搭直升機／搭車，沒人時不顯示；整塊 `pointer-events: none`，只有按鈕點得到）；跟隨（S49，使用者決定只在俯瞰時）：自己在俯瞰、對方不是俯瞰時名字旁有「跟隨」（`data-testid="follow-<連線編號>"`，`aria-pressed`），按了 `scene.follow(id)`、再按或 Esc（詳細面板開著時 Esc 先給面板）`scene.follow(null)`，`followId` 由場景的 `follow` 事件設（他離開、回俯瞰、自己走進城市時場景會自動停、發 null）；點建築推 `/city/:key` 開 `IssueDetail`，`onUpdated` 立刻重建城市（狀態改了外觀馬上變），關面板時重新載入（點數、狀態改了樓層要更新；hover 提示的 Sub-task 欄照清單資料的 `children_done`／`children_total`，S178 起樓層不再是子任務），鏡頭不重設；遊戲內手機（S31，`CityPhone`）：場景暫停時不處理按鍵，所以 T 在這裡的 window keydown 聽（輸入框、組合鍵、`e.repeat` 不算），`scene.player()` 不是 null（走路、開車）而且詳細面板沒開才開，開著時 T 或 Esc 關；打開時記下 `phoneFrom`（人的位置，算距離用），按「回到俯瞰」時先收起（飛回去的途中「前往」用不了），模式離開 `walk` 也收起；手機開著時不顯示「點一下繼續走」（沒有遮罩，點了會鎖游標）；「前往」失敗時提示稍後再試；「開單」先關手機再推 `/city/:key`、「前往」`scene.travelTo` 成功就關手機；Sprint 分頁的我的點數＝進行中 Sprint 裡指派給我、`SPRINT_TYPES` 的單用 `sumPoints` 加總（跟看板一樣）；小地圖（S34，`CityMinimap`）只在 `cityMode === 'walk'` 而且全螢幕地圖沒開時掛（飛行中它自己藏），圖例（`CityLegend`）改成 `cityMode !== 'walk'` 才顯示（同在左下角，走路時在手機的「圖例」分頁）；黃框的任務＝`phoneTasks` 的單號（跟手機同一份），`selectedTask` 由手機 `select` 切換（再點同一張取消），那張不再是我的任務時清掉；兩者的底圖是同一個 `mapBase`（`computed` 呼叫 `makeBase`，惰性，俯瞰時不畫）；全螢幕地圖（S34，`CityMap`）跟手機同一個 keydown 聽 `M`，條件跟 T 一樣（含被撞死期間不能開），手機和地圖同時只開一個（開著一個時按另一個的鍵就換過去），開著時 M 或 Esc 關；暫停改成 `watch([openKey, phoneOpen, mapOpen])` 統一 `setPaused`（不要在 `setPhone`／`setMap` 裡各自算）；開單、前往走 `overlayOpenIssue`／`overlayTravel`（先 `closeOverlays`），地圖的「標記」跟手機同一個 `selectTask`；郊區聖地（S38-2 起）：場景發 `temple` 時照聖地開 `CityTemple`（媽祖廟）或 `CitySansa`（山寺，給 `staleIssues`）（`templeOpen`，Esc／E 關），打開那一刻挑「今日宜處理」；光明燈只在線上同步：`lamps` 主機的才準，自己點的燈主機直接 `addLamp`、不是主機放 `pendingLamp` 跟狀態一起送 `lp`（送出去才清），主機收 `lp` 時帳號用連線上的、內容截 `LAMP_LABEL`，每人最多 `LAMPS_PER_USER` 盞（再點換掉自己最舊的），跟車流一起廣播 `lm`，不是主機照 `lm` 整份換掉；燈數 watch 給 `scene.setLamps`；教堂（S38-3）照聖地開 `CityChurch`；獻燭跟光明燈同一套：`candles` 主機的才準，不是主機放 `pendingCandle` 跟狀態送 `cp`，主機 `addCandle`、跟車流一起廣播 `cd`，燭數 watch 給 `scene.setCandles`；坐長椅呼叫 `scene.sitPew()`，失敗提示「長椅都坐滿了，或你不在教堂裡」；媽祖廟、山寺面板的 `rite` 交給 `scene.startRite`（參拜、擲筊時角色做動作，大家看得到），`CAR_HINT_TEXT` 多了站在參拜定點上的 `rite-censer`、`rite-jiao`、`rite-mat`；參拜補血（S38-6）：五座面板都給 `bless-left`（開著時每秒問 `scene.blessCooldown`）、`bless` 事件交給 `scene.blessed`，補到了提示「參拜完成，血量補滿了」；完成一次參拜的是：媽祖廟插香、山寺三拜圓滿或敲木魚、教堂祈禱結束、神社參拜走完、金字塔打坐起身；音效（S38-7）：第一次點擊或按鍵時 `unlockSound`，場景的 `sanctuary` 事件交給 `setSacredAmbient`（也顯示「聖地裡武器收起來了」），換主題 `setSoundNight`，右上角「聲音：開／關」（`city-sound`）切 `setSoundMuted`、記在 localStorage，離開頁面 `disposeSound`；聖地面板開著時不顯示上車、參拜定點的提示（`car-hint`，會蓋住人物）；聖地面板不併進暫停（參拜時也能走動），場景的 `templeAway` 收起面板；臨場模式 `immersive`（面板開著時右上角「臨場模式」，`city-immersive`）交給 `scene.setImmersive`，`.stage--immersive` 四周暗角、面板淡掉滑鼠移上去才清楚，關面板就關掉；打掃消通緝（S50-7）：場景的 `cleaning` 事件設 `cleaning`，血條上方顯示「先找 NPC 領打掃用具」／「打掃中…」／「打掃消通緝（平常是「幫忙打掃」，照事件的 `wanted`）：還剩 n 堆」與進度條（`city-clean`），`CAR_HINT_TEXT` 多了 `tool`、`sweep`；NPC 表情的樣式 `.city-npc-mood` 在不加 scoped 的區塊；五座面板都靠右，`templeOpen` 變了就 `scene.setRiteView`（鏡頭轉到人物前側方）；教堂、神社、金字塔面板的 `pose` 也交給 `scene.startRite`（神社鞠躬、拍手合掌，教堂祈禱合掌、阿們鞠躬，金字塔打坐跪坐、起身鞠躬）；場景的 `jiaoLanded` 讓 `jiaoLanded` 加一，給媽祖廟面板的 `landed`，`paperIn` 同理給 `paper-in`（金紙進爐才出火的聲音）（擲筊後等筊落地才揭曉結果、出聲，求籤確認也是）；山寺面板的 `tap`（帶念珠或木魚）交給 `scene.tapRite`；五座面板的 `go` 交給 `scene.goToSpot(templeOpen, 點位)`，教堂的 `dove` 交給 `scene.releaseDove`、`stand` 交給 `scene.standFromPew`、`stop` 交給 `scene.stopRite`、金字塔的 `stop` 交給 `scene.stopRite`；神社（S38-4）開 `CityShrine`（`rite` 交給 `scene.shrineRite`，繪馬數建立場景後照 `loadEmas` 給一次、之後照 `ema` 事件給 `scene.setEma`）；金字塔（S38-5）開 `CityPyramid`（給進行中的 Sprint，`tomb` 交給 `scene.openTomb`）
- `CityView.vue` 的通緝（S56）：場景的 `wanted` 事件設 `wanted`（星數、閃不閃），遊玩模式才掛 `CityWanted`；狀態多帶追自己的警察 `po`（`scene.policeSnapshot()`），收到別人的照 `parsePolice` 交給 `scene.setPeerPolice`（沒帶就收掉）；打到別人的警察（2026-11-03）：`scene.takePoliceHits()` 進 `pendingPoliceHits` 放進狀態 `ph`（有就一定送、送出去才清），收到的 `parsePoliceHits(data, 自己的連線編號)` 照 `allowHit`（`連線編號:po:武器`，撞的照 `punch`）擋太快的再 `scene.takePoliceHit`
- `CityView.vue` 的時速表（S54）：遊玩模式才掛 `CitySpeedometer`，它的 `visible` 設 `speedoShown`，給 `CityChat` 的 `raised`（右下角有時速表時聊天往上讓開）
- `CityView.vue` 的城市居民（S53）：主機的廣播多帶 `rs`（`scene.residentSnapshot()`，跟 `sn` 同一段），不是主機收到主機的 `rs` 交給 `scene.applyResidents`（場景驗過才換）
- `CityView.vue` 的遊玩模式（S52，`@/play` 的 `PLAY`）：關閉時不顯示「走進城市」、聲音開關、聊天、擊殺通知，Q、Enter 不理，不載角色（`myAvatar` 是 null），不訂 `onCity`、不跑送狀態的 `presence`、離開時不送 `{m:'off'}`／`leaveCity`（送了伺服器就會把這條連線當成在城市裡），說明列只剩「拖曳旋轉、滾輪縮放、點建築看單」；在線名單、手機、地圖、小地圖、聖地面板都靠走進城市或城市同步才出現，自然不會有
- `CityView.vue` 的遊戲時間與四季（S84、S85，見 `city/atmosphere.ts`、`city/season.ts`）：**畫面上不顯示時間也不顯示季節、也不讓使用者選季節**（2026-11-04 使用者要求拿掉 HUD 時鐘與季節鈕；時間與季節只是城市自己的樣子，季節照真實日期）。`tickClock`（每秒，只有 `PLAY` 才建 `setInterval`）只更新 `nightNow`：聖地的夜晚環境音，行走時看夜色（`clockNight()` > 0.55 夜晚、< 0.45 白天、中間維持原狀，遲滯：黃昏時環境音不會一直開開關關），俯瞰照深淺色（`setSoundNight` 的 watch 同時看 `theme.isDark`、`cityMode`、`nightNow`）；頁首的深淺色切換在遊玩模式照常可用，只影響介面。**網址 `?time=21:30`、`?season=winter` 只有開發時有效**（`import.meta.env.DEV`，正式建置整段不會進去；測試、截圖用，改了網址也會跟著換）
- `CityView.vue` 的賽道計時（S88-3）：場景的 `lapTimer` 事件（`LapTimer`）存在 `lapTimer`，右上角（通緝星星底下）`.lap-timer` 顯示哪條賽道與第幾圈、這圈時間（`lapTime` 照 m:ss.d）、檢查點幾 / 幾、上一圈、最佳；只在 walk 模式、沒死時顯示（`data-testid="city-lap-timer"`）
- `CityView.vue` 的多人競賽（S88-4）：`race = useCityRace(...)`（宣告在 `scene` 之後），收到的城市狀態交給 `race.receive`、`dropPeer` 時 `race.drop`，每次送狀態前 `race.tick()` 拿 `rc`／`rp` 放進狀態；手機傳 `race` slot 放 `CityRaceApp`，畫面上掛 `CityRace`；`onPhoneKey` 的 Y／N 交給 `race.key`（聊天開著時不理）
- `MembersView.vue`：admin 的成員管理（角色：成員／管理員／檢視者／新人〔S246〕；標籤文字與顏色查 `ROLE_LABELS`、`ROLE_TAG_TYPES`，選項也從 `ROLE_LABELS` 產生），`n-data-table` 列出帳號；新增與編輯共用一個 modal（`editing` 為 null 是新增）；編輯時密碼留空代表不重設；編輯自己時角色與啟用開關停用、不顯示重設密碼（改自己的密碼走頁首選單）；Email 清空時送空字串（送 null 後端會當成不改）；停用中、不是自己的列多一個「移除」（popconfirm；名下有單時提示張數，張數從 `people` store 的 `assigned_count` 取，所以 mount 時也 `people.ensure()`），移除後不再出現在清單與篩選，舊單仍顯示名字；移除成功要自己 `people.refresh()`（自己造成的即時通知會被忽略，不重抓的話同一個分頁的篩選還會有這個人）
- `TokensView.vue`：個人 API token（`/tokens`，頁首選單進來）；`n-data-table` 列名稱、開頭幾碼、權限、建立、最後使用、到期，撤銷用 popconfirm；建立 modal 選名稱、唯讀／可讀寫（檢視者停用、一律送唯讀）、效期（30 / 90 / 365 天、不過期，`NEVER`＝0 送 null）；建立後同一個 modal 改顯示原文（`data-testid="created-token"`，只顯示這一次）與「複製」，modal `@after-leave` 時清掉原文——http 部署（非 localhost）沒有 clipboard API，失敗時提示手動選取；頁面說明連到 `/api-docs`，建立後的對話框裡的連結開新分頁（`router.resolve` 取網址；在這裡跳頁會讓還沒存的 token 消失）；S152：管理員多一個「用途：績效評核專用」勾選（`token-reviews`，送 `reviews`，非管理員一律送 false、後端也擋；勾了自動切成可讀寫，唯讀的填不了評核），清單「權限」欄多藍色「績效評核」標籤
- `ApiDocsView.vue`：API 說明（`/api-docs`，所有登入者）；build 時用 `?raw` 讀 repo 根目錄的 `docs/api.md`，用 `renderMarkdown` 渲染，內容只維護那一份；`export IINI_URL=` 那行換成 `window.location.origin`；「複製全文」（http 部署沒有 clipboard API 時提示改用下載）、「下載 Markdown」（`iini-api.md`）——網址打開的是前端頁面，AI 抓不到內容，要給 AI 就複製或下載原文；表格與程式碼的樣式寫在本檔（用 `--iini-*` 變數）

- S86：看板、Backlog、單的上方一致：標題都用 `components/PageHeading`（說明在標題下一行），篩選列都用 `FilterBar`（看板也改用），開關放 `view` slot 的 `ViewOptions`（順序固定），間距由兩個共用元件決定、頁面不再自己寫 margin（單清單是 flex `gap: 12px`，所以 `.issue-list > .page-heading`、`> .filter-bar` 扣掉 gap，第一個 `.group` 不加 margin-top）。看板：篩選從標題列移到下面、多搜尋框與「指派給我／未指派／清除篩選」，篩選（搜尋、專案、負責人）存 `useFilterPrefs('board', …)`（格式沿用 `BacklogFilter`、比對用 `matchesFilter`，載入時 `pruneAssignee`、`pruneEpics`；S76 的「看板不存」不再成立），標題說明多「符合 N 張 · 共 M 張」（`board-count`）。單清單：標籤多選（`filters.labels`，API 送多個 `label`；點列上的標籤是加進篩選），篩選中標題寫「符合 N 張」（後端篩選，拿不到總數，所以不寫「共」），分隔線拿掉。三頁沒有篩選時「清除篩選」停用（單清單的包含已完成、只看已刪除也會被它還原，所以也算）。「子任務負責人也算」改用 `sprints/SubtaskAssigneeSwitch`

## 慣例與約束

- 檢視者（`auth.canEdit` 為 false）：進不了城市頁（路由 `meta.writer` 擋，2026-11-04 使用者決定，推翻 10-30 的「檢視者可以俯瞰」；`CityView` 裡的 `canEdit` 判斷只是保險）；清單、Backlog 不顯示「新增單」，名稱目標與「移到」下拉停用，看板卡片不能拖（`:draggable` 關掉之外，`drop()` 開頭也擋：拖選取的文字仍會觸發卡片的 dragstart）；新增修改入口時要一起擋
- 建立／開始／結束 Sprint 只看 `auth.isAdmin`（成員也看不到；2026-10-29 使用者決定，成員常誤按）；「建立 Sprint」用一般按鈕、不用 `type="primary"`（UIUX 反映綠色太顯眼容易誤按）；Backlog 的「新增單」跟單清單一樣用 `type="primary"`
- `<script setup lang="ts">`；檔名 `XxxView.vue`
- 樣式裡的顏色用 `--iini-*` 變數，不寫死（深色模式，變數表見 `src/CLAUDE.md`）；看板固定的欄位標題列用 `--iini-page`，要跟頁面底色一樣
- City 的 `load()`（2026-11-24 效能）：重抓後佈局 `JSON.stringify` 跟上次交給場景的（`builtLayout`）一樣、又不是 `fitCamera` 就不呼叫 `setLayout`——改描述、留言、Sprint、成員這類變更不影響城市外觀，原本每次同步都整城重建（清掉重畫全城與郊區），所有在城裡的人一起卡一下；篩選（`setDimmed`）照常、屋頂顏色走 `setOwnerColors`。`onUpdated` 自己重建時也記下 `builtLayout`
- 即時同步：Board、Backlog、City 訂閱 `issues`、`sprints`、`users`，IssueList 訂閱 `issues`、`users`；收到別人的變更就重抓（City 是 `load(false)` 鏡頭不動；Board、Backlog 是 `load(true)`＝quiet：不顯示載入遮罩，Backlog 也不重建 Sprint 名稱與目標的輸入框，正在打的字才不會不見），`onBeforeUnmount` 取消訂閱
- 所有頁面的 `load()` 都有遞增序號；自己改了資料（Board 拖卡片、Backlog 移單、面板 `onUpdated`）時把序號往前推，讓進行中、可能讀到舊資料的重抓作廢
- 子元件 emit 的事件要接 `load` 時寫 `() => load()`，不要直接 `@created="load"`（事件參數會被當成 `quiet`）

## 與上層的關係

由 `src/router/index.ts` lazy 載入，顯示在 `App.vue` 的 `<router-view />`。

- S51-4：Backlog 負責人篩選同步改為多選，可混選「我的」、多位成員與「未指派」；同欄位 OR，其他條件 AND，區塊總張數與點數維持未篩選數值。

- S51-4：看板負責人同步多選、支援搜尋與未指派，和 Backlog 共用 `matchesAssignee`；Sprint 點數不受篩選影響。

- S51-5：Backlog 以 `IssueAssigneeSelect` 直接修改負責人／指派給我；`editingRow`、`savingRows` 期間延後即時重抓，優先度／Sprint／負責人統一走 `patchRow`、依 key 更新當前清單；同列儲存中全部編輯入口停用，結束後 quiet reload；唯讀交由共用元件及後端權限檢查。

- S51-7：單清單、Backlog、看板、城市的負責人選單以 `usePersonLabel` 顯示使用者圓點；看板卡片也顯示圓點與姓名。

- S51 簡化：單清單 `setEditing` 統一選單開關與延後載入，狀態／優先度選項一次建立共用。

- S50-6：`CityView.vue` 把擲筊落地的結果、抽籤、金紙入爐、參拜完成、木魚／念珠、點燭與神社搖鈴事件送到 `scene.npcReact`；NPC 對話只在本機顯示。

- S58：`BacklogView.vue` 每個 Sprint 與 Backlog 區塊可展開／收起：預設全部展開（含空區塊），手動收合在背景更新時保留，放入工單時展開目標區塊；拖曳時用 `dragAutoScroll` 靠近邊緣自動捲動。`BacklogView`、`IssueListView` 標題旁顯示標籤（`IssueLabelFilterTag`），點標籤套用標籤篩選且不開詳情；負責人沿用共用搜尋浮層。

- S61：`BacklogView.vue` 的快捷鍵「指派給我」切換負責人篩選的 `me`、「未指派」切換 `none`，檢視者不顯示「指派給我」（篩選列的版面在 S70 起共用 `components/FilterBar`，見下）。

- S62：Backlog 列的點數（`.points`，36px 靠右）、單清單的點數欄（60px、標題與內容置中）、看板卡片（頁腳右側，跟負責人同一排：`.card-foot`，原本卡片完全沒顯示點數）、城市手機的任務卡（`.task-meta` 最前面，原本是「N 點／未估」文字）都用 `issues/PointsBadge`：沒估點是虛線「－」、大型工作不畫；城市 3D 的懸停提示框（`pointsText`）、Sprint 標題的加總還是文字。

- S68：`IssueListView.vue` 的「包含已完成」（`filters.includeDone`，預設 false，依帳號記在 localStorage，「清除篩選」還原）：API 照舊回全部，在畫面上過濾（`shownIssues`），所以能算「已隱藏 N 張已完成」（標題旁的綠色按鈕，點了等於打開開關）；自動包含（`doneForced`，開關顯示開且停用，滑鼠停上去有原因）：有搜尋關鍵字（免得找單回「查無結果」）、狀態篩選選了 Done、查看已刪除；剛改成 Done 的單（`keepDone`，`onUpdated` 加入、改回非 Done 就移除）留在清單裡，下次重新篩選才消失，不然一改狀態那列就不見。分區塊、表格、張數都吃 `shownIssues`；標籤選項取自載入的全部單（含被隱藏的已完成）再加上已選的標籤，已選標籤的單全是已完成被隱藏時選項才不會消失。admin 的「⋯」選單（`moreOptions`）：查看已刪除的單是模式切換不是篩選條件，所以收在選單裡，進入後篩選列出現橘色「正在看已刪除的單．離開」按鈕（不然沒有出口）；每列的「救回」不變。Backlog 沒有這個開關（見 S69）。

- S70：`IssueListView.vue`、`BacklogView.vue` 的篩選列都用 `components/FilterBar`（`#fields`、`#shortcuts` 兩個 slot；S86 起看板也用、多 `#view` slot，`divided` 拿掉），欄位 class 用 `filter-search`／`filter-select`／`filter-select--wide`；篩選條件用 `useFilterPrefs('issues' | 'backlog', …)` 存取，不再各自寫 localStorage；頁面自己的 CSS 不再定義篩選列的版面。要改篩選列的寬度或手機版換行就改 `FilterBar.vue`，兩頁一起變。

- S72：`BacklogView.vue` 的 `.status`、`.points`、`.assignee` 欄寬改用 `var(--iini-col-status)`／`var(--iini-col-points)`／`var(--iini-col-assignee)`（`App.vue` 定義），不再寫死 px；詳情子任務列的狀態欄也用同一個 `--iini-col-status`（原本是 92px，現在跟 Backlog 一樣 108px，標題區少 16px）。單清單的 `n-data-table` 欄寬（`width: 136` 等）是表格自己的屬性，沒有納入。

- S76：三個頁面都有「專案」（大型工作）篩選，用 `issues/EpicFilterSelect`、比對用 `issues/epicFilter` 的 `matchesEpic`，都是在畫面上過濾。單清單（`filters.epics`，跟其他條件一起依帳號記住、「清除篩選」還原）：先依專案縮小成 `epicScoped`，再決定要不要隱藏已完成，所以「已隱藏 N 張已完成」只算專案範圍內的；Backlog（`filter.epics`，選項取自 `load()` 另外抓的大型工作 `epicSummaries`，跟其他條件一起記住）；看板（S86 起是 `filter.epics`，跟其他條件一起依帳號記住；選項取自頁面已有的 `epics`）。專案下拉放在搜尋框後面。還原回來的專案篩選在載入大型工作後用 `pruneEpics` 丟掉已不存在的（被刪除或改成別的類型），不然下拉會顯示成原始單號、清單莫名全空（三頁都有，看板 S86 起）；單清單改專案篩選也會清掉 `keepDone`。

- S78：Backlog 與看板的負責人篩選納入子任務（`matchesAssigneeDeep`，資料來自清單回應的 `child_assignee_ids`）：Story 的負責人不是自己、但底下有自己的子任務時，這張 Story 也會出現（S79 起自動展開、只列符合的子任務，見下）；「未指派」只看單本身。**單清單沒有改**：它本來就會列出子任務，篩選時子任務自己就是一列，直接命中。

- S79：Backlog 與看板**可以展開子任務**（`issues/useSubtasks`＋`sprints/subtaskExpand`，這兩頁仍只載入 Story 層級的單，子任務展開才用 `GET /issues?parent=<單號,單號…>` 取，暫存在 composable 裡，頁面 `load()` 成功後 `subs.clear()`，`subs.track(rows)` 把畫面上展開的單一次載入）。Backlog：每列最左邊固定留一欄展開鈕（有子任務才有，`data-testid="row-expand"`，沒有的放空位，各列欄位才對齊），展開的子任務接在列下面（`SubtaskRow` row 版，狀態、點數、負責人用跟上面列同一組欄寬變數上下對齊，點一下開子任務詳情）；看板：卡片上的「子任務 0/11」變成按鈕（`card-expand`），展開在卡片裡（card 版兩行）。點展開鈕一路輪替、不會卡在某一格：只列符合的（自動展開）→全部→收起→回到只列符合（沒有自動展開的單：收起⇄全部）；工具列的「展開子任務」開關（`expand-switch`，打開／關閉時清掉先前一張一張點的結果）整頁展開，**一個請求取回全部**。**負責人篩選靠子任務才命中的單自動展開、只列符合的子任務**：Backlog 在最後一列右邊（Sprint 欄，子任務用不到的空欄位）放純文字「符合 1／11」不多佔一行（不是按鈕），看板按鈕直接寫成「符合 1／11」；手動收起要贏過自動展開。工具列另有「子任務負責人也算」開關（`subtask-switch`，個人偏好 `assigneePrefs.includeSubtasks`，Backlog 與看板共用、依帳號記住、「清除篩選」不重設）：關掉就只比對單本身，也不會自動展開。展開的子任務不能拖、不能勾選（跟著父層）。

- S91：onCity reset 時 dropPeer 清除所有名單及場景角色；突然遠端斷網仍以 5 秒無狀態逾時清理。

- S96：CityView 接 CityScene.charge 更新手榴彈準心蓄力圓弧；null 隱藏，0～1 顯示比例，滿力短暫亮起，閒置時顯示長按提示；搭直升機、飛機、列車時跟武器標籤一樣用 `(!piloting || inCar)` 隱藏。

## S101 單清單

- `IssueListView` 改用 `IssueListRows`，每個大型工作分組或不分組的清單都有表頭；子任務預設展開、可逐張翻轉，全域「展開子任務」切換時清空逐張結果，重新進頁恢復預設開。
- 上方分頁：分組每頁 20 個上層列、不分組 50 個；子任務跟父單不占頁數。頁碼依區塊保存，篩選變更回第一頁、結果縮減夾回最後一頁。
- 增加共用 `SubtaskAssigneeSwitch`，與 Backlog／看板共用 assigneePrefs。API 不提前按負責人排除父單，在前端使用 `matchesAssigneeDeep`；未指派只比本單。分組、包含已完成、兩個子任務開關維持攤開，管理者救回入口仍在 ⋯。
- 已完成列不淡化，保留狀態／點數／負責人就地編輯；已刪除模式點數唯讀。到期日無 icon、只有逾期紅色。

### 2026-11-09 排序與導覽

- `IssueListView.vue`／`BacklogView.vue`：表頭升冪→降冪→自訂／預設；個人排列依帳號存 localStorage，兩頁分開，不送工單修改請求。兩頁皆拖整列、不額外顯示拖曳符號；Backlog 沿用整列拖曳，同區塊個人排列、跨 Sprint 仍走共用排程 API。
- S109 的 `SortingTour.vue` 已在 S110 移除，改由 `guide/GuidedTour.vue` 與 `GuideTourHost.vue` 共用；舊完成紀錄相容。教學入口集中工作指南，不再自動彈出。
- 排序操作在 S110 簡化：有變動才在表格區塊標題列最右側顯示恢復預設按鈕；欄位、方向與拖曳順序依帳號、頁面保存，切頁／重新整理都保留。詳見 `docs/designs/2026-11-09-guide-center.md`。

### S110 工作指南與新手導覽

- `LabView.vue`（S193）：`/lab/:lesson?/:step?`（step 從 1 算，路由 `meta.bleed` 不留邊）包 `lab/LabCourse.vue`，換步驟 `router.replace` 改網址（可以直接分享某一步，不塞瀏覽器上一頁）；課不存在就開第一課。導覽列「實驗室」所有登入的人都看得到（內容不碰資料）
- `GuideView.vue` 提供 `/guide`、`/guide/:article`，可搜尋／分類（點目錄連結一律捲到文章開頭，點目前這篇網址不變也要捲，所以連結 click 也呼叫 `showArticle`）；入口是 App 右上角主題按鈕旁的書本圖示，HomeView 可主動開始教學。
- `guide/` 集中知識、票種提示、角色分流與導覽；完整流程由 App 的 GuideTourHost 跨頁承接。各頁只加 data-tour，不把步驟控制塞在頁面裡。團隊用大型工作區分專案。
- 新增單的類型下只放用途；描述編輯時才顯示完整寫作提示。完整說明見 `docs/designs/2026-11-09-guide-center.md`。

### 部署追蹤

- `DeploymentsView.vue`：網址 `?view=list|matrix`（導覽用）只暫時覆寫檢視（`mode` computed），不寫進 `prefs.mode`——2026-11-09 使用者決定，教學結束要回到原本習慣的檢視；自己點切換（`setMode`）才存偏好並拿掉網址上的 `view`。總覽未選專案時依大型工作分區；環境對照表先選專案。S155 起只列 In Review、Done 的父工單（狀態欄、狀態篩選、預設依缺少環境數排序，見 `deployments/CLAUDE.md`）；總覽下拉複選可編輯、矩陣唯讀（列=工單，欄=環境）。沒有環境仍保留工單列。
- 頁面沿用 PageHeading／FilterBar／ViewOptions，WorkTable 與工單／Backlog 共用 workTable.css。環境設定在 Drawer，新增／編輯在 Modal；子任務詳情不顯示部署欄位。

部署追蹤 S112 定案：總覽未選專案時分區顯示，環境對照表必選專案；單號／類型／標題／負責人排序與跨專案篩選，部署環境不排序。分頁位置比照工單頁，統計「X 張 · Y 個部署環境 · 共 N 頁」（只有多頁才顯示頁數）。不需部署與實際環境互斥。詳見部署設計文件。

S121 批次改環境：工單總覽（`mode === 'list'`）且 `auth.canEdit` 才有勾選欄（`canPick`），矩陣與檢視者沒有；勾選存在 `picked`（單號），工具列依專案分區各自顯示（未選專案時區塊收合就不顯示）。`runBatch` 送出時 `batching` 擋住 `load()`／`save()`，回應直接改列上的 `environment_ids`／`not_required`，失敗則重抓。細節見 `deployments/CLAUDE.md`、部署設計文件 S121。

S113：GuideView 的 journey／troubleshooting 新文章、部署導覽，以及九種操作示範（Sprint 排程／個人拖曳／跨 Sprint 拖曳為獨立文章）。示範共用 GuideOperationDemo；內容維護與無寫入原則見 guide/CLAUDE.md。

### S115 用詞與新手教學

- 畫面文字：狀態 Idea／In Review、類型 Epic／Sub-task、「工單」（含「新增工單」「N 張工單」「沒有符合的工單」；本文件舊段落的「單」「大型工作」「子任務」指的是同一件事）。BacklogView 等頁的開關叫「依 Epic 分區塊」「展開 Sub-task」。
- `GuideView.vue` 新手教學只放三顆主按鈕「開始新手導覽／怎麼接單？／名詞解釋」，排序與部署的互動導覽收在「更多教學」下拉（使用者 2026-11-09：按鈕太多看不出重點；文章在目錄裡就有，不另放按鈕）。
- S118：`GuideView.vue` 一篇文章可以有多支示範（`articleDemo` 陣列，`v-for` 依序顯示，`:key` 用示範 id）。

### S148 我的績效

- `ReviewView.vue`（`/reviews`，路由 `meta.writer`：檢視者導回首頁；導覽列「我的績效」只有 `auth.canEdit` 看得到，API 也擋）：成員寫年度自評（S150 起是 `ScoreSheet` 考核表＋`SelfNotes` 條列），只看得到自己的。右上年度選單（`yearOptions`：寫過的＋今年、明年）、「儲存草稿」「送出」（送出前先存；已送出時按鈕叫「儲存並重新送出」），唯讀時（`canEditSelf` 為 false）兩顆都不顯示、輸入框 `readonly`。存檔回 409（主管剛開始評核）就重新載入變唯讀。切年度、離開頁面（`onBeforeRouteLeave`）時有沒存的修改（`dirty`，比對上次存檔的 JSON）先 `window.confirm`，關分頁靠 `beforeunload`。存檔中年度選單停用；`apply()` 遇到不是目前年度的回應就丟掉（存檔途中切年度時，不能把別年的內容套進表單、下次存進錯的年）。`load()` 有遞增序號

- S150：兩頁改成考核表（唯讀時用 `filledItems` 拿掉空白的工作績效，成員沒列時顯示「沒有列工作績效」、主管也沒有空白列可評）——`SelfBasics` → `ScoreSheet`（成員可增刪工作績效列；管理員逐列填主管評核與主管意見）→ `SelfNotes`（四個條列）；成員存檔前 `withoutBlankSelf` 拿掉空白列
- S149：`ReviewView` 改用 `reviews/SelfForm`（S150 拆成 `SelfBasics`／`SelfNotes`）；面談完成（`done`）時藏掉單獨的「OEMI 自評」，改顯示「面談結果」：`ScoreSheet`（S150 前是 `RatingTable`）自評與主管評分並排、`GoalsTable`／`ConfirmChecks` 唯讀、「確認內容無誤」按鈕（`confirmMyReview`，按過顯示確認時間）
- `ReviewAdminView.vue`（`/reviews/admin`，路由 `meta.admin`，導覽列「績效評核」只有 `auth.isAdmin` 看得到，API 也擋）：年度選單（明年到四年前）＋ `n-data-table` 列大家的狀態（API 不列自己），點已送出的列開 `n-drawer`（`canOpen`：還沒寫、草稿都打不開，API 也對草稿回 403）：唯讀的 `SelfBasics`、`ScoreSheet`（主管評核與主管意見兩欄評核中可改）、`SelfNotes`、第 2 部分主管準備（回饋列可增刪）、第 3 部分面談紀錄（`INTERVIEW_STAGES`）、`GoalsTable`、`ConfirmChecks`；第 2、3 部分標「只有管理員看得到」。只有 `reviewing` 而且自己是開始評核的主管（`isOwner`：`reviewer_id` 等於自己）能編輯；不是那位主管時顯示「只能查看」提示（`review-admin-readonly`），轉換按鈕只剩「開始評核」；右上「儲存」與 `actions`（`adminActions` 過濾後）的轉換按鈕，轉換前 `window.confirm` 說明後果、評核中有沒存的內容先存，轉換回 409（別的管理員剛改了狀態）就重新載入抽屜。存檔前用 `withoutBlankRows` 拿掉整列空白的回饋與目標。關抽屜、離開頁面（`onBeforeRouteLeave`）、關分頁（`beforeunload`）有沒存的修改先確認；關抽屜同意放棄就清掉表單，並重抓列表
- S151：`ReviewView` 的「等級定義」預設展開（`default-expanded-names`）；「一、工作績效」考核表下面與 `SelfNotes` 的 slot 各放一個 `ReviewAttachments`（`filesBase`：有自評才有前綴，`before-upload` 傳 `save`，還沒存過時第一次上傳先存草稿），面談完成後「面談結果」的考核表下面也放唯讀的工作績效附件；`ReviewAdminView` 兩區都放唯讀的 `ReviewAttachments`（`adminReviewBase`）
- S161（使用者 2026-11-19）：整體評分從考核表拉出來用 `reviews/OverallScore` 獨立一區。`ReviewView` 評核前在「OEMI 自評」下面放「整體評分」（自評整體可改）；面談完成後在「面談結果」下面放「面談整體評分」（`review-overall`：自評、主管評分、主管意見、整體評價 `overall_comment`）與「面談中提出的問題或意見」（`review-questions`，`member_questions`）。`ReviewAdminView` 在考核表下面放「整體評分」（`review-admin-overall`，標「面談完成後成員看得到」，`v-model:manager="form.rating"`、`v-model:comment="form.prep.overall"`），第 2 部分的整體評價欄位搬過去；第 3 部分「成員提出的問題或意見」標明完成後成員看得到

### S120 統計頁

- `StatsView.vue`（`/stats`，路由 `meta.admin`，導覽列「統計」只有 `auth.isAdmin` 看得到）：用途是進度追蹤，畫面文字一律用「進度追蹤」「統計期間」的中性說法（使用者 2026-11-10 要求，避免壓迫感）。外觀照部署追蹤（使用者要求風格一致）：`PageHeading`（右邊「資料怎麼算」按鈕開 `n-modal`）→ `FilterBar`（統計期間 Sprint 多選，空＝全部含進行中，不存偏好；只在「成員進度」頁籤出現，專案完成度是目前狀態不受期間影響）→ 可收合的區塊標題（同 `deployment-group-heading`）＋ `WorkTable`。成員表用 `SortHeader` 排序（預設依名字，`stats/memberStats` 的 `sortMembers`），點名字開 `n-drawer` 看算進去的工單（`detailSeq` 防舊回應；換期間時重查）；頁籤（`ViewOptions` 的 radio，同部署追蹤）：「專案進度」（預設：專案完成度 `NProgress`；「每個 Sprint 完成多少」使用者看過後拿掉，Sprint 的進度改放 Backlog 區塊標題）、「成員進度」（成員表）——先看專案再看成員（使用者 2026-11-10）。工單總覽（狀態／類型／優先度張數）使用者覺得沒必要，已拿掉。「資料怎麼算」寫明資料限制，改後端算法要一起改。
- S120：`BacklogView.vue` 的 Sprint 區塊標題在「N 張 · X 點／已完成 Y 點（Z%）」左邊加 `NProgress` 進度條（`section-progress`，已完成點數 ÷ 總點數，沒有點數就不畫；Backlog 區塊沒有）。使用者要看 Sprint 進度，統計頁的「每個 Sprint 完成多少」改放這裡。

- S122：CityView 手機加入唯讀 CityGossipReader，最新留言 id 每 15 秒輪詢；已讀位置依帳號保存於 iini.gossip.read.<id>，山頂板與手機板載入最新頁後同步已讀，未讀以手機 app 紅點顯示。沒有全畫面即時通知。

- S122 後續：城市狀態可帶 gc（吃瓜群眾的絕對重生時間），每位玩家接收後交給 Scene／GossipLife 驗證合併；不使用居民的正編號 rs 或 npc 事件。

- S125：`CityView` 右上加「畫面：2D／3D」按鈕（`data-testid=city-view`，不限遊玩模式；`city/pixel/viewPref.ts` 存 localStorage），開著時呼叫 `scene.setView2d`、換 2D 的操作提示（左鍵朝滑鼠攻擊、按住 Tab 換武器、滾輪縮放），不顯示畫面中央的準心與「點一下繼續走」（2D 不鎖游標，游標就是準心）；武器標籤照常顯示。城市讀取畫面（`.boot`）也有 3D／2D 兩顆按鈕（`boot-view-3d`／`boot-view-2d`），跟右上角是同一個設定，讓會 3D 暈的人進城前就選好。

- S126：`CityView` 接場景的 `kaiju` 事件，上方 `.kaiju-timer`（`data-testid=city-kaiju`）顯示倒數、怪獸血條（每個人都看得到，別人變身時寫「某某變成怪獸了！」）、自己變身時的吐息能量條；`kaijuBusy` 提示同時只能一隻；自己變身時藏武器標籤；狀態多帶軍隊 `ar`（`scene.armySnapshot()`），收到的 `parseArmy` 交給 `scene.setPeerArmy`

- 被鎖定警告（2026-11-12 使用者要求，只要畫面不要聲音）：送狀態前 `scene.lockWire()` 放進 `lw`；收到每則狀態都 `setLockedBy(連線編號, parseLockWarn(...))`（沒帶 lw 就是解除，`dropPeer` 也清），`lockWarn` 取最高的：上方中間 `.lock-warn`（`data-testid=city-lock-warn`，`role=alert`）1 黃「有人正在鎖定你」、2 紅「你被鎖定了」、3 紅色閃「飛彈來襲」（減少動態時不閃），2、3 再加畫面四周泛紅 `.lock-edge`；只在 walk 模式、沒死時顯示；S179 起場景的 `policeLock(lv)`（警方戰鬥機）也走 `setLockedBy(POLICE_LOCK_ID, lv)`，`POLICE_LOCK_ID` 是 −2

- S128：`CityView` 收別人的倒塌 `cl` 時，除了城裡建築的單號也認城外地標（`scene.hasLandmark`：聖地 `site:種類`、基地 `base:i`），怪獸拆的聖地與基地建築大家一起倒。

- S129：`kaiju` 事件多 `npc`，電腦控制的怪獸標題寫「失控怪獸出現了！」；收別人的打擊時另外 `parseHits(data, npcKaijuId(自己))`（打自己召喚的怪獸，`連線編號:nk:武器` 一樣照 `allowHit` 擋）交給 `scene.hitNpcKaiju`
- S188：`kaiju` 事件多 `titan`（變的是巨人）：標題「巨人模式」／「誰 變成巨人了！」、能量條是蒸氣蓄力、說明改「左鍵按住蓄力、放開蒸氣爆發」

- S130：`CityView` 接場景的 `civic` 事件開 `city/CityCivic.vue`（市政大樓功能選單，`civicOpen`），選了冒險者公會設 `guildOpen`：第一次動態 import `@/guild/main` 再 `open({ exit: closeGuild })`（公會裡 Esc 回選單），關掉 `close()`；`civicOpen`、`guildOpen` 併進 `setPaused`，公會開著再 `scene.setCovered(true)`（照常模擬、不畫）；兩者開著時 `onPhoneKey` 不理按鍵；`CAR_HINT_TEXT` 多 `civic`（大門口按 E）。
- S130：公會開著時（`guildOpen`）送狀態的 `presence` 迴圈只送一次 `{m: 'off'}`（`inGuild` 記著）就不再送 3D 狀態——使用者要求進公會的人不該還出現在城市裡；別人照既有的 `off` 把他從場景與在線名單拿掉，關掉公會照常送、他從市政大樓門口回來。公會裡的位置與聊天是另外的 `{guild}`、`{chat}`；S190 地下城的房間清單 `{brawlLobby}` 也跳過（同房的同步走 `realtime.ts` 的 `onBrawl`，城市收不到）

- S201：車庫改裝——場景 `carModBay` 事件顯示「按 E 改裝我的車」（`car-mod-hint`），`carMod` 事件開 `city/CityCarMod.vue`（`carModOpen`，暫停城市、Esc 關掉並 `setCarModDraft(null)`），儲存走 `scene.saveCarMod`，回傳車款名稱就 `pickVehicle` 換手機「我的車」
- S131：`CityView.vue` 的「我的車」：`myVehicle`（`loadMyVehicle`）、`pickVehicle` 存 localStorage 並 `scene.setMyVehicle`；手機 `#garage` slot 放 `CityGarageApp`（只在 `PLAY`）；場景 `summon` 事件用 `message` 提示結果（`lost`：不是主機時主機沒停那台車，提示可以馬上再叫）；走路按鍵說明多「C 叫我的車」

- S136 召回所有人：`CityView.vue` 的 `onSummon` 收到別人（管理員）召回就 `summonToGuild`（收起手機、地圖、聊天、市政選單、放開游標、打開公會）並提示；網址帶 `?guild=1`（別頁通知按「前往」）時城市載好就打開公會、把參數拿掉

- S137：`CityView` 接場景的 `firework(kind, 距離)` 事件給 `sacredSound.ts` 的 `playFirework`（海上煙火的咻、碰，照距離延遲；只有在海邊才會收到事件），見 `city/CLAUDE.md` S137。

- S142 CityView：艦砲／舷砲操作提示、海戰合成聲音；艦砲不需鎖游標，操作時不顯示「點一下繼續走」覆蓋提示。

- 操作提示搬到左下小地圖上方（2026-11-17 使用者：不要在畫面中間擋遊戲；先放右下，但跟聊天混在一起不好讀，同天改左下）：`walk-resume`、`car-hint`、`tower-hint` 包在 `.hint-stack`（`left: 12px; bottom: 200px`＝小地圖 180px＋間距，由下往上疊、靠左），最上面的 `.scene-hints`（`display: contents`，Vue 不管裡面）交給 `scene.setHintHost`，場景把軍艦狀態列（`warship-hud`）放進去；`CityChat` 吃 `bottom`（取代 S54 的 `raised`），`chatBottom` 有時速表時 178、沒有 12。上面寫的「準心下方 120px」「準心上方」「上下車提示再下面 40px」是舊位置

## S156 游泳狀態

CityView 接 `swim` 事件顯示圈耐久、破圈體力與歸零即溺水提示；狀態列在畫面下方，避開上方海怪預警。溺水死因顯示 DROWNED。

## S157 GuideView 教學可見性

GuideView 使用登入者角色呼叫 guide/access.ts 和 searchArticles。分類、目錄、更多教學只來自可閱讀文章；未授權文章直連顯示找不到文章，不渲染內文與示範。我的績效教學限可編輯者，管理員評核和專用 Token 教學限 admin。

## S160 好市多搶購與電玩小屋 PS6 電視畫面

CityView 接 `ps6` 與 `loot` 事件，掛載 `CityPs6Modal`（開啟時暫停城市操作、支援 Esc 關閉與一鍵前往好市多 `scene.goToCostco()`），並透過場景的 `promptLabel` 事件（場景每格算 `costcoPromptLabel()`、有變才送；直接在模板呼叫的話坐下、換台時 carHint 沒變，畫面停在舊的「按 E 坐下」）顯示好市多棧板剩餘庫存、從搶購民眾手中搶奪、收銀台結帳及電玩小屋沙發互動提示。

## S171 住家筆記本

CityView 接場景 `notebook` 事件開 `CityNotebook`（`notebookOpen` 併進 `setPaused`，開著時 `onPhoneKey` 不理按鍵）；`notebookPlayers` 是 `online` 裡的別人照 `people` 找帳號。筆記本手寫出在線玩家的帳號（`write`）送 `sendCity(packDeathNote(連線編號))`（送不出去提示）、關面板、自己也 `scene.reap`；收到時 `parseDeathNote` 排在 `parseKill` 前面：不是自己就 `scene.reap(他)`，是自己就 `reap(null)`、`REAP_DELAY` 後 `dieByDeathNote(寫的人)`（`reaping` 擋重複）。

## S180 PS5 開賣搶購賽

CityView 接場景 `rush` 事件（`rushHud`）掛 `CityRush`（走路、沒死時）；主機每 0.2 秒另外送一則 `{ rush: scene.rushSnapshot() }`（不跟狀態合併，避免超過 32 KB），收到時在 `parseChat`／`parsePeer` 前攔下、是主機送的才交給 `scene.applyRush`；自己的事件 `scene.takeRushEvents()` 放 `rv`（有就一定送），主機收到交給 `scene.applyRushEvents`。開發時網址 `?rush=秒` 呼叫 `scene.setRushTest`。開賣鈴：場景發 `rushBell(at)` 就 `sendCity({ rushStart: at })`（送不出去提示只有自己這邊開賣），收到別人的在 `parsePeer` 前攔下、只收兩分鐘內的時間交給 `scene.setRushAt`；`CAR_HINT_TEXT` 多 `rush-bell`。場景 `rushHit(cause)` 設 `rushHit`（`{ cause, n }`，n 遞增重播動畫）給 `CityRush` 的 `hit`。

## S185 子母畫面

右上工具列「子母畫面」（`city-pip`，瀏覽器 `document.pictureInPictureEnabled` 才顯示），影片的子母畫面（只能看不能操作），按了先決定錄什麼（`pipSource`）：有 `getDisplayMedia`（https／localhost）就錄整個分頁（`preferCurrentTab`，Chrome 直接問分享這個分頁）——大螢幕、電視的 YouTube 是別的網站的 iframe，瀏覽器不准讀它的像素，只錄畫布那塊是黑的（2026-11-24 使用者截圖：沒顯示大螢幕）；沒有（正式站 http）退回 `scene.pipStream()` 只錄遊戲畫布並提示。錄好塞進隱藏的 `<video>` 再 `requestPictureInPicture`；分享對話框想太久、點按鈕的效力過了會被擋（`NotAllowedError`），分享留在 `pipPending`、提示再按一次。再按、關小視窗、瀏覽器的「停止分享」都收掉，離開頁面也收。能把整頁搬進小視窗還能操作的 Document Picture-in-Picture 一樣只有 https／localhost 有，沒做。Chrome 媒體面板的子母畫面按鈕抓的是電視／銀幕的 YouTube，不是遊戲。

## S189 大樓擺盪重蓋

CityView 載入時 `loadRebuilds`（`GET /api/city/rebuilds`，`parseRebuilds`；讀不到照原本的大樓畫）、`onDataChange(loadRebuilds, ['rebuilds'])` 收別人蓋完的，`rebuilds` 交給 `scene.setRebuilds`；`rebuildsSeen` 記看過的最新更新時間，重抓時有別人 30 秒內剛蓋完美（`isGrand`）的就 `scene.celebrate`（第一次載入不放）。場景 `rebuild` 事件設 `rebuildHud`：上方中間 `.rebuild-hud`（`data-testid=city-rebuild`）顯示第幾層與操作，`flash` 跳「完美！」／「太歪了，重丟」0.9 秒；遊戲中藏準心、武器標籤、浮框、「點一下繼續走」，`onPhoneKey` 不理按鍵（T、M、Enter 都不開）。`rebuilt` 先把自己蓋的放進 `rebuilds`（場景等這份才把那棟畫回來）、完美的放煙火並提示，再 `PUT`，失敗提示並重抓。走路時準心對到 Done 的大樓，浮框多「按 K 擺盪重蓋這棟」（`city-rebuild-hint`）；華麗版的那棟多「🏅 完美重蓋 by 名字」。

管理員重置（S189 後續）：場景 `resetRebuild` 事件 → `resetRebuild(key)`：`auth.isAdmin` 而且有紀錄才問 `window.confirm`，`DELETE /api/city/rebuilds/:key` 成功就從 `rebuilds` 拿掉（場景重建回原樣）；浮框 `city-rebuild-reset` 只給管理員。

- S183（2026-11-25）：CityView 在 `PLAY && auth.canEdit` 下提供 Messages、Match、Moment 三個手機 slot。Messages／Moment 接 `peachDay`、`peachMinute`；既有廚房、電視、夜店點歌及其他 slot 保留。Hop 尚未整合。

- S193：`CityView` 收場景的 `lab` 事件（市郊實驗室門口按 E）開 `lab/LabCourse.vue` 疊層 `.city-lab`（`labOpen` 併進暫停的 watch、`onPhoneKey` 先收 Esc，← → 由 LabCourse 自己聽；`labAt` 記看到哪一課哪一步）；提示文字 `lab`

- S195：CityView 掛 `CityAgeGate`（開著時暫停城市）、`answerAgeGate`／`pickAgeGate` 存 `auth.setAgeGate`，場景事件 `ageGate`／`bouncer`；手機 `CityPhone` 的 `age-gate` prop 只在遊玩模式給。

- S205 機場景點航線：`CityView` 的 `flightOpen`（場景 `flight` 事件開、Esc 關、暫停城市）掛 `city/CityFlight.vue`，同時 `scene.setSuspended(flightOpen)` 讓城市迴圈整個停掉、下飛機接著跑；細節見 `city/flight/CLAUDE.md`。

- S207 第 3 段：`CityView` 接場景 `combinerPilot` 事件設 `pilotHud`，駕駛中畫 `.pilot-hud`（`data-testid=city-pilot`，`z-index: 2` 才不會被城市標籤層蓋住；駕駛艙本身是場景畫的 3D，這裡只有面板）：上方面板有機體血、怪獸血（第 4 段前是空的）、必殺能量（滿了顯示 F！）、三個部位的狀態燈（誰在開、按了 F 變黃、離線變淡）、自己管的部位的按鍵說明與剩餘時間；`CAR_HINT_TEXT` 多 `combiner-pilot`，駕駛中跟出擊中一樣收起血條與武器，出擊名單在駕駛時藏起來。
- S207 第 3 段：駕駛中另外一個 `pilotSync`（每 `PILOT_EVERY` 33 毫秒）送 `{ cp: scene.pilotWire() }`，有變才送、沒變也每 0.25 秒補；收到的 `cp` 在 `parseChat`／`parsePeer` 前攔下交給 `scene.setPilotWire`。駕駛時準心換成 `.crosshair--pilot` 大十字。
- S209：`CityView` 在開發環境或建置時 `VITE_BENCH=on`、網址帶 `?bench` 時掛 `city/CityBench.vue` 跑效能基準（`benchOn`），其他情況不掛；用法見 `docs/designs/2026-11-30-city-retro-25d-perf.md`。
- S210：開發環境網址帶 `?retro=tilt|shear` 時掛 `city/CityRetroLab.vue`（`retroLabOn`），開 Retro 2.5D 樣板鏡頭並顯示調整面板；`CityBench` 不再收 `view2d`（量完由場景 `benchRestore` 還原）。
- S211：Retro Lab 面板比較過 A/B 人物方案（S213 起方案 A 移除，面板改成「Retro 畫面處理」開關，`&art=none` 看沒處理的反例）；`CityView` 沒有改動。
- S216：俯瞰提示在 Retro 時寫「拖曳平移」（等角不能轉）。
- S213：`CityView` 的畫面模式改成 `viewMode`（`3d`／`2d`／`retro`，`view2d`、`viewRetro` 是 computed）；`toggleView` 依序循環（`RETRO` 沒開時只有 3D、2D），載入畫面的兩顆按鈕走 `setViewMode`，`applyView` 呼叫場景的 `setView2d`／`setRetro`。Retro 時跟 2D 一樣藏準心、「點一下繼續走」、K 擺盪重蓋的提示，操作提示用 2D 那條（游標當準心）。Lab 面板不再自己關 Retro。

### S220 Sprint 紀錄

- `SprintHistoryView.vue`（`/sprint-history`，所有登入者，唯讀；導覽列在 Backlog 後面）：給每月工時表對照。`FilterBar` 放月份（`n-date-picker type="month"`，`v-model:formatted-value` 存 `YYYY-MM`，預設本月，`history-month`），`ViewOptions` 放「只看我的」（`history-mine`，預設 `auth.canEdit`，檢視者停用）；上方列出當月 Sprint 與實際區間、跨月 `n-tag`（`history-sprints`），下面照統計頁的可收合區塊標題＋`WorkTable`，每個專案一區（張數、點數）。資料：`/sprints`、`/issues?type=epic` 載一次，換月份並行抓各 Sprint 的 `/issues?sprint=<id>&type=…`，合併後 `parent=`（每批 200）抓 Sub-task 再 `assigneeWork`（Sub-task 的 Sprint 名稱照父單）；`loading` 初值 true，第一次載完前不顯示空狀態，`seq` 擋舊回應；「只看我的」在前端過濾 `assignee_id`。不訂即時同步（看的是歷史）。

- Backlog 勾選批次修改（2026-12-04 使用者要求）：勾選後標題列多「改狀態／改優先度／改負責人／移到 Sprint」四個下拉（`batch-status`／`batch-priority`／`batch-assignee`／`batch-sprint`，值永遠是 null，選了就動作），`batchPatch` 對看得到的勾選（`visibleSelected`，同拖曳）逐張 PATCH、值已一樣的跳過（移回 Backlog 照 `inBacklog` 判斷），改 Done 逐張走 `confirmCompletion`；結果只跳一則成功／失敗提示，勾選保留。**說明（description）刻意不能批次改**（使用者決定），只放簡單欄位；沒有新增後端端點。

- 城市畫質（2026-12-04）：`CityView` 右上「畫質：低／標準／高」下拉（`NDropdown`，`city-quality`），選了 `saveQuality(q, true)` 後整頁重新載入；場景 `qualityDrop` 事件（走路太慢自動降一級）更新按鈕並跳提示。細節見 `city/CLAUDE.md`。

- S239：`LabRecordsView.vue`（`/lab/records`）學習紀錄：管理員看全員總表（`lab-records-overview`，點名字或下拉 `lab-records-member` 換明細的人）、其他人只看自己；明細每課看到第幾步、看完日期、練習答對（`lab-records-detail`、總計 `lab-records-total`），進度條用 `NProgress`＋`stats/memberStats` 的 `percent`（同統計頁），管理員的明細直接用總表算好的那份；資料算法在 `lab/progress.ts` 的 `summarize`（只算有內容的課）。`LabView` 把「📊 學習紀錄」（`lab-records-link`）放進 `LabCourse` 的 `tree-head` slot。

- S229 盾牌絕對防禦：`CityView` 收到別人的 `sp` 時 `ghostSpell(s, e.from)` 多帶送的人（護盾泡泡跟著他）；魔法城的操作提示列改成目前真的有效果的招式。

- S244 魔法學院城的 C 輪盤只留掃把，手機不顯示叫車與車庫入口。進入傳送門選單仍沿用其他城市的換城網址。
- 展示版（`VITE_STATIC=on`）：`CityView` 右上角多一個「城市風格」下拉（`DEMO_CITIES`，見 `src/api/CLAUDE.md`），選了改網址 `?team=` 觸發整頁重載換主題。

- S229 噬光幽影：`CityView` 收場景 `redStars`（給 `CityWanted` 的 `red`，通緝星後面的紅星）與 `chill`（`.wraith-chill` 全畫面四周結霜，`opacity` 照它、只在走路時顯示）。

- S247 新人村：`CityView` 掛載時先抓 `/teams`，登入者是新人先 `auth.refreshUser()`，`cityFor` 算出的城市跟網址的 `cityTeam` 不同就 `window.location.replace` 到 `?team=`（主題是編譯期常數，要整頁載入）；場景 `school` 事件走 `openSchool`：同一個 `.city-lab` 疊層、上面多一排 `school-bar`（`city-school`，`GET /me/training` 的必修課，點了換課；開啟時跳到第一門還沒完成的課），關掉時新人重查一次，結業了就 `refreshUser` 並恭喜；提示文字 `school`。 S247-3：`updateStayIn` 照 `canLeave(auth.user)` 給 `scene.setStayIn`（`stayInText`：還差的課取 `lessonById` 標題冒號前那段），watch `[scene, 角色]`（immediate；新人且還沒抓過時先 `getMyTraining`），訓練所關掉沒結業也重算一次；只在新人村（`cityTheme.walled`）擋，沒有新人村時不擋；第一次抓訓練進度就已結業時先 `refreshUser`（角色變了 watch 會再跑）。
- S249 渡海：`CityFlight` 的 `sail(team, name)` 事件走 `sail`：關選單、`scene.sail(go)` 讓船出港，船開完（約 10 秒）`go` 設 `sailTo` 蓋上 `city-sailing` 讀取畫面（沿用 `.boot` 樣式）再 `window.location.assign` 到 `?team=`；提示文字 `ferry`。

- S246 新人：`MembersView` 角色多「新人」（`ROLE_LABELS`／`ROLE_TAG_TYPES` 綠色），選了才出現職類下拉（`member-track`，`TRACK_LABELS`：前端／後端／App／維運／UIUX／AI）；清單角色欄新人寫「新人・職類」（`roleText`）；職類只在角色是新人時送（空字串清掉），改回成員時不送、後端保留原本的職類；新增時直接帶 `track`。

- S250 CityView 以 spellLoaded 顯示目前法術名稱、蓄力和耗魔。成功施放神羅天征才記錄解鎖。新玩家進城時主機優先補送破壞。

- S250 CityView 訂閱 element，只有對波雙方顯示剩餘秒數、點擊數及自己使用的元素。離開時解除訂閱，連線重設時清掉對波。

- S251 CityView 的星星提示與魔法書一致，命中後由身旁法陣連射五秒，光束碰撞爆炸。

- S251 CityView 的 starColor 在放開左鍵時讀取 colorOf(auth.user)，無需重建城市。

- 讀取畫面卡住（2026-12-18 使用者：有些人卡在讀取畫面進不去）：`CityView` 的 `onMounted` 從建場景到 `setEma` 包在 try 裡，中間哪一步丟例外都照樣 `load(true)`（不然 `issuesReady` 永遠 false、停在「讀取工單」）；連場景都建不起來（`WebGLRenderer` 開不了）就不抓工單，`bootError` 顯示在讀取畫面（訊息有 WebGL 時改成白話：開瀏覽器硬體加速或換電腦）並附「重新整理」（`city-boot-stuck`）；進度 `BOOT_STALL_MS` 30 秒沒動（`bootMovedAt`，模型下載掛住）也顯示同一塊。shortcut：沒有真的逾時跳過，模型下載掛住只能重新整理；`CityScene` 迴圈或建城（`buildCity`）丟的例外不在這裡接。
