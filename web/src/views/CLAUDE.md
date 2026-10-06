# web/src/views/

路由對應的頁面元件。

## 關鍵檔案

- `HomeView.vue`：mount 時 `fetch('/healthz')`，用 `NTag` 顯示「檢查中 / 正常 / 無法連線」三種狀態（網路錯誤也算無法連線）
- `LoginView.vue`：帳密登入，成功後跳到 `?redirect=`（沒有就回 `/`）；錯誤顯示後端訊息
- `IssueListView.vue`：單的清單（`/issues` 與 `/issues/:key` 共用）；篩選關鍵字（停 300ms 才查）、狀態、類型、負責人（含「未指派」）、標籤、admin 的「只看已刪除」（可救回）；點列推到 `/issues/:key`，`n-drawer` 依路由參數打開 `IssueDetail`；關掉面板時重新查一次（改過的單可能已不符合篩選）；`load()` 用遞增序號，只採用最後一次請求的結果；每頁 50 列
- `MembersView.vue`：admin 的成員管理，`n-data-table` 列出帳號；新增與編輯共用一個 modal（`editing` 為 null 是新增）；編輯時密碼留空代表不重設；編輯自己時角色與啟用開關停用、不顯示重設密碼（改自己的密碼走頁首選單）；Email 清空時送空字串（送 null 後端會當成不改）

## 慣例與約束

- `<script setup lang="ts">`；檔名 `XxxView.vue`

## 與上層的關係

由 `src/router/index.ts` lazy 載入，顯示在 `App.vue` 的 `<router-view />`。
