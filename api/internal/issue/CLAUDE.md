# api/internal/issue/

單（issue）的模型、父子層級規則與 API。

## 關鍵檔案

- 部署批次使用 `deployment_batch.go` 的輸入驗證與交易流程，資料寫入在 `deployment_batch_repository.go`。鎖定、寫入及讀回狀態在同一交易，成功後才以 `realtime.SetKeys` 交給 HTTP 通知。

- `issue.go`：類型 / 狀態 / 優先度 / 關聯類型的列舉與 `Valid()`；`CheckParent`（層級規則）、`NormalizeLabels`、`Type.StoryLevel()`（Story / Task / Bug / Feature）、`Type.HasPoints()`（能填點數：大型工作以外；這四個匯出給 importer 用）；`checkStoryPoints`（點數驗證，不匯出）；`Key` / `parseKey`（`IINI-<number>`，不分大小寫）；`Labels`（JSONB 字串陣列）、`Date` / `ParseDate`（`YYYY-MM-DD`，sprint 套件也用）；回應格式 `summaryJSON`（清單用）、`detailJSON`（加描述、子項目、關聯、父層標題 `parent_summary`〔沒有父層不帶，`loadDetail` 查父層單號時一起查〕）
- `handlers.go`：`Register(g, db, requireAdmin)` 掛
  - `GET ""`：篩選參數 `status`、`type`（逗號分隔多個）、`assignee`（逗號分隔多個 id 與 `none`，多個是 OR〔混 `none` 時整段加括號，不會繞過其他條件與軟刪除〕，非法值或空的一段回 400；S51-3）、`label`（可以給多次，其中任一，S86；`c.QueryArray`，每個用 `labels @> [名稱]` 再 OR 成一組，不用逗號分隔是因為標籤名稱可以有逗號）、`parent`（單號，逗號分隔多個是其中任一，上限 `maxParents` 300，不合法或太多回 400；S79 前端展開很多張 Story 的子任務時一個請求取回）、`q`（標題或單號，ILIKE）、`sprint`（id、`none`＝Backlog〔沒排 Sprint，或停在已結束 Sprint 裡〕、`active`＝進行中的 Sprint）、`deleted=only`（只列已刪除，admin 限定）；依單號新到舊，上限 5000（超過會被截斷且沒有提示）；只讀 `summaryColumns`，不讀 description；另加 `childCountColumns`，回應多 `children_total`、`children_done`（未刪除的子項目數與 Done 數；只有清單有，詳細資料不帶）；另加 `childAssigneeColumn`（S78，回應多 `child_assignee_ids`：未刪除的子項目有指派的負責人 id，`jsonb_agg(DISTINCT … ORDER BY …)` 去重由小到大，沒有就不帶〔`omitempty`〕，只有清單有；`row` 上的 `ChildAssigneeIDs` 要標 `gorm:"column:child_assignee_ids"`，不標的話 gorm 會把 `IDs` 拆成 `child_assignee_i_ds` 而掃不到；`IDList` 是掃描用的 jsonb 陣列型別（要同時有 `Scan` 與 `Value`：只有 `Scan` 時 gorm 解析 `row` 結構會每個請求都記一筆 `[error] failed to parse field: ChildAssigneeIDs … unsupported data type`，掃描結果照樣正確、只是洗 log，S78 到 2026-11-04 都是這樣；`Labels` 有 `Value` 所以沒事），與 `Labels` 共用 `jsonBytes` 轉位元組）；另加 `epicColumn` + `epicJoin`（多 join 祖父層 `gp`），回應多 `epic_key`（所屬大型工作：Story 層級是父層、子任務是祖父層；不合層級的子任務直接掛在大型工作底下時歸給父層；大型工作與沒有父層的不帶，詳細資料也不帶；`p`、`gp` 的 join 沒過濾 `deleted_at`，所以 `deleted=only` 時已刪除的大型工作照樣帶出）
  - `POST ""`、`GET/PATCH "/:key"`、`DELETE "/:key"` 與 `POST "/:key/restore"`（admin）、`POST "/:key/links"`、`DELETE "/:key/links/:id"`
- `issue_test.go`：新增修改查詢、層級規則、輸入驗證、刪除權限與軟刪除、救回時的層級、同時互相加關聯不死鎖、關聯 API、關鍵字與標籤篩選（含多個標籤）、`epic_key`（`TestEpicKey`）、點數（`TestStoryPoints`）、負責人複選（`TestAssigneeMultiFilter`）、`child_assignee_ids`（`TestChildAssigneeIDs`：去重排序、已刪除與沒指派的不算、沒有子任務不帶）、多個 `parent`（`TestListByMultipleParents`；測試 DB `iini_test_issue`）

## 慣例與約束

- 列舉值存英文 key（`epic`、`in_progress`、`highest`…），中文顯示交給前端
- 層級（照 IINI 實際資料）：大型工作不能有父層；Story / Task / Bug / Feature 的父層只能是大型工作或不填；子任務的父層必填，只能是 Story / Task / Bug / Feature。改類型時，既有子項目也要符合新類型
- 單號由 DB sequence `issue_number_seq` 產生（`Number` 標 `default:(-)`，gorm 用 RETURNING 讀回）；Jira 匯入直接指定 number，匯入後要 `setval`
- 軟刪除用 `DeletedAt *time.Time`，**不用** `gorm.DeletedAt`；每個查詢都要自己寫 `deleted_at IS NULL`
- 刪除：還有未刪除的子項目就回 400（使用者決定）
- 改類型只檢查未刪除的子項目（使用者決定）；所以救回時要重新檢查層級：父層已刪除、或父層類型已不能掛這張單，都回 400
- 鎖：`findLocked(tx, key, lock)`。要修改的單用 `forUpdate`；只需要「存在且不會被刪」的單（父層、關聯兩端）用 `forShare`。兩個 SHARE 互不阻擋，所以同時互相加關聯不會死鎖（全用 FOR UPDATE 時實測會 `deadlock detected`）；SHARE 仍會擋住刪除的 FOR UPDATE，「刪父層」與「新增或改到這個父層底下」照樣互斥。新增會鎖兩張單以上的路徑時，照這個原則選強度
- PATCH 用 `map[string]json.RawMessage` 判斷欄位有沒有給：`parent_key`、`assignee_id`、`due_date`、`story_points` 送 null 代表清空，沒給代表不動；`description`、`labels` 送 null 也會變成空字串、空陣列；`type`、`status`、`summary`、`priority` 送 null 回 400
- 負責人必須是存在且啟用的帳號，且不能是檢視者（`checkAssignee`，使用者決定）；回報人是建立者
- `sprint_id`：只有 Story / Task / Bug / Feature 能排進 Sprint，已結束的 Sprint 不能排（`checkSprint`，對 Sprint 加 FOR SHARE）；在進行中或未開始 Sprint 裡的單不能改成大型工作或子任務，要先移回 Backlog；在已結束 Sprint 裡的單可以改，改的同時清掉 `sprint_id`（使用者決定）
- `story_points`（點數，`*float64`，DB 是 `NUMERIC(4,1)`）：0～999、最多一位小數，NULL＝還沒估；大型工作以外都能填（`Type.HasPoints`；子任務 2026-10-28 開放），大型工作填了回 400；改類型成大型工作時自動清空，改成子任務保留（使用者決定）。DB 另有 CHECK `issues_story_points_type_check` 擋大型工作的點數。Sprint 總點數只算 Story 層級，子任務的點數不重複計（前端只載入 Story 層級的單）
- 關聯存單向（source <type> target），查詢時兩個方向都列出，`direction` 標 `outward` / `inward`；指向已刪除單的關聯不顯示、也不能刪（回 404），救回後會再出現；所有成員都能刪關聯（使用者決定）
- `FindActive(db, key)` / `ErrNotFound`：給留言、附件等掛在單底下的套件找未刪除的單
- 即時同步：建單時 `realtime.SetKeys` 新單號與父層、改父層時新舊父層、加刪關聯時另一端
- 錯誤訊息用 `badRequest(...)` 包成 400，`respondErr` 統一轉成 HTTP 回應

## 與上層的關係

由 `internal/server` 掛在 `/api/issues`（先掛 `auth.Middleware` 與 `auth.RequireWriter`），刪除與救回再掛 `auth.RequireAdmin`；依賴 `internal/user` 取登入者與檢查負責人。

## 部署追蹤

- `deployments.go` 掛載專案 environments CRUD、工單 deployments GET／PUT、deployment-tracking GET；只允許 Story／Task／Bug／Feature 選取同專案環境（S155 起限 In Review、Done，`deployableStatuses`／`deployable`；查詢與寫入共用），子任務拒絕；deployment-tracking 回傳每筆的 `status`。
- `handlers.go` 在父層／票種變更後清理跨專案勾選；有環境設定的 Epic 不能直接變成其他類型。migration 新增獨立環境、多對多紀錄與不需部署欄位；type=epic 清單 DTO 增加部署環境數量，其餘既有欄位保持原樣。
- `deployments_test.go` 使用獨立 iini_test_deployment_tracking，涵蓋權限、跨專案、狀態、子任務與紀錄保留等規則。詳見 `docs/designs/2026-11-09-deployment-tracking.md`。

- S121：`POST /deployments/batch`（`batchDeployments`）一次改同一個專案多張 In Review／Done 父工單（S155）：`add`／`remove` 增減環境（保留其他已選的）、`not_required` true 清空環境、false 只取消。1～200 張，單號依數字排序後逐張 `forUpdate` 鎖（鎖順序一致）、同一張只處理一次；整批同一個 transaction，任一張不合規則整批回 400／404。測試在 `deployments_batch_test.go`（測試 DB `iini_test_deployment_batch`）。
- S112 補充：GET `/deployment-tracking` 以固定查詢數回傳各專案分區，GET `/:key/deployment-tracking` 回傳單一專案；PUT deployments 的 not_required 與環境互斥。`issues.deployment_not_required` 經第二支 migration 新增，退回 In Review 之前保留紀錄、但不列出也不能改（S155）。
- `issue_deployments.created_at`（migration `202611121200_add_issue_deployment_created_at`）：環境加上的時間，API 以 `deployed_at`（環境 id → 時間）回傳；舊紀錄是 NULL、刻意不回填。PUT 只刪拿掉的、`ON CONFLICT DO NOTHING` 補新的，不能改回「全刪再插」，否則時間會被洗掉（`TestDeploymentTimestamps`）。

- S240：建單、PATCH 有 `description` 時在交易裡呼叫 `mention.Record`（舊描述→新描述，只記新加的 `@帳號`）。`mention` 不能 import `issue`（循環），所以它的清單自己組 `IINI-<number>`。
