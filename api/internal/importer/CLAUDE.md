# api/internal/importer/

把 Jira 專案匯入新工具。可重複執行，以 Jira 為準；只讀 Jira。

## 關鍵檔案

- `source.go`：`JiraIssue` / `JiraSprint` / `JiraUser` / `JiraComment` / `JiraAttachment`（只取用到的欄位，形狀照 Jira REST v3 / Agile 1.0）；`Source` 介面（`Issues`、`Sprints`、`Attachment`）
- `http.go`：`HTTPSource` 打真實 Jira（Basic Auth）；單用 `POST /rest/api/3/search/jql` 的 `nextPageToken` 分頁（內嵌留言少於 `comment.total` 時另打 `/issue/{id}/comment` 分頁補齊），Sprint 用 `/rest/agile/1.0/board/{id}/sprint` 分頁，附件用 `/rest/api/3/attachment/content/{id}`
- `adf.go`：`ADFToMarkdown`，回傳 Markdown 與不認得的節點類型；內嵌圖片轉成「📎 附件：檔名」（使用者決定）
- `importer.go`：`Run(ctx, db, src, opts)` 回傳 `Report`（成員、Sprint、單、關聯、留言、附件的新增／更新／接上／救回／略過數；救回的單也算在更新裡；`Collisions`、`LinkedUsers`、`MissingInJira`、`MissingComments`、`MissingAttachments`、`MissingLinks`、`Warnings`）；`ErrCollision`、`ErrSprintConflict`；`Options.AttachmentsDir` 必須跟 API 的 `ATTACHMENTS_DIR` 是同一個目錄
- `importer_test.go` + `testdata/`（`TestUserMappingSkipsRemoved`：已移除的同名帳號不接上）：假資料照 Jira 回應的形狀；子任務刻意排第一張（測父層接得上）；IINI-2 帶 `customfield_10016: 8`（測點數欄位的 JSON tag，不要改成在測試裡直接指派）；`fakeSource.files` 是附件內容、`downloads` 算下載次數

## 慣例與約束

- 整批一個 transaction，任何錯誤都回滾；`DryRun` 跑完整流程最後回滾，只看報告。**sequence 不受交易回滾保護**，所以試跑必須在 `setval` 之前就結束（曾經放在後面，試跑後下一張單會跳號）
- 對應用各表的 `jira_id`（users 是 `jira_account_id`）；新工具自己建的資料這欄是 NULL
- 撞號：Jira 單號已被 `jira_id` 是 NULL 或不同的單佔走 → `ErrCollision`，整批不寫，`Report.Collisions` 列出，已軟刪除的本地單標「（已刪除）」（產品內沒有永久刪除，處理步驟見部署文件；使用者決定）
- Jira 已經沒有的單：不刪，只列在 `Report.MissingInJira`；這次有匯入的單上，Jira 已刪的留言、附件、關聯也只列在 `MissingComments` / `MissingAttachments` / `MissingLinks`（使用者決定）。關聯因此也有 `jira_id`
- 重匯時 Jira 為準：所有欄位覆寫（點數除外，見下）、新工具裡刪掉的 Jira 資料都會回來——軟刪除的單救回（`Issues.Restored`），硬刪除的留言、附件（重新下載）、關聯重建（使用者決定）；父層先清空再重接
- 成員：先比 `jira_account_id`，再用 displayName 轉小寫比帳號；同名就接上（只補 Jira id 與原本沒有的 email，不改密碼、角色、啟用；成員管理移除的同名帳號不接上，改建 `jira-<accountId>` 停用帳號，使用者決定），沒有就建成停用、沒有密碼的 member（使用者決定）。同名接上的列在 `Report.LinkedUsers`，試跑時請確認是同一個人（Jira displayName 可以自己改，接上後改用 accountId 對應；使用者決定）。displayName 不是合法帳號時改用 `jira-<accountId>`。對應 assignee、reporter、留言作者、附件上傳者（creator 不用）；試跑也會對應附件上傳者，成員數才跟正式跑一樣
- Sprint：看板上的加上單上提到的；依 closed → future → active 順序寫，避免唯一索引中途撞到；新工具已有自己建的進行中 Sprint 就 `ErrSprintConflict`。日期換成台北的日期
- 點數讀 `customfield_10016`（Story point estimate）：Jira 有填就覆寫本地，沒填（null）保留本地填的（UPDATE 用 `COALESCE`，使用者 2026-10-15 決定）；子任務也照這個規則（`Type.HasPoints`，2026-10-28 起）；大型工作不帶、類型變成大型工作時清空（DB 的 CHECK 會擋）；超出 0～999 不寫入、列在警告，不讓整批因 CHECK 中止；`TestImportStoryPoints` 鎖住這些規則
- 單的 Sprint：只有 Story / Task / Bug / Feature 寫 `sprint_id`（Jira 子任務會沿用父層的 Sprint 欄位，不寫）；欄位是待過的所有 Sprint，有未結束的取最後一個未結束的，否則取最後一個
- 父層第二輪才接，不合 `issue.CheckParent` 的不接並記警告；新工具自己建、掛在匯入單底下的子項目若因 Jira 改類型而不合層級，不動、只警告（`warnLocalChildren`）；關聯只處理 outward 那一邊（同一條在兩張單上各出現一次），指向專案外的略過
- 留言：用 `jira_id` upsert，Jira 為準覆寫內容與作者；新工具自己的留言不動；ADF 轉成 Markdown，空白的寫「（空白留言）」
- 附件：`jira_id` 已存在就不重新下載（只更新所屬的單）；新的用 `attachment.Store` 存檔（storage_key 格式、內容判斷類型都跟上傳一致，xlsx / docx 會被判成 `application/zip`）、檔名過 `attachment.CleanFilename`；超過 20MB 略過；`DryRun` 不下載只計數
- 附件檔案是在 transaction 外寫進硬碟的：記在 `run.written`，整批失敗時刪掉，不留孤兒檔
- 單號前綴必須是 `IINI-`；匯入後 `setval('issue_number_seq', ...)` 接在最大單號後面
- ADF：巢狀待辦是 `taskList` 直接包 `taskList`（IINI-282 實際寫法），不經過 `taskItem`；底線、文字顏色等 Markdown 沒有的格式直接忽略；一般文字裡的 `\ * _ ` [ ] ~` 會跳脫，段落行首的 `# > - + 1.` 也會跳脫；粗體等記號前後的空白移到記號外面；連結與卡片的網址把空白、`()<>[]` 百分比編碼（否則 `)` 後面能接 `![..](外部網址)` 插入圖片）；程式碼區塊內有 ``` 時圍欄自動加長；mention、emoji 名稱也跳脫
- `HTTPSource.Attachment` 失敗時只回底層錯誤，不帶轉址後的網址（media 服務網址可能含短效 token）
- 附件在 transaction 內下載，首次匯入期間（約 31MB）匯入中的單會被鎖住；程序被 kill 時附件目錄可能留下孤兒檔（DB 已回滾）

## 與上層的關係

由 `cmd/import-jira` 呼叫；依賴 `internal/issue`（`CheckParent`、`NormalizeLabels`、`ParseDate`、`Key`）、`internal/user`（`NormalizeUsername`）、`internal/attachment`（`Store`、`CleanFilename`、`MaxSize`），但直接用 SQL 寫表、不走 API 的權限檢查。
