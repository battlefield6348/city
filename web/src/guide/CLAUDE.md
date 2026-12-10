# 工作指南與導覽（S110）

- S194：工作指南僅放工作操作；city-sea已移到城市內CityHelp，目錄／分類／搜尋／更多教學與舊直連不提供城市玩法。

> S115 起畫面用詞：Epic（原大型工作）、Sub-task（原子任務）、類型（原票種）、驗收條件（原完成條件）、工單（原單）。下面較早段落仍用舊叫法，意思相同。

- 所有文字使用繁體中文，先說用途再給短例子；讓第一次用工作管理工具的人也看得懂。團隊用大型工作區分專案，不用職務決定票種。
- `articles.ts` 是指南文章與分類的單一來源，正文為 Markdown；`issueTypes.ts` 是六種票種短說明、問題與範例的單一來源。`search.ts` 也搜尋共用票種內容。Story／Task 的團隊做法沒有硬性分界；Feature 依 S115 的現行規則收一批需求再拆 Story，不自創新限制。
- `IssueTypeHelp.vue`：新增視窗用 choice 模式，只顯示一句用途；描述編輯用 writing 模式，展開才有問題、範例與另開指南。不覆寫草稿、不加必填。
- `tours.ts` 放步驟、路由與角色條件；`GuidedTour.vue` 通用引擎；`GuideTourHost.vue` 是 App 內的完整導覽入口。完整導覽主動開始，`tourState.ts` 協調所有導覽不重疊。
- `GuidePracticePanel.vue` 只改 GuidedTour 每次開始新建的 practiceSession，上一／下一步保留同一張練習單；禁止業務資料寫入。檢視者沒有建立／修改練習。
- `useGuidePrefs.ts` 使用 safeStorage、保存狀態與步驟並相容 S109 的 `1`；GuideTourHost 的排序教學保留 S109 舊 key；所有教學入口集中 GuideView 的新手教學區，頁面不再使用排序選單，有變動才直接顯示恢復預設按鈕。詳細行為與儲存範圍見 `docs/designs/2026-11-09-guide-center.md`。

- `GuideAnnouncement.vue`／`useGuideAnnouncement.ts`：已上線團隊的一次性提示，查看指南／知道了／直接進指南會關閉書本圓點與卡片；按帳號存在目前瀏覽器，不跨裝置。

- `workExamples.ts` 集中八種工作面向的具體案例（含 PM／QA）；每例都有標題、工作與完成條件，子任務有父工單，Epic 共用專案範例。`WorkExamples.vue` 供指南／描述提示／導覽共用；搜尋包含全部案例。

## S113 操作示範與新手流程

- 新增 journey 完整工作範例及 troubleshooting 排查／儲存說明；articles.keywords 集中搜尋別名，支援部屬、推版、上線、找不到工單等問法。
- operationDemos.ts 是全部示範步驟的來源（S113 九種，之後加了附件 S114、接單 S115、看板 S118，部署示範 S117 多了環境對照表）；GuideOperationDemo.vue 共用瀏覽器示意框、手動上／下一步、播放／暫停／重播。首次播放先定位游標再計時，首步 3.5 秒、其他 2.8 秒，下一步換頁 4 秒、打字步驟停到打完再加 1.5 秒（`dwell()`）；不自動開始、不循環。
- 模擬畫面 aria-hidden＋inert，外部控制與步驟說明可由鍵盤操作／讀取；使用者減少動態效果時停用移動轉場。沒有 API client，假工單只用範例識別碼，不連結真實資料。
- 排程與拖曳必須反映工單在區塊間移動；個人拖曳要顯示順序改變，並明確說明僅自己可見。最後回到能看到結果的外層：開單／狀態回列表、描述回閱讀狀態、子任務回父單清單。
- 示範畫面要照真實頁面畫：工單頁（描述、進度、子任務）是全頁工單排版：標頭＋大標題、左欄描述／子任務／附件／留言、右欄基本資訊；列表頁（工單／Backlog／部署追蹤）共用真實的 PageHeading、FilterBar、區塊標頭（大型工作分區／Sprint 名稱日期目標／專案分區）與完整欄位；新增單是蓋在開啟它的頁面上的彈窗（`baseScreen`）。
- 示範工單的描述照團隊真實寫單的段落縮短（背景、依據、驗收條件 `[ ]`、已確認），2026-11-09 使用者嫌兩行範例不貼近實際；用一般文字、不用 `##`、`-` 等 Markdown 符號（使用者不一定是工程師）。工單頁仍經 `renderMarkdown`，顯示結果跟真實詳情頁一致。長內容打字會加快（整段約 `TYPING_MAX_MS` 4 秒），短欄位維持 `CHAR_MS`。
- 有選單或彈窗的示範一開始就保留高度（`hasMenu`／`hasForm`），步驟間外框不跳動；下一步要換頁（`pageOf` 不同）時多停到 4 秒，換頁淡入 300ms。
- 拖曳幽靈列量好來源列位置才掛上（ghostReady），避免剛出現時從 0 或上一輪的位置滑過來。
- 操作細節（步驟欄位在 `operationDemos.ts`）：控制項一律「點了才有反應」（2026-11-09 使用者要求）——游標移到目標後約 0.55 秒（`CLICK_AT`）才算點下（`reacted`），這時才打開下拉（`menuOpen`）、切換開關（`includeDone` 在點之前沿用上一步的值，列表結果一起變）、反白選項、欄位加強調框（`fieldClass`）；只看結果的步驟標 `look`，不算點擊、立即反應。下拉分兩步：點欄位打開，下一步「選項」沿用打開的選單（從後面按上一步回到選項步驟也直接打開）。新增單的選單從 select 本身往下展開、跟欄位同寬，類型固定 Story（S115 起示範也選 Story），`picked` 只記父層選過了沒。`typing` 的步驟逐字打出（`typed()`），自動播放停到打完再加 1.5 秒。曾加過跟著游標閃的點擊圈，使用者覺得像圓點跑來跑去而拿掉（2026-11-09），「點了」只靠控制項本身的反應表現，不要再加。減少動態效果時立即反應、直接顯示全文，也不延長停留。
- 換示範靠 GuideView 的 `:key` 重新掛載，元件內沒有 demo watcher；外框尺寸變了（ResizeObserver）只用 `locate(true)` 重新定位游標、選單、幽靈列，不算新的點擊（打字讓欄位長高也會觸發，不能因此重新觸發點擊反應）；用鍵盤按到第一步／最後一步時焦點交給播放鍵。`guide.test.ts` 對照元件原始碼檢查每步 target／選單錨點存在、狀態名稱屬於 `STATUS_LABELS`、打字步驟有字可打。
- 三種操作各自獨立文章：sprint-assignment／personal-order／sprint-move，不用同頁下拉切換。跨 Sprint 的放置預覽在表頭下方的工單區，不遮住區塊標題或欄位表頭。
- deploymentSteps 依角色提供唯讀／練習路線，導覽使用 /deployments?view=list 確保先看到總覽；`?view=` 只是這次瀏覽的暫時切換，不寫進個人偏好（使用者決定，見 views/CLAUDE.md）。排序教學的舊 storage key 保留，部署教學使用獨立 key。

## S114 附件上傳與貼圖示範

- `attachments` 文章配 `attachments` 示範：拖檔到附件區（`fileDrag`，檔案卡片跟著游標，點下後附件區出現虛線框與「放開即可上傳」，同真實 `IssueAttachments`）、`attachments` 列出附件、描述貼上截圖（`paste`：`uploading` 時游標處加「上傳中 1：image.png…」、儲存鍵變「上傳中…」並停用，`done` 換成 `![image.png](…)`），佔位與圖片標記直接呼叫真實的 `uploadingHolder`／`attachmentMarkdown`，不另寫一份。附件列包在一個 `attachment-file` 目標裡（指向剛上傳那步只有一筆，游標正好落在它上面）；圖示是刻意簡化的方塊，不照搬真實 SVG。`guide.test.ts` 檢查有條件才畫的目標（附件列、貼上的圖）只出現在畫得出來的步驟、上傳中的下一步就傳完並列進附件。
- 儲存後的圖片是示意圖（`.demo-screenshot`），不是真的圖檔；貼上的圖傳完就列進附件（真實行為 `onUploaded`），不是儲存後才列。
- 輸入框裡的圖片標記照實呈現，用說明文字告訴使用者「這行代表圖片，不用改它」（使用者同意，2026-11-09）。

## S115 用詞統一

- 名稱以介面為準：狀態 Idea／To Do／In Progress／In Review／Done、類型 Epic／Story／Task／Bug／Feature／Sub-task、「工單」（不寫單／工作單／票／開票／票種）、「驗收條件」（不寫完成條件）。英文詞與中文之間留一個半形空白。第一次出現的狀態可附中文（In Progress（處理中））；完整對照在 `glossary` 文章。
- Story／Task 團隊沒有硬性區分、系統行為相同，不要寫出替團隊發明的分界；Feature 是「收一整批需求再拆 Story、用 relates to 連回」。點數 1 點約 1 小時、一天約 6 點（使用者 2026-11-09 提供）。
- 搜尋要找得到舊叫法：`glossary`、`splitting`、`writing`、`examples` 的 keywords 留著「大型工作」「子任務」「開票」「完成條件」等。
- GuideView 新手教學：主按鈕只放新人需要的三個（新手導覽、怎麼接單？、名詞解釋），排序與部署的互動導覽收在「更多教學」下拉。
- `pickup`（怎麼接單？）照團隊做法寫（使用者 2026-11-09）：團隊領導者把工單開在 Backlog，成員到 Backlog 最下面的「Backlog」區塊認領（負責人選「指派給我」），**再拖進進行中的 Sprint**（不拖就不會出現在看板，這步最常忘）；開單的人估父層點數、多人分工時各自開自己的 Sub-task 並估自己那部分、做完改 In Review、Review 會議確認後由負責人改 Done；看板拖卡片換欄就是改狀態。示範是 `pickup`：Backlog 畫面（`dragsToSprint`，跟 drag-sprint 共用拖曳），負責人欄是 `row-assignee` 下拉。
- 「單」單獨出現也一律寫「工單」（「這張工單」「N 張工單」），使用者 2026-11-09 決定；替換時注意「單一」「單位」「單號」「單向」不是這個意思。
- 標題用台灣口語、短而直白（使用者 2026-11-09）：問句多用「怎麼…？」，不用「如何」；「與」寫「和」，「排入」寫「排進」；示範標題用「示範：…」。文章裡指向其他文章的連結文字一律用該文的標題，改標題時要一起改。

## S117 部署示範的環境對照表

- 步驟欄位 `view: 'matrix'`（點了才切換）、`project`（已選專案）維持原規則。選專案後不分區；範例-001 測試站顯示加入時間、正式站顯示「—」；範例-004 測試站是舊紀錄勾號、正式站有時間；範例-005 顯示不需部署。固定資料在 demoTracking.ts；游標目標為 matrix-time／matrix-legacy／matrix-empty／matrix-not-required。負責人只顯示名字，不是下拉。

## S118 新人視角重整

- 分類與順序：從這裡開始（start、pickup、workflow、planning）→ 把工作說清楚 → 安排和追蹤 → 遇到問題 → 參考（glossary、examples）。新人多半是接單的人，不是開單的人；開單相關（types、journey）不放在「從這裡開始」。
- 規則只有一套（使用者 2026-11-10）：接單的人自己拖進進行中的 Sprint；替別人排、排到之後的 Sprint 或移出才先確認；In Review 確認後由負責人改 Done。改相關文章時四篇（pickup、journey、sprint-assignment、sprint-move）要一致。
- 同一件事只寫一份，其他篇連過去：狀態表在 workflow、Story／Task／Feature 在 types。操作型文章先寫「怎麼做」，觀念與規則放後面；太細的規則收到文末「進階」。
- `articleDemo` 是陣列，一篇可以放多支示範（workflow：board、progress）。看板示範 `screen: 'board'`：欄位照 `BOARD_COLUMNS`，游標目標 `col-<狀態>`（由欄位產生，`guide.test.ts` 列在 dynamicTargets）、`board-card`；拖曳時卡片跟著游標（`.demo-board-ghost`）、原位半透明。
- In Review 的確認方式是團隊的 **Review 會議**（使用者 2026-11-10），不是個別留言找人；文章、示範寫「拖到 In Review，等團隊的 Review 會議一起確認，確認後由負責人拖到 Done」。會議頻率沒定，不要寫。
- 角色稱呼只用一套（S119）：「團隊領導者」＝開單、安排工作的人，有時是專案領導者（在「第一次使用」第一次出現時寫「團隊領導者（有時是專案領導者）」，名詞解釋也有；使用者 2026-11-10 不要用「主管」）；Sub-task 由負責的人自己評估、自己開、自己估點（使用者 2026-11-10），不寫主管、安排工作的人；「回報人」是畫面欄位，等於開單的人；「負責人」是做這張工單的人。內文不寫「頁首」，寫「畫面最上面那排」；一律寫「和」不寫「與」。Sprint 兩篇標題是「怎麼排進 Sprint？（用選的）／（用拖的）」。
- 範例的寫法（使用者 2026-11-10 認可，拆 Sub-task 那段）：小標直接說情境（「範例：一張工單分給四個人做」）；寫明誰開、誰做；例子用真的工單標題加前綴（`[設計]`、`[後端]`）；能對照的資訊用表格；最後一句話收尾（「這只是一個例子，不是每張都要這樣」）。不要用「跨職能合作」這類抽象詞。

## 部署環境管理與批次示範（2026-11-10）

- deployment 文章依序放 `environment-management`、`deployment`、`deployment-batch` 三支示範。管理示範包含選專案、側欄、新增／編輯表單、刪除確認，最後關閉側欄回列表；文案明列 Epic 詳情的另一個入口。批次示範包含核取方塊、工具列、兩層環境選單與四種操作，送出後清除勾選。
- `displayStep` 延後到點擊才套用畫面狀態；勾選造成工具列出現時重新定位游標，不能只靠外框 ResizeObserver。ResizeObserver 重量測不得取消新步驟的點擊計時。表單層級在側欄上方，游標在表單上方。
- 管理權限照 `auth.canEdit`（admin／member）；檢視者只能查看。已有部署紀錄的環境不能刪。取消不需部署不會復原被清掉的環境。

## 2026-11-13：部署時間、標籤與 Sprint 進度

- 現行環境對照表優先顯示加入時間，只有舊紀錄沒有時間才顯示勾號；「—」是未記錄，不需部署另顯示文字。加入時間是補紀錄時間，不等於實際上線時間。S117 段落已同步現行圖格與目標。
- deployment 文章現在有 environment-management、deployment、deployment-tags、deployment-batch 四支示範；planning 有 sprint-progress。deployment-tags 以既有 7 個紀錄示範可編輯標籤先 5 個＋2、hover 時間與完整選單；不模擬偷偷新增環境。
- demoTracking.ts 集中固定時間／環境範例與點數進度計算；Sprint 進度按點數，2／5=40%，不是按張數。無總點數不顯示進度條。
- hover 步驟同樣等游標移到後才反應；桌機示範完整顯示，不設 1100px 固定寬度；部署表格用彈性欄寬，窄畫面才在示範內橫向捲動並跟隨目標，不推寬整頁。實際業務寫入依然禁止。新版核對與本機驗證見 docs/designs/2026-11-13-guide-freshness-audit.md。

## S157 績效教學與角色可見性

- `GuideArticle.roles` 可選，未設維持全角色共用。`access.ts` 的 `articlesForRole`／`articleForRole`／`canReadArticle` 是權限唯一入口；GuideView 的分類、目錄、搜尋、更多教學和直連選文都依目前角色過濾。角色改變會清掉分類。
- `reviews-self` 限 admin／member；`reviews-admin`、`reviews-token` 限 admin。新手導覽的績效步驟也有 roles。檢視者仍能閱讀原有工作指南。
- 自評、評核與 Token 內容核對 S148～S152 現行程式；部署教學保留最新 S154 Shift 連續勾選、S155 只列 In Review／Done。
- 本段補文字文章和導覽，沒有新增自評的可播放操作示範或錄影，對外不要稱作已有教學影片。
- 非城市功能開發前後必做指南影響檢查，見根目錄 AGENTS.md 與 `tools/check-guide-impact.mjs`。改規則時同步檢查文章、導覽、operationDemos、practiceSession 與角色直連。

- S161：`reviews-self`、`reviews-admin` 兩篇改寫可見範圍——面談完成後成員看得到整體評價與自己在面談中提出的問題或意見；管理員文章說明在「整體評分」區填主管整體評分、主管意見、整體評價。互動示範與導覽沒畫到整體評分，未改。

- S220：`articles.ts` 新增 `sprint-history`（每月工時表怎麼對照，安排和追蹤，全角色），troubleshooting 的「Backlog 找不到」補指向 Sprint 紀錄；`tours.ts` 不變。

- S193 續（2026-12-01）：`start`（第一次使用，先看這篇）的實驗室說明補上最後一章 Scrum（分享 12）；導覽、示範、權限不變。

- 2026-12-04 Backlog 勾選批次修改：`sprint-move` 文末加「一次改很多張」一段（四個批次下拉、隱藏的勾選不算、說明不能批次改）；示範、導覽、角色不變（勾選本來就只有可編輯者看得到）。

- S241：描述、改留言改成點到別處自動儲存（Esc 取消），`articles.ts` 五處「要按儲存」與 `operationDemos.ts` 新增工單示範的描述說明跟著改；畫面上按鈕還在，示範動作不變。

- S246 新人：角色 `newcomer` 權限同成員，`access.ts` 的 `guideRole(role: Role): Role` 把它當 `member`（呼叫端先排除空值），`canReadArticle`、`tours.ts` 的 `stepsForRole`、`GuideTourHost` 的導覽過濾都經過它；新增依角色過濾的地方也要用 `guideRole`，不然新人會看不到成員的教學。
