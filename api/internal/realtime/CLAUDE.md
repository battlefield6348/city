# api/internal/realtime/

即時同步：資料改了就用 WebSocket 通知所有登入中的分頁。

## 關鍵檔案

- `hub.go`
  - `Hub`：`NewHub()`、`Publish(Event)`（不卡呼叫端；某條連線積滿 `sendBuffer` 則就斷掉它）
  - `Handler(authenticate)`：`GET /api/ws`。連上後 `AuthTimeout`（3 秒）內要送 `{"type":"auth","token":"..."}`，通過回 `{"type":"ready"}`；失敗或逾時用關閉碼 `CloseUnauthorized`（4401）關掉。每 `pingEvery`（30 秒）ping 並重新驗證 token，登出或被停用就斷線
  - `Middleware()`：修改類請求（非 GET）成功（< 400）後依 `c.FullPath()` 發 `{"type":"changed","resource","key","origin"}`；`resourceOf` 對應 issues / links / comments / attachments / sprints / users，登入、改密碼不通知
- `hub_test.go`：登入的連線收得到變更（含 origin、失敗的修改不通知）、沒登入或逾時被關閉（測試 DB `iini_test_realtime`）

## 慣例與約束

- 通知只帶種類與單號，不帶內容；前端自己重新抓（使用者決定）。所以不會因為通知洩漏權限外的資料
- token 用第一則訊息送，不放網址（網址會進 nginx access log）；不檢查 Origin，因為身分靠 token 不靠 cookie（開發時 vite proxy 會改 Host，檢查 Origin 反而會擋掉自己）
- `Origin` 來自請求標頭 `X-Client-Id`（前端每個分頁一個），前端用來忽略自己造成的通知
- 新增會改資料的路由時，確認 `resourceOf` 認得它的路徑；不認得就不會通知
- Hub 在記憶體裡，只適用單一 API 程序；要開多台 API 時得改成經 Redis / PostgreSQL LISTEN 之類轉發
- 測試跑 `go test -race ./internal/realtime/...` 檢查併發

## 與上層的關係

由 `internal/server` 建立：`/api/ws` 掛在 `api.Use(hub.Middleware())` 之前；token 驗證用 `auth.Authenticate`（傳函式進來，避免 import 循環）。
