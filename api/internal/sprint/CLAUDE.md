# api/internal/sprint/

Sprint 的模型與 API（建立、修改、開始、結束）。

## 關鍵檔案

- `sprint.go`：`Sprint`（日期沿用 `issue.Date`）、狀態 `future` / `active` / `closed`；`Register(g, db, requireAdmin)` 掛
  - `GET ""`：排序為進行中 → 未開始（舊到新）→ 已結束（新到舊）
  - `POST ""`：沒給名稱就用「IINI 衝刺 <目前 Sprint 數 + 1>」
  - `PATCH "/:id"`：改名稱、目標、日期；已結束的不能改；帶 `start_date` 或 `end_date` 時要管理員，否則 403（handler 裡看 `user.Current(c).Role`，管理員的 API token 已被降成成員，一樣擋）
  - `POST "/:id/start"`：只能開始未開始的；開始日預設今天（本地時區），**不用**預先存的計畫開始日（使用者決定）；結束日預設今天 + 原計畫長度（存的 end − start），沒有計畫就 + 14 天（`DefaultLength`）；有給結束日但早於開始日回 400
  - `POST "/:id/complete"`：body `{"move_to": <未開始的 Sprint id> | null}`；把還沒 Done 的單搬過去（null 回 Backlog），回 `{"sprint", "moved"}`
- `sprint_test.go`：同時只能一個進行中、把單排進 Sprint、結束與搬單同時進行不死鎖、已結束 Sprint 裡未完成的單算 Backlog、開始日期規則、建立／開始／結束／改日期限管理員（`TestSprintAdminOnly`）；其他測試的帳號是管理員（測試 DB `iini_test_sprint`）

- `completion.go` 包住結案交易並驗證來源及目標狀態。`completion_repository.go` 在同一交易內移動未完成工單、關閉 Sprint 並讀回結果。

## 慣例與約束

- 建立、開始、結束掛 `requireAdmin`（2026-10-29 使用者決定：成員常誤按；`auth.RequireAdmin` 也擋 API token），`GET`、`PATCH` 的名稱、目標所有能編輯的人都可以，日期只有管理員（2026-10-29 使用者決定）；前端按鈕看 `auth.isAdmin`（`views/BacklogView.vue`、`BoardView.vue`）
- 「同時只能一個進行中」由 DB 唯一索引 `sprints_one_active_idx` 保證，`start` 撞到 23505 轉成 400
- 鎖：`lockSprint`（要改狀態的 Sprint）用 FOR UPDATE；`complete` 的 move_to 目標只需要「存在、狀態不變」，用 FOR SHARE；`issue.checkSprint` 排單時也用 FOR SHARE。目標曾用 FOR UPDATE，跟「同時把單排進目標」實測會死鎖
- 今天的日期要用 `time.Now().Date()` 組本地時區，不要用 `Truncate(24*time.Hour)`（以 UTC 切，台北早上 8 點前會變前一天）
- 已結束的 Sprint 只是歷史：裡面沒 Done 的單算 Backlog（`/api/issues?sprint=none` 會列出），可以直接排進新的 Sprint（使用者決定）
- `complete` 的 UPDATE 不分類型；子任務、大型工作不該有 `sprint_id`，這只靠 API 擋，DB 沒有限制（S6 匯入時要注意）
- 單的 `sprint_id` 由 issue 套件管（`PATCH /api/issues/:key {"sprint_id": ...}`），本套件只在結束 Sprint 時直接 UPDATE issues

## 與上層的關係

由 `internal/server` 掛在 `/api/sprints`（先掛 `auth.Middleware` 與 `auth.RequireWriter`，`requireAdmin` 傳 `auth.RequireAdmin`）；import `internal/issue` 只為了 `Date` / `ParseDate`，issue 套件不 import 本套件（直接查 `sprints` 表）。
