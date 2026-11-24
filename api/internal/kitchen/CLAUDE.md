# api/internal/kitchen/

住家料理多人房間（S181 起，城市版 S186）：Kitchen v2.18 的回合規則在伺服器端（`room.go`），城市前端照快照畫。路由掛在 `/api/city/kitchen`（`auth.SessionOnly`，檢視者 403）。

## 關鍵檔案

- `http.go`：`roomService`（記憶體裡的房間，不進資料庫）。`POST /city/kitchen` 建房（同帳號已在房裡就回那間），`GET`／`POST /city/kitchen/:room` 拿快照或送動作（`cityAction`：join、invite、leave、move、各工作站動作；帶 `positioned` 時先更新位置）。只有房內成員看得到房間，非成員回 404。
- 住家廚房同時只開一局（S186，比照賽車）：`GET /city/kitchen` 回 `{busy, host, solo, phase}`（不算自己在的房）；`POST` 有別的房就 409「住家廚房使用中：誰 正在料理」；body `{solo:true}` 建單人佔用房（單人遊戲在前端跑，這間只收心跳 GET 與 leave）。`prune`：準備室與單人房沒輪詢超過 `lobbyWindow` 30 秒就移除那人，進行中照舊 `reconnectWindow` 2 分鐘可重連；房間沒人了就刪。
- `room.go`：`KitchenRoom` 回合、訂單、食材、盤子、暫放、投擲、髒盤；`Apply` 是唯一改狀態的入口（加鎖、`seen` 擋重複請求）。城市版（`cityLayout`）工作站位置 `cityStations`、食材籃 `cityFoodBins` 要跟 `web/src/city/homeCooking.ts`、`homeKitchenLayout.ts` 同一組數字（改一邊改另一邊）；move 要在 `cityKitchen` 範圍內（不在回錯誤），速度超過 `cityMoveSpeed` 加 `cityMoveSlack` 只走到上限。

## 測試

`go test ./internal/kitchen/`（不需要資料庫）：`http_test.go` 成員、邀請、準備；`single_room_test.go` 同時一局、單人佔用、空房、位置驗證；其他是回合規則。
