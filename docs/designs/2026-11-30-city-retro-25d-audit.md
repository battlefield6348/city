# S208 Retro 2.5D 現況盤點與功能相容性矩陣

日期：2026-11-30。盤點基準：`505eb96`。主規格見 [2026-11-30-city-retro-25d.md](2026-11-30-city-retro-25d.md)。

這份接在 [S125 全圖盤點（S125-01～14）](2026-11-13-pixel-world-audit.md) 後面：那份記到 2026-11-13 的視覺缺口，這裡補上之後新增的 S126～S207，並加上 `pixel/` 程式分類、素材授權、效能量測現況。兩份重複的地方只標 S125 編號，不重抄。

## 證據範圍

- 只讀程式與文件，**沒有開瀏覽器實測**。標「待查證」的項目找不到 `pixelOn` 分支或像素檔可以證明，要實際切到 2D 看才能定案。
- 依據寫「檔案＋方法名稱」，不寫 `CityScene.ts` 的行號（兩萬多行，行號很快就會跑掉）。`C.md` 指 `web/src/city/CLAUDE.md`，`P.md` 指 `web/src/city/pixel/CLAUDE.md`。
- 狀態的意思：**完整**＝有像素呈現、功能可用；**部分**＝有接線但缺物件或未驗收；**未支援**＝2D 刻意擋掉或沒畫；**獨立畫面**＝有自己的畫面，不受城市畫面模式影響；**待查證**＝沒有證據。

## 現有 2D 的運作方式（判斷的前提）

- 2D 沒有自己的世界：`CityScene` 照常跑 3D 模擬，`renderPixel` 分層畫。這點 Retro 會沿用。
- 城市範圍內，被像素地面蓋住的 3D 物件由 `coveredMeshes` 整個藏起來；**沒有像素替身的東西就會無聲消失**（OFFICE 夜店、市政大樓都是這樣）。城外則是 3D 底層從正上方畫。
- 斜俯視不是傾斜鏡頭，是「正交鏡頭＋剪切矩陣」（`grid.ts` 的 `OBLIQUE` 0.6，`z − 0.6·y`）。`shown`、`pixelY`、`aim.ts`、`terrainAim.ts`、`buildingBox`、`kaijuBreath` 都綁在這個模型上。Retro 若改用真正傾斜的正交鏡頭，這些都要換；保留剪切就能沿用。這是 S210 要先決定的事。
- 2D 把天氣粒子整個關掉（`renderPixel` 期間 `weatherFx.group.visible = false`）。

## 功能相容性矩陣

### 城市與交通

| 功能 | 段落 | 2D 現況 | 依據 | 備註 |
|---|---|---|---|---|
| 工單建築、街區 | S178 | 完整 | `pixel/bake.ts`；C.md「2D 像素模式照總樓層畫高度」 | 倒塌與復原見 S125-12（部分） |
| 車流、汽機車、我的車 | S131 | 完整 | `CityScene.pixelCars` | 車上的駕駛不畫 |
| 叫車輪盤 | S144 | 完整 | `CityView.vue` 2D 操作提示有「按住 C 叫車輪盤」 | 坦克、直升機、戰鬥機走空中圖層，是 3D 俯視 |
| Hop App（叫車、行程） | S191 | 完整（手機疊層） | `hop/HopApp.vue`、`hop/service.ts` 純模擬 | 規則不受模式影響 |
| Hop 叫來的車與乘客 | S191 | 部分 | `pixelCars` 把 Hop 車當一般車畫 | 車款（一般、尊爵跑車、阿伯 AE86）只換外觀；乘客 NPC 有沒有畫：待查證 |
| Hop 事故鏡頭 | S191 | 未支援 | `updateHopCrashCamera` 在 `pixelOn` 時停掉；`setView2d` 切 2D 也停 | 肩後構圖、剖開高架都靠 3D 鏡頭 |
| Hop 阿伯配角（警車閃燈、救護車、拖吊車、三角錐、甩尾煙、翻車） | S191 | 未支援 | `chaseUncles`、`placeHopCones`、`stepHop` 在 `pixelOn` 時把物件藏掉 | 沒有像素替身；`pixelCars` 沒有翻車狀態 |
| 環城高架、交流道、橫貫線 | S35、S39 | 部分 | `pixel/highwayPixel.ts`；S125-06 | 高低層交會未驗收 |
| 捷運環狀線、支線、機場地下站 | S83 | 部分 | `transitScenery.ts`；S125-06 | 進站、上下車、轉乘 2D 可操作 |
| 纜車 | S122 | 部分 | `transitScenery.ts`；S125-05 | |
| 自行車道、腳踏車、滑板車 | S158 | 部分 | C.md「2D 沒畫（像素版把它們畫成摩托車）」 | 車道鋪面、觀海平台沒畫 |
| 自行車道散步的人 | S159 | 未支援 | C.md「2D 沒畫」 | |
| 賽道與比賽 | S88、S134 | 部分 | S125-07 | 計時邏輯不分模式 |

### 景點與郊外

| 功能 | 段落 | 2D 現況 | 依據 | 備註 |
|---|---|---|---|---|
| 八卦山地形 | S122、S143 | 部分 | `mountainPixel.ts`；S125-02 | |
| 溫泉、傳聞板 | S122 | 部分 | `worldScenery.ts`；`CitySpringScan` 有 2D 版 | S125-04 |
| 景觀咖啡廳 | S133 | 未支援 | C.md「2D 像素模式沒畫」 | 坐下的邏輯共用，2D 能不能坐：待查證 |
| 沙灘、海 | S132 | 部分 | C.md「浪沒有動；躺椅、傘、救生員塔照 3D 畫」 | |
| 海面日落 | S138 | 部分 | C.md 記錄曾被 3D 沙灘斜坡蓋住、後來補藏 | 現在是否看得到：待查證 |
| 海上煙火 | S137 | 未支援 | C.md「2D 像素模式沒畫」；`updateFireworks` 在 `pixelOn` 時跳過 | |
| 碼頭、郵輪、快艇 | S139 | 完整 | `moverPixel.ts` 方向圖 | |
| 軍港、軍艦 | S140、S146、S147 | 部分 | C.md「2D 像素模式沒畫碼頭與新設施」 | 軍艦是 3D 俯視；防空砲刻意只有 3D |
| 海戰、海怪、海軍、游泳 | S142、S145、S156 | 完整 | `seaSprites.ts`、`swimArt.ts` | |
| 軍事基地 | S128、S146 | 部分 | S125-08 | |
| 機場航廈 | S40 | 部分 | `airportPixel.ts` | |
| 景點航線（搭機） | S205 | 獨立畫面 | `flight/FlightView` 有自己的 renderer | 起降時的城市背景 `flightBackdrop` 在 2D 回 false；航廈入口按 E 在 2D 能不能用：待查證 |
| 五座聖地 | S125 | 部分 | `SitePixel.ts`、`ShrinePixel.ts`；S125-07 | |
| 市政大樓、廣場 | S127、S130 | 部分 | S125-09（大樓會消失） | 廣場選單 2D 可開 |
| 實驗室 | S193 | 部分 | C.md「建築本身沒有像素圖」 | 課程是疊層 |
| 好市多外觀與購物 | S160 | 待查證 | 在 `suburbGroup`，沒有像素標記，推定是 3D 俯視 | 室內沒有像素版 |
| PS5 搶購賽 | S180 | 未支援 | C.md「2D 像素模式沒畫」 | 50 個 NPC 與道具都看不到 |

### 室內與生活

| 功能 | 段落 | 2D 現況 | 依據 | 備註 |
|---|---|---|---|---|
| 住家外觀、車庫 | S160、S172 | 待查證 | `pixel/` 沒有住家相關程式 | 是否被 `coveredMeshes` 藏掉沒驗證 |
| 住家室內（一二樓、浴室） | S172～S177、S200 | 待查證 | 沒有 `pixelOn` 分支，也沒有像素版 | 2D 沒有看樓層內部的機制 |
| 廚房料理 | S181、S186 | 未支援 | `cookingView`、`homeCookingPosition` 在 `pixelOn` 時排除 | 手機廚房 App 能開房，但 2D 進不了料理 |
| 遊戲室街機 | S204 | 未支援（入口擋住） | `nearHomeArcade` 在 `pixelOn` 時回 null | 遊戲本體是獨立 canvas |
| 客廳電視、書房電腦、夜店點歌 | S173、S184、S185、S198 | 未支援 | `tvSpot` 在 `pixelOn` 時回 null（「2D 不播」） | S173 規定切 2D 就卸載影片 |
| 陽光照進住家 | S203 | 未支援 | `updateHomeSun` 在 2D 把光強設 0 | 小豬曬太陽的行為照常發生 |
| 寵物豬、貓、`/pig`、洗豬 | S199、S202 | 待查證 | `homePig.ts`、`homeCat.ts` 沒有 2D 分支 | 推定只有 3D 模型 |
| 泳池、躺椅、筆記本、快逃電腦 | S171、S174、S176 | 待查證 | 沒有 2D 處理 | 筆記本手寫是疊層，入口能不能觸發沒驗證 |
| OFFICE 遊樂場 | S162～S163 | 未支援 | C.md「2D 沒畫 OFFICE」 | 室內在地圖底下 |
| OFFICE 夜店（點歌銀幕、保鏢、年齡確認） | S185、S195 | 未支援 | 夜店建築在城市範圍內、`pixel/` 沒有對應 | 保鏢與年齡確認在 2D 的行為：待查證。跟 OFFICE 遊樂場分開處理 |

### 戰鬥、特殊玩法、環境

| 功能 | 段落 | 2D 現況 | 依據 | 備註 |
|---|---|---|---|---|
| 武器、手榴彈、火箭 | S35、S96 | 完整 | `aim.ts`；2D 沒有狙擊鏡 | |
| 曳光彈 | S206 | 完整 | 疊在 FX 圖層 | 畫的是 3D 物件 |
| 通緝、警察、警車 | S36 等 | 完整 | `policeSprite.ts`、`remoteCops.ts` | 遠端警察已修（S125-10） |
| 警方戰鬥機 | S179 | 部分 | 3D 模型畫在空中圖層 | 沒有像素圖 |
| 怪獸、電腦怪獸 | S126、S129 | 完整 | `PixelKaiju.ts` | |
| 人形巨人 | S188 | 部分 | C.md「2D 畫的仍是怪獸像素圖」 | |
| 鉤索、鉤索兵、調查兵團換裝 | S188、S197 | 未支援 | `odmGear`、`updateScouts` 在 `pixelOn` 時擋掉；C.md「2D 不畫」 | 2D 砍不了後頸 |
| 大樓擺盪重蓋 | S189 | 未支援（刻意） | `setView2d` 註解「擺盪重蓋只有 3D」 | 完美重蓋的煙火 2D 也不放 |
| 軍隊 | S126、S128 | 部分 | `moverPixel.ts`；S125-11 | |
| 合體機器人 | S207 | 待查證 | `combiner` 系列沒有 2D 分支 | 第 1 段剛做完 |
| 日夜 | S84、S90 | 完整 | P.md `nightTone` | 只調整體色調 |
| 天氣粒子、積雪與水坑 | S196 | 未支援 | `renderPixel` 期間關掉 `weatherFx`；積雪寫在 3D 材質著色器裡 | |
| 季節、落葉 | S85、S91 | 待查證 | `pixel/` 沒有季節處理 | |
| 多人位置與動作、標記 | S32、S116 | 完整 | `pixelChars`、`pixelCars` 會畫別人 | |
| 小地圖、全螢幕地圖 | S34 | 完整（自己的 canvas） | `mapDraw.ts`（地面資料跟 2D 共用 `world.ts`） | |
| 手機 PeachOS 各 App | S183、S191 | 完整（疊層） | `peach/`、`CityPhone.vue` | TV、廚房 App 控制的東西在 2D 不會動 |

### 獨立畫面（不受城市畫面模式影響）

冒險者公會、S190 地下城、S192 異世界迷宮（`guild/main.ts` 自己的 8-bit 畫面）；S204 街機遊戲本體；S205 景點航線；S193 實驗室課程；PeachOS 各 App、工單視窗、PS6 介面、筆記本手寫、聖地面板、傳聞板、比賽 App（都是 Vue 疊層）。Retro 不必重做這些，只要入口在 Retro 進得去。

## 缺口清冊（主規格「維護規則」要求的欄位）

未支援的功能統一記在這裡；每項的後續 S 是路線圖的階段，開工時才取號。

| 功能 | 原因 | 受影響 | 現在的替代 | 後續階段 | 影響正式驗收 |
|---|---|---|---|---|---|
| 室內玩法（料理、街機入口、電視、書房、浴室、陽光） | 全部寫死 3D 鏡頭，2D 直接停用 | 住家所有室內互動 | 無，2D 進不去 | 12、13 | 是 |
| OFFICE 遊樂場與夜店 | 2D 沒有室內與建築替身，被 `coveredMeshes` 藏掉 | 點歌、保鏢、年齡確認、辦公椅滑行 | 無 | 12、13 | 是 |
| Hop 事故與阿伯配角的畫面 | 畫面靠 3D 鏡頭與 3D 物件，2D 直接藏掉 | 事故、救援、拖吊的視覺回饋 | 規則照跑、畫面看不到 | 09 | 是 |
| 鉤索、鉤索兵、擺盪重蓋 | 需要立體瞄準與高度表達 | 砍巨人、重蓋大樓 | 2D 擋掉 | 13 | 是 |
| 天氣粒子、積雪水坑、陽光、煙火 | 寫在 3D 材質、光源或粒子裡，像素管線沒有對應 | 四季天氣的畫面 | 2D 只有日夜色調 | 08 | 是 |
| 景觀咖啡廳、散步的人、PS5 搶購、軍港新設施 | 沒畫 | 各該景點 | 3D 俯視或消失 | 06、11、12 | 是 |
| 軍艦防空砲 | 刻意只有 3D（要看天上） | 防空 | 切回 3D | 13 | 待使用者決定 |
| 2D 長時間資源增加（S209 發現） | S210 量 3 分鐘：前 150 秒緩慢增加、之後持平（2913 幾何／154 貼圖），JS 記憶體不漲；3D 完全不變。像快取填滿，不像持續洩漏 | 長時間遊玩的記憶體 | — | 階段 15 長時間回歸再量 10 分鐘以上 | 否（先觀察） |

## 前五大風險

1. **多樓層室內與靠鏡頭的玩法**：住家、OFFICE、好市多、軍艦艙房；料理鏡頭、街機推近、書房工作列、浴室、電視全部寫死 3D 鏡頭。Retro 需要剖面或分層切換，每個互動重新定義視角。
2. **高低層疊在一起**：高架與交流道、捷運高架段與機場地下站、纜車、八卦山盤山路、咖啡廳階梯、橋下道路。Hop 事故鏡頭本來就要剖開高架。斜俯視在多層交會時最容易穿幫，不能只靠 Y 軸排序。
3. **立體空中戰鬥**：鉤索、砍後頸、防空砲、警方戰鬥機、追蹤彈、怪獸吐息。2D 靠游標加 `aim.ts`、`terrainAim.ts` 補洞，S188／S197 乾脆不支援。
4. **Hop 的畫面表現**：翻車、救援車隊、三角錐、甩尾煙、閃燈都要補成 Retro 物件；規則（拖離距離、清場 60 秒上限）跟畫面耦合。接人偶發 75 秒失敗也還沒定位。
5. **著色器與光照類效果**：S196 積雪水坑、S203 陽光、S138 海面日落、煙火、天氣粒子都寫在 3D 材質或光源裡。方案 B（復古 3D）可以直接沿用大部分，方案 A 要另外處理，這也是 A/B 比較的重點之一。

橫跨所有項目：城市範圍內沒有替身的物件會無聲消失。Retro 的管線要有一份覆蓋清單，接上 S125-01 的殘留檢查，新增建物沒有 Retro 對應時要在開發環境警告。

## `pixel/` 程式分類

`pixel/` 共 39 支原始碼、20 支測試。「外部」指 `pixel/` 以外有 import 它的檔案（用 grep 確認）。

| 分類 | 檔案 | 說明 |
|---|---|---|
| **可沿用**（跟畫法無關） | `viewPref.ts`、`cover.ts`、`remoteCops.ts`、`aim.ts`、`terrainAim.ts` | 偏好要多一個值；`cover.ts` 吃 `bake.ts` 的 `BakeArea` 型別，要先搬；`aim.ts`、`terrainAim.ts` 綁剪切投影 |
| **需改寫**（留骨架換畫法） | `PixelView.ts`、`grid.ts`、`highwayPixel.ts`、`world.ts`、`terrainPixel.ts`、`mountainPixel.ts` | `PixelView` 的鏡頭、`toWorld` 反投影、縮放跟隨、遮擋（`SEE_THROUGH`）留，人物與車的畫法拆掉；`grid.ts` 拆成投影數學與圖集兩塊；`highwayPixel` 的「3D 原件暫時藏起來」機制（`markSwap`／`hideSwapped`）可沿用 |
| **有共用依賴**（刪之前要先搬） | `scenerySprites.ts`、`treesPixel.ts`、`ShrinePixel.ts`、`mountainPixel.ts`（`mark*` 標記函式）、`seaSprites.ts`、`world.ts`／`grid.ts`（小地圖用）、`airportPixel.ts`、`SitePixel.ts`、`kaijuArt.ts`、`npcSprite.ts` | 外部 importer：`campusDecor.ts`、`leisureModel.ts`、`portModel.ts`、`treeDamage.ts`、`seaLife.ts`、`mapDraw.ts`、`CityScene.ts`。`mark*` 要先搬到中性模組，不然刪了 3D 編譯不過；`kaijuArt.ts` 的嘴部錨點是命中判定在用 |
| **可移除**（只服務俯視像素畫法） | `bake.ts`（型別先搬）、`mikoSprite`、`policeSprite`、`swimArt`、`crowdArt`、`natureArt`、`groundArt`、`siteRaster`、`siteModels`、`portPixel`、`transitScenery`、`worldScenery`、`roadPixel`、`seaPixel`、`moverPixel`、`PixelKaiju`、`kaijuBreath`、`scorchPixel` | 階段 16 才刪 |
| **孤兒**（沒有任何 importer） | `bikeArt.ts`、`ninjaAtlas.ts` | 可以在階段 16 一起清；現在不動 |

測試檔跟著主檔走；可沿用那幾支的測試要保留。

**`CityScene.ts` 的 2D 接點**：`pixelOn` 73 處、`this.pixel…` 178 處，分布在約 55 個方法。主要集中在：切換 `setView2d`；畫面迴圈 `loop` 的 2D 分支；專用方法 `renderPixel`、`pixelFillsView`、`flatGround`、`syncPixelWorld`、`coveredMeshes`、`pixelDoubles`、`pixelChars`、`pixelCars`、`pixelHeight`、`airShadows`、`aimTargets`、`pixelPoint`、`pixelBuilding`；輸入與瞄準（`pick`、`aimRay`、`throwGrenade` 等）；只在 3D 的擋法（`cookingView`、`tvSpot`、`odmGear` 等）。Retro 用同一套「`retroOn` 分支＋專用方法放在自己的資料夾」的做法，遷移時這些接點是逐一改接的清單。

## 素材與授權現況

全部素材在 `web/public/`，`web/src` 底下沒有圖片、模型、音檔。**全城統一的素材清冊目前不存在**（階段 04 建 `docs/city-asset-registry.md`）。目前唯一有機器可讀紀錄的是 `docs/peachos-assets/*/manifest.json`。清冊格式建議參考 `web/src/city/arcade/OFFICIAL_ASSETS.md` 的「使用中」表（素材、作者、來源頁面、版本、授權、授權檔、商用／修改／再散布）。

### 已在專案的素材包

| 素材包 | 路徑（`web/public/`） | 版本／日期 | 授權 |
|---|---|---|---|
| Kenney City Kit Commercial | `models/city-kit-commercial` | 2.1 | CC0 |
| Kenney City Kit Suburban | `models/city-kit-suburban` | 2.0 | CC0 |
| Kenney City Kit Roads | `models/city-kit-roads` | 2.2 | CC0 |
| Kenney City Kit Industrial | `models/city-kit-industrial` | 2.0 | CC0（只有兩棟，軍港用） |
| Kenney Food Kit | `models/food-kit`、`models/home-cooking` | 2.0 | CC0 |
| Kenney Mini Arcade、Mini Characters、Nature Kit、Pirate Kit、Watercraft Kit | `models/…` | 各有版本 | CC0（Nature Kit 只放了 6 檔） |
| Kenney RPG Urban Pack | `sprites/kenney-rpg-urban` | 1.0 | CC0（現有 2D 在用） |
| Poly Pizza 載具與武器 | `models/poly-pizza` | 逐檔 | CC0 與 CC-BY 3.0 混雜 |
| 住家家具 | `models/home` | 逐檔 | CC0 與 CC-BY 3.0 混雜 |
| OFFICE 家具 | `models/office` | — | CC0 |
| 海怪與海軍 | `models/sea-monsters` | — | CC0 與 CC-BY 3.0 混雜 |
| 公會素材 Ninja Adventure、Cubic 11 字型 | `guild/assets`、`guild/fonts` | — | CC0、OFL 1.1 |
| 街機素材 | `arcade/…` | 2026-11-27 下載 | 多數 CC0；ansimuz 兩包是作者自訂授權（可商用、修改、再散布）；字型 OFL |
| 富士山、玉山圖資 | `flight/fuji`、`flight/yushan` | — | 國土地理院（相容 CC BY 4.0，要標出處）；國土測繪中心政府資料開放授權（再散布有疑義） |
| 海浪法線貼圖 | `textures/waternormals.jpg` | three.js r170 | MIT |

### 候選素材在不在專案

| 候選 | 狀態 |
|---|---|
| city-kit-commercial／suburban／roads、food-kit、nature-kit | 有 |
| train-kit、roguelike-modern-city、Quaternius Stylized Nature MegaKit | 沒有 |
| furniture-kit | 沒有整包；`home`、`office` 有幾件 Kenney 家具是從 Poly Pizza 單件下載的 |
| car-kit | **沒有**。程式裡的 `carKit` 只是變數名稱，見下節 |

### `carKit` 的實際來源

`carKit` 跟 Kenney Car Kit 無關。它載入 `drive.ts` 的 `CAR_MODELS`，全部來自 `models/poly-pizza/`，外加 `models/office/chair.glb`：

- sedan、taxi、suv、van、hatchback-sports、police、delivery：Quaternius，CC0。
- supercar（Ignition Labs）、motorcycle（Poly by Google）、bicycle、scooter、ambulance（jeremy）：**CC-BY 3.0，要標示作者**。
- AE86、NSR250R、拖吊車沒有獨立檔案，是執行時從 hatchback-sports、motorcycle、van 改出來的，授權跟原模型走。馬不在 `carKit`，由 `horseModel.ts` 另外載（Quaternius，CC0）。

### 授權風險（發布前要處理，Retro 開工前先登記）

1. **來源不明或第三方著作權**：`sounds/titan/theme.mp3`（使用者提供，未記錄來源）、`sounds/OIIAOIIA CAT…mp3`（**沒有授權檔、沒有任何來源紀錄**，是網路迷因音訊）、`textures/scout/emblem.png`（《進擊的巨人》徽章）。
2. **CC-BY 3.0 要標示作者**：約 40 個 Poly Pizza 模型與衍生圖（載具 5 台、寵物豬、兩隻貓、電玩主機、海怪等）。目前畫面上沒有統一的作者標示頁，是否已經滿足授權沒驗證。
3. **缺授權檔或對不上檔名**：PeachOS 的 17 個 App 圖示（`peach/*.svg`，很可能是原創但沒紀錄）；`sea-monsters/License.txt` 只寫模型名、沒對到檔名；街機 `arcade/duel` 只有頁面標示 CC0。
4. **AI 生成、未宣告授權**：`sprites/shrine-pixel`、`sprites/spring-pixel`（以使用者提供的真人照片當參考）、PeachOS 生成圖 151 張（正式版預設關閉）。主規格禁止用 AI 概念圖當實際畫面；這幾組在 Retro 正式版是否保留，到階段 04 決定。
5. **紀錄不同步**：`models/home-cooking/OFFICIAL_ASSETS.md` 還寫著料理沙盒時期的路徑，跟城市實際用法對不上。

## 效能量測現況（S209 的起點）

| 項目 | 現況 |
|---|---|
| FPS | `CityScene.fps` 每秒更新，**沒有畫面顯示**，只能從開發環境的 `window.__city.fps` 讀 |
| 繪製呼叫、三角形 | 原始碼沒有用 `renderer.info`；文件裡的數字都是臨時在 Playwright 裡讀的，腳本沒進 repo |
| 開發用全域物件 | `window.__city`（`views/CityView.vue`，只在 DEV）把整個 `CityScene` 掛上去 |
| 固定時間、季節 | 網址 `?time=HH:MM`（固定時鐘時遊戲日是 0，所以天氣也跟著固定）、`?season=`。**沒有直接指定天氣的參數**，要靠時間加季節組合挑出雨天、雪天 |
| 切換 2D／3D | localStorage `iini.city.view`，或呼叫 `__city.setView2d(bool)`；沒有網址參數 |
| 進城到指定位置 | 沒有公開 API；`enterWalk(point)` 是 private（執行時讀得到）；公開的有 `goToHome`、`goToCostco`、`goToSpot` |
| 既有瀏覽器腳本 | `tools/test-hop-browser.mjs`（SwiftShader 參數、fetch 登入、找 scene 的寫法）、`tools/verify-sea.cjs`（手動切 2D 單格畫） |
| 既有量測紀錄 | S125「效能」（858 張單、城中心走路：繪製呼叫 1417 → 380、每格 24 → 17～20 ms、模擬約 7 ms）、S135 城市效能、`web/src/city/CLAUDE.md` 載入時間與建築三角形紀錄 |

S209 的注意事項：現有 2D 的 `renderPixel` 一格會畫好幾次，`renderer.info` 預設每次 render 都會歸零，只會量到最後一次。要把 `autoReset` 關掉，每格自己歸零再讀。模擬時間（約 7 ms）和繪圖時間要分開記，換畫法只省得到繪圖那一段。
