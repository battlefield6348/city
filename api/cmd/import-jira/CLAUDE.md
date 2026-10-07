# api/cmd/import-jira/

Jira 匯入的指令。

## 關鍵檔案

- `main.go`：flag `-project`（預設 IINI）、`-board`（預設 34）、`-dry-run`；環境變數 `JIRA_URL`、`JIRA_USERNAME`、`JIRA_API_TOKEN`、`DATABASE_URL`、`ATTACHMENTS_DIR`（附件存檔目錄，要跟 API 用同一個；不存在會建立）；先跑 migration，再 `importer.Run`，印出報告（成員、Sprint、單、關聯、留言、附件各自的新增／更新／接上／救回／略過，撞號、同名接上的成員、Jira 已沒有的單／留言／附件／關聯、警告）

## 慣例與約束

- Jira 帳密從 `~/.config/jira.env` 載入：`set -a && source ~/.config/jira.env && set +a`，不可寫進 repo 或指令參數
- 撞號時結束碼非 0，報告會列出撞號的單號；其他錯誤也是整批回滾
- 正式匯入前先 `-dry-run`，確認「同名接上的成員」都是同一個人、撞號清單是空的

## 與上層的關係

只組裝 `internal/importer` 與 `internal/db`；實際邏輯都在 importer。
