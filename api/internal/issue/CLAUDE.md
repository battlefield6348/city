# api/internal/issue/

單（issue）的模型、父子層級規則與 API。

## 關鍵檔案

- `issue.go`：類型 / 狀態 / 優先度 / 關聯類型的列舉與 `Valid()`；`checkParent`（層級規則）；`Key` / `parseKey`（`IINI-<number>`，不分大小寫）；`Labels`（JSONB 字串陣列）、`Date`（`YYYY-MM-DD`）；回應格式 `summaryJSON`（清單用）、`detailJSON`（加描述、子項目、關聯）
- `handlers.go`：`Register(g, db, requireAdmin)` 掛
  - `GET ""`：篩選參數 `status`、`type`（逗號分隔多個）、`assignee`（id 或 `none`）、`label`、`parent`（單號）、`q`（標題或單號，ILIKE）、`deleted=only`（只列已刪除，admin 限定）；依單號新到舊，上限 5000
  - `POST ""`、`GET/PATCH "/:key"`、`DELETE "/:key"` 與 `POST "/:key/restore"`（admin）、`POST "/:key/links"`、`DELETE "/:key/links/:id"`
- `issue_test.go`：新增修改查詢、層級規則、輸入驗證、刪除權限與軟刪除（測試 DB `iini_test_issue`）

## 慣例與約束

- 列舉值存英文 key（`epic`、`in_progress`、`highest`…），中文顯示交給前端
- 層級（照 IINI 實際資料）：大型工作不能有父層；Story / Task / Bug / Feature 的父層只能是大型工作或不填；子任務的父層必填，只能是 Story / Task / Bug / Feature。改類型時，既有子項目也要符合新類型
- 單號由 DB sequence `issue_number_seq` 產生（`Number` 標 `default:(-)`，gorm 用 RETURNING 讀回）；Jira 匯入直接指定 number，匯入後要 `setval`
- 軟刪除用 `DeletedAt *time.Time`，**不用** `gorm.DeletedAt`；每個查詢都要自己寫 `deleted_at IS NULL`
- 刪除：還有未刪除的子項目就回 400（使用者決定）；救回：父層也已刪除就回 400
- 修改前先 `findLocked`（`SELECT ... FOR UPDATE`）鎖住本單；改父層時也鎖住父層，和「刪父層檢查子項目」互斥
- PATCH 用 `map[string]json.RawMessage` 判斷欄位有沒有給：`parent_key`、`assignee_id`、`due_date` 送 null 代表清空，沒給代表不動
- 負責人必須是存在且啟用的帳號；回報人是建立者
- 關聯存單向（source <type> target），查詢時兩個方向都列出，`direction` 標 `outward` / `inward`；指向已刪除單的關聯不顯示
- 錯誤訊息用 `badRequest(...)` 包成 400，`respondErr` 統一轉成 HTTP 回應

## 與上層的關係

由 `internal/server` 掛在 `/api/issues`（先掛 `auth.Middleware`），刪除與救回再掛 `auth.RequireAdmin`；依賴 `internal/user` 取登入者與檢查負責人。
