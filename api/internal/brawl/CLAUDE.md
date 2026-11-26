# api/internal/brawl/

公會地下城橫向闖關（S190）的個人最佳紀錄。遊戲本身在前端 `web/src/guild/brawl/`，同步走城市 WebSocket（後端只轉送），這裡只有紀錄。

## 關鍵檔案

- `brawl.go`：`Register(authed, db, auth.SessionOnly)`，掛在 `RequireWriter` 的群組（檢視者送成績 403）；POST 只限網頁登入（使用者 2026-11-26 決定：API token 送成績 403）
  - `GET /api/city/brawl/records` → `{top, mine}`：前 10 名（只列在職、沒刪的人；段數 → 擊倒多 → 先達成的排前面），`mine` 是自己那列或 null
  - `POST /api/city/brawl/records` `{stage, kills, max_combo}` → `{best}`：`(stage, kills)` 比原紀錄大才換段數與擊倒；最高連擊一律取歷來最高（使用者 2026-11-26 決定，不跟著最佳那局）
  - 範圍檢查：段數 1～10000、擊倒 0～段數×60、連擊 0～10000，三個欄位都要有
- 表 `brawl_records`（migration `202611261200_create_brawl_records`）：`user_id` 主鍵

## 慣例與約束

- shortcut：成績由前端送，只擋不合理的數字，防不了改封包；內部使用接受
- 路徑不在 `realtime.resourceOf`，送成績不發即時通知（紀錄碑打開時才抓）

## 測試

`go test ./internal/brawl/`（要 docker compose 的 postgres）
