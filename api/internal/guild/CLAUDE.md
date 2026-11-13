# api/internal/guild/

市政大樓冒險者公會（S130）布告欄的 AI 擬稿：`POST /api/city/guild/draft`，body `{text, context}`。

- 只擬稿、不寫入：回傳 LLM 給的草稿動作（`create`／`update`／`comment`），使用者在前端確認後才用一般工單 API 建立；所以 realtime 不發通知（`resourceOf` 不認得這個路徑）
- 沒設定 LLM（`LLM.Enabled()`：`LLM_API_KEY`、`LLM_BASE_URL` 都沒設；只設金鑰是 OpenAI〔`defaultBaseURL`〕，只設網址是不用金鑰的內網模型如 Ollama——API 在容器裡，網址是主機 IP，不會是 localhost）回 200 `{"llm": false}`，前端改用自己的規則解析（`web/src/guild/draft.ts`）
- system prompt 照原型 `forInterview/iini-pixel-office/server.js` 的 `buildPrompt`；成員、Epic、Sprint、進行中工單那幾段由前端照目前登入者看得到的資料組好放進 `context`（後端不另外查 DB）。`text` 最多 4000 字、`context` 30000 字
- LLM 回的 JSON 原樣轉給前端（`actions` 是 `json.RawMessage`），欄位驗證與修正在前端 `normalizeActions`；前端要當成不可信資料
- 先要求 `response_format: json_object`，模型回 400 就拿掉再試一次；整個擬稿（含重試）限 `callLimit` 50 秒（要比 nginx 的 `proxy_read_timeout` 60 秒短）；回應取第一個 `{` 到最後一個 `}`；失敗回 502 固定訊息（原因只寫 log：錯誤字串可能含內部的 LLM 網址），前端退回規則解析
- 節流（每次都花 LLM 的錢）：每人 token bucket，一口氣 `burst` 5 次（布告欄一次寫好幾張是逐張送；原本固定每 3 秒一次，第 2 張起全退回規則解析，審查抓到）、之後每 `refill` 3 秒補一次，記在記憶體、以帳號 id 為鍵；檢視者、未登入由 `RequireWriter` 擋
- 金鑰只放 API 的環境變數，不進前端、不進 repo
- 測試：`guild_test.go` 用 httptest 假 LLM（測試 DB `iini_test_guild`）

- `summon.go`（S136）：`RegisterSummon(g, publish)` 掛 `POST /city/guild/summon`（`server.go` 掛在 `auth.Middleware` + `RequireAdmin` 的群組，API token 一律 403），只發 `realtime.Event{Type: "summon", User: 管理員 id}` 給所有登入中的連線、不寫資料；同一個管理員 `SummonCooldown` 10 秒內再按回 429（記憶體裡的 map，重啟清空）；`guild_test.go` 的 `TestSummon`
