# 海邊延伸規格（Agent 交接版）

- **規格基準**：2026-11-15 的需求決策與素材調查；**不是最新程式碼快照**。
- **執行狀態**：2026-11-16 放進 repo。§4.2 煙火是 S137（星空 S93 已有）；§4.1 是 S138、§4.3 是 S139、§4.5 是 S140（並行中）；其他段落未開始。實際進度以遠端最新程式碼和設計文件進度表為準。
- **權責界線**：本文件 §1 定義已確認的產品需求；Git 的當前程式碼定義實作現況；根目錄 `CLAUDE.md` 定義專案流程；§3 的函式是待整合草案。
- **最短讀法**：先 §0 → §1 → §2／§3 中與本次工作相關的內容 → 本段 §4.x → 必要的 §5／§6／§7。不要一次載入整份大型城市說明文件。

## 0. Agent 接手協定（每次接手新任務必做）

### 0.1 先確認最新 Git 狀態，不直接開始實作

先讀根目錄 `CLAUDE.md` 的必要部分，特別是開發流程、進度表的位置與段落編號規則，再執行唯讀的狀態盤點：

```bash
git status --short --branch
git branch --show-current
git remote -v
git fetch origin --prune
git log -1 --format='%h %s'
git log -1 origin/main --format='%h %s'
git rev-list --left-right --count HEAD...origin/main
```

- `origin/main` 是**預設範例**：若專案的實際整合基準分支不是 `main`，先由 `CLAUDE.md` 與 remote 設定確認，改用真正的目標分支。
- `git fetch` 更新遠端參照，**不會把最新程式碼自動套入目前工作目錄**；必須檢查目前 HEAD、遠端基準及相關分支差異。不能只看到 fetch 成功就說「已使用最新程式碼」。
- 檢查未提交修改、已進行的其他段落、與本次工作有關的 commit／檔案；不要擅自 `pull`、`merge`、`rebase`、`reset --hard`、覆寫或清除他人的工作。
- 若網路／權限造成 fetch 失敗，明確回報「無法確認遠端最新狀態」，只能以本地可確認內容規劃；不應宣稱已核對最新版本。

### 0.2 用最新現況校驗本規格，避免重工

1. 按根目錄 `CLAUDE.md` 指定方式檢查遠端最新設計文件的進度表與 `### S..` 標題，防止編號衝突。**不能只看本地舊進度表**。
2. 針對當前任務檢查最新程式碼：是否已有海區、船舶、海軍、海怪、2D、素材、測試等實作；對照 §2 的相關符號是否存在／已移動。
3. 根據差異決定「沿用、補足、整合、重新實作」；優先沿用既有 API、元件、工具函式及素材，避免重複建一套。
4. 發現規格與最新程式碼不同時，區分**已實現且符合需求**、**已變更但需求仍未滿足**、**同事正在開發**三類；不要自行改動 §1 已確認的產品決策。
5. 只讀必要檔案與符號附近程式，必要時擴大到呼叫鏈、測試及局部 `CLAUDE.md`；不要無目的掃全 repo、把 100KB 以上文件整份灌入上下文或重複列印大段結果。

### 0.3 本次任務的最低閱讀範圍

- **必讀**：本節 §0、§1 已定決策、根目錄 `CLAUDE.md` 中與此任務有關的流程。
- **按需讀**：§2 相關列、§3 相關整合介面、單一 §4.x、§5 對應素材、§6 阻擋問題、§7 依賴。
- **對應到程式**：先搜尋符號，讀定義與直接使用端；只有實際需要才追查較廣的依賴。
- **工作記憶**：長任務或交接時，維護精簡的段落紀錄（進度、已改檔案、驗證結果、阻擋與下一步），以 repo 既有進度機制為準，勿額外建立平行且易失真的狀態來源。

### 0.4 啟動工作前的簡短輸出

僅回報與當段實作有關的五件事，避免長篇重新分析：

1. 工作分支、HEAD、比較的遠端基準與是否成功 fetch。
2. 與本段相關的既有功能／同事變更（若沒有也明確說明查核範圍）。
3. 這次要動的主要模組、預計沿用的函式與最小修改範圍。
4. 必要依賴是否具備；若未具備，是否可先做獨立部分。
5. 有沒有會阻擋此段的 §6 問題（只問阻擋項，不重問 §1）。

### 0.5 實作與收尾

- 每一功能段落**嚴格沿用根目錄 `CLAUDE.md` 現行的段落起點、測試、commit、簡化、審查、文件更新及收尾流程**，本文件不另行複製或改寫流程，以免兩份規範不一致。
- 只在完成當段必要修改、測試與驗收後更新進度；對應 §4 的驗收項目須可重現。
- 若當段新增／修改跨人員介面、檔案路徑、設計決策、素材授權，更新本規格相關節及專案既有設計文件。
- 不在沒有驗證結果時宣稱測試通過；無法測試時列出限制和未驗證項目。

---

## 1. 已定決策（2026-11-15 使用者）

| # | 決策 |
|---|---|
| D1 | 海 = **機場順時針那一側**（`suburbs.ts` 的 `CW[airSide]`，S132 已做好；機場在東時海在南）。2026-11-16 使用者決定照 S132，原本寫的「機場對面」作廢 |
| D2 | **海面、海岸、海的範圍由同事做**。本延伸只「讀」同事給的海範圍與海平面高度（介面見 §3） |
| D3 | 海怪與陸上怪獸模式**共用「呼叫指令」與「攻擊指令」**；**陸上的怪不能進海，海裡的怪不能上岸** |
| D4 | ~~戰艦（航母艦砲）射程最遠到海灘，打不進陸地~~ 2026-11-16 使用者改成打得到陸地（S146，見設計文件 S146） |
| D5 | **在海上攻擊一律算通緝**，由**海軍**追擊（不是陸上警察） |
| D6 | 只在遊玩模式（`VITE_PLAY_MODE=on`）；俯瞰只看得到海與停著的船 |
| D7 | 素材只用 CC0 或 CC-BY 3.0；CC-BY 要寫進該資料夾 `License.txt`。音效**以 Web Audio 合成為主**（照 `sacredSound.ts`）；只有海浪、海鷗、船笛、海怪吼叫用 CC0 音檔（清單 §5.3），2026-11-15 使用者決定 |
| D8 | 參考《刺客教條》海戰：**只借機制**，不用它的名字、美術、音樂 |
| D10 | 煙火聲**只有在海邊聽得到**（照距離延遲、調音量），咖啡廳裡、城裡其他地方只看得到、聽不到（2026-11-16 使用者） |
| D11 | 太陽、月亮整條軌跡轉向，日落落在海那一側（Q1，2026-11-16 使用者） |
| D12 | 碼頭、加油機由本延伸放，軍港也一樣，都在沙灘靠軍事基地那一端；位置由 `web/src/city/seaLayout.ts` 統一算（Q5，2026-11-16 使用者） |
| D13 | 航母先再找 CC0／CC-BY 現成模型，找不到再問使用者（使用者另有原則：城市不要自己拼幾何） |
| D14 | 2D 像素模式已存在（S125），海上的東西 3D、2D 一起做（2026-11-16 使用者；取代 D9 的「2D 由同事做」） |
| D9 | **2D 模式由同事做**（2026-11-15 使用者；repo 目前沒有這個模式）。本延伸替每樣海上東西準備 2D 替代畫法（§5.4），透過 §3 的介面交給同事畫，不自己做 2D 模式 |

## 2. 程式錨點（要改／要學的地方）

> 以下是撰寫規格時的定位線索，**不是最新程式碼的保證**。實作前先按 §0 比對當前分支與 `origin/main`，確認檔案、符號、既有實作。行號僅供參考，優先用符號查找，避免直接讀取龐大的整份 `web/src/city/CLAUDE.md`。若符號移動或實作更動，以最新程式碼判定現況，但不得自行推翻 §1 的已定需求。

| 要做的事 | 看這裡 | 學什麼 |
|---|---|---|
| 海在哪側 | `web/src/city/suburbs.ts`：`SLOTS`、`OPP`、`airSide`（約 172、228 行）；`highway.ts` `airSide`（約 330 行） | 聖地照機場方向排，海側由同事改 |
| 太陽／月亮方向 | `atmosphere.ts` `sunPosition`、`dirAt`、`MIN_ELEVATION` | 太陽方位 −80°（日出）→ +80°（日落）＝**日落在 +x** |
| 天色、夜色 | `atmosphere.ts` `atmosphereAt`、`nightAt`；`season.ts` `seasonEnv`、`weatherAt` | 每 0.25 遊戲分鐘重算一次（S84），海面跟著吃 |
| 會發光的東西 | `CityScene.ts` 的 `nightFx`、`litEmissive`、`lampOn(n)` | 咖啡廳燈、軍港探照燈登記進去 |
| 不用同步的隨機 | `weatherFx.ts`、`season.ts` `weatherAt` | 用遊戲日＋時段當種子；煙火、海怪出現照抄 |
| 載具移動（純函式） | `drive.ts` `Handling`、`drive()`、`scrape`、`rammed`；`plane.ts`（停著不能原地轉） | `boat.ts` 照這個寫法 |
| 上下載具、鍵位 | `CityScene.ts` `pressF`、`toggleCar`、`nearestCar`、`getOut` | F 上下、V 切視角、R 電梯、E 開單、H 車燈、Tab 武器盤、空白鍵手煞車 |
| 可走的移動平台 | `rail.ts`（S83 列車車廂內自由走動） | 航母甲板照這個做 |
| 武器、爆炸、載具血量 | `combat.ts` `WEAPONS`、`BLAST_RADIUS`、`VEHICLE_HP`、`breaksVehicles`、`Hit` | 艦砲、海怪攻擊共用 |
| 通緝與追擊 | `wanted.ts` `Crime`、`commit`；`police.ts` `cruisersFor`、`chaseInput` | 海軍照警察的結構另做一份 |
| 多人、主機算 NPC | `peers.ts`、`residents.ts`（主機替大家算、`npc` 事件） | 海怪 AI、海軍船由主機算 |
| HUD | `CitySpeedometer.vue`、`CityWanted.vue`、`CityKillFeed.vue` | 油量條、海上通緝 |
| 音效合成 | `sacredSound.ts` | 浪、煙火、艦砲、警報、海怪 |
| 模型載入與授權 | `web/public/models/<套件>/License.txt`、`kitModel.ts` | 新素材照放 |

## 3. 跟同事的介面（先對好再動工）

> **2026-11-16 現況**：海與沙灘是 S132 的 `beach.ts`（`Beach`：`side`、`out`、`sand`、`shore`，沿岸座標 u／往海 d；`shoreAt`／`shoreOf` 彎曲海岸線、`SHALLOW_W`、`SEA_DROP`、`beachWorld`），`suburbs.ts` 的 `inSea`／`inShallow`／`onSand`，海面高 `beachModel.ts` 的 `WATER_Y`；沒有下面的 Polygon 介面。2D 模式已存在（S125 `web/src/city/pixel/`）；怪獸是 S126／S129 的 `kaiju.ts`，沒有 `habitat`、也沒有 `summonMonster`／`monsterAttack`。咖啡廳是 S133 八卦山景觀咖啡廳（`cafe.ts`）。
>
> **狀態：介面草案，尚非確認存在的 API。** 每次接手先確認最新分支是否已有對應函式／型別。若已存在，沿用實際簽名並更新此節；若尚不存在，先依當次工作所需確認介面擁有者、型別、座標／邊界語意與交付時點，**不可直接假設以下函式可呼叫**。不得擅自修改同事負責的海面、海岸、怪獸共用指令與 2D 模式。

```ts
// 同事提供（海邊）
seaArea(layout): Polygon        // 海的範圍（水面，不含沙灘）
beachArea(layout): Polygon      // 沙灘（艦砲落點上限、上下船的岸）
SEA_Y: number                   // 海平面高度
piers(layout): Pier[]           // 碼頭位置與方向（或由本延伸自己放，雙方擇一）

// 同事提供（怪獸模式）——D3 共用
summonMonster(kind, at)         // 呼叫指令
monsterAttack(id, target)       // 攻擊指令
// 怪的 kind 帶 habitat: 'land' | 'sea'；移動時 land 不得進 seaArea、sea 不得出 seaArea
```

```ts
// 本延伸提供（給同事的 2D 模式，D9）
seaSprites(): SeaSprite2D[]     // 每格呼叫；只回目前在海上的東西
interface SeaSprite2D {
  kind: 'cruiser' | 'speedboat' | 'navy' | 'carrier' | 'kraken' | 'leviathan'
      | 'shell' | 'splash' | 'firework' | 'pier' | 'fuel'
  x: number; z: number          // 世界座標（跟 3D 同一套）
  heading: number               // 朝向（弧度，跟 drive.ts 相同定義）
  size: number                  // 世界單位的長度，2D 照比例縮
  state?: 'dive' | 'surface' | 'sinking' | 'empty'  // 例：利維坦潛水畫陰影、沒油閃
}
```

函式名稱是建議，以同事實作為準；名字定了就回來改這節。

## 4. 功能規格

### 4.1 海面日落（A-1）
- 咖啡廳：海岸上一棟面海的小建築加露台；在露台按 `F` 坐下，鏡頭固定朝海、可小幅轉頭，再按 `F` 起身。
- 海面光影：在同事的海面材質上加太陽高光，或改用 three 內建 `three/examples/jsm/objects/Water.js`（吃 `sunDirection`／`sunColor`，跟 `atmosphereAt` 同步）。**先關反射**，只留法線貼圖加高光（反射要多畫一次場景，swiftshader 太慢）。
- 高光用真的太陽仰角，不要套 `MIN_ELEVATION` 下限（貼近海平面才有金色光帶）。
- ⚠ **方位衝突**：日落在 +x；機場在 `'e'`（+x）時，海在 −x，咖啡廳看出去是**日出**。處理方式見 §6 Q1。
- 驗收：`?time=18:20` 從咖啡廳截圖，看得到往太陽方向的橘金色反光帶；`?time=12:00` 只有淡淡的高光。

### 4.2 星空、煙火（A-2）
- 星空：跟著鏡頭的 `Points`（約 2000 顆），透明度 = `nightAt()`，陰天（`overcast`）變淡；月亮位置 S84 已經算好，畫出來就好。**做成全城共用**（等於完成 S84 第 3 階段的星月部分）。
- 煙火：每個遊戲夜 20:00–23:30 用遊戲日當種子挑 1～3 場，每場 30～60 遊戲分鐘；發射點在外海、從咖啡廳看得到；粒子三種花型（球、環、柳），`AdditiveBlending`，同時最多 6 發；聲音「咻—碰」照距離延遲。
- 驗收：兩個分頁同一時刻看到同一場煙火；白天沒有星星；swiftshader 跑得動。

### 4.3 碼頭、郵輪、快艇（B-1）
- 新增 `boat.ts`（純函式、有測試），操作跟車一樣（W/S、A/D、空白鍵急轉，`F` 上下船）。
- `CRUISER`：極速低、加速慢、轉彎半徑大、慣性大。`SPEEDBOAT`：極速約郵輪的 2.5～3 倍、轉彎急、高速會跳浪。
- 物理：沒有路面摩擦（放開油門滑很遠）、要有速度才轉得動、只能待在 `seaArea`（碰到岸、碼頭、船照 `scrape` 沿邊滑）；起伏、搖晃只是視覺效果（幾個 `sin` 疊起來）。快艇有尾浪。
- 血量照 `VEHICLE_HP`：快艇用 `car` 等級，郵輪比 `air` 更硬。

### 4.4 燃料（B-1）
- `fuel` 0～1，耗油 ∝ 油門 ×（基礎量＋k·速度²）。快艇全速約現實 2～3 分鐘耗完，郵輪約 6～8 分鐘。
- 剩 20% 時油量條閃、引擎聲變調；沒油時熄火漂流，慢慢漂回岸邊；這時也能 `F` 跳海、在水面慢慢游。
- 加油：碼頭加油機旁停住（速度 < 0.3）自動加，空到滿約 5 秒。
- HUD：`CitySpeedometer.vue` 多一條油量條，只在開船時顯示。油量只在開船的人那個分頁算。
- 測試：耗油、熄火、加油都寫在 `boat.test.ts`。

### 4.5 軍港與航空母艦（B-2）
- 海岸一段圍起來當軍港（圍籬、哨塔、夜晚探照燈）。航母第一版**固定停泊**，用方塊自己拼（找不到合用的免費模型）。
- 甲板可以走（照 `rail.ts` 的局部座標）。接駁快艇或舷梯上艦。

### 4.6 艦砲（B-2）
- 走到砲塔旁按 `F` 操作：A/D 轉砲塔，W/S 或滾輪調仰角（＝遠近）；海面上畫預估落點圈，HUD 顯示距離。
- 按 `V` 切鏡頭：近＝砲塔後方的第三人稱；遠＝從上空看落點區。
- 新增 `shell.ts`（純函式）：拋物線軌跡與落點；**落點超過 `beachArea` 往陸地的邊就夾在那條邊上（D4）**。落水濺水柱，命中走 `combat.ts` 的爆炸（半徑比火箭大），冷卻幾秒。
- 驗收：仰角拉到最大，落點仍停在沙灘上；`shell.test.ts` 測射程夾限。

### 4.7 海上通緝與海軍（D5）
- `wanted.ts` 加 `Crime`（例如 `seaAttack`）：人在 `seaArea` 裡（含船上、甲板上）開火或攻擊就加星。
- 新增 `navy.ts`（照 `police.ts`）：依星數派巡邏快艇，3 星加艦載直升機（用 `heli.ts`）；海軍只在海上追，不會上岸（D3 的精神）。
- 玩家上岸後海軍停在岸邊；陸上警察要不要接手追，見 §6 Q3。

### 4.8 海怪（C，接同事的怪獸模式）
- 呼叫、攻擊用 §3 的共用指令；`habitat: 'sea'`，只能待在 `seaArea`（D3）。
- 自然出現：遊戲日當種子，每天 0～2 次；出現前 10 秒預警（海面冒泡、陰影、低頻聲、軍港警報、HUD 提示）。AI 與血量由主機算。
- **北海巨妖型**：本體半沉、6～8 隻觸手；觸手纏船往下拉（拉沉＝船爆、人落水）、橫掃甲板；每隻觸手各有血量，全部打斷才露出弱點。
- **利維坦型**：在外海繞大圈，週期性潛水再從下方衝出（落點掀大浪推船、甩尾）；只有浮出水面時打得到，潛水時看得到陰影，給艦砲預判。
- 打倒走 `CityKillFeed` 全城廣播。

### 4.9 海戰機制（D，參考刺客教條）
船上加：左右舷齊射（按住越久射越遠）、郵輪 1／2／3 檔、撞擊（`rammed`）、受擊前按鍵減傷。浪大時（雨天）晃得更厲害、更難瞄。

## 5. 素材（2026-11-15 已調查／核對；先檢查 repo 再按需取用）

> **資產取得順序：** 先確認最新 Git 中 `web/public/models/` 與 `web/public/sounds/` 是否已有相同素材及授權檔 → 已有就重用 → 沒有才從本節指定來源按需下載。原文件的「已下載核對」是 2026-11-15 的歷史查核結果，**不等於素材目前已納入 repo**。禁止為了本段工作批次下載全表、重複蒐尋備選素材；網址失效、檔案不相容或授權無法確認時才針對該項重新查證。任何新納入的檔案都應確認正常載入、無重複、授權符合 §1 D7。

**放法**：Kenney 的 glb 引用外部 `Textures/colormap.png`，整包照 `web/public/models/city-kit-*` 的樣子放（只複製要用的 glb＋`Textures/colormap.png`＋`License.txt`）；Poly Pizza 的放進既有 `web/public/models/poly-pizza/`，在它的 `License.txt` 照現有格式加一行（CC-BY 要寫作者）。只複製用得到的檔，**做到哪段才放哪段的素材**。

**下載**：Kenney 頁面擋 curl 預設 UA，要帶 `-A Mozilla/5.0` 與 cookie：先 GET `https://kenney.nl/assets/<套件>`，從 HTML 取 `data-download-id='<hex>'`，再帶 `Referer` GET `https://kenney.nl/download-link/<hex>` 拿 JSON 的 `url`（有期限）下載 zip；glb 在 zip 的 `Models/GLB format/`（furniture、nature 是 `Models/GLTF format/*.glb`，貼圖內嵌）。Poly Pizza 直接抓下表的 `static.poly.pizza` 網址。

### 5.1 選定

| 用途（段落） | 檔案 | 來源／授權 | 大小・面數 |
|---|---|---|---|
| 郵輪（4.3） | `ship-ocean-liner.glb`（候補 `ship-ocean-liner-small`） | Kenney Watercraft Kit，CC0 | 223K |
| 快艇（4.3） | `boat-speed-a`～`boat-speed-j` 挑 2～3 款 | 同上 | 15～25K |
| 碼頭棧板（4.3） | `ramp.glb`、`ramp-wide.glb`（預覽圖裡的木棧板） | 同上 | 15K |
| 浮標、航道（4.3） | `buoy.glb`、`buoy-flag.glb` | 同上 | 12～22K |
| 港邊貨櫃、雜物（4.5） | `cargo-container-a/b/c`、`cargo-pile-a/b` | 同上 | 16～35K |
| 海軍巡邏艇（4.7） | `boat-tug-a/b`（灰色、有砲塔外型）；或下面 Zsky 那艘 | 同上 | 33～41K |
| 艦砲砲身、砲彈（4.6） | `cannon.glb`、`cannon-ball.glb` | Kenney Pirate Kit，CC0 | 24K、7K |
| 舷側齊射砲（4.9） | `cannon-mobile.glb` | 同上 | 43K |
| 哨塔（4.5） | `tower-watch.glb` | 同上 | 21K |
| 海灘椰子樹、礁石（4.1） | `palm-straight`、`palm-bend`、`rocks-sand-a/b/c` | 同上 | 36～57K |
| 咖啡廳露台家具（4.1） | `tableRound`、`chairRounded`、`stoolBar`、`kitchenBar`、`kitchenCoffeeMachine`、`lampRoundFloor`、`pottedPlant` | Kenney Furniture Kit，CC0（貼圖內嵌） | 小 |
| 軍港圍籬（4.5） | `fence_simpleHigh`、`fence_gate` | Kenney Nature Kit，CC0 | 小 |
| 海軍巡邏艇（4.7，二選一） | 「Military Boat」by Zsky — https://poly.pizza/m/wouBxOe3CD ・ `https://static.poly.pizza/3b5c82a5-b06e-4408-9db9-0d953ca1028a.glb` | CC-BY 3.0 | 68K・868 |
| 巨妖觸手（4.8） | 「Tentacle」by Quaternius — https://poly.pizza/m/BR1vpIvvvv | CC0，**內含 4 段動畫** | 297K・3.9k |
| 巨妖本體（4.8） | 「Giant Squid」by S. Paul Michael — https://poly.pizza/m/09Uxw60zbm_ | CC-BY 3.0 | 481K・12.8k |
| 利維坦（4.8） | 「Plesiomonster」by Hoai Nguyen — https://poly.pizza/m/b_5BD7wdBol | CC-BY 3.0 | 731K・9.1k |
| 利維坦（輕量候補） | 「Whale」by sirkitree — https://poly.pizza/m/fo1MBzTFRZ3 | CC-BY 3.0 | 172K・2.1k |
| 海面（4.1） | three `examples/jsm/objects/Water.js`＋`waternormals.jpg`（three repo `examples/textures/`） | MIT | — |
| 航母（4.5） | 沒有合用的免費模型 → 程式拼方塊 | — | — |
| 星空、煙火、浪花、尾浪、水柱 | 程式產生 | — | — |

### 5.2 看過、不用

| 素材 | 不用的原因 |
|---|---|
| Quaternius「Cruise Ship」（CC0，858 面）、Poly by Google「Cruise liner」（CC-BY） | Kenney 郵輪跟城市既有 Kenney 建築同風格，優先用 Kenney |
| Quaternius「Small Ship」（5.6k 面）、「Lifeboat」 | 快艇已有 Kenney 十款 |
| Thomas de Rivaz「Simple Battleship」（CC-BY） | 航母自己拼；只當外型參考 |
| Quaternius「Sea Monster Scene」（1.5MB、35k 面） | 太重；只當巨妖構圖參考 |
| jeremy「Killer whale」（CC-BY，500 面） | 跟利維坦重疊；之後要做海上生態再拿 |
| Kenney Pirate Kit 的海盜船、鬼船 | D8：不要做成海盜／刺客教條風 |

### 5.3 音效（D7：只有這幾個用音檔，其他合成）

來源都是 Freesound，搜尋時已篩 CC0，單頁也確認是「Creative Commons 0」。下載用試聽檔（`https://cdn.freesound.org/previews/<編號÷1000>/<編號>_<作者編號>-hq.mp3`，不用登入）；原始檔要登入才能下載，用不到。
放 `web/public/sounds/sea/`，附 `License.txt`（CC0 不用標作者，照慣例仍列出處）。**放進 repo 前用 ffmpeg 剪短、轉單聲道 96kbps**，原檔太長太大。

| 用途 | 來源 | 原長 | 處理 |
|---|---|---|---|
| 海浪環境音（咖啡廳、沙灘） | 「Ocean Waves on Beach」by goochiano — https://freesound.org/people/goochiano/sounds/623052/ | 2:03（2.8MB） | 剪一段 20～30 秒、頭尾交叉淡入淡出做成無縫循環 |
| 海浪（平靜，夜晚、候補） | 「waves ocean or lake light lap at rocks」by kyles — https://freesound.org/people/kyles/sounds/451535/ | 2:42 | 同上 |
| 海鷗（白天，隨機播） | 「seagull 2 fx」by Snapper4298 — https://freesound.org/people/Snapper4298/sounds/166710/ ；單聲「Seagull single call」by steaq — https://freesound.org/people/steaq/sounds/263786/ | 15 秒／0.4 秒 | 第一個切成 3～4 聲，隨機挑、隨機音高 |
| 船笛（郵輪進出港、軍港警報前導） | 「Fog Horn」by qubodup — https://freesound.org/people/qubodup/sounds/181949/ | 5 秒 | 原樣 |
| 海怪吼叫（巨妖、利維坦浮出） | 「Sea Creature Roar」by Bikkit99 — https://freesound.org/people/Bikkit99/sounds/837799/ | 11 秒 | 剪 2～3 段；降音高給利維坦 |
| 利維坦水下低鳴（預警） | 「Whalesong」by taure — https://freesound.org/people/taure/sounds/361423/ | 46 秒 | 剪 10～15 秒、降音高、低通 |

**合成（照 `sacredSound.ts` 的寫法）**：船引擎（快艇高、郵輪低，油量 20% 以下變調）、艦砲、落水水柱、爆炸、軍港警報、煙火「咻—碰」、尾浪、齊射。

### 5.4 2D 模式的替代畫法（D9，給同事的 2D 模式用）

| 3D 的東西 | 2D 畫法 | 來源 |
|---|---|---|
| 海面、沙灘、海岸線 | 俯視地磚：水、沙、水沙交界轉角（64×64） | Kenney **Pirate Pack**（2D，CC0）— https://kenney.nl/assets/pirate-pack ，`PNG/Default size/Tiles/` |
| 落水水柱、爆炸、砲彈 | `Effects/explosion*.png`、`Ship parts/cannonBall.png` | 同上 |
| 郵輪、快艇、海軍艇、航母 | **用 3D 模型俯視算繪成 PNG**（正交相機正上方拍一張，透明背景），2D 跟 3D 一看就是同一艘；航母是程式拼的，同樣拍 | 本延伸的 glb，沒有新授權問題 |
| 巨妖、利維坦 | 同上俯視算繪；利維坦潛水時（`state: 'dive'`）畫半透明深色橢圓陰影 | 同上 |
| 碼頭、加油機、軍港 | 碼頭用 Pirate Pack 的木棧板地磚；加油機、軍港用 canvas 畫圖示（照 `mapDraw.ts` 的 `selfIcon` 寫法） | 同上／程式 |
| 煙火 | canvas 畫放射狀彩色圓點、淡出 | 程式 |

Pirate Pack 的船是海盜船（骷髏旗），**D8 不用**；只拿地磚和特效。

### 5.5 外部素材站的注意事項

- **itch.io**：免費素材很多，但**每個素材的授權各寫各的**（CC0、CC-BY、「免費但不可商用」、甚至沒寫），站上沒有授權篩選，要一個個點進去看頁面的授權欄或說明。指令列抓取會被 Cloudflare 擋（403），要用瀏覽器開。
- **itch.io 的 `tag-pokemon`（使用者 2026-11-15 問過）**：多半是寶可夢風格的同人地磚／角色，很多直接沿用任天堂的角色或美術，**不能用**（侵權、也違反「不重製現有遊戲」）；只有作者明寫 CC0／CC-BY 3.0、而且是原創美術的才考慮。
- 優先順序：Kenney（全 CC0、風格跟城市一致）→ Quaternius（CC0）→ Poly Pizza（CC0／CC-BY，看單頁）→ Freesound（篩 CC0）→ itch.io（逐一確認）。

## 6. 還沒定（做到那段才問，問完回來把答案搬到 §1）

> **本節的「建議」不是已決策。** Agent 不得把建議當作使用者同意的選項。僅在該問題會阻擋當前段落時詢問；確定後將答案寫入 §1，從本節移除或註記已解決。Q1 與 §4.1 的日落驗收直接相關；未定前不能以任意改變太陽方向當作已完成。

| # | 問題 | 建議 |
|---|---|---|
| Q1 | ~~已決定，見 D11~~ 日落在 +x；海照 D1 在機場順時針那側（機場在東時海在南），咖啡廳看出去不是正對日落 | 把 `sunPosition` 的方位改成「日落落在海那一側」（太陽、月亮整條軌跡跟著轉；純視覺、有測試），讀 `airSide` 決定 |
| Q2 | 「海上攻擊一律通緝」包不包括打海怪、用海軍自己的艦砲？ | 打海怪、海怪出現期間用艦砲不算（2026-11-16 S147 使用者決定：會開的軍艦砲塔開砲一律不算；小船船砲照舊算） |
| Q3 | 被海軍追的人上岸後：通緝延續給陸上警察，還是海陸分開算？ | 星數共用，上岸改由警察追 |
| Q4 | 航母甲板的戰機要不要能起飛？ | 第二版再做 |
| Q5 | ~~已決定，見 D12~~ 碼頭由同事還是本延伸放？ | 本延伸放（船、加油機都在這裡） |
| Q6 | 同事的 2D 模式要用地磚還是向量畫海？俯視算繪的 PNG 在 build 時產生還是先算好放進 repo？ | 地磚＋先算好放進 repo（不用在 build 跑 WebGL） |

## 7. 建議拆段

> 以下為**建議順序，不是實際進度**。接手時先查遠端最新版進度表及程式碼，再判斷哪些已完成／已在做／可開始。依賴若因同事進度不同而改變，記錄理由後調整順序；開段落前依根目錄 `CLAUDE.md` 分配唯一段落號。

| 順序 | 內容 | 依賴 |
|---|---|---|
| 1 | 海面日落＋咖啡廳（4.1） | 同事的 `seaArea`、Q1 |
| 2 | 星空＋煙火（4.2） | 無（可最先做） |
| 3 | 碼頭與船（4.3） | 1 |
| 4 | 燃料（4.4） | 3 |
| 5 | 軍港與航母（4.5） | 1 |
| 6 | 艦砲（4.6） | 5、`beachArea` |
| 7 | 海上通緝與海軍（4.7） | 3、6、Q2、Q3 |
| 8 | 北海巨妖（4.8） | 6、同事的怪獸指令 |
| 9 | 利維坦（4.8） | 8 |
| 10 | 海戰機制（4.9） | 3、6 |

## 8. 每段可直接交給 Agent 的任務模板

```text
本次只處理：§4.<段號> <功能名稱>。

先遵照本文件 §0：讀根目錄 CLAUDE.md、確認 Git 遠端最新狀態、核對進度表與實際程式碼。
不要直接依規格假定某個函式／素材已存在，也不要重新掃描整個專案。

讀取範圍：§1、§2 本段相關列、§3 本段相關介面、§4.<段號>、必要的 §5／§6／§7。
先簡短說明已存在的功能、最小修改範圍、依賴和阻擋項，再依根目錄 CLAUDE.md 完成此段既有開發流程。
不要推翻已定決策，不要把 §6 的建議當作決定，不要越界修改同事負責的模組。
完成後回報：本段 commit／變更檔案、驗收與測試結果、尚未完成的整合事項、文件／進度更新。
```

## 9. 維護與判定規則

| 資訊 | 真正的依據 | 更新時機 |
|---|---|---|
| 產品需求、限制與授權政策 | §1 已定決策 | 使用者明確變更決策 |
| 目前已有哪些功能 | Git 最新工作基準上的實際程式碼 | 每次接手先查 |
| 段落狀態、編號及工作流程 | 根目錄 `CLAUDE.md` 指定的遠端設計文件 | 開段落前、完成段落時 |
| 程式位置與函式介面 | 現行程式碼，§2 只當索引 | 發現遷移／重構時 |
| 海區、怪獸、2D 整合介面 | 同事實際提交的型別與函式；§3 為草案 | 整合前確認、整合後寫回 |
| 素材是否存在 | 當前 repo 內容與授權文件 | 使用素材前確認 |
| 未決定的設計問題 | §6（僅是問題及建議） | 確定後移至 §1 |

**完成定義：** 功能符合 §1 和對應 §4.x、與最新程式碼整合、不重複建置、測試及驗收有紀錄、遵守根目錄 `CLAUDE.md` 的完整流程。沒有完成以上事項，不得僅因「程式可編譯」就標記為完成。

## 2026-11-16 接續決策

- 暫不加入燃料限制，燃料與加油延後。
- 多艘玩家船（目前 2 郵輪、3 快艇）；船提速，保留大船較慢與慣性差異，V 切駕駛／追蹤視角。
- 海陸共用通緝星數，上岸警察接手；海上攻擊與碰撞軍方船隻增加通緝。Q2/Q3 依此執行，海怪不另設免責例外。
- 闖入軍港燈塔警戒區時，白色探照燈變成紅色警告光。
- 優先完成海戰預覽並提交，接著做海上怪獸模式。
