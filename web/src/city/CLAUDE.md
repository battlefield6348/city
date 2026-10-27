# web/src/city/

3D 城市：佈局計算（純函式）與 Three.js 場景。

## 關鍵檔案

- `layout.ts`：`layoutCity(issues)` → `{ districts, buildings, roads, intersections, signals, width, depth }`；`STAGE_BY_STATUS`、`STAGE_LABELS`；尺寸常數 `CELL`、`BUILDING_SIZE`（沒填點數時的占地）、`LOT_PAD`、`ROAD`（路寬）；`buildingSize(points)`（點數→占地）
- `CityScene.ts`：`CityScene` 類別，建構時掛在容器上（WebGL canvas＋CSS2D 標籤層），`setLayout(layout, fitCamera)` 整城重建、`setDimmed(keys)` 篩選、`setTheme(dark)`（深色模式是夜晚：換天空、霧、燈光後用上次的佈局 `setLayout(layout, false)` 重建，鏡頭不動）、`dispose()`；events `pick(key)`（只有左鍵、拖曳旋轉後放開不算；右鍵是平移）、`hover(building, x, y)`、`mode(mode, locked)`（`CityMode`：`orbit` 俯瞰／`choose` 等著點地面／`walk` 行走；`locked` 是游標鎖住）；行走：`chooseLanding()`（城市還沒載入時不理會）、`cancelChoose()`、`exitWalk()`、`setPaused(paused)`（詳細面板開著時暫停）；`fps`（每秒更新，開發模式下掛在 `window.__city` 給 playwright 量）；配色常數 `TYPE_COLORS`、`BLUEPRINT`、`SCAFFOLD`、`CRANE`、`FLAG`、`LOT_COLOR`（圖例用的地基色，跟場景同一個算法）
- `model.ts`：建築的整棟模型挑選（純函式，不碰 Three.js）：`MODELS`（模型名稱 → `kit`〔`suburban` / `commercial`〕、看高度估的層數 `floors`、解析 glb 量到的半寬半深與高）；`pickModel(building, door)` → 層數跟蓋好層數最接近的那幾款依單號輪流挑一款，水平等比縮到較長一邊等於占地、垂直縮到高度剛好是蓋好層數 × `FLOOR_HEIGHT`（上面接藍圖樓層），`rotY` 讓正面朝門——**模型正面（店面、門廊、遮雨棚）是 −z**，+z 是沒窗的背面（Suburban 的 +z 也有門，是後門；一開始照 +z 做，整城背對馬路，審查解析 glb 抓到、並排截圖確認）；還沒蓋好任何一層回 `null`；`doorSide(building, district)`（門朝離街區外緣最近那面）；`FLOOR_HEIGHT`（場景也從這裡拿）；`model.test.ts` 測這些
- `decor.ts`：街景裝飾擺放（純函式）：`decorSpots(layout)` → 樹與花台（`DecorKind`：`tree-large` / `tree-small` / `planter`）的位置與轉向；兩種位置——街區四周留白帶的中線（人行道緣 `EDGE_CLEARANCE` 0.6 與建築格子 `PADDING` 之間），對齊建築之間的格線（不擋門；西、東兩條跳過兩端，不然跟北、南的端點太近），以及沒有建築的空格種大樹；`DECOR_MODELS`（模型檔與縮放）、`DECOR_RADIUS`（擺放時的半寬，等於原始半寬 × 縮放）；`decor.test.ts` 用固定種子的亂數城市驗不壓建築、不在路上、離紅綠燈與街區邊緣夠遠（100 座）、彼此不重疊（30 座）；這些都是「不能出現在哪裡」的斷言，空格沒種樹、整條留白帶消失都抓不到（審查實跑突變確認過）
- `walk.ts`：第一人稱行走的移動與碰撞（純函式，不碰 Three.js）：`blockers(layout)` 擋路方框（`floors > 0` 的建築，占地加 `PLAYER_RADIUS`；To Do 空地走得過去，但 To Do 有子任務的有藍圖樓層，會擋）、`walkBounds(layout)`（外圍道路外緣）、`moveWithin(pos, dx, dz, boxes, bounds)`（x、z 分開沿軸掃過，x 先夾進邊界再掃 z；撞牆停在牆前、另一軸照走＝沿牆滑，一步再大也不穿牆）、`landingSpot(point, boxes, bounds)`（落點拉回城裡、在建築上就推到最近那面牆外）；`walk.test.ts` 測這些
- `layout.test.ts`：同資料排出同城市（跟輸入順序無關、不重疊、在街區內）、樓層數、狀態對應外觀、占地反映點數、路網（路不壓街區、兩端是路口、外圍四角是轉角、紅綠燈不站在路上）（`npm test`）；測試資料要填齊 `IssueSummary` 的必填欄位（含 `story_points`），`npm run build` 的 vue-tsc 也會檢查測試檔

## 慣例與約束

- 對應（設計文件「假設」）：大型工作＝街區；Story / Task / Bug / Feature＝建築（一格一棟）；子任務不是建築，是樓層；父層不是這批資料裡的大型工作的建築歸「未分類」（`districtKey: null`）
- 樓層：總樓層 = `children_total`；沒有子任務時 To Do 是 0 層（只有地基，使用者決定）、其他狀態算 1 層；蓋好的樓層 = `children_done`（沒有子任務時 Done 才算 1）。所以輸入要用清單 API 的回應（只有清單帶子項目數）
- 占地（`Building.size`）＝點數（使用者決定；高度已是子任務數）：0 點 1.2、平方根成長、13 點以上封頂 2.5，沒填用 `BUILDING_SIZE` 2；最大占地加 `LOT_PAD` 仍小於 `CELL`，相鄰地基不會碰在一起
- 外觀：To Do→`lot` 空地、IDEA→`scaffold` 鷹架、In Progress→`construction` 施工中、IN REVIEW→`review` 驗收中、Done→`done` 完工
- 排列：街區依建築數由多到少（一樣多依單號，「未分類」排同數量最後），每個街區排成接近正方形的格子，街區之間留道路，用 shelf packing 一排一排擺、整座城市以原點為中心；建築依單號排。改排列規則時 `layout.test.ts` 的街區順序要跟著改
- `layout.ts` 只算座標，不碰 Three.js；畫面相關的東西放 `CityScene.ts`
- 建築模型（S21，使用者要官網那種樣子；S19 的 Building Kit 零件疊法已拿掉）：蓋好的樓層是 Kenney City Kit Suburban 住宅（1～2 層）／Commercial 大樓與摩天樓（2～13 層）的整棟模型（CC0，`web/public/models/city-kit-commercial/`、`city-kit-suburban/`，各附 `License.txt`；glb 用相對路徑找貼圖，所以放 `public/` 不走 import），窗戶排數不等於子任務數、只有高度對得上；藍圖樓層、地基、鷹架、起重機、旗子照舊。建構時 `loadKits()` 用 GLTFLoader 非同步載入（`loadMeshes`，節點位移烘進幾何），完成後用目前佈局重建；**載入完成前或載入失敗時照舊畫實心方塊**。每個「模型 × 類型」一組 InstancedMesh（`addModels`），都進 `layers` 可點、可篩選；`addDecor` 的 `ry` 是繞 y 軸旋轉。幾何與貼圖整個場景共用、重建時用 `clone()` 的幾何，`dispose()` 才 `disposeModels`
- 街景裝飾（S20）：Kenney City Kit Suburban（CC0，`web/public/models/city-kit-suburban/`）的樹與花台，在 `loadKits()` 裡跟建築模型**分開**載入（各自完成各自重建，`useKit` 處理載入途中場景已 dispose 的情況；裝飾失敗只是不畫樹，不會拖累建築，審查抓到過綁在一起的版本）；`addTrees` 用 `addDecor` 畫、不進 `layers`：點不到（射線穿過去打到後面的建築或地面）、篩選不變淡、行走不擋路（跟路燈一樣，`blockers` 不含它們），會投影子。路燈、紅綠燈的位置不在 layout 裡（路燈是 `addStreets` 算的），所以 `decor.ts` 靠「離街區邊緣至少 `EDGE_CLEARANCE`」避開它們；改路燈位置時要確認還在邊緣這一圈
- 建築配色（使用者決定：牆維持官網的白灰、只有點綴是類型色）：每包素材共用一張 512×512 色票（8 欄 × 4 列色格，以「欄, 列」稱呼，列 1 是最上面那排彩色）。載入後用 `accentTexture` 把 `ACCENT_CELLS` 的色格換成類型色（保留格內明暗、平均亮度對到類型色），每包做出四張（Story / Task / Feature / Bug），依類型選貼圖：Suburban 換 (0,1) 綠屋頂；Commercial 換 (1,2) 深灰（一樓底座、屋頂面）與 (0,1) 綠遮雨棚。哪一格是哪個部位是用面積統計＋換色截圖查出來的（設計文件 S21「開工前提查證結果」）；平頂、沒有 (0,1) 的 Suburban `type-p`、`q`（還有只占 11% 的 `l`）不收進 `MODELS`，不然看不出類型。instance 色一律白色；hover 用 `HOVER_GAIN` 乘倍數（白色用 `offsetHSL` 調亮沒作用）。載入後每個 glb 自己解碼的色票（512×512 ImageBitmap，各約 1 MiB，畫的時候用不到）立刻 `close()` 並放掉——`Texture.dispose()` 不會 close ImageBitmap
- 畫法：同類方塊各一個 InstancedMesh（建築模型——模型還沒載入時是實心樓層——、藍圖樓層、藍圖線框、地基、鷹架立柱），點擊用 instanceId 對回單號；樓層與地基的幾何是單位寬，`addLayer` 的 `w` 依每棟占地水平縮放（raycast 會算進 instance matrix，縮放後照樣點得到）；起重機（施工中）與旗子（驗收中）棟數少，一棟一組；起重機立柱在 `size / 2 - 0.3`（跟著占地內縮，不然 0 點的建築起重機會懸在屋頂外）。四百多棟整城重建很快，不做差異更新；重建時 InstancedMesh 要呼叫自己的 `dispose()`（只 dispose geometry / material 不會釋放 instance buffer）
- 路網（`roadNetwork`、`signalPosts`）：`roads` 是路中心線的一段、兩端都是路口中心；每排上下各一條東西向的路（第一排上方、最後一排下方是外圍），左右外圍各一條南北向的路，同排相鄰街區之間是南北向的路。街區寬都是 3 的倍數，不同排的南北向路要嘛對齊（十字）、要嘛至少錯開一個路寬，不會半重疊；剛好錯開一個路寬很常見（上下兩排的街區差一欄），這時兩個丁字路口貼著，中間那段路太短，不畫虛線、斑馬線，也不放路燈。排尾到城市右緣、矮街區下方的空白是沒有標線的柏油
- 街道家具（`addStreets`）：街區外圈一條人行道緣、每段路的中心虛線、兩端斑馬線、路燈（夜晚加上 canvas 漸層貼圖的光暈，白天 `glow` 為 0 不畫）、丁字與十字路口兩座紅綠燈（一座管東西向、一座管南北向；位置是 layout 的 `signals`：在路口轉角，站在街區上的優先，落在隔壁路口路面上的轉角不能用——兩個丁字路口貼著時，固定放對角會站到路中間，審查抓到過，`layout.test.ts` 用 300 座固定種子的亂數城市驗）；路燈立在靠城市中心那側，同一條街各段同側；路燈桿與紅綠燈桿共用一個 InstancedMesh（`addSignals` 回傳桿子給 `addStreets` 一起畫）。照真實比例做（1 單位約 3.75 公尺），之後第一人稱走進城市用得上。是環境不是單：用 `addDecor` 畫、不進 `layers`（`addLayer` 也是透過 `addDecor` 建 mesh，再記進 `layers`），不能點也不參與篩選；顏色在 `Palette.street`。紅綠燈的燈是一個 InstancedMesh，`loop` 每格呼叫 `updateSignals`，相位變了才重新上色
- 貼圖：`material.dispose()` 不會連貼圖一起放，所以光暈貼圖（`glowMap`）整個場景共用一張、重建時不動，`dispose()` 才釋放；之後加貼圖照這個做，不要在 `clearCity` 逐一處理
- 比例（第一人稱看得出來，使用者回報過「比例太奇怪」）：街區墊高 `PLATE_TOP` 0.05（約 19 公分）、人行道緣再高約 4 公分、路面標線厚 `MARK_H`（約 2 公分）、紅綠燈桿約 3 公尺加 1.1 公尺燈箱；加新東西時用 1 單位 ≈ 3.75 公尺換算，高度尤其不要隨手取 0.1 的倍數
- 效能：街道家具白天多 5 個、夜晚多 6 個 draw call（夜晚多光暈）、不到一千個 instance，有 GPU 時預期無感（沒在實機量過）；swiftshader 下 FPS 從約 24 降到約 18（逐項關掉量過，標線最貴，影子不是主因），只能證明跑得動
- 效能（建築模型，`iini_jira` 402 棟全景，`renderer.info.render`）：瓶頸是三角形數（S19 量過：關掉影子幾乎不變）。影子由**看不見的方塊代投**（一棟一個、`colorWrite: false`、不進 `layers`，模型本身不投影）。S21 整棟模型＋樹約 49 萬三角形、swiftshader 約 4～6 FPS（S19 零件版約 34 萬、6～7；方塊版約 18）；有 GPU 的機器沒量過。模型檔共約 5.4 MB（幾乎都是 glb 的幾何；色票不內嵌，各包共用 `Textures/colormap.png`）
- 模組層級的常數（例如 `LOT_COLOR`）在載入時就會執行，用到的 `const` 函式要宣告在它前面，不然是 TDZ 錯誤
- 配色：類型用 SimCity 分區色（Story 綠、Task 藍、Feature 紫、Bug 琥珀）；招牌是「藍圖樓層」：還沒完成的部分（未 Done 的子任務；沒有子任務且非 To Do、非 Done 的那 1 層）畫成半透明＋藍色線框，疊在實心樓層上
- 白天／夜晚：`DAY`、`NIGHT` 兩組 `Palette`（天空、道路、街區人行道、半球光與主光、藍圖樓層的面與線、街道家具 `street`），建築類型色兩組共用（使用者決定）；夜晚的藍圖樓層往亮藍混、線框更實，看起來在發光。夜晚的道路、人行道要比天空亮好幾階（目前道路 `#3A4558`、人行道 `#4C`～`#7A` 一帶）：Lambert 材質在暗燈光下實際畫出來比色碼暗很多，太接近天空色時整片地面會融進背景（使用者回報過）。人行道、道路、藍圖顏色是建立時決定的，所以換主題要重建；篩選退到背景是往目前的天空色混
- 第一人稱行走：`chooseLanding` 後左鍵點一處（選點時 Esc 或 `cancelChoose` 回俯瞰；`landingPoint`：點到建築用打到的那一點，`landingSpot` 會推到朝鏡頭那面牆外；沒打到建築才用 y = 0 地面——只看地面時射線會穿過建築落到後面一條路外，審查抓到過）→ 鏡頭飛 `FLY_SECONDS` 降到眼高 `EYE_HEIGHT`（站在街區上再加 `PLATE_TOP`，走上下人行道時眼高平滑跟著變）、面向城市中心，落地後才套 `WALK_VIEW` 的霧並 `settle()`（飛行中重建、落點被新建築占住就推出去）；`exitWalk`（按鈕或 `Q`，走進去的飛行還沒結束也能按）先套回 `ORBIT_VIEW` 的霧與遠裁切面再飛回進入前記下的俯瞰位置與 target，落定才切回 `orbit`（霧在高處套行走的會讓整座城淡成天空色）。行走的垂直 fov 用 `walkFov(aspect)`：以水平 90° 換算、夾在 45°～70°（寬畫面固定 70° 時水平到 120°，邊緣像魚眼，使用者回報比例怪），`resize` 時跟著算。轉頭用 `PointerLockControls`（鎖在標籤層），行走中點畫面才鎖；移動鍵用 `e.code`（WASD、方向鍵、Shift 跑），掛在 window，焦點在輸入框或按著 Ctrl / Meta / Alt 時不算，鎖不鎖都能走；`paused`（詳細面板開著，使用者決定）時移動鍵、Q 都不處理也不 `preventDefault`，方向鍵才捲得動面板；視窗失焦時清掉按著的鍵。鎖游標用自己的 `lockPointer()` 接住 `requestPointerLock` 的 promise（Esc 後一秒內再鎖 Chrome 會拒絕，沒接住會變 Uncaught）。`loop` 依序：飛行中只跑飛行、行走跑 `walk(dt)`（`dt` 封頂 0.1）、其他才 `controls.update()`——OrbitControls 的 update 會 `lookAt(target)`，行走或飛行時呼叫會把視線拉走。行走中重建（即時同步、換主題）人留在原地，被新建築占住就推出去；`fitCamera` 只在俯瞰時有效。街區路牌行走時只顯示 `SIGN_RANGE` 內的（CSS2DObject `visible`），而且抬到 `WALK_SIGN_Y`（約 10 公尺；放眼高會壓在地平線上蓋住準心，抬太低遠處的一樣會透視收回地平線），回俯瞰放回 `SIGN_Y`
- 準心：行走時每格從畫面中央 raycast（`raycaster.far = TARGET_RANGE` 30，用完改回 Infinity），打到的第一棟建築當 `hovered`（變亮）；被篩掉變淡的建築會擋住準心、對不到也不穿過去（使用者決定，跟碰撞一致；俯瞰點擊則穿過篩掉的建築，兩者共用 `firstHit(dimmedBlocks)`），`hover` 事件給畫面中央座標；鎖著游標時左鍵 `pick` 對準的那棟並放開游標（面板要用滑鼠），沒鎖時左鍵只鎖游標，關面板後點畫面繼續走才不會又打開
- `PointerLockControls` 先發 `lock` / `unlock` 事件才改 `isLocked`，事件處理裡讀 `isLocked` 會拿到舊值；鎖定狀態要照事件類型給
- playwright：headless 按 Esc 不會解除游標鎖定（要 `document.exitPointerLock()` 模擬）；游標鎖著時 `click` 其他按鈕會被標籤層擋下，要先解鎖。行走狀態可從 `window.__city` 讀（`mode`、`camera`、`walkBoxes`、`walkArea`）
- 驗證鏡頭有沒有動時，先等拖曳的慣性停下（`enableDamping`，swiftshader 下 2.5 秒後還在轉），不然會誤判
- 篩選：InstancedMesh 材質整組共用，不能單棟改透明度，所以不符合的建築把顏色往天空色混（`DIM_MIX`），起重機、旗子直接隱藏；也不能被點或 hover。上色一律從 `Layer.base`（原色）算，不會越混越淡。**有貼圖的建築模型例外**：instance 色是乘在貼圖上的，白色往天空色混只會略暗偏青、白天幾乎看不出篩選（S21 審查抓到），所以 `addLayer` 的 `dimInShader` 給每個 instance 一個 `instanceDim` 屬性，`dimInShader()` 用 `onBeforeCompile` 在 `map_fragment` 之後把 `diffuseColor` 往天空色混 `DIM_MIX`，`paint` 只切換 0／1
- Vite dev server 偶爾漏抓檔案修改（S21 連改兩處時只吃到第一處，瀏覽器丟 `HOVER_GAIN is not defined`，行走還因例外穿牆）：瀏覽器驗證前用 `curl -s localhost:5173/src/city/CityScene.ts | grep <剛改的字>` 確認送出的是新版，不是就 `touch` 該檔再查
- 路牌是 CSS2DObject 的 HTML，樣式寫在 `CityView.vue` 不加 scoped 的區塊；滑鼠事件掛在 CSS2D 標籤層（它蓋在 canvas 上面）
- headless Chromium 要 `--use-angle=swiftshader --enable-unsafe-swiftshader` 才有 WebGL；軟體繪圖量到的 FPS（加街道家具後約 18，數字每秒跳動大、偶爾掉到 12，要取多個樣本比）比有 GPU 的瀏覽器低很多，只能證明跑得動

## 與上層的關係

輸入是 `@/api/issues` 的 `IssueSummary[]`；由 `views/CityView.vue` 使用；`three` 只有這個目錄與 CityView 用到，路由 lazy 載入，不影響其他頁面的 bundle。
