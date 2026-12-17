# web/src/issues/

「單」功能專用的元件（清單頁、之後的看板與城市都會用到）。

## 元件目錄（要顯示 X 就用 Y）

**改任何「顯示某個概念」的地方，先查這張表，再 grep 全站使用處，一次改完。** `web/src/architecture.test.ts` 會擋下繞過共用元件的寫法。

| 要顯示 | 用這個 | 備註 |
| --- | --- | --- |
| 工單狀態標籤 | `StatusTag`（props `status`、`size`） | 顏色與名稱的來源是 `issueMeta.ts`，不要自己對應 |
| 工單優先度標籤 | `PriorityTag` | 同上；看板卡片也用它（S67，放頁腳右側，非 Medium 才顯示） |
| 狀態、優先度的名稱（選項、純文字） | `STATUS_LABELS`／`PRIORITY_LABELS`（`toOptions(...)`） | 從 `@/api/issues` 匯入，實際定義在 `issueMeta.ts` |
| 工單類型 | `IssueTypeTag` | |
| 點數 | `PointsBadge`；可就地編輯時用 `EditablePoints` | 編輯元件內沿用徽章；大型工作傳 `:applicable="hasStoryPoints(type)"`；詳情主點數保留原 `n-input-number`（S89） |
| 工單標籤 | `IssueLabelTag` | 顏色邏輯在 `issueLabelColors.ts`、`stores/labelColors.ts` |
| 篩選列（搜尋、下拉、快捷按鈕） | `components/FilterBar.vue` | 版面與欄位寬度共用；篩選條件的儲存與還原用 `useFilterPrefs` |
| 頁面標題（標題、說明、右邊按鈕） | `components/PageHeading.vue` | 看板、Backlog、單共用（S86），架構測試擋自己寫 `<h2>` |
| 篩選列右邊的開關 | `components/ViewOptions.vue` | 攤開、順序固定（S86）；「子任務負責人也算」用 `sprints/SubtaskAssigneeSwitch.vue` |
| 列的固定欄寬（狀態、優先度、點數、負責人） | `App.vue` 的 `--iini-col-status`／`--iini-col-priority`／`--iini-col-points`／`--iini-col-assignee` | 各頁用 `var(--iini-col-*)`，不要寫死 px（架構測試會擋） |
| 專案（大型工作）篩選 | `EpicFilterSelect`（`v-model:value` 單號陣列、`epics`） | 單清單、Backlog、看板共用；比對邏輯在 `epicFilter.ts`（`matchesEpic`），不要各頁自己比 `epic_key` |
| 人員（姓名加色點） | `PersonLabel`／`usePersonLabel` | |
| 負責人選單 | `IssueAssigneeSelect`、`IssueSearchMenu` | 選項依名字排（後端 `ORDER BY display_name`），`keep-order` 不把目前選中的移到最前（S100） |
| 子任務的一列 | `SubtaskRow`（row／card 兩種） | Backlog 展開子任務與依負責人分區塊共用；要可編輯就塞 `#status`／`#points`／`#assignee` slot（S100，架構測試擋 `↳` 出現在別處） |

## 關鍵檔案

- `EditablePoints.vue`（S89）：props `points`、`issueKey`、`applicable`（必須明訂預設 true，Vue 可選 boolean 不傳會當 false）；emit `updated(IssueDetail)`。點徽章輸入，Enter／blur PATCH、Esc 取消；0～999 最多一位小數、空白送 null，失敗保留草稿供重試；儲存中防重送。檢視者只顯示徽章。儲存後用 `childPointsCheck`，不一致只顯示一則 4.5 秒可關閉 warning，否則顯示成功；不另加確認。子任務全未估時不比對，沿用既有語意。
- `EditableStatus.vue`（S89）：包 `IssueStatusMenu`，詳情子任務用；依 `auth.canEdit`、儲存中停用、狀態 Done 先呼叫 `confirmCompletion`，成功 emit `updated`。不自行畫狀態標籤。
- `confirmCompletion.ts`／`CompletionPrompt.vue`（S89）：`confirmCompletion(key): Promise<boolean>` 讀取最新詳情，直接子工單全 Done 就回 true，否則透過 `completionPrompt` 顯示系統 dialog；`finishCompletion` 結束等待。列出未完成子單，提供「仍設為 Done／取消」，只改父單、不強制擋完成、不連動子單；API 不經此 UI 確認。App 在主題與訊息 provider 內掛載一次，卸載取消待確認操作。詳情確認後才啟動儲存動畫，且切單後不能儲存舊畫面。
- `IssueDetail.vue` 的 S89 子單更新：`childUpdated` 更新對應子單後重抓父單並通知外層；外層要同步個人工作量快取。主點數元件維持原有行為，沒有新增點擊展開或額外勾號。

- `issueMeta.ts`：狀態（`STATUS_META`）與優先度（`PRIORITY_META`）的單一事實來源（S66），每項 `{ label, tone }`；key 的順序就是選單／篩選選項的順序（狀態：todo、idea、in_progress、in_review、done）與優先度「高到低」（Backlog 排序靠它），不要隨便調；匯出 `statusMeta()`／`priorityMeta()`（查不到的值，例如後端新增的狀態、舊資料、空字串，退回預設樣式、名稱顯示原值，不丟例外；元件一律走這兩個函式，不要直接 `STATUS_META[x].tone`，不然未知值會讓整個選單或頁面渲染失敗）與 `STATUS_LABELS`、`PRIORITY_LABELS` 名稱對照表（`api/issues.ts` re-export，所以 `toOptions(STATUS_LABELS)` 的寫法沒變）。只能 `import type` api/issues，不然會跟它形成執行期循環。新增或改狀態、優先度只改這裡（看板欄位順序 `BOARD_COLUMNS` 是另一件事，在 `api/sprints.ts`）
- `StatusTag.vue`、`PriorityTag.vue`：狀態與優先度標籤的唯一外觀（S66），一律無邊框（淡底）、沒有 `bordered` 選項（S71 統一：原本單清單分組標題、看板泳道標題、詳情子任務列有邊框是 naive-ui 預設值的歷史遺留，不是設計）。選單選項（`issueSelectLabels.ts` 的 `renderStatusOption`／`renderPriorityOption`、`IssueStatusMenu` 的選項）也用它們。城市手機、城市地圖的小卡也用 `StatusTag`
- `IssueDetail.vue`：詳細面板，prop `issueKey`；emit `updated`（存檔後回傳最新資料）、`deleted`、`open`（點子項目或關聯對象）
  - 點單號複製不含來源參數的全頁面連結 `/issues/:key/full`；內網 HTTP 沒有 Clipboard API 時用暫存文字框複製。全頁面有「側邊檢視」模式切換，從看板、Backlog、城市進入時用 `from` 路由名稱回到原面板
- `IssueDrawerHeader.vue`：四個詳情抽屜共用的標頭圖示，放在右上角 X 旁，點擊切到全頁面並保留來源路由名稱
  - 下拉與日期欄位改了就 PATCH；標題在 blur / Enter 時存；描述按「編輯」或直接點描述區塊（像 Jira；點連結、選取文字時不進編輯）→「儲存」才存。PATCH 失敗時重新載入，畫面回到伺服器上的值；描述存檔失敗時留在編輯狀態、草稿保留（`patch()` 回傳是否成功）
  - 儲存回饋（`data-testid="save-feedback"`）在「基本資訊」標題右邊：`saveFeedback`（`idle`／`saving`／`saved`／`error`）是畫面上的狀態，轉圈至少顯示 `MIN_SAVING_MS`（350ms）才換成打勾或叉叉；`saving`（ref）才是「請求真的還在送」，給負責人、標籤選單的 `saving` prop 停用用，不要拿 `saveFeedback` 傳，不然轉圈多顯示的時間欄位會被鎖住。換單時兩者與計時器一起重設。連續儲存時前一次失敗的叉叉會被下一次的轉圈蓋掉（既有限制）
  - Sprint 欄位（S77，放在點數與負責人之間，`data-testid` 沒有、`aria-label="工單 Sprint"`）：只有能排進 Sprint 的類型（`SPRINT_TYPES`＝story、task、bug、feature）才顯示，大型工作與子任務改顯示唯讀提示（見下）；選項與目前值來自 `sprints/sprintField.ts`（`sprintFieldOptions`：Backlog 在最前面、進行中在未開始前面、標籤帶狀態「名稱（進行中）」、已結束的 Sprint 不能選；`sprintFieldValue`：不在進行中或未開始的 Sprint 裡——含停在已結束 Sprint——就是 Backlog，跟 Backlog 頁一致）；選了直接 `patch({ sprint_id: toSprintId(v) })`（Backlog 送 null），走一般的儲存回饋；檢視者停用；**欄位的位置對所有類型都保留，只是內容不同**：子任務唯讀顯示父層的 Sprint（`sprintLabel`）加「子任務跟著父層 IINI-xxx 的 Sprint，要改請到父層」（父層單號可以點，進去改；為了取父層的 `sprint_id` 多打一次 `GET /issues/<父層>`，`data-testid="sprint-inherited"`），大型工作唯讀寫「大型工作不排 Sprint，底下的 Story 各自排」（`sprint-epic`）；Sprint 清單來自 `stores/sprints`，**還沒載入成功時欄位停用並顯示載入中**（子任務唯讀的父層 Sprint 文字也一樣，Sprint 清單沒載入時顯示「載入中…」，不然會誤寫成 Backlog；按「重新載入」時也重抓父層，因為父層可能已被移到別的 Sprint）（list 是空的會把所有單誤顯示成 Backlog，選了還會把單移出 Sprint）
  - 「子任務」區塊（大型工作是「底下的單」，S81）標題右邊有「＋ 新增子任務」（Story／Task／Bug／Feature）或「＋ 新增單」（大型工作，類型預設 Story、可換成 Task／Bug／Feature；`childTypes` 傳給 modal 的 `types`）（`data-testid="add-child"`，`childType`／`canAddChild`：子任務底下不能再有、檢視者看不到）；沒有子項目時區塊也顯示（原本整塊不出現，沒地方放按鈕）；開 `IssueCreateModal`（`presetType`、`presetParent`、`types` 先填好；`childTypes` 從 `parentTypesFor` 反推，別在這裡寫第二份層級規則）。**modal 放在詳情最外層**（`childParent` 記下開的時候是哪張單底下），不放在 `v-if="issue"` 裡：`onChildCreated`（`load()` 重新載入再 `emit('updated')`）失敗時 `issue` 會變 null，放裡面表單會被銷毀；換單（`issueKey` 變）時 `showChildCreate = false`
  - 回應回來時若面板已換到別張單（`props.issueKey` 對不上）就丟掉，避免蓋掉新的單
  - 面板裡換到另一張單（點子任務、關聯、父層、返回）時捲回最上面（2026-11-05 使用者回報：同一個抽屜只換內容，捲動位置會停在上一張的位置）：`issueKey` 一變就從 `rootEl`（`.detail`）往上找第一個可捲動的外層設 `scrollTop = 0`（只找到 `.n-drawer` 為止：內容短、抽屜不用捲時往外找會找到整頁，把後面的清單頁捲走，review 抓到）；全頁面（`fullPage`，路由是 `issue-full`）直接捲整頁；上一張載入失敗時沒有 `rootEl`，不動（免得把清單頁捲走）
  - 即時同步：別人改了這張單（通知的 key 相同）或斷線重連（resync），只顯示「這張單有人更新了」提示與「重新載入」按鈕，不自動覆蓋（使用者決定）；按下後 `refreshSeq` 遞增，`CommentThread`、`IssueAttachments` 的 `refresh` prop 跟著重抓。通知的單號一律大寫，比對時用載入後的 `issue.key`（網址可能是小寫）；留言、附件、關聯兩端、子項目增減都會帶到單號（後端 `realtime.SetKeys`）；Sprint 結束時搬單只通知 `sprints`，面板不會提示
  - `summaryDraft`、`editingDescription`、`descriptionDraft` 必須宣告在 `watch(..., { immediate: true })` 之前：immediate watch 在 setup 當下就執行，存取後面才宣告的 ref 會丟 TDZ 錯誤、整個面板空白（實際發生過）
  - 描述用 `markdown.ts` 的 `renderMarkdown` 渲染後 `v-html`
  - 編輯描述時可直接貼上或拖進圖片、檔案（像 Jira；S87 起用共用的 `useAttachmentInsert`，`descriptionInput = attach.on(descriptionDraft)` 再 `v-on`）：上傳中「儲存」停用（`pasting`，不然會把佔位存進去）；附件區用 `attachmentsSeq` 重抓（不動 `refreshSeq`，那個會連留言重抓），留言上傳也是（`CommentThread` 的 `uploaded`）；取消編輯時已上傳的附件留著。顯示靠 `attachmentImages.ts`；點描述裡的附件圖片放大檢視、附件連結開檔（`handleAttachmentClick`，處理了就不進編輯）。`viewerId` 控制 `AttachmentViewer`，附件區、描述、留言共用一個
  - 面板底部依序放 `IssueAttachments`、關聯、`CommentThread`
  - 父層下拉打開時才依 `parentTypesFor` 載入候選；還沒載入時目前的父層用詳細資料的 `parent_summary` 顯示成「單號 標題」；別人改了父層標題不會通知子單，面板會停在舊標題，打開下拉或重新載入才更新（跟子項目清單同一類限制）
  - 子任務列與關聯列的單號固定 `9ch` 寬（`.child-row .key`、`.link-key.key`，等寬字所以 `ch` 精確，放得下 `IINI-1000`）：單號位數不同（`IINI-999`、`IINI-1000`）標題的左邊才會對齊；單號再長到 5 位數要改這個寬度（關聯列前面的關係文字「relates to」「blocks」寬度不一，所以不同關係的列標題仍不會對齊，只有同一種關係的列才對齊）
  - 子任務區塊（非大型工作）用 `childPointsCheck` 顯示「子任務合計 X 點／本單 Y」（`data-testid="child-points"`，一致綠、不一致黃；子任務都沒填就不顯示），每列點數用 `EditablePoints`、狀態用 `EditableStatus` 可直接編輯（S89），點單號／標題才開啟子單
  - 點數（`data-testid="story-points"`）只在 `hasStoryPoints(type)`（大型工作以外）時顯示；`n-input-number` 設 `update-value-on-input=false`，blur / Enter 才送（不然打「13」會先送一次 1）；清空送 null；範圍與小數位數交給後端回 400 後重新載入，失敗時遞增 `storyPointsSeq` 當 key 重新掛載（重新載入的值沒變時輸入框不會重畫，會停在打錯的值）——不設 `min` / `max`，naive-ui 會在 blur 時把超出的值悄悄夾到邊界再送出（1000 存成 999）
  - 刪除按鈕只給 admin，`n-popconfirm` 確認
  - 檢視者（`auth.canEdit` 為 false）：下拉、日期、點數、標籤停用，標題 `readonly`，不顯示描述「編輯」、關聯的移除與新增
- `markdown.ts`：`renderMarkdown`，描述與留言共用的 markdown-it 設定（`html: false`，原始 HTML 會被跳脫、`javascript:` 不會變連結）；要給 `v-html` 的 Markdown 一律走這裡。**用框線字元（─ │ ┌ ┬ ┼ ┘…）畫的純文字表格**（常見於 AI 產生的文件）Markdown 不認得、會變成一段普通文字，一整排 ─ 沒有可以換行的地方，比欄寬長就蓋到右邊的基本資訊（2026-11-04 使用者回報）：`box_table` 核心規則把「至少兩行、而且一半以上的行有框線字元」的段落改成程式碼區塊（等寬字體、太寬時區塊內橫向捲動；最上層的段落用原始碼的行，因為 markdown-it 會去掉段落第一行前面的空白、表格第一行會跟其他行對不齊；一段說明文字裡只夾兩行裝飾符號的普通段落不動）；描述與留言的 `.markdown` 另有 `overflow-wrap: anywhere; min-width: 0`（長網址在欄位裡換行），留言的 `pre` 也補了樣式（原本只有描述有）。有測試 `markdown.test.ts`
- `attachments.ts`（S87）：附件共用小工具——`Attachment` 型別、`MAX_SIZE`（20MB，跟後端一致）、`attachmentMarkdown`（圖片 `![檔名](url)`、其他 `[📎 檔名](url)`）、`downloadAttachment`（blob 下載）、`openPdf`（點擊當下同步開空白分頁、`opener = null`，再導到 blob，blob 強制成 `application/pdf`，就算檔案其實是 HTML 也不會執行；下載回來的類型不是 PDF——連結文字是人寫的、不可信——就關掉分頁改下載；分頁被擋也下載）、`openFile`（PDF 開分頁、其他下載）；S151 `downloadFrom(path, filename)`／`openPdfFrom(path, filename)` 是吃下載路徑的版本（`downloadAttachment`／`openPdf` 轉呼叫它們），績效附件的路徑不是 `/attachments/:id` 所以用這兩個、`handleAttachmentClick(e, preview, onError)`（描述、留言裡點附件圖片 → 放大檢視，點附件連結 → 開檔；處理了回 true）
- `useAttachmentInsert.ts`（S87）：描述、留言的輸入框貼上或拖進檔案：`on(draftRef)` 回傳 `{ paste, dragover, drop }` 給 `v-on`（要在 script 先綁好，模板裡 ref 會被解開）；游標處先放「上傳中」佔位（前面有字就先換行）→ 上傳 → 換成 `attachmentMarkdown`，失敗拿掉佔位並 `onError`（取代要用函式 `replace(holder, () => md)`，字串版會把檔名裡的 `$'` 等當成取代樣式）；`uploading` 大於 0 時呼叫端停用儲存／送出。**剪貼簿有 `text/plain` 就照一般貼上**（Excel、Word 複製儲存格同時帶文字與一張圖，要的是文字）；拖的不是檔案（`Files`）不接。佔位文字由匯出的 `uploadingHolder(seq, 檔名)` 產生，工作指南的貼圖示範（S114）也呼叫它和 `attachmentMarkdown`，格式只改這裡
- `AttachmentViewer.vue`（S87）：圖片放大檢視，`v-model:id`（null 是關著）、`issueKey`；打開時抓這張單的附件清單、只留圖片供左右切換（點到的不在清單就只看它），目前與前後各一張先載入、關掉時 revoke；Teleport 到 body（抽屜有 transform）、Esc／←／→ 在 window 捕獲階段攔下（不然抽屜收到 Esc 連詳情一起關）；固定深色、按鈕自己畫（naive-ui 按鈕會跟淺色主題變深字）
- `attachmentImages.ts`：`useAttachmentImages(root, html)`，把描述與留言裡 `img[data-attachment]` 用 `apiBlob(...?inline=1)` 抓成 object URL 補上 src（附件要帶 token，`<img src>` 直接指過去會 401）；同一張只抓一次、失敗不快取並把替代文字加上「載入失敗」，卸載時 revoke。`markdown.ts` 的 image 規則負責把 `/api/attachments/<數字>` 的圖片拿掉 src、改放 `data-attachment`（S87 起留言也接了）；附件連結（非圖片）由 link_open 規則改成 `#attachment-<id>` 加 `data-attachment-link`；http(s) 外部網址加 `target="_blank" rel="noopener noreferrer"` 另開分頁（原本的工單畫面留著對照），站內相對連結（指南文章互連）不動
- `CommentThread.vue`：留言串，prop `issueKey`；S87 起新留言與編輯中的留言都能貼上、拖進檔案（`useAttachmentInsert`，上傳中不能送出、存檔），emit `uploaded`（附件區重抓）、`preview`（點附件圖片）；留言裡的附件圖片用 `useAttachmentImages` 補上（root 是整個留言區，html 含 `editingId`，編輯完回到檢視時 div 是新的）；送出時先記下單號，回應回來時已換單就不放進新單的留言串；只有作者看得到「編輯」，作者或 admin 看得到「刪除」（popconfirm，刪了無法救回）；編輯失敗保留草稿；檢視者看不到輸入框與編輯、刪除
- `IssueAttachments.vue`：附件區，prop `issueKey`；S87 起可以把檔案拖進整個附件區上傳（`dragDepth` 計數，dragenter／dragleave 在子元素間會反覆觸發；拖進來畫虛線框與「放開即可上傳」，覆蓋層 `pointer-events: none`；沒有附件時顯示「把檔案拖到這裡上傳」；檢視者不接）；點縮圖或圖片檔名 emit `preview`（放大檢視），點 PDF 檔名開新分頁，其他檔案點檔名下載，圖片與 PDF 另有「下載」；多檔上傳（隱藏的 `<input type="file">`，`data-testid="attachment-input"`）、前端先擋 20MB；`previewable` 的圖片用 `apiBlob(...?inline=1)` 取成 object URL 顯示縮圖，換單或卸載時 `revokeObjectURL`；下載也走 blob（附件要登入，不能直接 `<a href>`）；上傳者或 admin 看得到「刪除」；檢視者看不到「上傳」與「刪除」，仍可下載
  - 父層 `IssueDetail` 換單時不會卸載本元件（只換 prop），所以非同步回來的結果都要比對當下的 `issueKey`：多檔上傳中途換單，剩下的照樣傳到選檔時那張單、結果不放進新單清單；縮圖晚到時已換單或已卸載就直接丟掉（否則 object URL 不會被 revoke）；上傳中「上傳」按鈕停用
- `groupByEpic.ts`：`groupByEpic(items, epics)` 依清單 API 的 `epic_key` 分組（大型工作本身歸在自己的區塊），回傳 `{ key, name, status, items }[]`，區塊裡大型工作本身排第一列（使用者決定）、其他照傳入順序；單數多的在前、一樣多依單號，「未分類」（`key: null`）永遠最後（使用者決定）；看板泳道與單清單分區塊共用
- `groupByEpic.test.ts`：分組、排序、未分類最後、大型工作歸自己且排第一列、找不到名稱用單號（`npm test`）
- `safeStorage.ts`：`readStore`／`writeStore`／`removeStore`，localStorage 的安全讀寫（失敗只是讀不到、存不了，不丟例外），`useGroupPrefs` 與 `useFilterPrefs` 共用，不要在別處再手寫一份 try/catch
- `epicFilter.ts`：「專案」篩選的邏輯（S76）。這個系統沒有獨立的專案欄位，團隊說的專案就是大型工作；`epicOf(issue)`＝大型工作本身是自己、Story 層級取 `epic_key`（父層）、子任務取 `epic_key`（祖父層）、都沒有是「未分類」（`NO_EPIC = 'none'`）；`matchesEpic(issue, selected)` 空陣列不限、多選是其中任一；`epicOptions(epics)` 未分類排最前、其餘依名稱排、標籤是「單號 名稱」；`parseEpicList(raw)` 還原存起來的值（只留單號格式與 none）。`pruneEpics(selected, epics)` 載入大型工作後丟掉已不存在的。有測試 `epicFilter.test.ts`
- `EpicFilterSelect.vue`：專案篩選的下拉（多選、可搜尋、`data-testid="epic-filter"`），選項取自傳進來的 `epics`（`{ key, summary }`）；寬度用 class（`filter-select`，單清單與 Backlog 由 `FilterBar` 決定）或 style（看板沒有 `FilterBar`）
- `useSubtasks.ts`（S79）：Backlog 與看板展開子任務的資料與狀態：`useSubtasks({ autoMatch, selected, me, includeSubtasks })`（`includeSubtasks`：「子任務負責人也算」開關，它與負責人篩選一變，手動展開／收起的結果 `overrides` 就清掉，不然舊的手動結果一直贏過新篩選的自動展開） 回傳 `cache`（單號→子任務，依單號舊到新）、`loading`、`failed`、`expandAll`、`modeOf(i)`、`toggle`（只列符合 → 全部 → 收起 → 回到只列符合；沒有自動展開的單是收起 ⇄ 全部）、`visible(i)`（依模式挑出要顯示的）、`ensureMany(keys)`（同一輪的單號放進一個 `GET /issues?parent=A,B,…` 請求，最多 200 張一批）、`retry`、`clear`（頁面重新載入資料後呼叫：**暫存不清空，只標成過期 `stale`**，畫面先沿用舊的、不閃回「載入子任務…」，新資料回來才換掉；`generation` 加一，`clear` 之前送出的請求回來不採用——否則舊資料會寫進新暫存而且不會再重抓）、`track(rows)`（`watchEffect`，畫面上展開的單自動載入）。模板只會自動展開最上層的 ref，`v-model` 要綁 `const expandAll = subs.expandAll`
- `SubtaskRow.vue`（S79）：子任務的一列。S100 起 row 版的狀態、點數、負責人是 slot（`#status`／`#points`／`#assignee`，預設唯讀），Backlog 依負責人分區塊塞可編輯選單；塞進來的選單平常藏 `.chevron`、內容往左補回 5px 內距，跟唯讀時位置一樣，滑過或聚焦整列才露出箭頭。`variant="row"` 接在 Backlog 的 Story 列下面，單號固定 68px（位數不同標題也對齊，各子任務的標題左邊在同一條線）；狀態、點數用 `--iini-col-*`、負責人固定 140px（跟上面列的 `IssueAssigneeSelect` 同寬），跟上面的列上下對齊；最右邊（Sprint 欄）有 `tail` slot 放純文字「符合 1／11」；`variant="card"` 是看板卡片裡窄版的兩行。點一下 emit `open`；S89 補充：只有本身狀態 Done 的子任務淡化為 opacity 0.6，hover／focus-within 恢復 1，Backlog 列與看板卡片共用；父單 Done 不會連帶淡化尚未完成的子任務
- `useFilterPrefs.ts`：`useFilterPrefs(scope, userId, parse)`（S70，單清單 `issues`、Backlog `backlog` 共用）：篩選條件依帳號記在 localStorage `iini.<scope>.filters.<帳號 id>`（沒登入 anonymous，key 沿用舊的所以已存的條件不會丟），重新整理後恢復；回傳響應式物件，改它就自動存；`parse` 把存的值消毒成合法篩選（壞資料、選項已不存在的丟掉）；localStorage 讀寫失敗只是回到預設，不丟例外（讀寫走 `safeStorage`）。有測試 `useFilterPrefs.test.ts`
- `listFilter.ts`：單清單的篩選型別 `ListFilters`、`emptyListFilters()`、`parseListFilters(raw, { isAdmin })`（S70 從 `IssueListView` 抽出，才測得到還原邏輯；「只看已刪除」只有 admin 還原；S86 標籤改成多選 `labels`，舊存檔的單一 `label` 還原成一個元素的陣列），有測試 `listFilter.test.ts`；Backlog 的對應是 `sprints/filter.ts` 的 `parseBacklogFilter`
- `useGroupPrefs.ts`：`useGroupPrefs(prefix)` 回傳 `{ grouped, collapsed, toggle }`，存在 localStorage 的 `<prefix>.groupByEpic`（`'0'` 是關，其他都算開）與 `<prefix>.collapsed`（JSON 字串陣列）；存的值壞了（不是 JSON、不是陣列）當作沒存，不能讓頁面在 setup 就丟例外；`groupId(key)` 把未分類的 `null` 轉成 `'__none'`。看板（`iini.board`）與單清單（`iini.issues`）共用
- `IssueLinkSelect.vue`＋`linkSearch.ts`（S82）：詳情「新增關聯」挑對象的搜尋選單（`n-select` `filterable remote`，`v-model:value` 是單號或 null，props `selfKey`、`linkedKeys`）：打標題關鍵字或單號 → `GET /issues?q=`（停 300ms、`seq` 只採用最後一次），聚焦時沒打字列最新的；選項是類型標籤＋單號＋標題；`linkCandidates`（純函式，有測試）排除自己、已用同一種關聯連著的列出但停用並標「已關聯」、最多 20 筆。選了的那張要留在選項裡（`picked`），不然輸入框顯示不出名稱——**只在現在的值就是它時才補進選項**，值清掉（送出、換單、換關聯類型）就跟著清，不然它會繞過「排除自己」與「已關聯停用」；選取時從目前的 `options` 取那張單、不從 `found` 找。停頓 300ms 的去抖期間 `loading` 也是 true（`onSearch` 讓路上的上一次搜尋作廢）。超過 20 筆的選單最後有停用的「還有 N 筆，請輸入更精確的關鍵字」（`hiddenCandidates`）。詳情的 `newLink.target` 是 `string | null`，換關聯類型後已連著的對象清掉、換單清掉（那個 watch 要放在 `newLink` 宣告之後，issueKey 的 immediate watch 裡碰它會 TDZ）
- `IssueCreateModal.vue`：新增單（類型、標題、父層；S81 起可帶 `presetType`、`presetParent`、`types`（從詳情「新增」進來，標題寫「新增單（IINI-7 底下）」，類型下拉只列 `types`）——類型一變重抓父層候選，原本的父層還在候選裡就留著、不在了才清掉（別用旗標去擋清除，大型工作底下換類型要留父層、換成子任務要清掉，都靠候選判斷）；`loadCandidates` 回傳這次是不是最新一次，被取代的那次不要拿 `candidates` 去判斷（還是舊類型的清單）；`watch(show)` 是 `immediate`（元件掛上來時 `show` 就已是 true，詳情第一次開才掛載）；S51-2 起另有折疊在「更多欄位」的選填負責人〔`people.assigneeOptions`〕、優先度〔預設 Medium〕、Sprint〔只有 `SPRINT_TYPES` 能選、候選是沒結束的 Sprint；類型換成大型工作或子任務時清掉〕）；父層候選在打開與換類型時向 `/api/issues?type=...` 查（不受清單篩選影響，`candidateSeq` 只採用最後一次）；送出前檢查空白標題與子任務父層；`saving` 防重送；「建立」與「建立並繼續新增」：emit `created(issue, keepOpen)`，繼續新增時留在表單、清空標題、保留類型／父層／負責人／優先度／Sprint 並聚焦標題，失敗保留輸入

- `IssueAssigneeSelect.vue`：單清單與 Backlog 共用的負責人選擇器，props `issueKey`、`assigneeId`、`saving`；emit `change(id)`、`editing(open)`，由父層 PATCH 與管理即時同步；只列可指派帳號，舊負責人仍顯示姓名與停用／檢視者原因但 disabled。下拉第一項「指派給我」指派目前登入者，已是自己時停用此項，檢視者只顯示名字。
- `IssueDetail.vue` 的負責人下拉第一項同步提供「指派給我」，`savingAssignee` 避免選人與快捷動作重複送出。
- S58：`IssueSearchMenu.vue` 是共用單選搜尋浮層（打開時搜尋框用 `inputElRef.focus({ preventScroll: true })`：第一次打開浮層還沒定位好，一般 focus 會讓整頁跳到最上面，S87 使用者回報；`IssueLabelsSelect` 同樣處理）（搜尋、選取標記、空結果、清除選項、停用狀態；選取後關閉，Escape 關閉）。`IssueAssigneeSelect.vue` 改用它，詳情／Backlog／單清單負責人選單一致；目前選項排最前，「指派給我」搜尋時也保留（已是自己只停用不隱藏）；負責人與允許清除的父層在 hover／鍵盤聚焦時於箭頭位置顯示 ×、可不展開直接清除（觸控裝置直接顯示 ×）；子任務沒有清除父層入口。
- S58：`IssueLabelsSelect.vue` 詳情標籤浮層：點選既有標籤複選、再點取消，搜尋不到可建立（Enter 也可）；儲存中暫停選取，避免連續 PATCH 互相覆蓋。候選每次開啟時從未篩選的 `/issues` 彙整未刪除單的標籤（沒有獨立標籤字典）；沿用後端限制每單 20 個、每個 50 字、去前後空白。`IssueLabelFilterTag.vue` 是單清單與 Backlog 標題旁的標籤，點了以該標籤取代標籤篩選、保留其他條件、不開詳情；`issueLabelColors.ts` 管色票（S59：10 種，沒有橘與紅，順序與後端 `label.Colors` 一致；實際顏色是 `App.vue` 的 `--iini-label-<id>-bg／-fg`，淺深色各一組）與預設灰色（沒人設過時依名稱預設，同名同色）；搜尋框 Enter 無同名標籤就建立，有完全同名的就切換它。
- S58：`dragAutoScroll.ts` 拖曳靠近上下邊緣時自動捲動（越近越快，支援內層捲動容器與頁面），drop、dragend 就停並清監聽（不看視窗 blur）（有測試 `dragAutoScroll.test.ts`）；`IssueDrawerHeader.vue` 側邊檢視把返回鈕放在標頭左側。詳情欄位值的左起點一致。細節見 `docs/designs/2026-11-03-issue-ui.md`。

- `IssueTypeTag.vue`：六種工單類型的固定彩色文字標籤，共用於單清單、Backlog、看板、詳情類型選單；顏色取 `App.vue` 的 `--iini-type-*` 淺深色變數，名稱沿用 `TYPE_LABELS`。

- `PersonLabel.vue`、`usePersonLabel.ts`：`usePersonLabel()` 回傳 `renderPersonLabel` 與 `renderPersonTag`（多選專用，保留可關閉標籤）；負責人姓名與 Naive UI 選項／單選值／多選標籤共用圓點，色彩沿用 `city/userColors.colorOf`（自選優先、未選依 id 分配），未指派灰色；快捷 `self`（指派給我）不帶圓點，`me` 對應登入者。

- `liftDrag.ts`：`liftDrag(e, el, hide?, count?)`，看板卡片與 Backlog 列共用，在 dragstart 時呼叫：原生拖曳圖換成透明 1px（原生殘影是半透明、改不了），另外複製一份元素 `position: fixed` 跟著游標（位置聽 document 的 `dragover`，Firefox 的 `drag` 事件沒座標），`hide` 的元素原位留空（延到 `setTimeout` 才藏，dragstart 當下藏會讓部分瀏覽器取消拖曳），`count > 1` 左上角顯示「N 張」；收尾同時聽 `dragend` 與 document 的 `drop`（capture）——放下後原元素可能已被 Vue 移走，移走的元素收不到 dragend
- S59：`IssueLabelTag.vue` 是標籤的唯一外觀（`max-width: 100%` 與省略號都在這裡，使用端不要再用 `:deep(.n-tag)` 各補一份；`labelColorVars` 每個色票只建一次物件、tiny 的圓角 override 是模組常數，標籤很多的頁面才不會每次 render 都新建物件）（詳情、單清單、Backlog 共用，`size` `tiny`／`small`；小圓角 `tiny` 4px、`small` 5px，用 `theme-overrides`，參考 Notion）：顏色取 `stores/labelColors` 的 `colorOf`，待確認固定 `warning` 加粗（S42 既有的唯一醒目標籤，使用者確認沿用）；掛載時 `ensure()`。標籤不要再直接用 `n-tag :type`。`IssueLabelsSelect.vue` 每個標籤列右邊有「···」按鈕（參考 Notion）（平常隱藏，滑鼠移到那列或鍵盤聚焦才出現，觸控裝置一直顯示；色點是該標籤實際底色加字色外框；位置保留所以不跳版；勾勾固定 20px 一欄、待確認放同寬空位，所有列的勾勾與按鈕垂直對齊），展開選單：名稱輸入（Enter 改名，S60）加 10 色色票與「預設」（回到預設灰色），顏色與名稱都是全站同名標籤共用；待確認不給選；檢視者的浮層本來就停用，不能改；儲存中（`savingColor`）色票停用，失敗提示並保留展開
- S60：標籤改名在 `IssueLabelsSelect.vue` 的「···」選單裡：名稱框 Enter → 先檢查（空白、超過 50 字、`allLabels` 已有同名就在框下顯示錯誤，不送）→ 出現確認區「要把 N 張單上的『A』改成『B』嗎？所有人都會看到；Jira 重新匯入時，匯入進來的單會被還原」（N 來自開浮層時抓的 `/issues` 彙整的 `counts`）→「確定改名」才 POST `/labels/rename`（`labelColors.rename`）；成功後更新本地 `available`／`counts`、emit `renamed(from, to)`（`IssueDetail` 只把目前這張單的標籤換成新名稱）、`notifyLocalChange('issues')` 讓各頁重抓；失敗（409 同名等）顯示後端訊息、確認區收起。待確認沒有「···」（放同寬空位，欄位對齊）。選單展開或出現確認區時 `revealMenu` 把那一列捲到看得見（捲動清單底部會裁掉）
- S62：`PointsBadge.vue` 是點數的唯一外觀（Backlog 列、單清單點數欄、詳情子任務列、看板卡片、城市手機任務卡共用），props `points`、`applicable`（預設 true；大型工作傳 `hasStoryPoints(type)` 為 false 就什麼都不畫）：有點數＝固定寬度（`--iini-col-points`，目前 36px）的灰色膠囊（`--iini-sunken`）、只有數字、`tabular-nums`；沒估點（null）＝淡色虛線「－」，`title`／`aria-label` 是「未估點」。單位「點」只放在欄位標題與加總，每列不重複。新增顯示點數的地方一律用它，不要再各自畫數字。詳情子任務列的狀態標籤包在固定寬度（`var(--iini-col-status)`，S72 起跟 Backlog 同一個值）的 `.child-status`，不然狀態標籤寬度不一會把前面的膠囊擠得左右跳

## 慣例與約束

- 樣式裡的顏色用 `--iini-*` 變數，不寫死（深色模式，變數表見 `src/CLAUDE.md`）
- 欄位顯示名稱、狀態顏色、父層規則一律從 `@/api/issues` 取，不在元件裡寫死
- 送 `null` 代表清空（`assignee_id`、`parent_key`、`due_date`、`story_points`），跟後端 PATCH 的約定一致
- 負責人名字用 `stores/people` 的 `nameOf`，下拉只列啟用中的帳號；目前的負責人若已停用（Jira 匯入的帳號都是），`IssueDetail` 會把他以「名字（停用）」加進選項（disabled）；後來改成檢視者的則標「（檢視者）」，否則下拉只顯示 id
- 目前無法在面板把 Story 改成子任務（類型與父層要同一次 PATCH 送，UI 是分開送的）；API 本身支援

## 與上層的關係

由 `views/IssueListView.vue`、`BoardView.vue`、`BacklogView.vue`、`CityView.vue` 的 `n-drawer` 及 `IssueFullView.vue` 共用；全頁面連結可直接開啟。

- S94：IssueAttachments 非圖片使用文件圖示與副檔名，檔名／格式大小兩行，右側「⋯」內下載及權限控制的刪除；預覽與下載流程沿用。

- S94：IssueSectionHeading 統一描述／子任務／附件標題列，28px 最低高度、8px 底距、相同字重與右側 action 插槽；動作按鈕統一 tiny quaternary。

## S101 單清單列與到期日

- `IssueListRows.vue`：Backlog 風格緊湊列、表頭與水平捲動，子任務使用 `SubtaskRow`（狀態／點數／負責人 slot 可編輯）；到期日放 tail。已刪除模式保留救回，點數唯讀。載入中由 NSpin 顯示。
- `SubtaskRow.dimDone` 預設 true；單清單傳 false，已完成的父單與子任務都不淡化，其他頁維持原樣。負責人編輯欄寬用 App 的 `--iini-col-assignee-editor`。
- `nestSubtasks.ts`：父單在篩選結果時掛子任務，子單按單號排序；父單不在時子單保留為獨立列；上層已完成沉底、優先度及單號排序，分組的 Epic 固定第一列。
- `DueDateLabel.vue`：日期 `YYYY/MM/DD`、無 icon，只有未完成且早於本機今天的單標紅；滑鼠提示逾期天數／今天到期。`dueDate.ts` 統一判斷，日期每次清單載入時更新。

- S115 用詞：畫面上的類型名稱是 `TYPE_LABELS`（Epic／Story／Task／Bug／Feature／Sub-task）、狀態是 `STATUS_META` 的 label（Idea／To Do／In Progress／In Review／Done）；畫面文字提到這兩個概念時寫英文名（「展開 Sub-task」「專案（Epic）」），不要再寫「大型工作」「子任務」。本文件裡的「大型工作」「子任務」是舊段落的說法，指的就是 Epic、Sub-task。

- 描述與留言的表格（2026-12-04 使用者回報看起來沒畫出來）：`IssueDetail.vue`、`CommentThread.vue` 的 `.markdown` 補表格框線、表頭底色、太寬橫向捲動，樣式同 `views/ApiDocsView.vue`；瀏覽器預設表格沒框線。只改外觀，新手指南不用更新。

- S240：`MentionInput.vue` 是描述、留言、改留言的輸入框（naive-ui `NMention` textarea，打 @ 選啟用中的成員插入 `@帳號 `；`v-model:value`、`placeholder`、`minRows`；`useAttachmentInsert` 的 `v-on` 照樣掛上去，事件從 textarea 冒泡到外層）。新增其他會寫 Markdown 給人看的工單輸入框也用它。選單搜尋名字任一段或帳號開頭（自訂 `filter`，naive-ui 預設只比 label 開頭）；`mention.ts` 的 `mentionable` 判斷 @ 算不算標記（前面是帳號字元或 `/` 不算，跟後端同一條規則，有測試），不算時選單不列人；選單開著但沒人可選時，外層 `keydown.capture` 擋下 Enter／上下鍵不給 NMention（它會 preventDefault 吃掉換行），照一般輸入框走。

- S241 失焦自動存：`blurSave.ts` 的 `leftEditor(e)`（有測試）判斷 `focusout` 是不是真的離開編輯區（移到區內按鈕、整個視窗失焦都不算）；`CommentThread` 的改留言、`IssueDetail` 的描述把編輯區包一層 div 掛 `@focusout`，離開就呼叫 `saveEdit`／`saveDescription`（沒改不送、儲存中不重送；上傳中、留言清空時不存）。`MentionInput` 多 `autofocus`、`escape`（Esc 發 `escape` 並 stopPropagation，不然抽屜跟著關；選單開著時不發）、`submit`（Ctrl／⌘＋Enter，新留言、改留言、描述都接）。描述不再寫「一定要按儲存」，指南文字跟著改了。審查修正：`saveEdit`／`saveDescription`／`post` 自己檢查上傳中、儲存中（Ctrl+Enter 會繞過按鈕停用）；存完草稿跟送出的不一樣（存檔中又打字）就留在編輯；`startEdit` 先等上一則存完；編輯區 `@mousedown="keepFocus"`（點文字框以外不失焦，提示收合、Safari 按鈕才不會誤存）；`watch(uploading／pasting)` 傳完時焦點不在編輯區就補存；`MentionInput` 的 `picking()`＝選單開著而且有人可選，選字中的 Esc 也 stopPropagation。
- S245：`CommentThread` 自己的留言點內容就 `startEdit`（`onBodyClick` 跟描述的 `clickDescription` 同規則：附件先處理、點連結或有選取不進）；每則留言「複製連結」產生 `issue-full` 加 `?comment=<id>`，載入後或 query 變了 `focusLinked` 捲到那則並加 `.linked` 框線。

- `MarkdownPreview.vue`（2026-12-15 使用者要求，照 Jira 用按鈕切換、不常駐顯示）：prop `source`，描述、新留言、改留言的按鈕列有「預覽」，按了文字框藏起（`v-show`，草稿與上傳狀態保留）換成渲染結果（`renderMarkdown`＋`useAttachmentImages`），再按「繼續編輯」換回並聚焦文字框。切換走 `blurSave.ts` 的 `togglePreview`：進預覽前先把焦點移到按鈕（在編輯區裡），藏文字框才不會觸發失焦自動存；預覽中點別處按鈕失焦照樣自動存。編輯區要掛 `data-editor`。`.markdown` 樣式是 CommentThread／IssueDetail 的複本，改一處要三處一起改。

- 任務清單（2026-12-16 使用者要求，像 Jira／GitHub 直接勾，不用進編輯打 x）：`markdown.ts` 的 `task_list` 核心規則把清單項目開頭的 `[ ]`／`[x]` 換成 `input.task`（帶 `data-task-line`＝原文行號，`li` 加 `task-item` 不顯示項目符號）；`renderMarkdown(text, tasks)` 的 `tasks` 決定能不能點，預設 disabled（指南、API 說明、預覽都是）。描述傳 `auth.canEdit`、留言傳「能編輯而且是自己的」。點擊走 `clickedTask(e)`（擋下瀏覽器自己的勾選，存完重畫才換狀態）→ `toggleTask(原文, 行號)` 改那一行 → 描述 `patch({ description })`、留言 PATCH `/comments/:id`；存的時候不收下一個勾（兩次都從舊原文改會互蓋）。點勾選框不進編輯。引用區塊（`> - [ ]`）裡的項目畫得出來但 `toggleTask` 不認，點了沒反應。有測試 `markdown.test.ts`。
