# Modern Home Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 S160 住家改造成具完整模型外殼、合理分房、自動車庫門與一致互動碰撞的兩層現代豪宅。

**Architecture:** `costco.ts` 的 `Home` 繼續作為空間配置權威來源，畫面、碰撞與互動都讀同一份配置；`costcoModel.ts` 負責載入授權明確的外殼與家具模型並呈現室內；`CityScene.ts` 僅管理動態車庫門、場景整合與語意化戶外標籤可見性。素材固定存入 `public/models/home/`，不在執行期依賴第三方網站。

**Tech Stack:** Vue 3、TypeScript、Three.js、Vitest、GLB/glTF

**Spec:** `docs/superpowers/specs/2026-11-19-modern-home-design.md`

## Global Constraints

- 外觀必須有至少兩層、挑高客廳落地窗、陽台與可用車庫，不以方塊補主立面。
- 新素材須有明確可商用授權並記錄作者、網址、授權、格式或轉檔方式。
- 新增素材壓縮下載量目標 5 MB 內；外殼 50k、單件設備 30k、賽車模擬器組合 40k 三角形內。
- `Home` 是分房、樓板、碰撞與互動位置的唯一權威來源。
- 玩家在主屋或車庫內只隱藏戶外地點標籤，不隱藏玩家姓名、互動提示與室內 UI。
- 保留既有好市多戰利品、客廳電視、沙發、床與書桌玩法。
- 不修改或提交工作目錄中與 S160 無關的既有變更。

## Review Focus

- 外殼模型載入失敗時不得使城市白屏；回退畫面可玩但不得當成外觀驗收成功。
- 玩家與車輛同時接近車庫門時門保持開啟，全部離開後才關閉，關閉後碰撞恢復。
- 玩家站在外接車庫內仍算屋內，外殼與戶外地名的可見性不可來回閃動。
- 遊戲椅與書桌互動範圍不得重疊，站桌前不誤坐、坐下後鏡頭對準新螢幕。
- 二樓只在實際樓板範圍可站立，挑高客廳上空、樓梯口與欄杆不可穿越。

---

### Task 1: 共享豪宅格局與碰撞

**Files:**
- Modify: `web/src/city/costco.ts`
- Modify: `web/src/city/costco.test.ts`

**Interfaces:**
- Produces: `Home` 的房間、家具、座位、車庫內門與外門配置。
- Produces: `inHome(home: Home | null, p: Point, feetY?: number): boolean`，主屋與車庫皆算室內。
- Produces: `nearHomeGarage(home: Home | null, p: Point): boolean` 與支援門開關狀態的住宅碰撞查詢。

- [ ] **Step 1: 寫失敗測試**
  - 新增一樓各區、二樓三個房間、車庫內門可通行、遊戲室不占玄關動線、夾層挑高缺口測試。
  - 新增主屋與車庫都被 `inHome` 判為室內、屋外不算室內的測試。
  - 新增遊戲椅和書桌互動範圍不重疊的測試。
  - 新增車庫門關閉時擋路、開啟時可通行的測試。

- [ ] **Step 2: 執行測試並確認失敗**

Run: `cd web && npm test -- costco.test.ts`

Expected: FAIL，缺少新格局或車庫門介面。

- [ ] **Step 3: 實作共享格局**
  - 調整 `homeAt` 產生玄關、換鞋區、白色廚房與中島、餐廳、南側挑高客廳、西南獨立遊戲室、主臥套房、次臥及共用浴室。
  - 把畫面與玩法共用的家具／座位／門資料放進 `Home`，純裝飾才留給模型層。
  - 讓樓板、樓梯、欄杆與 `homeFloorY`／`homeCeiling` 使用同一份夾層資料。
  - 加入車庫內門洞、外門碰撞與接近範圍。

- [ ] **Step 4: 執行測試並確認通過**

Run: `cd web && npm test -- costco.test.ts`

Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add web/src/city/costco.ts web/src/city/costco.test.ts
git commit -m "feat: 重整現代豪宅格局與碰撞（S160）"
```

### Task 2: 授權素材與完整豪宅外殼

**Files:**
- Create: `web/public/models/home/modern-home.glb`
- Create: `web/public/models/home/game-console.glb`
- Create as available after license verification: `web/public/models/home/curved-monitor.glb`, `racing-simulator.glb`, `game-chair.glb`, `game-case.glb`
- Modify: `web/public/models/home/License.txt`
- Modify: `web/src/city/costcoModel.ts`

**Interfaces:**
- Consumes: Task 1 的 `Home` 尺寸、入口、車庫與室內範圍。
- Produces: `HomeView.setInside(inside: boolean)`，屋外顯示模型殼、屋內顯示可走室內。
- Produces: `HomeView.setGarageDoor(open: number)`，`open` 為 0～1。
- Produces: 模型失敗時不拋出未處理錯誤的載入流程。

- [ ] **Step 1: 下載並檢查候選素材**
  - 實際檢查外殼的門、車庫、落地窗、陽台、軸向、尺寸、檔案大小、三角形與材質。
  - 只保留同時符合外觀、授權及效能門檻的模型；Sketchfab 正式授權欄空白者淘汰。
  - 下載 Tevy Home Game Console 固定 v1 LOD1 GLB。

- [ ] **Step 2: 記錄授權與轉檔**
  - 在 `License.txt` 寫每件採用素材的名稱、作者、原始 URL、授權、下載版本與任何 Blender 轉檔／降面。

- [ ] **Step 3: 實作外殼載入與自動車庫門模型**
  - 照 `Home` 對齊正門、玻璃客廳、陽台與車庫。
  - 屋外顯示完整模型，屋內隱藏外殼並顯示程式室內。
  - 車庫門模型依 `setGarageDoor(0..1)` 平滑移動；載入失敗回退且記錄錯誤。

- [ ] **Step 4: 驗證模型預算與建置**

Run: `cd web && npm run build`

Expected: PASS，新增 GLB 合計不超過設計目標；瀏覽器 Network 無模型 404。

- [ ] **Step 5: Commit**

```bash
git add web/public/models/home web/src/city/costcoModel.ts
git commit -m "feat: 換用授權現代豪宅與遊戲設備模型（S160）"
```

### Task 3: 豪宅室內與遊戲室

**Files:**
- Modify: `web/src/city/costcoModel.ts`
- Modify: `web/src/city/costco.ts`
- Modify: `web/src/city/costco.test.ts`

**Interfaces:**
- Consumes: Task 1 的共享格局與 Task 2 的模型。
- Produces: 對齊共享格局的室內牆、樓板、家具、座位與豪華衛浴。
- Produces: `HomeView.updateTime(now: number)` 或等價更新入口，驅動 RGB 發光材質平滑換色。

- [ ] **Step 1: 寫互動位置失敗測試**
  - 驗證新遊戲椅位置、朝向、桌面操作點、沙發、床與各門洞皆落在正確房間與樓板。
  - 驗證二樓家具碰撞只在二樓生效。

- [ ] **Step 2: 執行測試並確認失敗**

Run: `cd web && npm test -- costco.test.ts`

Expected: FAIL，舊家具或互動座標仍不符合新房間。

- [ ] **Step 3: 重建一、二樓室內**
  - 一樓建立玄關換鞋區、白色廚房與中島、長餐桌、挑高客廳、車庫走道與獨立遊戲室。
  - 遊戲室放曲面螢幕、Tevy 主機、原創遊戲片展示、收藏架、遊戲椅／賽車模擬器及低成本動態 RGB 燈。
  - 二樓建立主臥套房、次臥、共用浴室，使用石材、玻璃及金色五金。
  - 將遊戲椅坐姿、鏡頭、互動點與桌面螢幕改到共享座位資料。

- [ ] **Step 4: 執行相關測試與建置**

Run: `cd web && npm test -- costco.test.ts && npm run build`

Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add web/src/city/costco.ts web/src/city/costco.test.ts web/src/city/costcoModel.ts
git commit -m "feat: 完成豪宅分房與 RGB 遊戲室（S160）"
```

### Task 4: 場景整合、標籤隔離與完整驗證

**Files:**
- Modify: `web/src/city/CityScene.ts`
- Modify: `web/src/city/CLAUDE.md`
- Modify: `web/src/CLAUDE.md`
- Modify: `web/CLAUDE.md`
- Modify: `CLAUDE.md`
- Modify: `docs/designs/2026-10-06-iini-city-design.md`

**Interfaces:**
- Consumes: Task 1 的車庫範圍與碰撞，Task 2 的 `setGarageDoor`，Task 3 的 RGB 更新入口。
- Produces: 每格依玩家或車輛距離更新車庫門；門跨越可通行門檻時重建住宅走路、鏡頭與駕駛碰撞。
- Produces: 語意化戶外地點標籤分組，住家／車庫內只隱藏該分組。

- [ ] **Step 1: 實作自動車庫門場景狀態**
  - 玩家或任一車輛接近時目標開啟，全部離開後目標關閉。
  - 以時間插值更新 `setGarageDoor`；碰撞狀態切換時刷新走路與駕駛碰撞。
  - 玩家站在車庫內時仍走屋內外殼、警察與標籤規則。

- [ ] **Step 2: 實作戶外標籤語意分組**
  - 地區、建築、景點與住家標籤加入戶外地點集合。
  - 玩家姓名、NPC 名牌、互動提示與暫時提示不加入集合。
  - 進入住家或車庫只隱藏戶外地點集合，離開後恢復各標籤原本條件。

- [ ] **Step 3: 更新文件與指南影響紀錄**
  - 更新 S160 進度、素材、格局、車庫門、碰撞、互動及標籤規則。
  - 執行 `node tools/check-guide-impact.mjs --base 4a13324`，記錄城市玩法不需修改新手指南。

- [ ] **Step 4: 執行完整自動驗證**

Run: `cd web && npm test && npm run build`

Expected: 全部通過。

- [ ] **Step 5: 瀏覽器實際遊玩**
  - 在 5173 從屋外檢查四面外觀，步行與駕車測自動車庫門。
  - 走遍一、二樓，逐一檢查門洞、牆、家具、樓梯、夾層與欄杆碰撞。
  - 坐遊戲椅切換第一／第三人稱，操作書桌、沙發電視與床。
  - 屋內確認戶外地名全隱藏但玩家姓名與提示仍在；白天與夜間截圖存 `.screenshots/`。
  - 對比修改前後同視角 FPS，住宅附近穩態下降不得超過 10%。

- [ ] **Step 6: 最終 Commit**

```bash
git add CLAUDE.md docs/designs/2026-10-06-iini-city-design.md web/CLAUDE.md web/src/CLAUDE.md web/src/city/CLAUDE.md web/src/city/CityScene.ts
git commit -m "feat: 整合豪宅車庫與室內視野（S160）"
```

### 使用者驗收補充（2026-11-19，實作時優先遵守）

以 `docs/superpowers/specs/2026-11-19-modern-home-design.md` 同日補充為準，並同步更新此計畫中的介面、格局、互動與驗收項目：

- 二樓新增**獨立書房**，與遊戲室分開；深色木質、金屬、間接照明。
- 遊戲室規格依設計文件的「電競室設備與互動驗收」：超大曲面螢幕面向賽車椅、多種主機／控制器與遊戲片收藏、方向盤與踏板、可坐下互動的賽車椅，以及貼合桌面／展示架／牆面的平滑循環 RGB 間接燈；完整保留門口與走道空間。
- 主屋到車庫須有可實際通行的室內門，或有頂棚的室外走廊，不能只讓兩個模型相鄰。
- 車庫門朝向最近道路，未來以玩家／車輛感應自動開關；感應不可用時可在門前按 E 手動開／關，門洞佔用時不關閉。
- 入口採模型原生正門；移除錯面牆上的額外假門，石材步道由道路連續延伸到原生門檻，入口互動與碰撞一併對齊。
- 保留外殼模型的泳池，唯一出入口是客廳落地窗／滑門。玩家可從客廳走入泳池、使用既有游泳狀態，再游回客廳。
- 外牆玻璃只保留對應房間窗戶、客廳泳池滑門與陽台欄杆的部分；用途不明或浮在牆外的玻璃移除。需要收邊處改低矮圍牆，不能封住客廳至泳池的路。
- 驗收必須實際走過：道路→正門、道路→車庫、主屋→車庫、客廳→泳池→客廳，以及遊戲室／書房各自獨立的入口。
- 一、二樓格局與逐項步行／互動檢查清單見設計文件「格局逐項走查清單」；實作驗收逐項勾選玄關換鞋區、白廚房與中島、長餐桌、挑高客廳、主臥套房、次臥、共用浴室、獨立書房、樓梯欄杆與挑空邊界。
