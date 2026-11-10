# 城市休閒景點與八卦山

使用者要求：可泡的溫泉、可匿名留言的八卦山（原本另有可躺的海灘，S122 決定拿掉）；留言不可提及人名。八卦數量增加吃瓜群眾與漂浮鬼魂。上山道路以秋名山為靈感，山腳提供 AE86 與 Honda NSR250R SP 原型車。

後續修正：景點不放名牌、不放瞬移快捷按鈕。溫泉放神社後方，竹林圍繞、入口留缺口。八卦山不能是方形斜坡平台，需有自然山腳、山峰與稜線。

## 實作

- `leisure.ts`：景點位置、自然山體高度、六段直道與五個髮夾彎、留言數量對應 NPC 數量。高度查詢與渲染共用，路邊切坡銜接固定道路高度。
- `leisureModel.ts`：Three.js 場景、蒸氣、竹林、溫泉池；溫泉大姐（`springHost.ts`）與吃瓜群眾、鬼魂（`gossipCrowd.ts`）在居民模板載好後由 `attachPeople` 放上去，`dropPeople` 自己釋放（骨架與居民模板共用，不能交給郊區群組一併釋放）。
- `mountainVehicles.ts`：原創低多邊形 AE86 白黑掀背與 NSR250R SP 全整流罩原型。車輛編號接在原機車後面，保留舊編號；NSR 共用機車騎乘、傾車、後座與碰撞。
- 山腳兩個停車點由車流主機管理與同步，空位且附近沒人時沿用既有補車機制。
- 工具列不加景點按鈕。山頂按 E 開留言面板。
- 溫泉（S122 改，使用者：「溫泉內可用的視角及走動應該要照舊，不要自己又一套規則」）：池子是走得進去的區域，在水裡照常 WASD、Shift、跳、V 切第一／第三人稱、滑鼠轉頭（全部是 `walk()`），沒有自訂環繞鏡頭、沒有按 E 入池／起身。高度在 `leisure.ts` 的 `SPRING`：水面 0.54 跟畫的水面同高、池底 0.38（角色高 0.47、Q 版頭佔一半，只露頭肩）；入口方向留寬 1.9 的通道，木棧板緩坡從步道爬上池緣 0.5、再沿池內斜坡走進水裡（`springFloor`），其他方向的池緣與石頭由 `keep` 照 `springBlocked` 擋（沿軸滑）。第三人稱鏡頭在池上不低於水面。同步的 `rest: 'soak'` 由「腳在水裡」（`inSpringWater`）自動送，別人照它把角色畫在池底。告示牌掃描轉場（`soakFromBoard`）只把人放進池裡（挑離別人與大姐最遠的點、面向池心），之後照常操作；多人在池裡照 `stopAtPeople` 互擋，大姐也擋人。
- 留言存在 PostgreSQL `city_gossips`，需登入；成員可發文，管理員可刪除，檢視者只能讀。
- 每 3 則增加一位吃瓜群眾（最多 12），每 5 則增加一隻鬼魂（最多 6）；各客戶端每 15 秒更新數量。
- 吃瓜群眾（S122 改，原本是方塊、圓球拼的人）：`gossipCrowd.ts`，居民同一套 Kenney Mini Characters 輪流用不同角色、播 `holding-right`，右手（`arm-right` 骨頭）拿一片 Food Kit `watermelon.glb` 的西瓜（模型是 8 片 slice 拼成一整顆，取一片縮到約 30 公分），隔一陣子把西瓜往嘴邊送；站位繞山頂平台中心一圈一圈找，跟中心差不多高（`leisureHeight`）、不在山路上、彼此隔開，所以山體改平台高度或半徑時跟著走。鬼魂 `web/public/models` 沒有可用的模型，照舊是半透明球。

## 溫泉綜藝大姐

原創虛構 NPC，亦無真實姓名、節目、既有影片台詞。S122 起改用專案現有的 Kenney Mini Characters（使用者：「不要自行拼湊」，原本是方塊、圓球拼的頭）：比照 S50-6 聖地 NPC 複製居民模板骨架（`resKit`），用灰髮盤起的 `female-c`，`npcModel.ts` 的 `dressNpc(root, 'spring')` 把身體換成米白浴巾色；站在池底只露頭肩、播 idle，靠近 4 內轉頭（只轉 head 骨頭，最多約 63 度）、呼吸上下輕晃、輕輕晃頭。頭上的摺毛巾沒有現成模型或貼圖，不用方塊拼，先不放。使用者後續指定先不要對白，所以不放文字泡泡、名牌、語音。

## 匿名與人名限制

回應不含作者、是否本人或精確時間；作者 ID 僅在伺服器用於節流。匿名是對其他一般成員，資料庫管理者仍能查到作者。

發文 1～300 字，每人每分鐘一則（資料庫鎖處理並行）。需勾選不含姓名／身分線索確認。後端將 Unicode 正規化並去分隔符，比對已知成員姓名、帳號，另擋連結、@ 和連續長數字。這不是完整姓名辨識，無法保證阻擋陌生姓名、諧音或暗示；面板明示限制並提供管理員刪除。

## 驗證

前端測試涵蓋山路與範圍、人口上限、新舊車輛編號與機車操控、溫泉入口緩坡與池緣、泡湯封包驗證；後端測試涵蓋姓名／聯絡資訊、匿名 DTO、發文權限、節流與管理員刪除。另以獨立測試資料庫與 Playwright 驗證景點畫面。

## 交接（2026-11-10）：八卦山纜車

### 模型處理（`gondolaModel.ts` 的 `gondolaKit`，遊玩模式 `loadKits` 才載；載好前只畫站房與纜繩）

- 車廂：Poly Pizza「Cable Car」by Bruno Oliveira（CC-BY 3.0，`public/models/poly-pizza/cablecar.glb`）。照材質顏色分零件：純黑（輪子、車身旁黑色立柱）、灰色底板、半透明燈罩丟掉，其餘 `sliceY(geo, -0.345, ∞)` 切掉底下（-0.345 是為了留住地板底面，從下面看不透空）；中間背靠背長椅拿掉（車尾那排留著）。
- 車門：原始 +z 面原本的開放上車口加寬成 x −0.47～−0.05、上到窗頂，切掉；兩片門是從同一面 x 0.14～0.35 的牆切下來複製、平移過去，開門時沿車廂 −z 滑開疊在牆外（`LEAF_OPEN`／`LEAF_OUT`）。另一面（−z）另一頭的開放口也用旁邊的牆複製補起來。切盒子用 `sliceY` 轉軸（`slice`／`inBox`／`outBox`）。
- 配色（使用者要求改色）：米白 `#ece4d0`＋墨綠 `#36574a`（腰線以下墨綠、以上米白），車頂 `#3f5f51`、窗框與長椅木色 `#a88b62`、名牌暗金 `#c9a95c`；地板、車燈原色。
- 尺寸：原始 × 長 1.35、高 1.2、寬 1.6，轉 90 度讓長邊順著纜繩、車門朝 +x（月台那側）。外框約 1.71 × 0.82（高）× 1.15，車內約 1.12（前後到長椅）× 0.8，地板在局部 y = 0。數字在 `gondola.ts` 的 `CABIN`，跟 `CABIN_SCALE` 一起改。
- 支柱、吊桿、吊輪：Poly Pizza「Ski lift pole」by Poly by Google（CC-BY 3.0，`lift-pole.glb`）。橫擔與吊輪照纜繩間距等比縮（吊輪 x ±155 → `GONDOLA_LANE` 0.85），柱身切開照每根高度拉長、加粗 1.3 倍；車廂吊桿用柱身中段縮細、頂上一顆吊輪。沒有用 Chairlift 模型（整個場景只有一塊 mesh，切不出乾淨的吊臂）。
- 站房：沿用原本的月台地板、四根柱子、頂棚方塊（最小化，沒有合適的模型；拿掉原本的長椅方塊）。舊的 `gondola.glb` 與 License 那行已刪。

### 走進／走出（`gondola.ts` 純函式、`CityScene` 的 `gondolaGate`／`walkGondola`）

- 時刻表：`DWELL` 12、`TRAVEL` 24、`TURN` 2.5 秒。車廂不轉向，兩站都停在上行線那側（+side＝月台那側），山腳站先繞迴轉輪（站後方半圈）再停、山頂站停完再繞；纜繩畫成兩條加兩端半圈。`doorsAt`：迴轉完 0.3 秒起 0.8 秒滑開、出站／迴轉前 0.4 秒關好，每站門開著約 7 秒；行進中一定關。
- 月台旁的軌道區（`fenceAt`：|a| ≤ 2.5、b 在兩條纜繩外加車廂半寬內）一般走路走不進去（退回上一步；傳送進去的推到最近的邊外 `fenceOut`）；剛好走到停著、門開到七成以上的車廂門口（`boardAt`）就換成車廂裡走，不用按鍵。
- 車廂裡（`gondolaWalk`：車廂編號＋局部座標）沿用一般走路：WASD、Shift、V 第一／第三人稱、滑鼠轉頭、武器照常（同環狀線車廂）；`cabinStep` 牆內走，門關著擋住（站在門口時門關上會退回車內），門開著從門口往外走出 `halfW + 0.06` 就回到月台一般走路。第三人稱鏡頭在身後 0.9、夾在車廂內。拿掉了 restCamera 環繞鏡頭、按 E 上下車、滑鼠拖曳／滾輪。
- 多人：車廂裡 `myState` 照環狀線送 `walk`、`j` 離地面那層多高、`l` 地面層；車廂照 `Date.now` 時刻表，大家看到同一台。`aboard` 含 `gondolaWalk`（不被車撞、不算車流障礙）。`dropSuburbs` 不再把人趕下車（重建後接著算）；`die`、`travelTo`、`exitWalk` 會清掉。
- 程式不依賴環狀線的站或站名（站位置由山體 agent 的 `gondolaFor` 決定；`CityScene` 呼叫 `gondolaFor` 的那行歸他改）。

### 測試

- `gondola.test.ts` 新增「纜車車廂走進走出（S122）」4 項：局部座標來回換算與方向、停站位置與車門時間（行進中關、迴轉中關、開門時間夠長）、門關著出不去／門開著只有門口出得去／門關上退回車內、軌道區只有開門的車廂門口走得進去且下車點不在軌道區。
- 收尾時 `gondola.test.ts` 7 項全綠（山體 agent 改山高時一度紅「山頂高 24」，後來已對上）；`npx vitest run src/city` 前一次跑有 `leisure.test.ts` 兩項紅，是山體那邊進行中的改動、不是纜車。
- `vue-tsc --noEmit -p tsconfig.app.json`：收尾時全部無錯誤。

### 還沒做／已知問題／下一步

- **還沒做瀏覽器實測**（token 用完收尾）：要用 playwright 確認模型切完的樣子（門片、補牆位置、配色、吊桿長度）、車門動畫、走進走出、第一／第三人稱、行進中出不去、到站走出；截圖預計存 `.screenshots/s122-gondola-*.png`（目前只有原始模型對照 `s122-gondola-raw.png`）。
- 門片與補牆是用像素量出來的範圍切的，可能有縫或疊到窗框，要看截圖微調 `DOOR`／`LEAF_SRC`／`FILL_B`。
- 車廂只在站內（軌道區）擋人；出站後到第一根支柱之間車廂離地很低，人可以穿過車廂（沒擋）。
- 手榴彈照 `heliFloor` 落地，會穿過車廂地板；站房仍是方塊。
- 下一步：起 dev server（遊玩模式）用 `window.__city` 把人放到山腳站月台（`gondola.stops[0].exit`）等 `openCabinAt` 有車、往 −side 走進車廂，截圖驗證上述各點。

## 交接（2026-11-10，S122 溫泉／大姐／群眾／海灘清理）

- 溫泉：**已完成**——池子走得進去（`SPRING`、`springFloor`、`springBlocked`、`inSpringWater`），拿掉 `resting`／`restReturn`／`stopRest`、resting 的環繞鏡頭與滑鼠／滾輪／拖曳分支（`restCamera`／`restDrag` 留給纜車）、`keep` 的「未入浴時池緣擋住」、`CAR_HINT_TEXT` 的 `spring`／`resting`；`soakFromBoard` 改成挑空位放進池裡；`rest: 'soak'` 由腳在水裡自動送；入口木棧板改成緩坡、入口通道的石頭拿掉。瀏覽器實測：從步道 Shift+W 一路走上池緣（腳高 0.5）再下到池底 0.38，`myState().rest` 進水變 `soak`；往背面池緣走被擋在 r≈5.64；第三人稱只露頭肩、V 第一人稱正常。**已知問題**：入口兩側大石頭看起來偏大、木棧板只是斜的一塊板；第三人稱在水裡鏡頭被壓在水面上方，視角偏低。**下一步**：使用者本機手感驗收（進出池、多人互擋）。
- 大姐：**已完成**——`springHost.ts` 改用 `female-c`（`resKit` 複製骨架，`dressNpc(root, 'spring')` 米白浴巾色），池底只露頭肩、idle、靠近 4 內轉頭（head 骨頭）、呼吸起伏；擋人（`stopAtPeople`）。**沒做**：頭上的摺毛巾（沒有現成模型／貼圖，不用方塊拼）。**已知問題**：逆光時臉偏暗；female-c 也是警察模板的角色之一（警察有制服與帽子，不會混）。**下一步**：使用者決定要不要找毛巾模型。
- 吃瓜群眾：**大致完成**——`gossipCrowd.ts`（群眾與鬼魂從 `leisureModel.ts` 搬出），12 款角色輪流、`holding-right`、站位避開山路且照 `leisureHeight` 取高度（實測山體改到 27 高時跟著走）。**做到一半**：手上的西瓜片位置 `SLICE_AT` 還沒調好——最後一張近照只看得到手邊一點綠色，片子大半藏在手裡或手後；「往嘴邊送」的 `arm.rotateX` 方向也還沒確認。**沒做**：鬼魂沒有可用模型，照舊是半透明球。**下一步**：在瀏覽器把 `SLICE_AT` 往手掌前方（綁定姿勢手臂朝 −x，手掌中心約在骨頭外 0.24）再推出去、放大到看得見，確認咬一口的動作方向。
- 海灘清理：**已完成**——`RestPose` 只剩 `soak`、`peers.ts` 只收 `soak`、`poseRest` 整個拿掉、`leisure.test.ts` 的 sunbathe 測試換成「sunbathe 不收」、本文件海灘／沙灘描述已改；`web/src` 與 `docs` 已 grep 不到 beach／sunbathe。
- 測試狀態：`npx vitest run src/city` 432 個全過（中途一度有 2 個山形／纜車測試紅燈，是山體 agent 改到一半，後來自己綠了）。`vue-tsc` 目前有 3 個錯誤，都在別人負責的區域：`gondola.test.ts:103`（CabinPoint 型別）、`leisure.test.ts:3,33`（山體 agent 把 `mountainRibbon` 拿掉了，那段山路測試還在用）；本段改的檔案沒有型別錯誤。
- 截圖（`.screenshots/`）：`s122-spring-1-entrance`、`-2-ramp`、`-3-soak-third`、`-4-soak-first`、`-5-backrim`、`-6-host`、`-7-host-first`、`-8-host-orbit`、`-9-pool-overview`；`s122-crowd-top`、`-1-overview`、`-2-close`、`-3-close`。開發伺服器常因別的 agent 改檔整頁重新載入，playwright 腳本要擋掉 Vite HMR 的 WebSocket 才拍得完。

## 八卦山山體、山路、山腳重做（S122）

- `mountain.ts`（新，純函式）：局部座標 x 從城市往外、z 側向，外框 `MOUNTAIN_BOX` x −10～170、z ±90；`mountainFor(bounds, airportSide, sub)` 放在機場對面（沒機場是東邊），局部 x = −10 落在郊區外框外 `GAP` 2，整座山在郊區範圍外。可能左右鏡射（`frame.flip`），讓接外環的路落在局部 z ≤ 0。
- 山形：以山頂為中心的不等軸橢圓（前坡長、後坡短）＋五道支稜＋側後方副峰，高度照 r² 的 smoothstep（山肩寬、山腳斜率 0），外框邊 4 單位內收到 0，不再被方框切成直角崖。
- 山路：五排 V 字排列的直道（相鄰兩排在髮夾彎那頭相距 10、另一頭 20，`ROW_TILT`），四個半徑 5 的真圓弧髮夾彎（`filletRoute`，不用二次貝茲），最後轉進山頂平台（`SUMMIT_Y` 27、半徑 `SUMMIT_R` 11）；高度照沿路距離等坡度（約 7.5%，起爬與到頂各 8 長漸變），每 0.5 取樣。
- 地形：一張 1 單位一格的網格（`Design.heights`），山坡外是自然山形，離山路 6～30 漸變成道路取樣的反距離插值（權重 1/d³；高斯插值會變成一排一層平台＋陡坎，量過棄用），離中心線 2.1 內精確等於路面、2.1～4.1 漸變，最後 4 次 3×3 平均抹平（路面、停車場、山頂、外框不動）。渲染（`mountainMesh`）與物理（`mountainGround`／`mountainSurface`，經 `leisureHeight`）用同一張網格、同一種三角形切法；路面、停車場、山頂平台比網格高 `ROAD_LIFT` 0.02，畫的時候也照這個高度並用 polygonOffset。
- 山路外觀：`subRoadModel.ts`（從 `CityScene.placeSuburbs` 抽出的 `paintSubRoad`、`drawGuardRail`、`KR`），跟郊區公路同一套柏油、邊線、虛線；山路用 `continuous`（標線沿整條路的累計距離排、照每點法線折，彎道不裂、虛線不斷）；護欄照山寺 Hill 規則（直道下坡側、髮夾彎外側、換邊斷開），點在路面高度＋0.02；護欄立柱與橫桿各合併成一個網格。
- 開車：`keepOnMountain` 只准山路（車身不超出護欄線）、停車場、山頂平台、山腳平地，開出路邊順著路推回（不會一碰就停死）。
- 樹與岩石：Kenney Nature Kit 的 `tree_pineDefaultA.glb`、`rock_largeA.glb`（InstancedMesh、固定種子、避開路兩側 3.4、山頂平台），取代原本的錐形樹。

### 座標算法（世界座標都由 `hill.frame.world(局部)` 換）

- 外框：`out` 是機場對面那一邊往外的單位向量，`lat = (−out.z, out.x)`；局部原點＝沿 `out` 在「郊區外框那一邊 + GAP − MOUNTAIN_BOX.minX」、沿 `lat` 在外環（`sub.roads[0]`）那一邊的中間。`world(p) = origin + out·p.x + lat·flip·p.z`。
- 外環接點（`hill.connector`，場景 `push` 進 `suburbs.roads`）：從外環那一邊的中心線（`ringEdge` = 外環點在 `out` 上的最大值）沿 `out` 直直往外到局部 (−10, zg)；側向位置 `offset` 從 0 起往兩邊每 1 試，挑第一個整條路離所有園區、賽道外框都 ≥ 路寬一半 + 1.5 的（有機場時是媽祖廟與賽道中間的空地，約 ±19）；`flip = offset > 0 ? −1 : 1`、`zg = flip·offset`。
- 山腳停車場（`hill.lot`）：局部 x −6～6、z zg−7.2～zg−1.5；車位 `hill.slots`＝[AE86 (0, zg−3.1)、NSR (0, zg−5.6)]，車頭朝局部 +x（往山）；`parking` 是停車場中心。
- 預留支線終點站（`hill.branchStop`）：局部 (−2, zg+5)，`heading` 是局部 +x（從城市往山）的世界方向，月台約 8 × 3 沿 heading；山腳平地 `FOOT` 局部 x −9～6、z zg+2.5～zg+15 整片壓成 0。
- 纜車山腳站（`hill.gondolaBase`）：局部 (−2, zg+11.5)，月台旁 6.5；`gondolaFor(leisure)` 不再接環狀線的站（第二個參數拿掉），環狀線 `railFor` 也不再傳轉乘點。
- 山頂：局部 (rowX(4, 0) + 20, 0)，約 (102, 0)。

## 交接（2026-11-10）

- 已完成：上面那段（山形、山路、地形網格共用、山路外觀共用郊區畫法、山腳停車場、接外環、開車限制、Nature Kit 樹石）；`leisure.test.ts` 改成驗網格＝物理、路面高 ROAD_LIFT、坡度 ≤ 12%、相鄰取樣連續、外框邊緣 0、停車場平坦、纜車站與支線站在平地；`gondola.test.ts` 四種機場方位、山頂高度更新。`npx vitest run src/city` 52 檔 432 個全過。
- `vue-tsc`：只剩 `gondola.test.ts:104` 一個型別錯（`cabinStep` 的車廂測試，另一位 agent 的纜車車廂程式，不是山的部分）。
- 沒做到：**瀏覽器實測與截圖全部沒做**（俯瞰、停車場、髮夾彎接縫、開車上山、山頂白天／黃昏／夜晚看城市、點山區落在山頂）；霧與遠裁切面沒調；溫泉與地面銜接沒看；`gondola.test.ts` 的「捷運轉乘站」測試還在驗 rail.ts 的 transfer（做支線的人刪 transfer 時一起刪）；`web/src/city/CLAUDE.md` 只加了簡短條目。
- 已知問題／待確認：山路兩排之間最陡處約 150%（髮夾彎外側往山腳那段），實際看起來是否太陡要截圖確認；自然山形在山頂平台後方略高於平台（約 28）；第一次算地形約 0.3～0.6 秒（同一個 zg 之後快取）；山頂平台的告示牌移到局部 −9，沒確認是否擋到進山頂的路；`keepOnMountain` 在路面上、平台、停車場以外的「山腳平地」門檻是地形 < 0.25。
- 下一步建議：先依任務說明的截圖清單實測（`window.__city.enterWalk({x,z})`、`leisure.hill` 拿座標），再依結果調 `ROW_TILT`／`FACE_*`／`SMOOTH_PASSES` 與 FLY_VIEW 霧。
