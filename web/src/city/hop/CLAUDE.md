# Hop（S191）

- S191 後續待遊玩驗收：普通 taxi／尊爵 SUV／阿伯 AE86；轉彎與速度修正、手機開著亦可 E 上下車。阿伯雨雪增加事故風險，事故扣血強制下車、車輛低速離場，7 秒暈車。細節與未完成驗證見主設計文件 S191 後續。

城市叫車服務；實際責任、運行限制與測試方式見同目錄 `README.md`。

- 導航必須來自 `world.ts` 的現有鋪面，不連橋下異層、不跨草地補線。路口 A* 狀態必須含進入方向，不能退回只存節點而失去轉向限制。
- nonce 使用 `protocol.commandNonce`，內網 HTTP 不保證有 crypto.randomUUID，不可直接呼叫。
- `service.ts` 是純模擬／權威狀態；Vue 不驅動車、不用假進度。手機關閉、切 App 都不清行程。
- `CityScene` 沿用車流主機；遠端身分取伺服器 e.user，快照／回覆只收當選主機。主機更替允許首次重新對齊，遺失行程須明確 FAILED 並釋放乘客；不得讓舊 sequence 鎖住新主機。
- 步行可達性每步必須檢查線段，不能只查格點，車身避障則沿完整彎曲路徑取樣。停靠時避開路燈、電箱等既有碰撞物。
- 家是既有全城共用住宅；室內座標只供解析入口，絕不拿室內位置當道路目標。溫泉沒有車道進池邊，目的地標示神社步道入口。
- `hop.svg` 與 `mark.ts` 是本機繪製品牌；車和角色模型沿用既有授權，不重複複製素材。
- 檢查：`cd web && npx vitest run src/city/hop src/city/peach`、`VITE_PLAY_MODE=on npm run build`，以及根目錄 `tools/test-hop-browser.mjs`（帳密與瀏覽器位置由環境變數傳入，禁寫進 repo）。
