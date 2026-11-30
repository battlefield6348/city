# tools/

開發用的一次性腳本：烤像素素材、跑瀏覽器煙霧測試、提醒新手指南反查。不進 build、不被程式 import，都要另外手動跑。

## 關鍵檔案

- `test-hop-browser.mjs`（S191）：真實雙帳號／WebSocket 的 Hop 接送煙霧測試，遊戲時間以 0.1 秒步進加速；人物測試起點直接設定。帳號密碼全由 `HOP_TEST_*` 環境變數傳入，Playwright／Chromium 路徑也可設定；操作原有門口、Hop 確認與 E 上下車，驗整頁重連及主機交接。詳見 `web/src/city/hop/README.md`。

- `bench-city.mjs`（S209）：城市效能基準。開 `/city?<BENCH_QUERY>`（預設 `bench=all&season=summer&time=12:00`）等頁面裡的 `web/src/city/bench.ts` 跑完，結果與截圖存 `.screenshots/bench-<時間>.json`／`.png` 並印摘要；帳號密碼走 `BENCH_USER`／`BENCH_PASSWORD`，`BENCH_BASE_URL` 預設 5179（要開遊玩模式的 dev server），`BENCH_PLAYWRIGHT_MODULE`／`BENCH_CHROMIUM_PATH` 指定套件與 Chromium，`BENCH_HEADED=1` 開有畫面的；頁面上的基準失敗（參數看不懂等，`window.__cityBenchError`）會立刻拋錯，不會等到逾時。無頭＋SwiftShader 的數字只能當參考，真機用法見 `docs/designs/2026-11-30-city-retro-25d-perf.md`
- `bake-retro-sprites.cjs`（S211）：烤 Retro 2.5D 方案 A 的人物圖集。在瀏覽器裡呼叫 `web/src/city/retro/bakeSprites.ts`，寫 `web/public/sprites/retro-actors/actors.png`；要先開 dev server（`CITY_URL` 預設 5179，任何模式都可以），`PLAYWRIGHT_MODULE`／`CHROMIUM_PATH` 指定套件與 Chromium。改了 `retro/spriteAtlas.ts` 規格或換角色模型要重烤
- `check-guide-impact.mjs`（S157）：唯讀的範圍提醒。`node tools/check-guide-impact.mjs --base <本段起點>` 列出起點以來（含未追蹤檔）城市以外、非測試、非 CLAUDE.md 的 `api/`、`web/src/` 改動與指南檔改動，印 JSON（`nonCityChanges`、`changedGuideFiles`、要核對的指南檔、`requiredConclusion`）；只提醒，指南內容對不對仍要人工核對（規則見根目錄 `AGENTS.md`）
- `verify-guide-access.cjs`（S157）：工作指南的角色可見性煙霧測試。讀 `GUIDE_SESSION_FILE`（預設 `/tmp/iini-login-result.json`，要有 `token`、`user`）登入，只 mock `/api/me` 換成 admin／member／viewer，檢查目錄、搜尋、直連 `/guide/reviews-admin` 依角色顯示或擋下；不寫資料。`CITY_URL` 預設 `http://127.0.0.1:5186`
- `fetch-flight-terrain.cjs <fuji|yushan>`（S205）：抓景點航線地標一帶的標高圖磚與航空照片（富士山：國土地理院；玉山：國土測繪中心照片＋AWS Terrarium 地形），用 Chromium canvas 拼成 `web/public/flight/<航線>/photo.jpg`、`height.bin`、`meta.json`（範圍與格式見檔頭，加航線在 `ROUTES` 加一組）；要網路、要設 `PLAYWRIGHT_MODULE`／`CHROMIUM_PATH`，不用開 dev server
- `bake-pixel-actors.cjs`：把 Kenney 角色與機車模型烤成 32px 像素精靈，寫到 `web/public/sprites/baked-actors/`；要先開 5173 dev server
- `bake-sea-sprites.cjs`（S156）：把海怪、海軍、直升機、郵輪、快艇模型烤成 16 方向透明像素圖，寫到 `web/public/sprites/sea/<kind>.png`（`city/pixel/seaSprites.ts`、`moverPixel.ts` 讀）；`CITY_URL` 預設 5173
- `verify-sea.cjs`（S156）：游泳、跳船登船、Shift 衝刺、海邊效果的煙霧測試，印 JSON 結果與頁面錯誤

## 慣例與約束

- 腳本靠 dev server 的 `/node_modules/...`、`/src/...` 動態 import 模組，所以要先開 Vite
- playwright 與 Chromium 路徑寫死在原作者機器（`/home/yuying/...`）；在這台跑要設 `PLAYWRIGHT_MODULE`、`CHROMIUM_PATH`（`verify-sea.cjs` 只讀 `CITY_URL`，playwright 與 Chromium 路徑要改檔），repo 本身沒裝 playwright（見根目錄 CLAUDE.md 開發流程步驟 5）
- 烤出來的 png 要跟 `web/public/` 一起 commit；換模型要重烤

## 與上層的關係

根目錄的輔助工具；產物放進 `web/public/sprites/`，指南反查流程見根目錄 `AGENTS.md`、`CLAUDE.md`「非城市功能的新手指南反查」。
