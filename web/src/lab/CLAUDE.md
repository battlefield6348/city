# web/src/lab/

實驗室（S193）：步驟式動畫教學課程，教團隊工作技能。版面與動畫參考 byte-sized-algorithms（使用者指定）：左邊課程目錄、中間斜角方塊畫布、畫布下步驟圓點、右邊步驟卡（上一步／下一步：下一步的標題）、程式碼（這一步反白）、數字小卡。網站的 `/lab`（`views/LabView.vue`）與城市市郊實驗室共用 `LabCourse.vue`。內容是全新的教學，跟 `guide/` 的工作指南無關（使用者 2026-11-26 決定兩邊都保留）。

## 關鍵檔案

- `iso.ts`（純函式，`lessons.test.ts` 一起測）：場景型別（`Block` 方塊：`tone` hatch 一面斜線／plain／accent／ghost 被濾掉／dark、`label` 左側面短字、`name` 左下小字、`small`；`Link` 連線〔`flow` 跑光點、`dashed`〕；`Tag` 方塊上方的標籤框；`Zone` 地面範圍）、`project` 斜角投影（x 右下、y 左下、z 上，`UNIT` 64 像素一格，方塊邊長約 0.72 格才有空隙）、`sceneBounds` 整課所有步驟的範圍（換步驟鏡頭不跳）、`brokenRefs` 檢查引用
- `IsoScene.vue`：SVG 畫場景。方塊與標籤的位置放在 CSS `transform`，**同一個 id 在下一步換位置就過場移過去**（這就是「按下一步圖就動一點」），新的淡入、不見的淡出（`TransitionGroup`，不用它的 move）；連線端點變了用 key 重建（SVG 線段屬性不能過場）。SVG 照 1:1 像素畫、畫布不夠才縮（拉滿會把字跟方塊一起放大，第一版就是這樣）；區塊名稱寫在右下邊尾端、方塊名字寫在左下空地（一排方塊往右下排，寫在正下方會壓到隔壁）
- `lessons.ts`：`COURSE`（章 → 課 → 步）。每一步一個完整場景、`text` 段落（`**粗體**`、`` `程式碼` ``）、`hl` 反白哪幾行（從 1 算）、`stats` 數字小卡；`STEP_KIND_LABEL` 觀念／步驟／注意。課程照使用者 2026-11-26 給的工單清單「分享 01～11」排（`Lesson.no`、`side` 後端／前端），相似的連續幾個分成四章（網路與入口、容器與資料、開發與交付流程、維運與安全；分類是 AI 先分的、使用者沒指定）；目前有內容的三課（各 7 步）放在對應的主題：HTTP 請求 → 01 網域與存取、SQL → 05 DB 與 Redis、Git rebase → 07 Git 與版本控制（課 id 不變，舊網址照用），其他八課 `soon()` 只有標題、`steps` 空的＝準備中（使用者選先排目錄）；`isReady`、`nextReady`（下一課跳過準備中的）
- `LabCourse.vue`：版面。props `lessonId`、`step`（從 0 算），換步驟 `emit('go', 課, 步)` 交給外層（網頁改網址、城市改自己的狀態）；← → 換步驟（輸入框裡不算）；最後一步的下一步是下一個有內容的課；準備中的課顯示說明卡（`lab-soon`，可以跳到下一個有內容的課），不記看完；看完的課記 localStorage `iini.lab.done`（只是方便，走 `issues/safeStorage`）

## 慣例與約束

- 課程內容的來源：分享 01 照工單 IINI-1184（使用者 2026-11-26 貼的 Summary／Description／驗收條件，12 步對應每條驗收條件；「完成一場分享」是實體活動不做）。**教材一律用公開可用的網址**（使用者要求）：範例網址是使用者指定的測試站 `https://htsprout-ehsm.efaipd-test.com/`，院內真實網址（工單裡的 emp-health…）不寫進教材、上課實際操作時自己補；終端機輸出照實際對測試站跑的結果寫（會變的 IP、到期日用 `<…>`／`…`），工單沒給的值（`VITE_API_BASE_URL` 實際設什麼）寫佔位、不要編
- 畫布 `.stage` 固定高度上限、`flex: none`（`flex: 1` 會被右欄撐到上千像素，步驟圓點擠出畫面；大場景靠 SVG 的 `max-height` 等比縮小）
- 寫課程：一步只講一件事，兩段以內短句，先說用途再給例子；用團隊實際會碰到的例子（工單、API token、`issues` 表）。同一個東西前後步驟用同一個 id，才會移動而不是消失再出現
- 配色是實驗室自己的（米白格線底、珊瑚紅），`--lab-*` 變數在 `LabCourse.vue` 的**非 scoped** `<style>`：要跟著 `<html data-theme>` 換深色，scoped 裡寫 `:global(:root[data-theme='dark']) .lab` 編出來的選擇器不對（實測深色沒套到）
- 標題不用 `<h2>`（`architecture.test.ts` 規定 `<h2>` 只能在 `PageHeading`）；課名 `<h1>`、步驟標題 `<h3>`
- 測試：`npx vitest run src/lab`；畫面用 playwright 開 `/lab/<課>/<步>` 截圖（淺、深、手機寬）
