# web/src/lab/

實驗室（S193）：步驟式動畫教學課程，教團隊工作技能。版面與動畫參考 byte-sized-algorithms（使用者指定）：左邊課程目錄、中間斜角方塊畫布、畫布下步驟圓點、右邊步驟卡（上一步／下一步：下一步的標題）、程式碼（這一步反白）、數字小卡。網站的 `/lab`（`views/LabView.vue`）與城市市郊實驗室共用 `LabCourse.vue`。內容是全新的教學，跟 `guide/` 的工作指南無關（使用者 2026-11-26 決定兩邊都保留）。

## 關鍵檔案

- `iso.ts`（純函式，`lessons.test.ts` 一起測）：場景型別（`Block` 方塊：`tone` hatch 一面斜線／plain／accent／ghost 被濾掉／dark、`label` 左側面短字、`name` 左下小字、`small`；`Link` 連線〔`flow` 跑光點、`dashed`〕；`Tag` 方塊上方的標籤框；`Zone` 地面範圍）、`project` 斜角投影（x 右下、y 左下、z 上，`UNIT` 64 像素一格，方塊邊長約 0.72 格才有空隙）、`sceneBounds` 整課所有步驟的範圍（換步驟鏡頭不跳）、`brokenRefs` 檢查引用
- `IsoScene.vue`：SVG 畫場景，動畫照參考網站做（使用者 2026-11-26 嫌陽春要豐富一點，看過參考網站逐格截圖）。用 requestAnimationFrame 自己算（`tracks`：每顆方塊從現在畫的位置往新位置走，中間往上拱 `arc`；CSS 過場做不到弧線、連線端點也要跟著方塊）：新方塊從 `Block.from` 那顆（沒給就從上方）沿弧線飛下來、照順序一顆一顆（`STAGGER_MS`）；換位置的跳一下再落定；不見的淡出往下沉；飛在空中地上畫影子；**鏡頭每一步照這一步的範圍縮放**（`camera`，有最小範圍 `MIN_W`／`MIN_H`，平滑過去）；底下是世界座標的等角格線（跟著鏡頭縮放、外圈用遮罩淡掉）；連線 `pathLength=1` 兩頭落定才畫出來，畫過的記在 `drawn`，之後方塊移動線跟著走、不再重畫；標籤落定後彈出（`.pop`）；閒置時小封包上下浮（`bob`）、主色方塊底下一圈光擴散（`.ring`）、`flow` 連線上的光點照時間跑。系統設定減少動態效果時都直接跳到結果。斜線面要用行內 `style` 的 fill（屬性的 fill 會被 `.face-right` 的 CSS 蓋掉）；中文兩字以上才縮小字（D′ 的「′」不算）；區塊名稱寫在右下邊尾端、方塊名字寫在左下空地
- 呈現方式照情境換（使用者 2026-11-26：網址拆解不適合用方塊；風格與動畫節奏一樣就好，不用每一步都同一種）：`iso.ts` 的 `AnyScene`＝斜角方塊 `Scene`（沒有 `kind`，`isIso`）／網址列 `UrlScene`／資料表 `TableScene`／循環圖 `CycleScene`，`LabCourse` 照種類選元件。同一課前後兩步同一種時元件會沿用，換位置的動畫才接得起來
- `UrlScene.vue`：瀏覽器網址列，`split` 先完整再拆開、`join` 先分開再合成一條；拆開後底下的括號一條條畫出、標籤依序彈出（`--i` 錯開）；`focus` 主色斜線底、`ghost` 虛線框（網址上看不到但存在，例如 :443）；相鄰有標籤的塊一上一下交錯兩層（`level`），最左最右的說明往內對齊（`edge`）、連到標籤的短線 `.stem` 固定在每塊正中間；`play`（使用者 2026-12-01，分享 01 第 2 步）：網址列下方可以換協定 https／http、主機網域／IP（`DEMO_IP` 是 RFC 5737 示範位址，不是測試站真實 IP）、自己填埠號，`role` 那幾塊的字與說明、鎖頭、組出來的網址和警告（協定配錯埠、https 用 IP 憑證對不上、埠號不合法）都由 `iso.ts` 的純函式 `tryUrl` 算，規則改了要一起改測試；網址字級照畫布寬（`cqi`），手機寬仍會超出（長網域，已知未修）
- `CycleScene.vue`（使用者 2026-12-01：Scrum 的一圈用菱形方塊看不出循環、看不出站會每天開）：SVG 循環圖，大環＝兩週 Sprint、三段順時針弧（兩頭留角度讓箭頭不被卡片蓋住）、開案／Review／回顧卡片、右邊站會小圈（×10，SMIL `animateTransform` 轉；CSS 轉 `<g>` 的中心會算到整張 SVG 的原點）；`hot` 主色、`tags` 各站標籤、`carry` 小方塊沿環從回顧飛回開案（起飛前 `opacity 0`，不然開頭會閃在畫布左上角）；同種場景換步驟會沿用元件、SMIL 時間軸不會重來，carry 出現時 `setCurrentTime(0)` 歸零（不然從第 12 步按回第 11 步，方塊直接停在終點不飛）。Scrum 第 1、11、12 步用
- `TableScene.vue`：資料表（SQL 篩資料），列 `TransitionGroup` 一列列進來、換順序滑過去（`row-move`）；`out` 劃線淡掉、`cut` 上方珊瑚紅虛線、`focus` 左側主色條；`hideCols` 欄寬縮成 0、`hlCol` 主色底、`badge` 這一步的子句
- `lessons.ts`：`COURSE`（章 → 課 → 步）。每一步一個完整場景、`text` 段落（`**粗體**`、`` `程式碼` ``）、`hl` 反白哪幾行（從 1 算）、`stats` 數字小卡；`STEP_KIND_LABEL` 觀念／步驟／注意。課程照使用者 2026-11-26 給的工單清單「分享 01～11」排（`Lesson.no`、`side` 後端／前端），相似的連續幾個分成四章（網路與入口、容器與資料、開發與交付流程、維運與安全；分類是 AI 先分的、使用者沒指定），之後加第五章團隊協作；有內容的六課：01 網域與存取（`http`，12 步）、02 負載平衡（`load-balance`，12 步）、03 Nginx（`nginx`，14 步）、05 DB 與 Redis（`sql`）、07 Git（`git-rebase`）（課 id 不變，舊網址照用），以及不在原清單、使用者 2026-12-01 另外要的 12 Scrum（`scrum`，12 步，第五章「團隊協作」，`side` 用 `全員`；看板場景一張單固定一欄 x、換狀態換一列 y，`board()` 組），其他六課 `soon()` 只有標題、`steps` 空的＝準備中（使用者選先排目錄）；`isReady`、`nextReady`（下一課跳過準備中的）
- `practice.ts`（`practice.test.ts`）＋`LabPractice.vue`：看完課的練習（使用者 2026-12-01：問答＋模擬終端機一起做；先做分享 01，其他課在 `Lesson.practice` 加就有）。`Practice`＝`quiz` 選擇題（每題剛好一個 `ok`、每個選項都要 `why`，測試會擋）＋`cases` 終端機任務（`brief` 情境、`sites` 這個任務的網站表、查完回答一題）。終端機不連網：`runCommand` 照 `Site`（`host`、沒 `ip`＝DNS 查不到、`cert: 'expired'`、`status`）產生 nslookup／dig／curl（`-v`／`-I`／`-k`）的輸出，用 IP 連 https 自動憑證對不上、http 回 301、埠配錯／非 80、443 各有錯誤，所以學員打別的網域或加參數也有合理結果；新增指令或錯誤情境改 `runCommand` 並補測試。網域一律 `.test`、IP 用 10.20.x.x（虛構）。答對的記 localStorage `iini.lab.practice`（`課:q0`／`課:c1`，只是方便、存本機，使用者沒要求存帳號）；練習時 ← → 不換步驟。`rich()`（`**粗體**`、`` `程式碼` ``）放這裡，課程步驟卡共用
- `LabCourse.vue`：版面。有 `practice` 的課：最後一步的下一步是「動手練習」、課名旁有「動手練習」按鈕，`practicing` 時 `LabPractice` 佔中、右兩欄，換課回到課程（網址不變）。props `lessonId`、`step`（從 0 算），換步驟 `emit('go', 課, 步)` 交給外層（網頁改網址、城市改自己的狀態）；← → 換步驟（輸入框裡不算）；最後一步的下一步是下一個有內容的課；準備中的課顯示說明卡（`lab-soon`，可以跳到下一個有內容的課），不記看完；看完的課記 localStorage `iini.lab.done`（只是方便，走 `issues/safeStorage`）

## 慣例與約束

- **對象是初級工程師**（使用者 2026-11-26）：用比喻先講用途（櫃台與叫號員、身分證），進階名詞只點到、不展開；錯誤碼不要求背，教「看到哪個字就是哪一段的問題」
- 分享 02、03 的範例取自 employee-health-smart-manager（本機 `~/projects/web-admin`、`efai-pd-employee-health-smart-manager-admin-api-service`、`pd-config`）；正式環境的網域與 ECR 位址不寫進教材。實作步驟的設定和輸出要先在本機 docker 實跑（用 nginx 假扮後端即可），不要憑印象寫：實測 `upstream` 沒 `zone` 會全進同一台、容器停掉是 504 不是 502

- 分享 12 Scrum 照使用者 2026-12-01 講的團隊實際流程（兩週一個 Sprint：開案 → 每天早上站會 5–10 分鐘 → Review → Retro → 再開案）；點數「1 點約 1 小時、1 天約 6 點」照團隊開單規則；最後一步對應 IINI City 的 Backlog、看板、開始／結束 Sprint（限管理員）、Sprint 紀錄，這些功能改了要回來改課文。In Review 照工作指南的定義（做好了、等 Review 會議確認後由負責人拖到 Done，`guide/articles.ts`），不是「等 Code Review」；拖卡片、估點檢視者不行（`auth.canEdit`）。團隊實際的角色分工（PO、Scrum Master 是誰）使用者沒給，課裡不寫
- 課程內容的來源：分享 01 照工單 IINI-1184（使用者 2026-11-26 貼的 Summary／Description／驗收條件，12 步對應每條驗收條件；「完成一場分享」是實體活動不做）。**教材一律用公開可用的網址**（使用者要求）：範例網址是使用者指定的測試站 `https://htsprout-ehsm.efaipd-test.com/`，院內真實網址（工單裡的 emp-health…）不寫進教材、上課實際操作時自己補；終端機輸出照實際對測試站跑的結果寫（會變的 IP、到期日用 `<…>`／`…`），工單沒給的值（`VITE_API_BASE_URL` 實際設什麼）寫佔位、不要編
- 分享 01 照使用者 2026-12-01 降低難度：反向代理用「大樓櫃台」比喻、VM 一句話帶過（第 03 課才細講）；憑證鏈、萬用字元、憑證卸載這類名詞標「進階」或放括號，只點到；狀態碼主講 200／401／404／502／504。步數與內容範圍不變，仍對應 IINI-1184 驗收條件
- 畫布 `.stage` 固定高度上限、`flex: none`（`flex: 1` 會被右欄撐到上千像素，步驟圓點擠出畫面；大場景靠 SVG 的 `max-height` 等比縮小）
- 寫課程：一步只講一件事，兩段以內短句，先說用途再給例子；用團隊實際會碰到的例子（工單、API token、`issues` 表）。同一個東西前後步驟用同一個 id，才會移動而不是消失再出現
- 配色是實驗室自己的（米白格線底、珊瑚紅），`--lab-*` 變數在 `LabCourse.vue` 的**非 scoped** `<style>`：要跟著 `<html data-theme>` 換深色，scoped 裡寫 `:global(:root[data-theme='dark']) .lab` 編出來的選擇器不對（實測深色沒套到）
- 標題不用 `<h2>`（`architecture.test.ts` 規定 `<h2>` 只能在 `PageHeading`）；課名 `<h1>`、步驟標題 `<h3>`
- 測試：`npx vitest run src/lab`；畫面用 playwright 開 `/lab/<課>/<步>` 截圖（淺、深、手機寬）。不想建帳號時可用 `ctx.route` 攔 `/auth/me` 回假 user（其他 `/api/` 回空陣列）假裝登入，規則要寫成 `/localhost:<port>\/api\//`：寫 `'**/api/**'` 會連 Vite 的 `/src/api/*.ts` 模組一起攔，整頁空白
