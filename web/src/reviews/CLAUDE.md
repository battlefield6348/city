# web/src/reviews/

績效（S148 我的績效、S149 管理員評核）共用的規則與元件。設計、狀態規則見 `docs/designs/2026-11-16-performance-review.md`。

## 關鍵檔案

- `review.ts`：單一事實來源
  - `OEMI_META`／`OEMI_GRADES`：O 傑出、E 超出期望、M 符合期望、I 需改進（定義與例子照使用者 2026-11-16 給的表）；`RATING_ITEMS`：五個評分項目與順序；`REVIEW_STATUS_META`：四種狀態的名稱與標籤顏色
  - `currentYear()`：台灣時間的今年（跟後端 `review.CurrentYear` 一致）；`creatableYears`（今年、明年）、`yearOptions`（年度選單）
  - `canEditSelf(status, year, cur)`：還沒寫過只有今年、明年能新增；寫過的 `draft`／`submitted` 都能改、不管哪一年（使用者決定 B）。後端也擋，這裡只決定畫面唯讀
  - `emptySelf`／`normalizeSelf`：補齊後端回來缺的欄位，評核期間空字串時補回該年度；`normalizeRatings`／`normalizeGoals`／`normalizeConfirm` 同理（S149）
  - S149：`INTERVIEW_STAGES`（面談紀錄六階段的名稱、時間、提示，照模板第 3 部分）、`CONFIRM_ITEMS`（第 5 部分三個勾選）、`managerForm(r)`（管理員表單：補齊主管欄位，回饋沒填過時預設「做得好」兩列＋「需要改進」一列、目標預設三列，照模板）、`withoutBlankRows(m)`（存檔前拿掉整列空白的回饋與目標，成員才不會看到一排「—」）、`adminActions(status)`（各狀態能按的轉換，跟後端 `RegisterAdmin` 一致）
- `OemiTag.vue`：等級標籤（`grade` 空字串顯示「未評」）
- `OemiGuide.vue`：等級定義表
- `RatingTable.vue`：五個項目的評分表；`self` 一欄，給了 `manager` 多一欄主管評分（S149）；`editable` 指哪一欄能改（`'self'`／`'manager'`／null），改動用 `update:self`／`update:manager` 回傳整份（`cell(side, key)` 取某欄某項）；每格有 `data-testid="rating-<self|manager>-<項目>"`
- `SelfForm.vue`（S149 從 `ReviewView` 抽出）：基本資訊＋模板第 1 部分；`v-model:self`、`name`、`readonly`（管理員頁唯讀）
- `GoalsTable.vue`（S149）：第 4 部分目標表（可增刪列）與下次追蹤時間；`v-model:goals`、`readonly`
- `ConfirmChecks.vue`（S149）：第 5 部分三個勾選；`v-model:confirm`、`readonly`
- `reviewForm.css`：成員頁、管理員頁、上面元件共用的 `rv-*` 區塊與表格樣式，用 `<style scoped src>` 引入
- `review.test.ts`：年份、能不能編輯、補齊欄位

## 慣例與約束

- `architecture.test.ts` 有規則：`OEMI_META`／`OEMI_GRADES` 只能出現在本目錄的 `review.ts`、`OemiTag`、`OemiGuide`、`RatingTable`；頁面要畫等級一律用這些元件
- 型別在 `api/reviews.ts`（`OemiGrade`、`Ratings`、`ReviewSelf`、`MyReview`）

## 與上層的關係

給 `views/ReviewView.vue`（S148 我的績效）、`views/ReviewAdminView.vue`（S149 績效評核）用。
