# web/src/sprints/

Sprint 功能專用的元件。

## 關鍵檔案

- `CompleteSprintModal.vue`：結束 Sprint 對話框；props `sprint`、`sprints`（候選，只列 `future`）、`unfinished`（未 Done 張數）；未完成的單選擇移到 Backlog 或某個未開始的 Sprint（使用者決定），打 `POST /api/sprints/:id/complete`（限管理員，打開它的「結束 Sprint」按鈕只給 `auth.isAdmin`）；emit `completed`
- `points.ts`：`sumPoints(issues)` 回傳 `{ total, done }`；沒填點數的單不計入，「已完成」只算 Done（使用者決定）；加總後四捨五入到一位小數（避免浮點誤差）
- `points.ts` 的 `childPointsCheck(parentPoints, children)`：Story 詳細面板比對子任務點數合計；子任務都沒填回 null（不比對），否則回 `{ total, matches }`，Story 未估算不一致（使用者決定只提示、不擋存檔）
- `points.test.ts`：加總、未估不計入、小數誤差、子任務合計比對（`npm test`）

## 慣例與約束

- naive-ui 下拉的 value 不能是 `null`：Backlog 用 `@/api/sprints` 的 `BACKLOG`（字串 `'backlog'`）代表，送後端前用 `toSprintId` 轉回 `null`

## 與上層的關係

由 `views/BoardView.vue`、`views/BacklogView.vue` 使用；`childPointsCheck` 由 `issues/IssueDetail.vue` 使用。
