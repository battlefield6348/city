# IINI City API（給 AI 與服務用）

這份寫給要用 API token 操作 IINI City 的 AI 或程式。可以整份交給 AI 當說明。

## 驗證

1. 在網頁右上角選單 →「API Token」→「建立 token」，選唯讀或可讀寫、選效期。token 只顯示一次，先存好。
2. 每個請求帶標頭 `Authorization: Bearer iini_...`。

```bash
export IINI_URL=http://192.168.50.155:8090   # 正式環境；開發時是 http://localhost:5173 或 http://localhost:8080
export IINI_TOKEN=iini_...
curl -s "$IINI_URL/api/me" -H "Authorization: Bearer $IINI_TOKEN"
```

- 權限跟建立 token 的人一樣，再多兩個限制：唯讀 token 只能 GET；不能做管理動作（成員管理、刪單、救回、看已刪除的單、刪別人的留言或附件、建立／開始／結束 Sprint、改 Sprint 日期），管理員的 token 也一樣
- 用 token 不能登出、改密碼、建立或撤銷 token，這些要在網頁上做
- 錯誤一律回 `{"error": "中文訊息"}`：401 是 token 無效、過期或已撤銷；403 是權限不夠；400 是輸入不合法（訊息會說明原因）
- token 不要寫進程式碼或 commit；外洩了就到「API Token」頁撤銷

## 列舉值

| 欄位 | 可用值 |
|---|---|
| `type` | `epic`（大型工作）、`story`、`task`、`bug`、`feature`、`subtask`（子任務） |
| `status` | `todo`、`idea`、`in_progress`、`in_review`、`done` |
| `priority` | `highest`、`high`、`medium`、`low`、`lowest` |
| 關聯 `type` | `blocks`、`clones`、`duplicates`、`relates` |

層級：`epic` 不能有父層；`story` / `task` / `bug` / `feature` 的父層只能是 `epic` 或不填；`subtask` 一定要有父層，而且只能掛在 `story` / `task` / `bug` / `feature` 下。

## 讀取

```bash
# 查單：可組合篩選，逗號分隔多個值
curl -s "$IINI_URL/api/issues?type=story&status=todo,in_progress" -H "Authorization: Bearer $IINI_TOKEN"
```

| 端點 | 說明 |
|---|---|
| `GET /api/issues` | 單的清單（不含描述）。篩選：`status`、`type`（逗號分隔）、`assignee`（帳號 id 或 `none`；逗號分隔多個是「其中任一」，例如 `assignee=12,34,none` 是 12 或 34 或未指派，跟其他條件是「而且」；非法值回 400）、`label`（可以給多次，多個是「其中任一」，例如 `label=前端&label=後端`；不用逗號分隔，標籤名稱本身可以有逗號；空值忽略）、`parent`（單號；逗號分隔多個是「其中任一」，最多 300 個，例如 `parent=IINI-12,IINI-30` 一次取兩張 Story 底下的子項目）、`q`（標題或單號關鍵字）、`sprint`（id、`none`＝Backlog、`active`＝進行中的 Sprint）。清單的每筆另外帶（詳細資料不帶）：`children_total`、`children_done`（未刪除的子項目數與 Done 數）、`epic_key`（所屬的大型工作：Story 層級是父層、子任務是祖父層，大型工作與沒有父層的不帶）、`child_assignee_ids`（未刪除的子項目有指派的負責人 id，去重、由小到大，沒有就不帶；網站的負責人篩選用它，Story 底下有我的子任務時這張 Story 也會出現） |
| `GET /api/issues/IINI-12` | 單的詳細資料，含描述（Markdown）、子項目、關聯、父層標題 `parent_summary`（沒有父層時不帶） |
| `GET /api/issues/IINI-12/comments` | 留言 |
| `GET /api/issues/IINI-12/attachments` | 附件清單；`GET /api/attachments/<id>` 下載 |
| `GET /api/sprints` | Sprint 清單（`state`：`future` 未開始、`active` 進行中、`closed` 已結束） |
| `GET /api/people` | 成員清單（`id`、顯示名稱）；`assignable: true` 的人才能當負責人；`removed: true` 是已移除的成員，只用來顯示舊單上的名字 |
| `GET /api/labels/colors` | 標籤顏色：`{"標籤名稱": "色票 id"}`，只列有人設過顏色的標籤（沒列的網站顯示預設灰色）；色票 id 是 `blue`、`sky`、`teal`、`green`、`lime`、`purple`、`indigo`、`pink`、`brown`、`gray` |
| `GET /api/me` | token 的主人（管理員的 token 在這裡顯示成 `member`，因為 token 不能做管理動作）；`avatar` 是城市裡的角色（`male-a`～`f`、`female-a`～`f`，`null`＝沒選過），只能在網頁右上角選單「選擇角色」改，token 改不了；`color` 是自己的顏色（`#rrggbb`，城市裡指派給他的單屋頂用這個顏色，`null`＝沒選過、依帳號自動分配），在選單「選擇顏色」改，token 也改不了 |

## 修改（要可讀寫的 token）

```bash
# 開一張 Story，掛在大型工作 IINI-1 底下；JSON 用 printf 或檔案組，不要在 "$(...)" 裡跳脫引號
body=$(printf '{"type":"story","summary":"%s","description":"%s","parent_key":"IINI-1"}' '登入頁加上忘記密碼' '## 需求\n- 寄重設信')
curl -s -X POST "$IINI_URL/api/issues" -H "Authorization: Bearer $IINI_TOKEN" -H 'Content-Type: application/json' -d "$body"
```

| 端點 | 說明 |
|---|---|
| `POST /api/issues` | 開單。必填 `type`、`summary`；選填 `description`、`status`（預設 `todo`）、`priority`（預設 `medium`）、`parent_key`、`assignee_id`、`labels`（字串陣列）、`due_date`（`YYYY-MM-DD`）、`sprint_id`、`story_points`（0～999、最多一位小數，大型工作不能填；子任務的點數不另算進 Sprint 總點數）。回應是新單，含 `key` |
| `PATCH /api/issues/IINI-12` | 改單，只送要改的欄位（欄位同上，另有 `type`）。`parent_key`、`assignee_id`、`due_date`、`story_points`、`sprint_id` 送 `null` 是清空；`type` 改成 `epic` 時點數自動清空 |
| `PUT /api/labels/colors` | 設定標籤顏色（同名標籤全站同色），`{"name": "前端", "color": "teal"}`；`color` 送 `null` 回到預設灰色。顏色不在上面的色票裡、名稱空白或超過 50 個字回 400；唯讀 token 與檢視者回 403 |
| `POST /api/labels/rename` | 標籤改名，`{"from": "前端", "to": "網頁"}`：一次改掉**所有**工單（含已刪除的）上的同名標籤，順序不變，顏色跟著走，回 `{"from","to","updated"}`（`updated` 是改到的單數）。新名稱已經有人用回 409（不自動合併）；「待確認」不能改名、也不能改成「待確認」、新舊名稱相同、名稱空白或超過 50 個字回 400；沒有單在用 `from` 回 404；唯讀 token 與檢視者回 403。注意：Jira 重新匯入時，匯入進來的單的標籤會被 Jira 的值覆蓋，改過的名稱會被還原 |
| `POST /api/issues/IINI-12/comments` | 留言，`{"body": "Markdown 內容"}` |
| `POST /api/issues/IINI-12/links` | 加關聯，`{"type": "blocks", "target_key": "IINI-30"}`（IINI-12 blocks IINI-30） |

常見操作：

- 改狀態：`PATCH /api/issues/IINI-12`，`{"status": "in_progress"}`
- 排進 Sprint：`{"sprint_id": 5}`；移回 Backlog：`{"sprint_id": null}`（只有 story / task / bug / feature 能排）
- 指派：`{"assignee_id": 3}`，id 從 `/api/people` 查

改了的資料會即時出現在其他人的畫面上。
