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
| `type` | `epic`（Epic）、`story`、`task`、`bug`、`feature`、`subtask`（Sub-task） |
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
| `GET /api/issues` | 單的清單（不含描述）。篩選：`status`、`type`（逗號分隔）、`assignee`（帳號 id 或 `none`；逗號分隔多個是「其中任一」，例如 `assignee=12,34,none` 是 12 或 34 或未指派，跟其他條件是「而且」；非法值回 400）、`label`（可以給多次，多個是「其中任一」，例如 `label=前端&label=後端`；不用逗號分隔，標籤名稱本身可以有逗號；空值忽略）、`parent`（單號；逗號分隔多個是「其中任一」，最多 300 個，例如 `parent=IINI-12,IINI-30` 一次取兩張 Story 底下的子項目）、`q`（標題或單號關鍵字）、`sprint`（id、`none`＝Backlog、`active`＝進行中的 Sprint）。清單的每筆另外帶（詳細資料不帶）：`children_total`、`children_done`（未刪除的子項目數與 Done 數）、`epic_key`（所屬的 Epic：Story 層級是父層、Sub-task 是祖父層，Epic 與沒有父層的不帶）、`child_assignee_ids`（未刪除的子項目有指派的負責人 id，去重、由小到大，沒有就不帶；網站的負責人篩選用它，Story 底下有我的 Sub-task 時這張 Story 也會出現） |
| `GET /api/issues/IINI-12` | 單的詳細資料，含描述（Markdown）、子項目、關聯、父層標題 `parent_summary`（沒有父層時不帶） |
| `GET /api/issues/IINI-12/comments` | 留言 |
| `GET /api/me/mentions` | 自己被標記的紀錄（S240）：`{"unread": 未讀數, "items": [...]}`，最新 30 則，每筆 `id`、`issue_key`、`issue_summary`、`comment_id`（`null`＝在描述標記）、`author_id`、`created_at`、`read_at`（`null`＝未讀）；已刪除的單不列 |
| `GET /api/issues/IINI-12/attachments` | 附件清單；`GET /api/attachments/<id>` 下載 |
| `GET /api/sprints` | Sprint 清單（`state`：`future` 未開始、`active` 進行中、`closed` 已結束） |
| `GET /api/people` | 成員清單（`id`、顯示名稱）；`assignable: true` 的人才能當負責人；`removed: true` 是已移除的成員，只用來顯示舊單上的名字；每筆另帶 `avatar`（城市角色 `male-a`～`f`、`female-a`～`f`，`null`＝沒選過）、`team_id`（所屬團隊，S225，`null`＝沒有團隊） |
| `GET /api/teams` | 團隊清單（S225）：`id`、`name`、`theme`（城市主題 `default` 一般、`cyberpunk` 賽博龐克、`magic` 魔法學院城〔S229〕、`titan` 巨人〔S231〕），照名稱排；新增、改名、刪除與指派成員只能管理員在網頁「成員管理」做，token 不能改 |
| `GET /api/labels/colors` | 標籤顏色：`{"標籤名稱": "色票 id"}`，只列有人設過顏色的標籤（沒列的網站顯示預設灰色）；色票 id 是 `blue`、`sky`、`teal`、`green`、`lime`、`purple`、`indigo`、`pink`、`brown`、`gray` |
| `GET /api/me` | token 的主人（管理員的 token 在這裡顯示成 `member`，因為 token 不能做管理動作）；`avatar` 是城市裡的角色（`male-a`～`f`、`female-a`～`f`，`null`＝沒選過），只能在網頁右上角選單「選擇角色」改，token 改不了；`color` 是自己的顏色（`#rrggbb`，城市裡指派給他的單屋頂用這個顏色，`null`＝沒選過、依帳號自動分配），在選單「選擇顏色」改，token 也改不了；`titan_slayer` 是城市裡砍倒過巨人（解鎖調查兵團）、`scout_uniform` 是有沒有打開調查兵團制服（在「選擇角色」裡切，token 改不了）；`role` 可能是 `newcomer`（新人，S246：權限同 `member`，網頁版必修課完成後自動改回 `member`），新人帶 `track`（職類 `frontend`／`backend`／`app`／`ops`／`uiux`／`ai`，`null`＝沒設），`graduated_at` 是從新人結業的時間（`null`＝不是從新人結業的）；角色與職類只有管理員能在成員管理改，必修進度（`/api/me/training`）只限網頁登入、token 不能用 |

## 修改（要可讀寫的 token）

```bash
# 開一張 Story，掛在 Epic IINI-1 底下；JSON 用 printf 或檔案組，不要在 "$(...)" 裡跳脫引號
body=$(printf '{"type":"story","summary":"%s","description":"%s","parent_key":"IINI-1"}' '登入頁加上忘記密碼' '## 需求\n- 寄重設信')
curl -s -X POST "$IINI_URL/api/issues" -H "Authorization: Bearer $IINI_TOKEN" -H 'Content-Type: application/json' -d "$body"
```

| 端點 | 說明 |
|---|---|
| `POST /api/issues` | 開單。必填 `type`、`summary`；選填 `description`、`status`（預設 `todo`）、`priority`（預設 `medium`）、`parent_key`、`assignee_id`、`labels`（字串陣列）、`due_date`（`YYYY-MM-DD`）、`sprint_id`、`story_points`（0～999、最多一位小數，Epic 不能填；Sub-task 的點數不另算進 Sprint 總點數）。回應是新單，含 `key` |
| `PATCH /api/issues/IINI-12` | 改單，只送要改的欄位（欄位同上，另有 `type`）。`parent_key`、`assignee_id`、`due_date`、`story_points`、`sprint_id` 送 `null` 是清空；`type` 改成 `epic` 時點數自動清空 |
| `PUT /api/labels/colors` | 設定標籤顏色（同名標籤全站同色），`{"name": "前端", "color": "teal"}`；`color` 送 `null` 回到預設灰色。顏色不在上面的色票裡、名稱空白或超過 50 個字回 400；唯讀 token 與檢視者回 403 |
| `POST /api/labels/rename` | 標籤改名，`{"from": "前端", "to": "網頁"}`：一次改掉**所有**工單（含已刪除的）上的同名標籤，順序不變，顏色跟著走，回 `{"from","to","updated"}`（`updated` 是改到的單數）。新名稱已經有人用回 409（不自動合併）；「待確認」不能改名、也不能改成「待確認」、新舊名稱相同、名稱空白或超過 50 個字回 400；沒有單在用 `from` 回 404；唯讀 token 與檢視者回 403。注意：Jira 重新匯入時，匯入進來的單的標籤會被 Jira 的值覆蓋，改過的名稱會被還原 |
| `POST /api/issues/IINI-12/comments` | 留言，`{"body": "Markdown 內容"}`。描述或留言裡寫 `@帳號`（例如 `@ryan`）會標記那個人（S240）：對方網站右上角鈴鐺收到通知；只認啟用中的帳號，不通知自己，改內容時只通知新加的人；`a@b.com` 這種 email 不算 |
| `POST /api/me/mentions/read` | 把自己的標記標成已讀（S240）：`{"ids": [1, 2]}` 只標那幾則，`{}` 全部；唯讀 token 回 403，檢視者可以 |
| `POST /api/issues/IINI-12/links` | 加關聯，`{"type": "blocks", "target_key": "IINI-30"}`（IINI-12 blocks IINI-30） |

常見操作：

- 改狀態：`PATCH /api/issues/IINI-12`，`{"status": "in_progress"}`
- 排進 Sprint：`{"sprint_id": 5}`；移回 Backlog：`{"sprint_id": null}`（只有 story / task / bug / feature 能排）
- 指派：`{"assignee_id": 3}`，id 從 `/api/people` 查

改了的資料會即時出現在其他人的畫面上。

## 部署環境與功能追蹤

環境屬於 Epic（專案）；名稱必填（1～80 字，同專案不可重名），網址選填。網址省略協定時補 `https://`，僅接受 HTTP／HTTPS，不接受含帳密的網址。每個專案最多 100 個環境。

| API | 說明 |
| --- | --- |
| `GET /api/issues/:epic/environments` | 列出專案環境，回傳 `[{id,name,url}]` |
| `POST /api/issues/:epic/environments` | 新增環境，body：`{"name":"測試站","url":"https://test.example.com"}` |
| `PATCH /api/issues/:epic/environments/:id` | 修改名稱或網址；省略的欄位保留原值，網址傳空字串可清除 |
| `DELETE /api/issues/:epic/environments/:id` | 刪除未使用環境；已有工單紀錄時回 400，避免破壞追蹤資料 |
| `GET /api/issues/:key/deployments` | 讀取工單的 `{epic_key,environments,environment_ids,not_required}`；未歸專案時 `epic_key` 為 null |
| `PUT /api/issues/:key/deployments` | 取代工單所選環境，body：`{"environment_ids":[1,2]}`；空陣列清除 |
| `GET /api/issues/:epic/deployment-tracking` | 回傳 `{environments,issues}`，列該專案下 In Review、Done 的 Story／Task／Bug／Feature（S155）；每筆工單有 `key,summary,type,status,assignee_id,environment_ids,not_required` |

所有 GET 允許檢視者；寫入需有編輯權限，唯讀 API token 不可寫入。選環境只記錄部署結果，不執行部署。只有 In Review、Done 的父工單可更新（單張與 batch 都是），Sub-task 不另外選擇、不列為獨立部署紀錄；環境 ID 必須屬於工單目前的專案。工單退回 In Review 之前的狀態會保留已選紀錄，但不列入追蹤；將父工單改到別的專案時，會清除原專案的部署勾選。

`GET /api/issues?type=epic` 的每筆 Epic 另帶 `deployment_environment_count`（含 0），供專案選單顯示已設定環境數量。

部署時間：GET／PUT deployments、deployment-tracking 的工單與 batch 回傳都帶 `deployed_at`（`{環境 id: ISO 時間}`，該環境加上的時間；2026-11-12 之前加上的沒有記錄，不會出現在裡面）。PUT 重送時原本就勾著的環境保留原時間，拿掉再勾回來才換成新時間。

部署紀錄補充：PUT deployments 可傳 `not_required: true` 搭配空 `environment_ids` 標示不需部署；不得同時指定環境。GET deployments 與 deployment-tracking 工單回傳 `not_required`。選取環境或送出 false 會取消不需部署。

`GET /api/issues/deployment-tracking`：讀取所有未刪除 Epic 的部署總覽分區，回傳 `{key, summary, environments, issues}[]`；含各專案 In Review、Done 的父工單（每筆帶 `status`），檢視者可讀，需登入。

`POST /api/issues/deployments/batch`（S121）：一次改多張工單的部署紀錄，body：`{"keys":["IINI-2","IINI-7"],"add":[1],"remove":[2],"not_required":true|false}`。

- `keys` 1～200 張，必須是**同一個專案**的已完成 Story／Task／Bug／Feature；重複的單號（含大小寫不同）只算一次。
- `add` 加上環境、`remove` 拿掉環境，工單原本選的其他環境保留；同一個環境不能同時加上又移除，環境 ID 必須屬於這個專案。
- `not_required: true` 改成不需部署並清掉所有環境，不能和 `add` 一起送；`false` 只取消不需部署、不加環境。有 `add` 時一律取消不需部署。
- `add`、`remove`、`not_required` 至少給一個。整批在同一個 transaction：任一張不符合（未完成、跨專案、找不到）整批不生效，回 400／404。
- 回傳 `[{key,not_required,environment_ids,deployed_at}]`，依單號由小到大。需編輯權限，檢視者與唯讀 API token 回 403。

## 統計（只有管理員）

S120 起。只有管理員在網頁登入後能看；API token（包括管理員的 token）一律回 403，跟其他管理動作一樣（`auth.RequireAdmin`）。

| 端點 | 說明 |
| --- | --- |
| `GET /api/stats` | 統計總表。`?sprints=1,2,3` 指定統計期間的 Sprint（不給＝全部已開始的 Sprint）。回 `sprint_options`（可選的 Sprint，未開始的不列：`id`、`name`、`state`、`start_date`、`end_date`）、`epics`（專案完成度，目前狀態、不吃 `sprints`：`key`、`summary`、`status`，以及 Epic 底下 Story 層級工單的 `total`、`done`、`points`、`done_points`）、`members`（`id`、`name`、`role`（含 `newcomer` 新人）、`active`；期間內的 `sprints` 參與 Sprint 數、`done_count`、`done_points`、`done_unestimated` 完成但沒估點的張數、`reported` 開單數；目前狀態的 `open_count`、`open_points` 手上工單） |
| `GET /api/stats/members/:id` | 某位成員的明細，同樣吃 `?sprints=`：`done` 是期間內完成的工作項、`open` 是目前手上的，每筆有 `key`、`parent_key`（Sub-task 才有）、`summary`、`type`、`status`、`story_points`、`sprint_name` |

算法：有 Sub-task 的工單算 Sub-task 的負責人（Sprint 用父工單的），沒拆的算工單本身；只記現在的負責人；完成只算排進期間內 Sprint 的工作項。

## 績效（只限網頁登入）

S148 起。`/api/reviews/*` 只有網頁登入的成員與管理員能用；**一般 API token（包括可寫、管理員的 token）一律回 403**，檢視者也回 403（讀取也擋）。S149 的管理員評核 `/api/reviews/admin/*` 只限網頁登入的管理員，而且不能評自己。

**例外：績效評核 token（S152）**。管理員在「API Token」頁建立時勾「績效評核專用」（`POST /api/tokens` 帶 `"reviews": true`，成員送會 400）。這種 token：

- **只能用在 `/api/reviews/admin/*`**，打其他 API（工單、`/api/reviews/me` 等）一律 403
- 能讀：`GET /api/reviews/admin?year=`（大家的狀態）、`GET /api/reviews/admin/:userId/:year`（整份：成員自評、主管準備、評分、面談紀錄、目標、確認）、`…/attachments`、`…/attachments/:id`；草稿 403、自己的那份 403
- 能寫的只有文字：`PATCH /api/reviews/admin/:userId/:year/notes`（下表）；唯讀的績效 token 只能讀
- **不能**改評分等級（`PUT …/manager` 403），也不能開始評核、退回、完成、重開（403）——這些由主管在網頁操作
- 寫入條件跟網頁一樣：狀態是評核中（`reviewing`，否則 409），而且 token 的主人就是按「開始評核」的那位主管（否則 403）；token 主人不再是管理員時整支失效（403）

`PATCH …/notes` 的 body（每一塊都可省略，**省略的不動**；帶了的整塊換掉，所以要改一部分請先 GET 再把整塊送回來）：

| 欄位 | 內容 |
| --- | --- |
| `prep` | 主管事前準備 `{feedback:[{kind:"good"|"improve",example,impact}], overall, core_message, opening}`；`feedback` 最多 20 筆；其中 `overall`（整體評價）面談完成後成員看得到，其他只有管理員看得到 |
| `interview` | 面談紀錄 `{date, opening, self_review, feedback, gaps, next_steps, closing, questions}`（六個階段的筆記與成員提出的問題）；`questions` 面談完成後成員看得到，其他只有管理員看得到 |
| `goals` | 下一階段目標 `{items:[{goal,measure,due,support}], follow_up}`；`items` 最多 20 筆（面談完成後成員看得到） |
| `comments` | 主管意見（只改文字、等級保留）`{items:["第 1 項的意見", …], skill, teamwork, initiative, overall}`；`items` 照成員工作績效（`self.items` 有內容或等級的）的順序，不能比它多；每個鍵都可省略 |

每個文字欄位最多 5000 字。成功回整份（同 `GET`）。主管在網頁上若開著同一份沒存的表單，之後按「儲存」會用畫面上的內容蓋掉 AI 填的，請先重開那份再改。

```bash
curl -X PATCH "$IINI_URL/api/reviews/admin/12/2026/notes" -H "Authorization: Bearer $IINI_TOKEN" -H 'Content-Type: application/json' \
  -d '{"interview":{"date":"2027-01-10","self_review":"成員提到部署追蹤…"},"comments":{"items":["準時上線，文件完整"]}}'
```

S151 附件：「一、工作績效」（`section=work`）與「三、困難、自評與發展方向」（`section=notes`）各一區，每區最多 20 個、單檔 20MB。

| API | 說明 |
| --- | --- |
| `GET /api/reviews/me/:year/attachments` | 自己這一年的附件 `[{id,section,filename,content_type,size,created_at,previewable}]`；這一年還沒寫自評回 404 |
| `POST /api/reviews/me/:year/attachments` | multipart `file`＋`section`（`work`／`notes`）；要先有這一年的自評（404），主管開始評核後 409 |
| `GET /api/reviews/me/:year/attachments/:id` | 下載（一律 `attachment`；`previewable` 的圖片加 `?inline=1` 才 inline） |
| `DELETE /api/reviews/me/:year/attachments/:id` | 刪除，成功 204；主管開始評核後 409 |
| `GET /api/reviews/admin/:userId/:year/attachments`、`…/attachments/:id` | 管理員看與下載成員的附件；草稿 403、自己的 403；管理員不能上傳或刪除 |

## 城市八卦山

需登入。留言對一般成員匿名；伺服器保留作者 ID 用於節流，不提供作者查詢 API。

| API | 說明 |
| --- | --- |
| `GET /api/city/gossip` | 回 `{items:[{id,body}],total,next_before}`，每頁 30 則，由新到舊；帶 `?before=<next_before>` 讀下一頁，0 表示無下一頁。無作者與時間欄位 |
| `POST /api/city/gossip` | `{body:"聽說某位旅人……"}`，1～300 字、每人每分鐘一則（資料庫不存作者與時間，節流只記在伺服器記憶體）。阻擋已知成員姓名／帳號與聯絡資訊；不再要求 no_names 確認欄位。無法完整辨識所有陌生姓名；節流回 429。檢視者、唯讀 token 不可寫 |
| `DELETE /api/city/gossip/:id` | 僅網頁登入的管理員可刪除，成功回 204；API token 不可刪除 |
| `GET /api/city/notebook` | 城市住家筆記本（S171）：回最新 50 則 `[{id,author_id,author,body,drawing,created_at}]`，由新到舊；`drawing` 是手寫筆畫的 JSON 字串（沒畫是 null） |
| `POST /api/city/notebook` | `{body:"...", drawing:[[x0,y0,x1,y1,…],…]}`：body 最多 300 字、drawing 座標 0～1000（最多 300 筆、6000 點），兩者至少一個；署名是自己；檢視者、唯讀 token 不可寫 |
| `DELETE /api/city/notebook/:id` | 本人或管理員可刪，成功回 204；不是自己的回 404 |
| `GET /api/city/rebuilds` | 城市大樓擺盪重蓋（S189）：回全部 `[{key,offsets,builder,updated_at}]`；`offsets` 是每層相對下一層的 `[dx,dz]`（占地寬的比例），`builder` 是最後蓋的人 |
| `PUT /api/city/rebuilds/:key` | `{offsets:[[dx,dz],…]}`：單要是 Done、六層以上（五層以下回 400）、層數等於點數（1 點 1 層、小數進位、沒估點 1 層）、每層錯開 ≤ 0.30、累積 ≤ 0.50；同一棟後蓋的蓋掉前一版；檢視者、唯讀 token 不可寫 |
| `DELETE /api/city/rebuilds/:key` | 管理員把指定那棟重置回原本的樣子，成功 204；那棟沒重蓋過 404 |

## 市政大樓冒險者公會

需登入、可寫（檢視者、唯讀 token 不行）。公會的其他操作都用上面的工單、留言、八卦 API。

| API | 說明 |
| --- | --- |
| `POST /api/city/guild/draft` | 布告欄的 AI 擬稿：`{text:"請 ryan 修登入頁，週五前，3 點", context:"## 可指派成員…"}`（`text` 最多 4000 字，`context` 是給模型參考的成員、Epic、Sprint、工單清單，最多 30000 字）。**只擬稿、不寫入**：回 `{llm:true, model, reply, actions:[…], notes:[…]}`，`actions` 是模型給的 `create`／`update`／`comment` 草稿（未驗證，要自己檢查欄位再用工單 API 建立）。伺服器沒設定 LLM 時回 `{llm:false}`；模型失敗回 502；每人一口氣最多 5 次、之後每 3 秒補一次，太快回 429 |
| `POST /api/city/guild/summon` | 召回所有在線的人到冒險者公會（S136）：**只有管理員、只能在網頁上用**（API token 一律 403）。不寫資料，只發一則即時同步事件；同一個管理員 10 秒內再呼叫回 429，成功回 204 |
| `GET /api/city/brawl/records` | 公會地下城紀錄（S190）：回 `{top:[{user,name,avatar,stage,kills,max_combo,updated_at}], mine}`，`top` 是前 10 名（段數多 → 擊倒多 → 先達成的排前面，只列在職的人），`mine` 是自己那筆或 null |
| `POST /api/city/brawl/records` | `{stage, kills, max_combo}` 送一局成績：段數 1～10000、擊倒 0～段數×60、連擊 0～10000；段數＋擊倒比原紀錄好才換（`best:true`），最高連擊另外取歷來最高；**只限網頁登入**（API token 回 403） |

八卦山數量與留言面板透過輪詢更新（約 15 秒），不透過城市聊天封包發送作者資訊。
