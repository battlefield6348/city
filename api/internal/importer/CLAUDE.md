# api/internal/importer/

把 Jira 專案匯入新工具。可重複執行，以 Jira 為準；只讀 Jira。

## 關鍵檔案

- `source.go`：`JiraIssue` / `JiraSprint` / `JiraUser` / `JiraComment` / `JiraAttachment`（只取用到的欄位，形狀照 Jira REST v3 / Agile 1.0）；`Source` 介面（`Issues`、`Sprints`、`Attachment`）
- `http.go`：`HTTPSource` 打真實 Jira（Basic Auth）；單用 `POST /rest/api/3/search/jql` 的 `nextPageToken` 分頁（內嵌留言少於 `comment.total` 時另打 `/issue/{id}/comment` 分頁補齊），Sprint 用 `/rest/agile/1.0/board/{id}/sprint` 分頁，附件用 `/rest/api/3/attachment/content/{id}`
- `adf.go`：`ADFToMarkdown`，回傳 Markdown 與不認得的節點類型；內嵌圖片轉成「📎 附件：檔名」（使用者決定）
- `importer.go`：`Run(ctx, db, src, opts)` 回傳 `Report`（成員、Sprint、單、關聯、留言、附件的新增／更新／接上／救回／略過數，撞號、Jira 已沒有的單、警告）；`ErrCollision`、`ErrSprintConflict`；`Options.AttachmentsDir` 必須跟 API 的 `ATTACHMENTS_DIR` 是同一個目錄
- `importer_test.go` + `testdata/`：假資料照 Jira 回應的形狀；子任務刻意排第一張（測父層接得上）；`fakeSource.files` 是附件內容、`downloads` 算下載次數

## 慣例與約束

- 整批一個 transaction，任何錯誤都回滾；`DryRun` 跑完整流程最後回滾，只看報告
- 對應用各表的 `jira_id`（users 是 `jira_account_id`）；新工具自己建的資料這欄是 NULL
- 撞號：Jira 單號已被 `jira_id` 是 NULL 或不同的單佔走 → `ErrCollision`，整批不寫，`Report.Collisions` 列出（使用者決定）
- Jira 已經沒有的單：不刪，只列在 `Report.MissingInJira`（使用者決定）
- 重匯時 Jira 為準：所有欄位覆寫、新工具裡軟刪除的會救回（`Issues.Restored`）、父層先清空再重接
- 成員：先比 `jira_account_id`，再用 displayName 轉小寫比帳號；同名就接上（只補 Jira id 與原本沒有的 email，不改密碼、角色、啟用），沒有就建成停用、沒有密碼的 member（使用者決定）。displayName 不是合法帳號時改用 `jira-<accountId>`。只對應 assignee、reporter（creator 不用）
- Sprint：看板上的加上單上提到的；依 closed → future → active 順序寫，避免唯一索引中途撞到；新工具已有自己建的進行中 Sprint 就 `ErrSprintConflict`。日期換成台北的日期
- 單的 Sprint：只有 Story / Task / Bug / Feature 寫 `sprint_id`（Jira 子任務會沿用父層的 Sprint 欄位，不寫）；欄位是待過的所有 Sprint，有未結束的取最後一個未結束的，否則取最後一個
- 父層第二輪才接，不合 `issue.CheckParent` 的不接並記警告；關聯只處理 outward 那一邊（同一條在兩張單上各出現一次），指向專案外的略過
- 留言：用 `jira_id` upsert，Jira 為準覆寫內容與作者；新工具自己的留言不動；ADF 轉成 Markdown，空白的寫「（空白留言）」
- 附件：`jira_id` 已存在就不重新下載（只更新所屬的單）；新的用 `attachment.Store` 存檔（storage_key 格式、內容判斷類型都跟上傳一致，xlsx / docx 會被判成 `application/zip`）、檔名過 `attachment.CleanFilename`；超過 20MB 略過；`DryRun` 不下載只計數
- 附件檔案是在 transaction 外寫進硬碟的：記在 `run.written`，整批失敗時刪掉，不留孤兒檔
- 單號前綴必須是 `IINI-`；匯入後 `setval('issue_number_seq', ...)` 接在最大單號後面
- ADF：巢狀待辦是 `taskList` 直接包 `taskList`（IINI-282 實際寫法），不經過 `taskItem`；底線、文字顏色等 Markdown 沒有的格式直接忽略；一般文字裡的 `\ * _ ` [ ] ~` 會跳脫

## 與上層的關係

由 `cmd/import-jira` 呼叫；依賴 `internal/issue`（`CheckParent`、`NormalizeLabels`、`ParseDate`、`Key`）與 `internal/user`（`NormalizeUsername`），但直接用 SQL 寫表、不走 API 的權限檢查。
