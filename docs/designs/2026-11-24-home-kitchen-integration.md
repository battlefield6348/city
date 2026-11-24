# S181 住家料理正式整合

## Phase 1 現況核對

- 城市採用同一個 CityScene、角色、鏡頭及即時連線。原型把工作站掛在住家，但合作房間目前由瀏覽器房主判定。不能把它當作正式的伺服器權威模式。
- v2.18 的 Go 3D 房間已有鎖、指令去重、三份獨立餐盤與加工階段。各站距離以 Sandbox 座標計算。整合時需抽換站點座標與身份來源，保留配方、時限、持有權和洗碗循環。
- Sandbox 的 Shaker 櫃、延長中島、煎鍋、砧板與水槽由 buildStage 的 Three.js 程式組裝。食材與成品則來自 Kenney Food Kit 2.0 CC0。素材來源依 Sandbox 的 OFFICIAL_ASSETS.md 與 SOURCES_AND_LICENSES.md 核對。
- 城市樓板、外牆與走道留在 costco.ts／costcoModel.ts。料理區針對中島、前側操作點和模型另拆模組，碰撞與操作站位共用配置。料理房間沿用既有網頁 session，房間狀態只傳給成員。
- 預計修改範圍包括住家配置、CityScene 的料理控制接點、手機廚房 App、多人客戶端及 api/internal/kitchen。城市一般即時位置與賽車沿用現有通道。

## Phase 2 至 Phase 4 實作

- 沿用 v2.18 Shaker 中島構成，向西延長。中島碰撞與檯面共用座標，暫放、砧板、三餐盤沿檯面排列。北側走道保留爐台、水槽、冰箱與回收站。飯桌維持出餐點。
- 移植砧板、刀具、鍋具、蒸氣與回收托盤。Kenney 食材與成品在現有 Three.js 場景顯示。角色持物掛原角色手骨，切菜、洗碗與組裝姿勢由料理狀態驅動。
- 單人保留 TS 規則。多人用現有 Go API 的獨立料理路由。城市即時頻道通知邀請，房間快照由已登入的成員定期取得。登入帳號同時是料理玩家身分。服務端持有房間、備料、鍋具、餐盤及組裝占用。現階段位置由城市客戶端回報，服務端按住家站位確認距離。
- 主機離開後由房內成員接任。暫時斷線可透過同一帳號和原分頁保存的房號恢復，兩分鐘後才清理成員占用。房間在 Go 程序記憶體中。
- 指南影響：無需更新。檢查文章、導覽、操作示範、練習與指南頁入口。新增 API 只提供城市料理，使用既有成員登入規則。

## Phase 5 驗收紀錄

- 前端建置包含 TypeScript 型別檢查。新增布局測試確認入口和工作站可在角色碰撞範圍外站立，以及暫放左右格可各自取用。
- 前端全套在延長像素圖測試期限後為 1065 通過、1 失敗。失敗為 S172 二樓書房路徑，使用 HEAD 的獨立原始碼快照可重現。
- Go 全套使用隔離 PostgreSQL 16 測試實例通過，含料理規則、房間整合測試與城市即時同步。料理房間整合測試驗證邀請限制、未就緒禁止開始、無關帳號不能讀取、指令去重與房主離開時接任。
- 待實際雙人與四人瀏覽器驗收。角色加工動作、跨玩家投擲畫面及所有站點的貼圖與遮擋仍需實機對照。

## 修改範圍

| 範圍 | 檔案 |
| --- | --- |
| 住家配置及互動 | `homeKitchenLayout.ts`、`homeKitchenLayout.test.ts`、`costco.ts`、`costcoModel.ts`、`CityScene.ts` |
| 料理、音效及手機入口 | `homeCooking.ts`、`homeCookingRules.ts`、`homeCookingAudio.ts`、`CityKitchenApp.vue`、`CityPhone.vue`、`CityView.vue` |
| 房間及同步 | `useHomeCookingRoom.ts`、`api/internal/kitchen/`、`api/internal/server/server.go` |
| 模型及授權 | `web/public/models/home-cooking/` 與其中的 `License.txt`、`OFFICIAL_ASSETS.md` |
