# web/src/city/pixel/

俯視 2D 像素城市（S125，給會 3D 暈的人；設計見 `docs/designs/2026-11-10-city-pixel-2d.md`，計畫見同目錄 `-plan.md`）。

## 關鍵檔案

- `grid.ts`：純計算（有測試）。1 世界單位 = 素材 1 格 = 16px × 縮放；縮放級距 ¼～4（走路最少 1）；畫面上方是北（−z）；人物格號（側面朝右，朝左時左右翻）、屋頂 3×3 拼圖表（狀態 → 哪一套）、用到的其他格號都在這裡，換素材只改這個檔
- `bake.ts`：把佈局畫進 canvas。地面（路網沒變不重烤）、建築與樹（狀態、負責人顏色、篩選一變就重烤）、路燈光暈
- `PixelView.ts`：自己的 scene 與正交鏡頭；`frame()` 每格跟隨、夜色、畫人；`toWorld()` 螢幕座標換地面座標（2D 的點選、準心、標記都靠它）
- `viewPref.ts`：localStorage `iini.city.view`（有測試）

## 慣例

- 3D 的 `CityScene` 照常模擬，2D 只是換一個 scene 與鏡頭畫；CSS2D 標籤留在 3D scene，用像素鏡頭投影
- `CityScene` 裡 2D 的分支一律看 `this.pixelOn`；新玩法要想清楚 2D 怎麼操作（游標當準心、不鎖游標）
- 所有平面都 `depthTest: false`、靠 `renderOrder` 決定先後，**而且都要 `transparent: true`**：不透明的物件會整批比透明的先畫，renderOrder 管不到（人物曾因此被地面蓋掉）
- 貼圖一律 `NearestFilter`、不做 mipmap；鏡頭位置用 `snap()` 對齊整數像素
- 2D 進城（Q）跟 3D 一樣先切 `choose`，點地圖選落腳處（`onUp` 用 `pixelPoint`，點到建築由 `landingSpot` 推開），可拖曳、滾輪找位置，Esc 取消（使用者要求，原本直接站到畫面中央都在市中心）。不要在 Q 的按鍵事件裡直接 `enterWalk`：`onKeyDown` 會把同一下 Q 當成回俯瞰
- 車（第 2 段）：`CityScene.pixelCars()` 收車流（含自己開的、停著的、摩托車）、別人開的、自己與別人的警車，`PixelView.drawCars` 用 1×2 格的直式車圖（`grid.ts` 的 `CAR_SPRITES`／`carSprite`，車頭朝上），車頭方向 `snapHeading` 對齊 16 方向；警車用黃車乘紅藍交替的顏色當警燈、燒毀的乘深灰。坐在車裡的人（自己開、別人開、當乘客）不畫人
- 武器（第 3 段）：`aiming()`、Tab 在 2D 不用鎖游標；`aimRay()` 在 2D 從胸口往游標打（`aim.ts` 的 `aimPoint`：游標指著直升機、飛機就瞄它，不然水平），手榴彈用 `lob` 落在游標、蓄力只決定最遠；2D 沒有狙擊鏡（右鍵不理）；游標在走路時是 crosshair，畫面中央的準心不畫
- 特效：彈道、手榴彈、火箭、爆炸、煙、碎屑還是 3D 物件，`CityScene.renderFx` 每格標上 `FX_LAYER`，用像素鏡頭疊畫一層（畫的時候拿掉霧與天空，不然整片變天空色；燈也要標，不然 Lambert 材質全黑）
- 城外（第 4 段）：`CityScene.renderPixel` 分五層畫：① 整個 3D 世界從正上方畫一次當底（城外的郊區、機場、賽道直接是 3D 模型的俯視，不是像素圖）② 像素城市（`pixel.scene`）③ `HIGH_LAYER`：高架、環狀線（`addHigh` 建立時只標整塊離地 `HIGH_MIN_Y` 以上的 mesh——同一組裡有整片郊區草地，整組標會把郊區、神社、機場全蓋掉）與天上的飛機、直升機（每格標）④ 像素的車與人（`pixel.actors`）⑤ 特效。①③⑤ 都要拿掉霧與天空；③⑤ 的燈也要標同一層，不然整片黑。像素城市只烤到城市範圍外 1 單位
- 3D 走路時 `onMove` 不能讀 `getBoundingClientRect`（游標鎖著時事件很密，每下都逼排版會卡頓，使用者回報滑鼠亂跳）；只在 2D 或俯瞰時讀
- 人物也畫城市居民（編號 +1e6）與下了車的警察（+2e6，固定 `COP_CHAR`），倒地的不畫；別人的警察還沒畫
- 用 swiftshader 測兩個視窗時，先把 A 切成 2D 再開 B：兩個 3D 一起跑，載入畫面會卡住不消失

## 斜俯視、高架底下、瞄準（S125 使用者回饋後）

- 斜俯視（使用者選 3/4 視角表現高度）：`grid.ts` 的 `OBLIQUE`（高 1 單位往北畫 0.6），在 `PixelView.frame` 把鏡頭的投影乘上 V·S·V⁻¹（S：z −= OBLIQUE × y），地面（y = 0）不變形、照樣銳利；3D 世界、飛機、CSS2D 標籤都自動跟著位移。`toWorld` 只算地面，所以點選建築要用 `buildingAt`（占地往北多一段牆面＋屋頂也算）
- 建築改成每棟一張圖（`bake.ts` 的 `bakeBuildings`：屋頂＋南面牆，牆高照 `buildingHeight`＝全部樓層 × FLOOR_HEIGHT，蓋好的樓層畫窗、沒蓋的是藍圖），排進一張圖集；跟人、車都在 `pixel.actors`，用 `sortOrder(前緣 z)` 排先後（北邊先畫、南邊蓋上去）。人、車的 `y` 是腳下高度，站在高架上、跳起來會往北畫
- 畫的順序（`CityScene.renderPixel`）：3D 世界 → 像素地面 → 高架、環狀線（`HIGH_LAYER`）→ 建築與人車 → 天上的直升機、飛機（`AIR_LAYER`，飛過大樓要蓋住大樓）→ 特效；天上的另外在地面畫影子（`airShadows`，別人的還沒有）
- 高架底下的人、車照畫但壓暗（`underDeck`，使用者選的；環狀線底下還沒算）
- 瞄準吸附（使用者回報瞄在人上卻打不到：人的圖畫在腳的北邊一格）：`aim.ts` 的 `targetAt` 看游標落在哪個目標畫出來的圖上（照斜俯視往北挪），打他的實際位置；`CityScene.aimTargets` 收人、車、天上的
- 高度壓縮：2D 的高度一律走 `grid.ts` 的 `drawnHeight`（約 4 層以內照比例，超過開根號）——建築的牆、人車的 `y`、`shown()`、飛機（`renderPixel` 畫 AIR 層時暫時把 `position.y` 換成壓縮後的）都用它，不然停在 50 層屋頂的直升機會飄在離屋頂很遠的地方。往東斜、地上長影子試過，使用者覺得更怪（房子歪、影子像污漬），已拿掉；飛機影子只在離腳下（`heliFloor`，含屋頂）夠高時畫。飛機在 2D 只畫一次：底層 3D 先藏起來（不然真實高度、壓縮高度各一架），也不投 3D 太陽陰影（不然跟圓影子變兩個影子，使用者回報）
- 遮擋（使用者回報人被房子擋住）：`PixelView.covering` 找出圖蓋住某人、而且比他更南的建築。擋住自己（鏡頭跟的那個）的建築變半透明（`SEE_THROUGH`）；其他被擋的人、車在建築上面多畫一層半透明的同一張圖（`ghost`，剪影）
- 底層 3D 世界畫的時候要藏起已經畫成像素的人、車（`CityScene.pixelDoubles`：車流、自己與別人的角色和車、手上的槍、居民、警察、警車），不然城外沒有像素地面蓋住，2D、3D 疊在一起（使用者回報）。新增會在 2D 畫成像素的東西，3D 那份也要加進這份清單
- 高度壓縮只壓「高出地形」的部分（`grid.ts` 的 `pixelY`、`CityScene.pixelHeight`）：底層 3D 的山、郊區平台照真實高度斜過去，人車的地形高度也要照實，不然八卦山上的車畫在路下方的草地（使用者回報）；屋頂、飛機高出地形的那段才壓縮。傳進 `PixelView`、`shown`、`AimTarget.ground` 的 y 都已經是畫的高度
