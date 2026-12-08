# api/internal/labprogress/

實驗室學習紀錄（S239）：每人每課看到第幾步、看完沒、練習答對哪幾題。

## 關鍵檔案

- `labprogress.go`：`Register(g, db, requireAdmin)`，由 `server.go` 掛在 `auth.Middleware` ＋ `auth.SessionOnly` 群組（API token 不能用；檢視者也能記自己的，所以不在 `RequireWriter` 群組）
  - `GET /lab/progress`：自己的每課紀錄
  - `GET /lab/progress/all`（`requireAdmin`）：在職、沒移除的成員照名字排，每人帶 `lessons`（沒紀錄是空陣列）
  - `PUT /lab/progress/:lesson`：body `{step, done, solved}`，16KB 上限；**只往前合併**：`max_step` 取 `GREATEST`、`done_at` 用 `COALESCE` 留第一次、`solved` 取聯集排序；每次都更新 `last_seen_at`，回 204。前端換步驟就送、重送或舊分頁都不會倒退
  - 驗證：課 id `^[a-z0-9-]{1,40}$`（同 DB CHECK）、步數 0～499、題號 `q<n>` 或 `c<n>:<n>`、一次最多 200 題（DB 上限 500）
- `api_test.go`：只往前、不同人看不到彼此、成員打 `/all` 403、沒登入 401、移除的人不列、壞輸入 400

## 慣例

- `solved` 是 `TEXT[]`：讀用 `array_to_json(solved)::text`、寫用 `jsonb_array_elements_text(?::jsonb)`（gorm 會把 Go slice 參數展開成多個佔位符）
- `Member.Lessons` 要 `gorm:"-"`，不然 `Scan` 會把它當關聯報錯
- 課程內容在前端（`web/src/lab/`），後端不知道一課有幾步；課被拿掉時舊紀錄留著，前端只顯示現有的課

## 與上層的關係

表 `lab_progress`（migration `202612081300_create_lab_progress`，`user_id` 參照 `users`）；前端是 `web/src/lab/progress.ts`、`views/LabRecordsView.vue`。
