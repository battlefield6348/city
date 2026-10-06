# api/internal/sprint/

Sprint 的模型與 API（建立、修改、開始、結束）。

## 關鍵檔案

- `sprint.go`：`Sprint`（日期沿用 `issue.Date`）、狀態 `future` / `active` / `closed`；`Register(g, db)` 掛
  - `GET ""`：排序為進行中 → 未開始（舊到新）→ 已結束（新到舊）
  - `POST ""`：沒給名稱就用「IINI 衝刺 <目前 Sprint 數 + 1>」
  - `PATCH "/:id"`：改名稱、目標、日期；已結束的不能改
  - `POST "/:id/start"`：只能開始未開始的；開始日預設今天（本地時區）、結束日預設開始日 + 14 天（`DefaultLength`）
  - `POST "/:id/complete"`：body `{"move_to": <未開始的 Sprint id> | null}`；把還沒 Done 的單搬過去（null 回 Backlog），回 `{"sprint", "moved"}`
- `sprint_test.go`：同時只能一個進行中、把單排進 Sprint（測試 DB `iini_test_sprint`）

## 慣例與約束

- 所有登入者都能操作 Sprint（使用者決定），沒有掛 `RequireAdmin`
- 「同時只能一個進行中」由 DB 唯一索引 `sprints_one_active_idx` 保證，`start` 撞到 23505 轉成 400
- `lockSprint` 用 FOR UPDATE；`issue.checkSprint` 排單時對 Sprint 用 FOR SHARE，所以結束 Sprint 搬單與同時排單互斥
- 今天的日期要用 `time.Now().Date()` 組本地時區，不要用 `Truncate(24*time.Hour)`（以 UTC 切，台北早上 8 點前會變前一天）
- 單的 `sprint_id` 由 issue 套件管（`PATCH /api/issues/:key {"sprint_id": ...}`），本套件只在結束 Sprint 時直接 UPDATE issues

## 與上層的關係

由 `internal/server` 掛在 `/api/sprints`（先掛 `auth.Middleware`）；import `internal/issue` 只為了 `Date` / `ParseDate`，issue 套件不 import 本套件（直接查 `sprints` 表）。
