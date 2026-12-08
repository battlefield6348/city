# api/internal/mention/

工單描述與留言裡的 `@帳號` 標記（S240）。

## 關鍵檔案

- `mention.go`
  - `Usernames(body)`：取出 `@帳號`（小寫、去重）；`@` 前面要是開頭或非帳號字元、`/`（email、網址不算；前端 `web/src/issues/mention.ts` 同一條規則），句尾 `.` 去掉
  - `Record(c, tx, issueID, commentID, oldBody, newBody)`：只記 newBody 比 oldBody 多的帳號，限啟用中、未移除、不是作者本人；寫進 `mentions` 後 `realtime.SetMentioned` 通知被標記的人（請求成功才送）。由 `issue`（建單、改描述，`commentID` nil）與 `comment`（新增、修改留言）在交易裡呼叫
  - `Register(g, db)`：`GET /me/mentions`（最新 `listLimit` 30 則與未讀數，已刪除的單不列不算）、`POST /me/mentions/read`（`ids` 只標那幾則、沒帶全部；只動自己的；標完也通知本人，其他分頁更新）
- `mention_test.go`：`Usernames` 解析；描述／留言標記、不標自己與 email、改內容只記新的、單則與全部已讀、別人動不到、檢視者能標已讀、唯讀 token 不能標、刪留言與刪單（測試 DB `iini_test_mention`）

## 慣例與約束

- 不能 import `internal/issue`（issue 呼叫 Record 會循環），清單的單號自己組 `'IINI-' || number`，格式要跟 `issue.Key` 一致
- 標記不存內容摘要；顯示時前端用 `issue_key`、`issue_summary`、`author_id` 組文字
- Jira 匯入直接寫 DB，不產生標記

## 與上層的關係

由 `internal/server` 掛在 `/api`（`auth.Middleware` + `auth.RequireWritableToken`）；依賴 `internal/realtime`、`internal/user`。
