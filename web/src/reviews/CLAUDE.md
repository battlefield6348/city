# web/src/reviews/

績效（S148 我的績效、S149 管理員評核）共用的規則與元件。設計、狀態規則見 `docs/designs/2026-11-16-performance-review.md`。

## 關鍵檔案

- `review.ts`：單一事實來源
  - `OEMI_META`／`OEMI_GRADES`：O 傑出、E 超出期望、M 符合期望、I 需改進（定義與例子照使用者 2026-11-16 給的表）；`CORE_ITEMS`：核心職能固定三項（S150，取代 S148 的五項 `RATING_ITEMS`）；`NOTE_LISTS`：四個不評分的條列；`REVIEW_STATUS_META`：四種狀態的名稱與標籤顏色
  - `currentYear()`：台灣時間的今年（跟後端 `review.CurrentYear` 一致）；`creatableYears`（今年、明年）、`yearOptions`（年度選單）
  - `canEditSelf(status, year, cur)`：還沒寫過只有今年、明年能新增；寫過的 `draft`／`submitted` 都能改、不管哪一年（使用者決定 B）。後端也擋，這裡只決定畫面唯讀
  - `emptySelf`／`normalizeSelf`：補齊後端回來缺的欄位（條列至少一行空白、評核期間空字串時補回該年度），**相容 S148 舊格式**（`achievements` 等是字串時照換行拆成條列）；`filledItems`：有內容或等級的工作績效（唯讀顯示與主管逐項評核用）；`withoutBlankSelf`：存檔前拿掉空白的工作績效與條列；`normalizeRatings(r, itemCount?)`：固定四項補齊，給了 `itemCount` 就把逐項主管評分補到一樣多列；`normalizeGoals`／`normalizeConfirm` 同理（S149）
  - S149：`INTERVIEW_STAGES`（面談紀錄六階段的名稱、時間、提示，照模板第 3 部分）、`CONFIRM_ITEMS`（第 5 部分三個勾選）、`managerForm(r)`（管理員表單：補齊主管欄位，逐項主管評分補到跟成員工作績效一樣多列，回饋沒填過時預設「做得好」兩列＋「需要改進」一列、目標預設三列，照模板）、`withoutBlankRows(m)`（存檔前拿掉整列空白的回饋與目標，成員才不會看到一排「—」）、`adminActions(status)`（各狀態能按的轉換，跟後端 `RegisterAdmin` 一致）
- `OemiTag.vue`：等級標籤（`grade` 空字串顯示「未評」）
- `OemiGuide.vue`：等級定義表
- `ScoreSheet.vue`（S150，取代 `RatingTable`）：考核表——一、工作績效（成員列的 `items`，每列考核內容＋自評＋多張附圖，`editable === 'self'` 時可按「＋ 新增項目」、刪除，每列可上傳多張圖片、縮圖點擊放大、單獨替換或移除，刪列時連同該列圖片一起刪除）、二、核心職能（`CORE_ITEMS` 固定三列；整體評分 S160 拉到 `OverallScore`）；給了 `manager` 多「主管評核」「主管意見」兩欄（`editable === 'manager'` 時可改）；`update:self` 回整份 `ReviewSelf`、`update:manager` 回整份 `Ratings`（逐項主管評分 `items` 照工作績效順序）、`persist` 通知父層同步存回後端；`data-testid` 有 `score-item-<i>`、`score-<skill|teamwork|initiative>`、`score-add-item`
- `OverallScore.vue`（S160）：整體評分獨立一區（使用者要一眼看得出是這次面談的整體評分）——自評整體（`self.ratings.overall`）；給了 `manager` 多主管評分與主管意見（`rating.overall`）；給了 `comment`（不是 null／undefined）多「整體評價」（管理員頁傳 `prep.overall`、成員頁傳 `overall_comment`）。`editable` `'self'`／`'manager'`，`update:self`／`update:manager`／`update:comment` 回傳；管理員頁 `ScoreSheet` 和它都 `v-model:manager="form.rating"`，各自只改自己那幾鍵。`data-testid` `score-overall`、`score-overall-comment`
- `BulletList.vue`（S150）：不評分的條列，一點一行、「＋ 新增一點」、刪除（至少留一行）；唯讀時是項目符號清單
- `SelfBasics.vue`／`SelfNotes.vue`（S150 取代 `SelfForm`）：基本資訊；「三、困難、自評與發展方向」四個 `BulletList`（`data-testid` `notes-<key>`）；`SelfNotes` 的預設 slot 放在區塊最後，頁面把這一區的附件放進去（S151）
- `ReviewAttachments.vue`（S151）：一個附件區（`section` `work`／`notes`，掛在區塊底下，不是逐列）。`base` 是 API 前綴（`myReviewBase`／`adminReviewBase`），null＝這一年還沒存過；`editable` 時能上傳（按鈕或拖檔案，dragover 有 `preventDefault`，符合 `fileDropGuard`）、刪除（確認視窗）。`base` 是 null 時上傳先呼叫 `beforeUpload`（我的績效傳 `save`，先存草稿），等一個 tick 讓 `base` 換上，傳完整個重抓清單。圖片抓 blob 當縮圖、點了放大；PDF 開新分頁；其他下載（共用 `issues/attachments.ts` 的 `downloadFrom`／`openPdfFrom`）。換 `base` 或卸載時 `seq` 遞增並釋放 object URL。`data-testid` `review-files-<section>`、`review-files-input-<section>`、`review-files-upload-<section>`
- `GoalsTable.vue`（S149）：第 4 部分目標表（可增刪列）與下次追蹤時間；`v-model:goals`、`readonly`
- `ConfirmChecks.vue`（S149）：第 5 部分三個勾選；`v-model:confirm`、`readonly`
- `reviewForm.css`：成員頁、管理員頁、上面元件共用的 `rv-*` 區塊與表格樣式，用 `<style scoped src>` 引入
- `review.test.ts`：年份、能不能編輯、補齊欄位、S148 舊格式拆條列、存檔前拿掉空白列

## 慣例與約束

- `architecture.test.ts` 有規則：`OEMI_META`／`OEMI_GRADES` 只能出現在本目錄的 `review.ts`、`OemiTag`、`OemiGuide`、`ScoreSheet`、`OverallScore`（S160）；頁面要畫等級一律用這些元件
- 型別在 `api/reviews.ts`（`OemiGrade`、`Ratings`、`WorkItem`、`ReviewSelf`、`MyReview`、S151 `ReviewAttachment`）

## 與上層的關係

給 `views/ReviewView.vue`（S148 我的績效）、`views/ReviewAdminView.vue`（S149 績效評核）用。
