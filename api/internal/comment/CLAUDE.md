# api/internal/comment/

單底下的留言（Markdown）。

## 關鍵檔案

- `comment.go`：`Register(g, db)` 掛 `GET/POST /issues/:key/comments`、`PATCH/DELETE /comments/:id`
- `comment_test.go`：只有作者能改自己的留言；刪除權限（測試 DB `iini_test_comment`）

## 慣例與約束

- 只有作者能改（admin 也不行）；本人或 admin 能刪；刪除是真的刪（使用者決定）
- 內容 trim 後不能空白、最多 5 萬字
- 單已刪除時，它底下的留言一律 404
- 改、刪留言時用 `realtime.SetKeys` 補上所屬單號（`/comments/:id` 路由上沒有）（列出、修改、刪除都是）
- 單用 `issue.FindActive` 找；留言用 `issue_id IN (SELECT id FROM issues WHERE deleted_at IS NULL)` 確認單沒被刪

## 與上層的關係

由 `internal/server` 掛在 `/api` 的 `authed` 群組；依賴 `internal/issue`、`internal/user`。

- S240：新增、修改留言時在同一個交易呼叫 `mention.Record` 記 `@帳號` 標記（修改只記新加的人）；刪留言時 `mentions` 用 ON DELETE CASCADE 跟著刪。
