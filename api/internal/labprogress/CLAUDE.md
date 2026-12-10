# api/internal/labprogress/

實驗室學習紀錄（S239）：每人每課看到第幾步、看完沒、練習答對哪幾題。

## 關鍵檔案

- `labprogress.go`：`Register(g, db, requireAdmin)`，由 `server.go` 掛在 `auth.Middleware` ＋ `auth.SessionOnly` 群組（API token 不能用；檢視者也能記自己的，所以不在 `RequireWriter` 群組）
  - `GET /lab/progress`：自己的每課紀錄
  - `GET /lab/progress/all`（`requireAdmin`）：在職、沒移除的成員照名字排，每人帶 `lessons`（沒紀錄是空陣列；紀錄也只讀這些人的）
  - `PUT /lab/progress/:lesson`：body `{step, done, solved}`，16KB 上限；**只往前合併**：`max_step` 取 `GREATEST`、`done_at` 用 `COALESCE` 留第一次、`solved` 取聯集排序；`last_seen_at` 只在真的有新進度（步數變大、第一次看完、有新題目）時更新，回 204。前端換步驟就送、重送或舊分頁都不會倒退，也不會改到最後時間
  - 驗證：課 id `^[a-z0-9-]{1,40}$`（同 DB CHECK）、步數 0～499、題號 `q<n>` 或 `c<n>:<n>`、一次最多 200 題（DB 上限 500）
- `api_test.go`：只往前、重送不改最後時間、不同人看不到彼此、成員打 `/all` 403、沒登入 401、移除的人不列、壞輸入 400

## 慣例

- `solved` 是 `TEXT[]`：讀用 `array_to_json(solved)::text` 掃進 `jsonText`（原樣輸出的字串；database/sql 不會把 text 掃進 `json.RawMessage`）、寫用 `jsonb_array_elements_text(?::jsonb)`（gorm 會把 Go slice 參數展開成多個佔位符）
- `row` 嵌入 `Lesson` 要標 `gorm:"embedded"` 才掃得到；`Member.Lessons` 要 `gorm:"-"`，不然 `Scan` 會把它當關聯報錯
- 課程內容在前端（`web/src/lab/`），後端不知道一課有幾步；課被拿掉時舊紀錄留著，前端只顯示現有的課

## 與上層的關係

表 `lab_progress`（migration `202612081300_create_lab_progress`，`user_id` 參照 `users`）；前端是 `web/src/lab/progress.ts`、`views/LabRecordsView.vue`。

- S246 新人結業：`GET /api/me/training`（同樣 `SessionOnly`）回 `{track, newcomer, graduated, lessons}`，`lessons` 是 `user.Training` 算的每門必修狀態；`training()` 讀自己的紀錄算必修，新人全部完成就 `UPDATE users SET role = 'member', graduated_at = now() WHERE role = 'newcomer'`（條件帶角色、看 `RowsAffected`，管理員同時改角色不會被蓋，也不會錯報結業）。`PUT /lab/progress/:lesson` 寫完紀錄，登入者是新人就跑一次 `training()`；GET 也會跑，所以必修表改小後新人下次打開就結業。
