# api/internal/guild/

市政大樓冒險者公會（S130）布告欄的 AI 擬稿：`POST /api/city/guild/draft`，body `{text, context}`。

- 只擬稿、不寫入：回傳 LLM 給的草稿動作（`create`／`update`／`comment`），使用者在前端確認後才用一般工單 API 建立；所以 realtime 不發通知（`resourceOf` 不認得這個路徑）
- 沒設定 LLM（`LLM.Enabled()`：沒有 `LLM_API_KEY` 而且不是 localhost 的模型）回 200 `{"llm": false}`，前端改用自己的規則解析（`web/src/guild/draft.ts`）
- system prompt 照原型 `forInterview/iini-pixel-office/server.js` 的 `buildPrompt`；成員、Epic、Sprint、進行中工單那幾段由前端照目前登入者看得到的資料組好放進 `context`（後端不另外查 DB）。`text` 最多 4000 字、`context` 30000 字
- LLM 回的 JSON 原樣轉給前端（`actions` 是 `json.RawMessage`），欄位驗證與修正在前端 `normalizeActions`；前端要當成不可信資料
- 先要求 `response_format: json_object`，模型回 400 就拿掉再試一次；回應取第一個 `{` 到最後一個 `}`；失敗回 502，前端退回規則解析
- 每人兩次至少隔 3 秒（`minGap`，記在記憶體；每次都花 LLM 的錢）；檢視者、未登入由 `RequireWriter` 擋
- 金鑰只放 API 的環境變數，不進前端、不進 repo
- 測試：`guild_test.go` 用 httptest 假 LLM（測試 DB `iini_test_guild`）
