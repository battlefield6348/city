# api/internal/stats/

管理員統計頁的 API（S120）：給管理員追蹤進度。只用現有資料，沒有狀態變更紀錄。

## 關鍵檔案

- `stats.go`：`Register(g, db)` 掛在 `/api/stats`，`server.go` 外層已掛 `auth.Middleware` + `auth.RequireAdmin`（成員之間的數字不公開，檢視者、一般成員都 403）
  - `GET ""`：總表；`?sprints=1,2`（`parseSprints`，不給＝全部 `state <> 'future'` 的 Sprint）
  - `GET /members/:id`：某人的工作項明細（`done` 期間內完成、`open` 目前手上）
  - `workCTE(sprints)`：共用 CTE——`parents`（Story 層級、未刪除）、`kids`（Sub-task，Sprint 用父工單的）、`items`（工作項：有 Sub-task 算 Sub-task、沒有算自己，同前端 `sprints/assigneeWork`）、`sel`（期間內 Sprint）
- `stats_test.go`：只給管理員（一般成員、檢視者、管理員的 API token 都 403，沒登入 401）、參數格式錯 400、歸屬規則（拆了 Sub-task 的父工單不算父工單負責人、未開始 Sprint 不算、已刪除不算、未估點只算張數）、期間篩選、專案完成度（Epic）、明細（Sub-task 的 Sprint 用父工單的）、邊界（Sub-task 全刪時父工單算回自己、掛 Epic／孤兒／父工單已刪的 Sub-task 不算、點數加總無浮點誤差、停用照列、已刪除帳號與沒工作項的檢視者不列）（測試 DB `iini_test_stats`）

## 慣例與約束

- **gorm 的 `Scan` 讀不到嵌入 struct 的欄位，也不能寫進帶 map 的 struct**（實測欄位全是零值、不報錯或只寫 log）：要 Scan 的 struct 一律攤平寫（`memberItem`）
- 專案完成度、手上工單是**目前狀態**，不吃 `sprints`；完成、參與 Sprint、開單才吃；不列留言數（使用者 2026-11-10 決定）；管理員的 API token 也擋（`RequireAdmin` 對 token 一律 403，使用者決定維持）
- 限制（只記現在負責人、沒有完成日期、點數由開單的人估）同時寫在前端頁面的「資料怎麼算」，改算法要兩邊一起改；之後要更準需要加狀態變更紀錄（使用者 2026-11-10 決定先不做）
