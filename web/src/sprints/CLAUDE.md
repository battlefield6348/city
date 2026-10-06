# web/src/sprints/

Sprint 功能專用的元件。

## 關鍵檔案

- `CompleteSprintModal.vue`：結束 Sprint 對話框；props `sprint`、`sprints`（候選，只列 `future`）、`unfinished`（未 Done 張數）；未完成的單選擇移到 Backlog 或某個未開始的 Sprint（使用者決定），打 `POST /api/sprints/:id/complete`；emit `completed`

## 慣例與約束

- naive-ui 下拉的 value 不能是 `null`：Backlog 用 `@/api/sprints` 的 `BACKLOG`（字串 `'backlog'`）代表，送後端前用 `toSprintId` 轉回 `null`

## 與上層的關係

由 `views/BoardView.vue`、`views/BacklogView.vue` 使用。
