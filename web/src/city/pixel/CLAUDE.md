# web/src/city/pixel/

俯視 2D 像素城市（S125，給會 3D 暈的人；設計見 `docs/designs/2026-11-10-city-pixel-2d.md`，計畫見同目錄 `-plan.md`）。

## 關鍵檔案

- `grid.ts`：純計算（有測試）。1 世界單位 = 素材 1 格 = 16px × 縮放；縮放級距 ¼～4（走路最少 1）；畫面上方是北（−z）；人物格號（側面朝右，朝左時左右翻）、屋頂 3×3 拼圖表（狀態 → 哪一套）、用到的其他格號都在這裡，換素材只改這個檔
- `bake.ts`：把佈局畫進 canvas。地面（路網沒變不重烤）、建築與樹（狀態、負責人顏色、篩選一變就重烤）、路燈光暈
- `PixelView.ts`：自己的 scene 與正交鏡頭；`frame()` 每格跟隨、夜色、畫人；`toWorld()` 螢幕座標換地面座標（2D 的點選、準心、標記都靠它）
- `viewPref.ts`：localStorage `iini.city.view`（有測試）；S213 起值可以是 `2d`／`3d`／`retro`（Retro 2.5D，`CityView` 在 `RETRO` 沒開時退回 3d）
- `world.ts`：城外的像素地面（郊區第 1 段，2026-11-12；有測試）。`worldGround(郊區, 高架, 額外停車場)` 組出要畫的面（聖地腹地照 `SITE_GROUND` 換格〔`GROUND_TILE`，森林、竹林多蓋一層 `GROUND_TINT`〕、聖地平台與機場地面 `PLATFORM_TILE`、聖地／賽道／八卦山停車場柏油）與路（郊區公路與進園道路、賽道 `race` 不畫虛線、高架底下整條高度 0 的 `cross`／`link`、跑道 `runway` 長虛線）；`paintChunk` 畫 `CHUNK` × `CHUNK`（32 單位、512px）一塊：格子用 pattern 鋪、原點是塊的左上角（CHUNK 的整數倍），相鄰兩塊、世界格線都對得上；路分三輪畫（全部先白邊、再柏油、最後虛線），不然路口那條的白邊會畫過另一條的柏油；每塊都從頭畫整條路（裁在塊裡），虛線相位才接得起來。`cover.ts`：2D 底層哪些 3D 不用畫（見下面「效能」）

## 慣例

- 3D 的 `CityScene` 照常模擬，2D 只是換一個 scene 與鏡頭畫；CSS2D 標籤留在 3D scene，用像素鏡頭投影
- `CityScene` 裡 2D 的分支一律看 `this.pixelOn`；新玩法要想清楚 2D 怎麼操作（游標當準心、不鎖游標）
- 所有平面都 `depthTest: false`、靠 `renderOrder` 決定先後，**而且都要 `transparent: true`**：不透明的物件會整批比透明的先畫，renderOrder 管不到（人物曾因此被地面蓋掉）
- 貼圖一律 `NearestFilter`、不做 mipmap；鏡頭位置用 `snap()` 對齊整數像素
- 共用的小工具不要各寫一份：貼圖用 `PixelView` 的 `pixelTexture`、夜色用 `nightTone`＋`tintNight`、擋住自己的半透明用 `SEE_THROUGH`；世界範圍型別用 `world.ts` 的 `Rect`；色碼換 RGB 用 `groundArt.ts` 的 `hex`（`siteRaster.ts` 轉出口同一份）
- 2D 進城（Q）跟 3D 一樣先切 `choose`，點地圖選落腳處（`onUp` 用 `pixelPoint`，點到建築由 `landingSpot` 推開），可拖曳、滾輪找位置，Esc 取消（使用者要求，原本直接站到畫面中央都在市中心）。不要在 Q 的按鍵事件裡直接 `enterWalk`：`onKeyDown` 會把同一下 Q 當成回俯瞰
- 車（第 2 段）：`CityScene.pixelCars()` 收車流（含自己開的、停著的、摩托車）、別人開的、自己與別人的警車，`PixelView.drawCars` 用 1×2 格的直式車圖（`grid.ts` 的 `CAR_SPRITES`／`carSprite`，車頭朝上），車頭方向 `snapHeading` 對齊 16 方向；警車用黃車乘紅藍交替的顏色當警燈、燒毀的乘深灰。坐在車裡的人（自己開、別人開、當乘客）不畫人
- 武器（第 3 段）：`aiming()`、Tab 在 2D 不用鎖游標；`aimRay()` 在 2D 從胸口往游標打（`aim.ts` 的 `aimPoint`：游標指著直升機、飛機就瞄它，不然水平），手榴彈用 `lob` 落在游標、蓄力只決定最遠；2D 沒有狙擊鏡（右鍵不理）；游標在走路時是 crosshair，畫面中央的準心不畫
- 特效：彈道、手榴彈、火箭、爆炸、煙、碎屑還是 3D 物件，`CityScene.renderFx` 每格標上 `FX_LAYER`，用像素鏡頭疊畫一層（畫的時候拿掉霧與天空，不然整片變天空色；燈也要標，不然 Lambert 材質全黑）
- 城外（第 4 段）：`CityScene.renderPixel` 分五層畫：① 整個 3D 世界從正上方畫一次當底（2026-11-12 起城外的地面換成像素，見「城外像素地面」；建築、山、樹仍是 3D 模型的俯視）② 像素城市（`pixel.scene`）③ `HIGH_LAYER`：高架、環狀線（`addHigh` 建立時只標整塊離地 `HIGH_MIN_Y` 以上的 mesh——同一組裡有整片郊區草地，整組標會把郊區、神社、機場全蓋掉）與天上的飛機、直升機（每格標）④ 像素的車與人（`pixel.actors`）⑤ 特效。①③⑤ 都要拿掉霧與天空；③⑤ 的燈也要標同一層，不然整片黑。像素城市只烤到城市範圍外 1 單位
- **效能：2D 的底層 3D**（2026-11-12 量過，swiftshader、858 張單：原本 2D 跟 3D 一樣重，每格 1417 個 draw call，其中約 900 個是陰影圖——太陽陰影範圍 ±130 是整個世界，每格整個世界重畫一次，主鏡頭只畫 129 個）。`renderPixel` 現在三層（範圍一律用 `PixelView.groundArea`＝地面實際烤好的範圍；還沒烤好〔素材圖載入中、失敗〕就照舊整個畫，不然整片黑；整段包 `try/finally` 還原藏起來的物件與陰影設定）：① 畫面整個落在像素地面裡、而且這格不用重算陰影（`cover.ts` 的 `fillsView`，地面四角投影到 NDC）就整個不畫底層、只 `clear`（陰影到期那格照畫，不然高架上的影子停在進 2D 前那張）；② 看得到城外時，city 群組裡外框整個落在像素地面範圍的葉節點（`coveredBy`＋`CityScene.coveredMeshes()`，清單在 `clearCity` 清掉、下次 2D 重算，列車會動不算）畫底層時藏起來；③ 陰影圖 `shadowMap.autoUpdate` 在 2D 整段關掉，只在底層那次每 `PIXEL_SHADOW_EVERY` 500 毫秒 `needsUpdate` 一次（陰影範圍固定不跟人動、2D 會動的人車都是像素圖）。改完城中心每格 draw call 1366 → 379、三角形 115 萬 → 16 萬。剩下的：城市 3D 地面底板（約 ±48 × ±61.5）比像素地面大一圈，不算「整個被蓋住」，看得到城外時還是當一整片受光平面畫在像素地面底下（軟體繪圖下約 5 ms，有顯示卡的話很便宜）；每格約 7 ms 是模擬（車流、居民、警察），換畫法省不掉。量測做法：包住 `loop`、`renderer.render`（後面 `gl.finish()` 才量得到軟體繪圖的時間）、`labels.render`，`renderer.info.autoReset = false` 每格自己 reset；這座城比走路縮放的畫面窄，城中心兩側也看得到城外
- **城外像素地面（郊區第 1 段，2026-11-12）**：`PixelView.world` 是另一個 scene，`setWorld(描述)` 換描述就丟掉烤好的塊；`frame()` 每格照鏡頭範圍（地面 y = 0 不受斜俯視影響，外加半塊）要塊，每格最多烤 `WORLD_BAKE_PER_FRAME` 3 塊、畫面中間先烤，只有草地的塊共用一張（`chunkHasContent`），超過 `WORLD_KEEP` 塊丟最久沒用的；夜色照城市地面一樣調。`CityScene.syncPixelWorld` 在郊區換了一份（`pixelWorldOf`）才重組描述——`setLayout` 要在 `placeSuburbs` 之後呼叫（開頭的 `rebakePixel` 看到的還是上一份郊區，審查抓到：存了 2D 偏好的人進城看不到城外地面），切回 3D 時 `setWorld(null)` 放掉烤好的塊；城市整片 3D 地面（比城市寬深各多 `CITY_GROUND_PAD`、路面色）像素也鋪柏油（`worldGround` 的 `base`）；只有草地的塊不佔每格的烤塊名額。`renderPixel` 有城外地面時（`hasWorld`）的順序：城外像素地面（背景草地色、清掉）→ 底層 3D（清深度、不清顏色，多藏 `flatGround()`：city、郊區群組裡外框高低差 `FLAT_H` 內、頂端 `FLAT_TOP` 以下的貼地平面——草地、公路、標線、停機坪、城市整片地面；山、平台、建築、樹有高度照畫）→ 城市像素地面（照舊蓋住城裡）→ 其餘同前。所以聖地建築、航廈、山、3D 樹、纜車照樣疊在像素地面上（第 2、3 段才換）。已知：媽祖廟水池這類貼地的水面也被當成平面藏掉，2D 看起來是草地；八卦山的山路畫在平的像素地面上、被 3D 山體蓋住
- **2D 不影響 3D**（使用者要求確認，2026-11-12 驗過）：`renderPixel` 暫時改的東西（藏起的物件、陰影更新、背景、霧、天空、天氣、燈與飛機多開的 HIGH／AIR 圖層）全部在 `finally` 放回；playwright 比對切 2D 前後 3D 場景 2828 個物件的顯示、投影、圖層與渲染設定，跟不切 2D 的對照組一樣（只剩隨天氣變的雨絲）。新增 2D 用的暫時改動也要在 `finally` 放回，不然切回 3D 會留下痕跡
- 3D 走路時 `onMove` 不能讀 `getBoundingClientRect`（游標鎖著時事件很密，每下都逼排版會卡頓，使用者回報滑鼠亂跳）；只在 2D 或俯瞰時讀
- 人物也畫城市居民（編號 +1e6）與下了車的警察（+2e6，固定 `COP_CHAR`），倒地的不畫；別人的警察還沒畫
- 用 swiftshader 測兩個視窗時，先把 A 切成 2D 再開 B：兩個 3D 一起跑，載入畫面會卡住不消失

## 斜俯視、高架底下、瞄準（S125 使用者回饋後）

- 斜俯視（使用者選 3/4 視角表現高度）：`grid.ts` 的 `OBLIQUE`（高 1 單位往北畫 0.6），在 `PixelView.frame` 把鏡頭的投影乘上 V·S·V⁻¹（S：z −= OBLIQUE × y），地面（y = 0）不變形、照樣銳利；3D 世界、飛機、CSS2D 標籤都自動跟著位移。`toWorld` 只算地面，所以點選建築要用 `buildingAt`（占地往北多一段牆面＋屋頂也算）
- 建築改成每棟一張圖（`bake.ts` 的 `bakeBuildings`：屋頂＋南面牆，牆高照 `buildingHeight`＝全部樓層 × FLOOR_HEIGHT，蓋好的樓層畫窗、沒蓋的是藍圖），排進一張圖集；跟人、車都在 `pixel.actors`，用 `sortOrder(前緣 z)` 排先後（北邊先畫、南邊蓋上去）。人、車的 `y` 是腳下高度，站在高架上、跳起來會往北畫
- 畫的順序（`CityScene.renderPixel`）：3D 世界 → 像素地面 → 高架、環狀線（`HIGH_LAYER`）→ 建築與人車 → 天上的直升機、飛機（`AIR_LAYER`，飛過大樓要蓋住大樓）→ 特效；天上的另外在地面畫影子（`airShadows`，別人的還沒有）
- 高架底下的人、車照畫但壓暗（`underDeck`，使用者選的；環狀線底下還沒算）
- 瞄準吸附（使用者回報瞄在人上卻打不到：人的圖畫在腳的北邊一格）：`aim.ts` 的 `targetAt` 看游標落在哪個目標畫出來的圖上（照斜俯視往北挪），打他的實際位置；`CityScene.aimTargets` 收人、車、天上的（`AimTarget.key` 是鎖定用的編號，2D 鎖定用 `lockNear`：游標附近最近的、鎖著的放寬一點才放，見 `city/lockOn.ts`）
- 高度壓縮：2D 的高度一律走 `grid.ts` 的 `drawnHeight`（約 4 層以內照比例，超過開根號）——建築的牆、人車的 `y`、`shown()`、飛機（`renderPixel` 畫 AIR 層時暫時把 `position.y` 換成壓縮後的）都用它，不然停在 50 層屋頂的直升機會飄在離屋頂很遠的地方。往東斜、地上長影子試過，使用者覺得更怪（房子歪、影子像污漬），已拿掉；飛機影子只在離腳下（`heliFloor`，含屋頂）夠高時畫。飛機在 2D 只畫一次：底層 3D 先藏起來（不然真實高度、壓縮高度各一架），也不投 3D 太陽陰影（不然跟圓影子變兩個影子，使用者回報）
- 遮擋（使用者回報人被房子擋住）：`PixelView.covering` 找出圖蓋住某人、而且比他更南的建築。擋住自己（鏡頭跟的那個）的建築變半透明（`SEE_THROUGH`）；其他被擋的人、車在建築上面多畫一層半透明的同一張圖（`ghost`，剪影）
- 底層 3D 世界畫的時候要藏起已經畫成像素的人、車（`CityScene.pixelDoubles`：車流、自己與別人的角色和車、手上的槍、居民、警察、警車），不然城外沒有像素地面蓋住，2D、3D 疊在一起（使用者回報）。新增會在 2D 畫成像素的東西，3D 那份也要加進這份清單
- 高度壓縮只壓「高出地形」的部分（`grid.ts` 的 `pixelY`、`CityScene.pixelHeight`）：底層 3D 的山、郊區平台照真實高度斜過去，人車的地形高度也要照實，不然八卦山上的車畫在路下方的草地（使用者回報）；屋頂、飛機高出地形的那段才壓縮。傳進 `PixelView`、`shown`、`AimTarget.ground` 的 y 都已經是畫的高度

## 機場像素化（2026-11-12）

- `airportPixel.ts`（純計算的部分有測試 `airportPixel.test.ts`）：航廈兩半、空橋、下車處雨遮、招牌、行李拖車、塔台、風向袋改成 canvas 逐像素畫的斜俯視圖，沒有外部圖片、不用 3D 方塊。每個物件（`airportPieces` → `Piece`）是幾個世界座標的「方塊」（`Cube`：外框＋畫的高度），照 `airport.ts` 的局部 u／v 換世界（`localBox`），畫的時候只畫看得到的頂面與南面（`paintPiece`；玻璃帷幕的直條窗框與腰帶、天窗格線、屋頂紋路、空橋窗帶、塔頂玻璃、外框描邊）——所以機場在哪一邊（`airport.side`）都照實際朝向重畫，不是同一張圖旋轉；`southFace` 是鏡頭看到的那面牆是下車處（n）、停機坪（s）還是兩頭（e、w），招牌的字只在面向南（n）時畫。畫的順序就是方塊的順序：比本體大一圈的底座、走道用 `lip` 只留南邊突出那段、畫在本體後面，不然會蓋到本體的牆。高度照 `drawnHeight`；塔台例外：總高照壓縮，玻璃塔頂固定畫 1.3 高（照比例壓縮後只剩幾個像素、被屋頂蓋住，看不出是塔台）
- 圖放在 `pixel.actors`，`renderOrder` 照物件南緣（`sortOrder(front)`），跟人車一起排前後；擋住自己（鏡頭跟的那個）的變半透明，其他人在 `PixelView.placeGhost` 照 `airport.covers` 畫剪影（`pieceCovers`：圖蓋到那點、而且物件比他更南）；夜晚另一張亮燈圖（玻璃、天窗、空橋窗、塔頂紅燈、招牌字）照夜色調不透明度
- 地面標線（`paintGround`）是另一張貼地圖，放在 `pixel.world`（城外像素地面 −1 上面 `GROUND_ORDER` −0.5、底層 3D 下面）：滑行道中線與外側邊線、三條聯絡道的中線與等待線（兩實兩虛）、四個停機位（`STAND_VS`：可以開的那台在 v = 0，另外三格是 S126 戰鬥機）的引導線、停止線、編號牌（字的上方朝航廈，給滑進來的人讀）、紅白機具限制線、下車處斑馬線、跑道頭斑馬紋與橫線、跑道編號（`runwayNumbers`：照降落方位角，例如東邊的機場是 18／36；字給降落的人讀，所以北頭的編號從北向畫面看是倒的）、著陸區白塊、跑道頭綠燈、跑道邊燈（夜晚另一張疊加的光暈圖）；跑道兩頭 13 單位內 `world.ts` 畫的中線長虛線先用柏油格蓋掉（`AirportPixel` 自己載 `SHEET_URL` 取柏油格，圖的原點在世界整數座標上才對得齊）；環狀線機場站的樓梯口挖掉。`glyphCells` 是 3×5 數字字型換成局部小方塊，`up`／`right` 決定字朝哪邊
- 接線：`CityScene.addAirport`／`decorateAirport` 把航廈與塔台本體、塔頂、裝飾那組 InstancedMesh（窗框、空橋、拖車、黃線、塔台橫帶…）、燈那組（跑道邊燈、塔台紅燈）、風向袋、招牌標 `markAirport`（都是 city 的直接子物件），`pixelDoubles` 在 `pixel.airport.ready` 時用 `airportMeshes(this.city)` 藏起來；跑道標線、停機坪地面是貼地平面，照舊由 `flatGround` 藏。`loop` 每格 `pixel.airport.sync(highway.airport, rail.opening)`（機場換了才重畫）與 `frame(夜色, follow)`。位置、碰撞、上下飛機、機場站都沒動
- 瀏覽器只驗過東邊的機場（測試城市只有這一邊）；n／s／w 靠 `airportPixel.test.ts` 驗方塊位置、空橋與雨遮在哪側、南面牆是哪一面、跑道編號。已知：飛機（會動、AIR 層）、機場站地面入口（環狀線的車站群組）仍是 3D；底層藏掉停機坪平面後，航廈下面的地下車站與隧道從走道、半透明的航廈看得到（不是這次加的）

## 郊外地面第 2 輪（2026-11-12）

- `groundArt.ts`（純計算，有測試）：Kenney 圖集沒有合適的格子，沙地、水面、各聖地地磚用程式一個像素一個像素算（`artPixel`，`hash` 做固定雜點），`artCanvas` 畫成可重複的小圖（`ART_SIZE`：沙地 64px、其他 32px，都是格線整數倍）。地磚 `Paving`：媽祖廟紅磚、山寺石板、教堂淺色方石、金字塔砂岩（神社沿用原本的 `surface: 'stone'`）。沙地是斷斷續續的彎曲橫向沙丘紋加顆粒，測試擋「整欄同色、各欄同一圖案」的直條紋
- `world.ts`：`WorldFill` 多 `art`（有就用程式圖樣，`tile` 只當種類記號）與 `rim`（外緣描邊：池岸、平台邊）；金字塔腹地 `art: 'sand'`、平地平台 `pave-<聖地>`、媽祖廟拱橋兩側水池 `pondPolys`（照 `MazuRoadDecor`，跟 `campusDecor.ts` 的 `drawMazu` 同一套範圍）`art: 'water'`。山寺平台與停車場在山頂（`z.y > 0`）不畫在平地上。`paintChunk` 改成呼叫 `paintGround(g, 圖, 圖集, 描述, 範圍, 要不要先鋪草地)`，範圍左上角要對齊 4（最大的圖樣 4 單位一張），塊與山的圖都用它
- `terrainPixel.ts`：① 3D 那份不畫的標記 `markPixelGround(物件, 'plaza' | 'hill')`／`pixelGroundMeshes(根, 山好了沒)`：平地聖地的 3D 平台方塊（厚 0.1，過不了 `flatGround` 的 `FLAT_H`，原本在 2D 是一整塊素灰色）標 `plaza`；山寺的山、山上的路（`paintSubRoad` 新加的子物件）、山頂平台、停車場與格線標 `hill`。② 山寺那座山 `PixelHill`：照 `hillY` 一個像素一個像素畫（`paintHillTerrain`：每 `HILL_STEP` 0.5 一層 `hillBand`、坡向三階明暗 `hillLight`〔光從西北〕、跨層的像素壓暗成等高線、`HILL_MIN` 以下透明露出像素草地），再用 `paintGround` 疊山路、山寺石板平台、停車場（`hillGround`）與護欄短柱，貼在跟 3D 山同一套格線（`hillGrid`、`hillY`）的網格上（uv 照世界 x、z；`MeshBasicMaterial` + `alphaTest`，不受光、不收影子）。網格有真實高度，斜俯視自動往北畫，人車照 `pixelHeight` 畫的位置就落在畫出來的山路上（實際走上山路、站上山頂驗過）。圖集自己載（`SHEET_URL`），載好前 `mesh()` 回 null、`hill` 標記的 3D 照畫。郊區換一份才重烤
- 接線（`CityScene.renderPixel`，只在有城外像素地面的底層那次）：PixelHill 的網格 `scene.add` 進去畫完就拿掉（`added`，`finally` 也再拿一次）；`hide` 多 `pixelGroundMeshes(suburbGroup, 山好了沒)`；陰影到期那格把 `suburbGroup` 裡 `castShadow` 的物件（`shadowCasters`）暫時關掉（放進原本的 `casters`，`finally` 改回 true），郊外的建築、模型不再在 2D 投長斜影。切回 3D 比對過：場景物件數、顯示、投影、圖層、`shadowMap.autoUpdate` 跟切 2D 前一樣
- 慣例：新的貼地 3D 東西在 2D 換成像素時，3D 那份標 `markPixelGround`（不要調 `FLAT_H`／`FLAT_TOP`，會把別的東西一起藏掉）；有高度的地形要畫成像素時照 PixelHill 做「像素貼圖貼在真實高度的網格上」，不要畫在 y = 0 的平面（斜俯視會跟人車對不上）
- 路寬收窄（使用者回報山寺山路「路斷了」）：髮夾彎 `HAIRPIN_W` 2.8 比直路 2.2 寬，各畫各的寬度交接處錯開一階。`world.ts` 的 `taperStrips` 找頭尾接到比較窄的路的那頭記 `ends`，`paintGround` 對有 `ends` 的路一小段一小段（0.25）照 `stripWidthAt` 的寬度畫（`TAPER` 1.6 內 smoothstep 收到窄路寬、圓頭接起來），`worldGround`、`hillGround` 都過它
- 還沒做：八卦山（`leisureModel`）仍是 3D 山體＋3D 山路；山的東側緩坡明暗分界有一條彎曲的線（坡向跨過量化門檻），看起來像地形起伏，沒有再修
## 四座聖地像素建築（2026-11-12）

- 媽祖廟、山寺、教堂、金字塔照神社的做法換成獨立的像素物件（神社 `ShrinePixel` 不動）；素材是**程式逐像素畫的**（使用者選），不用外部圖片：`siteRaster.ts`（純計算，有測試）用面描述建築（`Shape`：方塊、台體、兩面坡、廡殿、貼面），照固定北向斜俯視（畫面 Y = z − `OBLIQUE` × y）逐像素 z-buffer 畫成一張圖，加西北上方的打光、花紋（瓦、磚、石板、格子窗、彩色玻璃、象形文字，吃建築座標）、外框與前後交界描邊。四個朝向（`dirOf(rotY)`）是把建築座標先轉成世界方向再投影，各自看到朝南那面（朝東時看到的是建築西側），不是把正面圖轉過去；東西向的牆剛好跟視線平行、看不到
- `siteModels.ts`：四座的描述，尺寸、牆、家具全部照 `mazu.ts`／`sansa.ts`／`church.ts`／`pyramid.ts` 的資料；一座拆成建築（排序照南緣 `sortOrder`）、室內剖面（地板、0.4 高的矮牆、神桌神像、長椅、獻燭台、墓室）、地面（石板、拜墊、台階，`renderOrder` 5 永遠在人下面）、獨立道具（盤龍柱、石獅、天公爐、金爐、光明燈架、方尖碑，各自排序）。shortcut：3D 的屋簷比牆往前伸 1 以上，斜俯視時整面正面牆被屋簷蓋住，像素版把屋簷收到牆前 0.2～0.35（只是畫面，碰撞照舊）；金字塔畫成階梯狀（使用者要砂岩階梯，3D 是平滑斜面）
- `SitePixel.ts`（`PixelView.sites`）：`sync(郊區的 plazas)` 郊區換了才重畫（圖依「種類:朝向:部位」快取，四座四向全部畫完約 0.2 秒，同步畫好就 ready），擺在 `siteCenter` 加圖的偏移、高度 `site.y`（山寺在山上，跟著斜俯視一起往北挪）；`frame`：人走進 `inside`（建築座標）就藏建築、換剖面；擋住自己的建築或道具變半透明（`SEE_THROUGH`），別人被擋由 `covers(p, z)`（`opaqueAt` 看圖上那一點有沒有畫）讓 `PixelView.placeGhost` 畫剪影；光明燈（只有燈架正面朝南才畫）、獻燭台的燭火、祭壇與火把的火、金爐煙囪冒火、天公爐的香是另外疊的小亮點（`CityScene` 傳 `lampsLit`、`candlesLit`、`mazu.fire.visible`、`incense.length`）
- 3D 那份：`placeSuburbs` 用 `markSite(site, kind)` 標聖地群組（含拜墊、香），`pixelDoubles` 照 `sites.ready(kind)` 藏；按 E 參拜、走到點位、碰撞都還是 3D 那套，2D 照常可用
- 聖地 NPC：`npcSprite.ts` 同巫女只換色票（廟公、神父、祭司用第 0 個人物換頭髮衣褲，僧人用光頭的第 4 個），`PixelChar.npc`、`PixelView` 每座一張換過色的人物圖
- 微斜（使用者選，同神社那批圖看得到正面）：朝東、朝西時正門那面跟北向鏡頭平行、照實投影畫不出來，`siteRaster.ts` 的 `skewOf(dir)` 讓高的東西再往正門反方向挪 `SKEW` × 高度（鏡頭方向 (K, 1, OBLIQUE)），正門那面露出來；朝南不用。道具也一起斜（同一座同一個鏡頭）。山上的山寺判斷擋住自己時，`frame` 收的 `player.y` 是畫的高度（`pixelHeight`），照斜俯視挪過才跟 `covered` 比
- 已知：朝北（這張地圖的山寺、教堂）時正門在建築北側，站在門口一定被建築的圖蓋住，只能靠半透明（神社朝北也看不到正門）；進園道路的裝飾（媽祖廟牌樓與燈籠、教堂噴泉、金字塔沙丘）還是 3D
- 高速公路兩線道（2026-11-12）：`highwayPixel.ts` 的 `roadTexture` 橋面（`deck`）每個方向正中間一段虛線，寬度 ≥ 2 × `LANE` 的帶狀路面（`lane`，橫貫線）中間一段虛線；匝道照舊沒有

- S132：`worldGround` 有沙灘時鋪沙灘帶（`GROUND_TILE.sand`、`art: 'sand'`）與海（`art: 'water'`，海岸線往外 120）；`GROUND_TILE` 多了 `sand`。

- S138 海面日落：`seaPixel.ts`（`seaGlow` 純函式，`seaPixel.test.ts`）照 3D 同一個太陽（`atmosphereAt().bodies.sun`）算海面色調：黃昏、黎明（含剛落下的餘暉）疊暖橘、夜裡疊深藍、太陽在海那邊時一條往太陽的像素閃光帶（兩張圖每 0.45 秒換、疊加混色；日出在陸地那邊不畫）。`SeaPixel`（`PixelView.sea`，放在 `world`，`renderOrder` −0.9：城外地面上、機場標線下）：`sync(郊區)` 照 `world.ts` 的 `coastOf`（沙灘與海的多邊形，`worldGround` 也用它）建海那塊，`frame(太陽, 夜色, 畫面中心, timeMix, 秒)` 由 `CityScene` 每格在機場之後呼叫；閃光帶從畫面中心對到的海岸往太陽方向伸。俯瞰（`timeMix` 0）不畫

- S140：`portPixel.ts` 的 `portScenery(port)` 畫軍港（圍籬、打開的大門、哨塔、貨櫃、舷梯）與整艘軍艦（照 `port.ts` 的 `SHIP` 切片疊方塊），`PixelView.syncScenery` 併進 `scenery`（key `port`，3D 那份標 `markScenery(…, 'port')`）

- S138 海岸整合：`pixelGroundMeshes` 在像素城外地面可用時也隱藏 3D `userData.beach` 網格（沙灘斜坡、海床、海面），保留岸上道具。`coastOf` 海域涵蓋 `BOAT_RANGE` 加 200 單位鏡頭餘量，避免外海出現草地。

- S147：軍艦會開，`portScenery` 不再畫像素軍艦，3D 軍艦不標 'port'、2D 照 3D 畫（像素舷梯照舊畫在碼頭，開走後還在）。

- S156（游泳與海邊）：`seaSprites.ts` 的 `SeaSprites` 讀 `public/sprites/sea/<kind>.png`（`tools/bake-sea-sprites.cjs` 烤的 16 方向圖，`SEA_SPRITE_SPANS` 定每種幾格寬，觸手、直升機有多格動畫），由 `city/seaLife.ts` 建來畫 2D 的海怪、海軍、直升機，圖還沒載完不畫；`moverPixel.ts` 的郵輪、快艇載好烤圖就改用它（look key 加 `baked:`），沒載好照舊用方塊拼；`swimArt.ts` 的 `swimStrokeCanvas()` 畫 4 方向 × 4 格划水動作（頭用角色自己的），`PixelView` 游泳時疊上去

- 建置修正（2026-11-20）：`PixelCar` 補上選填的 `rider`／`passenger`（駕駛、後座的角色名稱）。`CityScene.pixelCars` 從 S175–S177 起就在傳，型別沒跟上，`npm run build` 的 vue-tsc 會失敗、部署 build 中止；`PixelView` 目前還沒用到這兩個欄位，2D 車上還不會畫出人
