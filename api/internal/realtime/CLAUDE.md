# api/internal/realtime/

即時同步：資料改了就用 WebSocket 通知所有登入中的分頁；也轉發城市裡的多人在線狀態（S32）。

## 關鍵檔案

- `hub.go`
  - 連線驗證、讀寫、ping／pong、房間狀態與佇列仍由 Hub 管理。
  - `Hub`：`NewHub()`、`Publish(Event)`（不卡呼叫端；某條連線積滿 `sendBuffer` 則就斷掉它）
  - `Handler(authenticate)`：`GET /api/ws`。`SetReadLimit(maxMessage)`（32KB：S32-3 車流主機每則帶整個車流，4KB 只夠六十幾台）；連上後 `AuthTimeout`（3 秒）內要送 `{"type":"auth","token":"..."}`，通過回 `{"type":"ready","id":<連線編號>}`（從 1 起，S32 前端選車流主機用）。關閉碼：token 無效 `CloseUnauthorized`（4401，前端不重連）、逾時 `CloseAuthTimeout`（4408）、驗證時伺服器出錯 1011、訊息太大 1009（gorilla 自己回）。每 `pingEvery`（30 秒）ping 並重新驗證 token：token 失效就 4401，資料庫暫時出錯只記 log 等下一輪；`pongWait`（60 秒）沒收到 pong 就當斷線
  - `Authenticator` 回傳帳號 id；token 無效時要回 `ErrUnauthorized`，其他錯誤一律當伺服器出錯
  - 城市多人在線（S32）：前端送 `{"type":"city","data":{...}}`，`data` 是物件才轉發（不是物件、不是 JSON 都略過、不斷線），伺服器補上 `from`（連線編號）、`user`（帳號 id）後發給**其他在城市頁的**連線（`publishExcept`：`city`、`left` 只送給 `inCity` 的連線——送過 city、還沒送 `{"type":"city-leave"}`；不然車流主機每秒十包整個車流會灌到看板、Backlog 頁，連線慢的塞滿 `sendBuffer` 被斷線、重連又整頁重抓，審查抓到），內容不解讀；每條連線用 token bucket 限流（一口氣 `CityBurst` 40 則、每秒補 `cityPerSecond` 40 則，超過的丟掉；2026-11-30 從 20 調高：S207 合體駕駛另外每秒送 30 則 `{cp}`）；連線結束（任何原因）先 `conn.Close()`、等讀取的 goroutine 結束（`<-done`）才移除並發 `{"type":"left","from":<連線編號>}`——寫入那邊先結束時讀取還活著，可能在 left 之後再轉一則 city，別人又把它加回去
  - 公會地下城房間（S190）：`{"type":"brawl-room","room":N}` 進房（0 離開，存在 `client.room`），`{"type":"brawl","data":{...}}`（物件才轉）只經 `publishRoom` 轉給**同房的其他連線**（帶 `from`、`user`），沒在房裡送的丟掉；自己一個 token bucket（不吃 city 的額度）。主機每秒十包快照不灌給沒參加的人。`left` 也送給在房裡、沒在城市頁的連線（主機換手用）。shortcut：房號是公開廣播的連線編號，任何登入的人都能送 `brawl-room` 進別人的房、收到同步（使用者 2026-11-26 決定先不擋：內部用、只是遊戲位置；要擋就由房主核准成員、伺服器只轉給成員）
- `room_messages.go`：連線驗證後依 `city`、`city-leave`、`brawl-room`、`brawl` 分派，沿用各自限流、房間、來源標記及不轉發無效資料的規則。
- `changes.go`
  - `SetKeys(c, keys...)`：handler 補路由上沒有的相關單號（`/comments/:id`、`/attachments/:id` 的那張單、關聯另一端、新建的單與父層、改父層時的新舊父層）
  - `Middleware()`：修改類請求（非 GET）成功（< 400）後依 `c.FullPath()` 發 `{"type":"changed","resource","key","origin"}`，路由的 `:key` 加 `SetKeys` 的單號去重後每個各發一則（都沒有就發一則不帶 key 的）；origin 截到 64 字元；`resourcesOf(path)` 先查 `pathResources` 對照表（一個請求影響不只一種資料的路由，直接列資源，第一個是主要資源、照單號各發一則，其餘各發一則不帶單號的；目前只有 S60 的 `POST /api/labels/rename` → issues、labels），沒有才走 `resourceOf` 對應 issues / links / comments / attachments / sprints / labels（S59，`/api/labels` 開頭：標籤顏色）/ users（含 `PUT /api/me/color`，S35：別人城市的屋頂顏色要跟著變），登入、改密碼、選角色不通知
- `hub_test.go`：登入的連線收得到變更（含 origin、失敗的修改不通知）、沒登入（4401）或逾時（4408）被關閉、訊息太大被擋（1009）、資料庫出錯不當成登入失效（1011）、留言／附件／關聯通知帶單號、city 轉發給別人不回給自己且帶 from／user、不在城市頁或送過 city-leave 的收不到、不合格的 city 略過、8KB 的 city 照常轉發、斷線發 left、限流、地下城只轉同房（`TestBrawlRoomRelay`）、改顏色發 users、標籤改名同時發 issues 與 labels（測試 DB `iini_test_realtime`）

## 慣例與約束

- 通知只帶種類與單號，不帶內容；前端自己重新抓（使用者決定）。所以不會因為通知洩漏權限外的資料
- city 的 `data` 是別的分頁送的、伺服器沒檢查欄位：前端要當不可信資料（數字要驗、字串不可當 HTML），身分只信伺服器補的 `user`
- `maxMessage` 32KB 也限制 city 的大小；超過會被 gorilla 用 1009 斷線（前端會重連，但同一包再送還是會斷），所以前端打包車流有台數上限
- 一定要 `SetReadLimit`：gorilla 預設不限制訊息大小，會把整則讀進記憶體（實測未登入送 200MB 就讓 heap 到 850MB）；nginx 的 `client_max_body_size` 管不到升級後的 frame
- token 用第一則訊息送，不放網址（網址會進 nginx access log）；不檢查 Origin，因為身分靠 token 不靠 cookie（開發時 vite proxy 會改 Host，檢查 Origin 反而會擋掉自己）
- `Origin` 來自請求標頭 `X-Client-Id`（前端每個分頁一個），前端用來忽略自己造成的通知
- 新增會改資料的路由時，確認 `resourceOf` 認得它的路徑；不認得就不會通知
- `/api/city/rebuilds`（S189 城市大樓重蓋）算成資源 `rebuilds`；路由參數刻意不叫 `:key`，事件就不帶單號（帶了的話工單詳情會把它當成那張單被改了）。**不是工單的資料，路由別用 `:key` 當參數名**
- Hub 在記憶體裡，只適用單一 API 程序；要開多台 API 時得改成經 Redis / PostgreSQL LISTEN 之類轉發
- 前面有 nginx 時，`/api/ws` 要設 `proxy_http_version 1.1`、`Upgrade` / `Connection` 標頭，`proxy_read_timeout` 要大於 `pingEvery`（建議 120s）
- 測試跑 `go test -race ./internal/realtime/...` 檢查併發

## 與上層的關係

由 `internal/server` 建立：`/api/ws` 掛在 `api.Use(hub.Middleware())` 之前；token 驗證用 `auth.Authenticate`（傳函式進來，避免 import 循環）。

- S91：city-leave 除設 inCity=false，也透過 publishExcept 立即廣播 left，獨立於 city 的 token bucket 限流。

- `summon`（S136）：`internal/guild/summon.go` 用 `Publish` 發，送給所有登入中的連線（不是 city 那種只送城市頁的）；`Event.User` 是召回的管理員

- S225 團隊城市：城市訊息可帶 `room`（團隊 id，0＝預設城市），存在 `client.cityRoom`；`city` 只轉給**同城市房間**的連線（`publishExcept` 比 `cityRoom`），`left` 照舊送給所有在城市頁的人。測試 `TestCityRoomRelay`。`room` 可以是負數（前端的冒險者公會用 −1，全公司共用）。`/api/teams` 的修改發 `users`（刪團隊會清掉成員的 `team_id`）。

- S240 標記：`client.user` 記連線的帳號；`SetMentioned(c, userIDs...)` 讓 `Middleware` 在請求成功後用 `publishToUsers` 送 `{"type":"mention","origin"}` 只給這些帳號（不看 `resourcesOf`，路由不認得也會送）。測試 `TestMentionOnlyToTarget`。

- S250 elements.go 以伺服器收件時間計算火球與水球相對運動，飛行速度 9，需與前端 SPELLS 同步。命中或對波只結算一次。對波期間只接受參賽連線攜帶本場編號的點擊，每次至少間隔 40 毫秒，3 秒後公布最終比分。一般 city 狀態仍原樣轉發。
