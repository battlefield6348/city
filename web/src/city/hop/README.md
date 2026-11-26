# Hop（S191）

Hop 是 PeachOS 的獨立叫車 App。車輛使用既有 taxi 與角色模型，不需要新素材或後端設定。

- `roads.ts`：依實際鋪面建立同高度有向圖，A* 以進入路口的車道為狀態，避開路口直接迴轉；右側車道、彎道與平行靠邊路徑。
- `world.ts`：城市街道、地面聯絡道、非賽道郊區道路、八卦山公路。高架匝道、賽道、溫泉步道不作一般接送車道；孤立支路不跨草地補線。
- `walking.ts`：在已有玩家碰撞框間做有界步行搜尋，每步檢查線段，避免跨過窄牆。
- `service.ts`：每位使用者最多一筆有效行程，最多八輛保留中的車；依真實路線推進、加減速、車身範圍避障、等候與離線清理。近期 64 筆成功叫車 nonce 隨快照交接，清車後的重送也不重派。
- `CityScene`：實際車模、NPC 司機、乘客座位、鏡頭、E 互動、室外入口及城市障礙。同步沿用現有車流主機選舉；手機只發指令及讀狀態。
- `CityView`：伺服器提供的 user/connection 識別，只有當選主機可同步快照及回覆。主機變更允許首次重新對齊較舊序號；無法恢復的行程明確失敗、安全釋放乘客。
- `HopApp.vue`、`CityPhone`、`peach/state.ts`：實際道路地圖、目的地搜尋、確認、等車／乘車／完成及通知。

住家沿用目前城市的共用住宅，並無個人住宅實例。家中及 OFFICE 室內叫車使用室外入口，玩家自行透過原有 E 鍵門口出門；下車也不自動進屋。雲霧溫泉停在神社步道入口，池邊沒有車道。

等候上車 150 遊戲模擬秒逾時；玩家失聯保留 30 模擬秒；道路持續受阻 75 模擬秒失敗。中途不提供直接跳車。取消／完成後車輛循道路返回原道路生成點，停妥且玩家不在附近才清除。全城所有頁面都關閉後，記憶體行程不會跨伺服器儲存。

## 測試

在 `web/` 執行 `npx vitest run src/city/hop src/city/peach`，建置用 `VITE_PLAY_MODE=on npm run build`。全套可用 `npm test -- --maxWorkers=2`，避免 WebGL／建置與大量平行工作搶 CPU 而讓既有重運算測試觸發 5 秒逾時。

`tools/test-hop-browser.mjs` 使用真實登入與 WebSocket；只支援開啟遊玩模式的 Vite 開發環境。準備兩個**本機測試資料庫**的一般成員帳號，環境變數如下（勿將密碼寫進 repo）：

- `HOP_TEST_USER`、`HOP_TEST_PASSWORD`
- `HOP_TEST_PEER_USER`、`HOP_TEST_PEER_PASSWORD`
- `HOP_TEST_BASE_URL`（預設 `http://localhost:5173`）
- `HOP_PLAYWRIGHT_MODULE`（選填，Playwright 的模組路徑；未設定時須可 import `playwright`）
- `HOP_CHROMIUM_PATH`（選填，已安裝 Chromium 的路徑）

從 repo 根目錄執行 `node tools/test-hop-browser.mjs`。會實際操作 Hop 確認按鈕、原有室內外門口、E 上下車，測兩名玩家的行程分離、乘車中重載和主機離線接手。人物的測試起點／走到接送點採直接設定；行駛時間採 0.1 秒步進加速，沿用實際城市的車流、居民、障礙與 Hop 控制器，並非完整原速手動遊玩驗收。截圖存 `.screenshots/hop-multiplayer-arrived.png`。

已知全套既有失敗：`architecture.test.ts` 的 `CityCookingHud.vue` PageHeading 規則，及 `homeGarage.test.ts` 的二樓路徑；本段未更動這些檔案。最終結果見主設計文件 S191。全路網不同城市尺寸、極端塞車、跨分頁背景節流、八人長時間運行及全部舊遊戲操作的人工回歸仍需遊玩驗收。


## 方案後續（待原速遊玩驗收）

普通計程車、尊爵 SUV、阿伯 AE86 都免費。阿伯高速／急煞、閃燈逼車及鋪面內鑽縫；晴／雨／雪事故機率為 20／35／50%。事故強制終止，扣 30 血且至少留 1 血，乘客安全下車，車停 3 秒後低速循道路離場。下車有 7 秒暈車效果，減少動態偏好不搖鏡頭。`options.ts` 管方案、`overtake.ts` 管可通行車縫。全流程瀏覽器／多人驗證仍待完成，詳見設計文件後續紀錄。
