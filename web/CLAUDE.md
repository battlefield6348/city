# web/

- S204：住家遊戲室的兩款街機是延遲載入的 Canvas 遊戲，入口與規則見 `src/city/arcade/CLAUDE.md`；建置會輸出獨立的 duel／brawl chunk。

- S191：城市 Hop 叫車整合，沿用現有前端與多人車流主機；核心在 `src/city/hop/`，不增加後端端點。

Vue 3 前端（Vite + TypeScript + naive-ui + pinia + vue-router）。結構與版本照團隊 `categorized-push/efai-pd-smart-888plus-admin` 的 create-vue 架構精簡而來。

## 關鍵檔案

- `vite.config.ts`：dev server 跑在 5173；`/api/`（結尾要有斜線，跟 nginx 一樣，不然 `/api-docs` 這種前端頁面也會被轉給 API；含 `ws: true`，即時同步的 `/api/ws` 也走這裡）、`/healthz` 代理到 `VITE_API_ORIGIN`（預設 `http://localhost:8080`）；`server.fs.allow` 多放行 `../docs`（`ApiDocsView` 讀 repo 根目錄的 `docs/api.md`）；改了 vite.config 要重開 dev server
  - S160 `tvMedia` 外掛（城市電玩小屋電視用）：dev／preview 在 `/tv-media/<檔名>` 直接送 repo 根目錄 `deploy/assets` 裡的檔案（支援 Range，只收單一檔名、擋 `..` 與子目錄），`build` 結束時整個複製到 `dist/tv-media`
  - 正式 build 設 `esbuild.minifyIdentifiers: false`（2026-11-24 部署 build 失敗）：esbuild 把變數改名成 `of`，產生 `of/2`，Vite 7.3 內建的舊版 es-module-lexer 當成正規表示式、報 `Parse error @:行:列`（acorn、Rollup、新版 lexer 都解析得過，只有它不行）；改名照整個 chunk 分配，任何改動都可能撞上，所以整個關掉（CityView gzip 多約 86 KB）。Vite 內建 lexer 升到 2.x 再拿掉
  - **驗 build 要開遊玩模式**：`VITE_PLAY_MODE=on npm run build`（部署就是開著的）；沒開時城市玩法大多被 tree-shake 掉，上面那種錯根本不會出現。最保險是照部署跑 `docker build -f deploy/web.Dockerfile --build-arg VITE_PLAY_MODE=on .`
- `index.html`：`<head>` 裡有一段 inline script，JS 載入前就照 localStorage `iini.theme` 與系統深淺色設好 `<html data-theme>`，深色時先塗 `#101014` 底，重新整理不會閃白；判斷規則要跟 `src/stores/theme.ts` 一致，改一邊要改另一邊
- `env.d.ts`：Vite 型別與 `VITE_PLAY_MODE`（S52 遊玩模式，`src/play.ts` 讀）、`VITE_BENCH`（S209，`on` 時正式建置也能用網址 `?bench` 跑城市效能基準，見 `src/city/bench.ts`；部署不要開）、`VITE_RETRO`（S213，`on` 時正式建置的畫面按鈕多 Retro 2.5D，見 `src/play.ts`；各項功能適配完成前部署不要開）；開發時寫在 `web/.env.local`（已 gitignore），改了要重開 dev server
- `src/main.ts`：掛 pinia 與 router
- `src/App.vue`：naive-ui 外框（頁首 + 內容區）；S89 在主題與訊息 provider 內掛載 `issues/CompletionPrompt.vue`，共用父工單完成前的子單確認視窗
- `src/router/index.ts`：路由表，頁面一律 lazy import
- `src/views/HomeView.vue`：首頁，打 `/healthz` 顯示 API 狀態
- `src/city/`：城市玩法；S147 的一發彈藥限制只屬於軍艦砲塔，郵輪與快艇仍可在共用冷卻後持續開火
- `public/`：原樣複製進 `dist` 根目錄的靜態檔（nginx 直接提供；`/models/`、`/sprites/` 快取一天，原地換掉同名模型時舊分頁最多晚一天拿到，要立刻生效就換檔名，見 `deploy/CLAUDE.md`）；目前只有 3D 城市的模型：建築與樹、花台 `public/models/city-kit-suburban/`、大樓與摩天樓 `public/models/city-kit-commercial/`、行走第三人稱的角色 `public/models/mini-characters/`（12 個角色與 `Previews/` 預覽圖）、補血零食 `public/models/food-kit/`（只放用到的 glb）、販賣機 `public/models/mini-arcade/`（只放 `vending-machine.glb`）、城裡街道的零件與路燈、紅綠燈、指示牌、施工路障 `public/models/city-kit-roads/`（S44，只放用到的 glb 與 `Textures/colormap.png`）（都是 Kenney，CC0，各附 `License.txt`）；2D 像素城市（S125）的素材 `public/sprites/kenney-rpg-urban/`（Kenney RPG Urban Pack，CC0，只放 `tilemap_packed.png` 與 `License.txt`，格號表在 `src/city/pixel/grid.ts`）；直升機、小飛機、摩托車、路上全部的汽車、全部武器 `public/models/poly-pizza/`（S41、S43、S45、S46；2026-11-03 換武器、拿掉客機；城市居民 S53 跟玩家共用 `mini-characters/`；Quaternius 的汽車是 CC0，其他Poly Pizza，**CC-BY 3.0 要標示作者**，作者與來源寫在同一層的 `License.txt`，換模型時要一起改），用法見 `src/city/CLAUDE.md`

## 慣例與約束

- import 用 `@/` 別名指向 `src/`
- `npm run build` 會同時跑 `vue-tsc` 型別檢查（`noUncheckedIndexedAccess` 開著）
- 單元測試用 vitest：`npm test`（`vitest run`），測試檔放在被測檔旁邊 `*.test.ts`
- 尚未加 eslint / oxlint

- 工單操作 S51：單清單支援常用欄位直接修改；新增單支援選填與連續建立；負責人篩選複選、快捷切換與依帳號儲存條件；Backlog 同步可直接指派，負責人下拉首項「指派給我」；個人配色圓點與類型彩色標籤均支援淺深色。

- S89 補充：Backlog「依負責人分區塊」預設關閉，已完成子任務展開列比照父列淡化；S90 提高城市夜間背光面可辨識度、右上按鈕使用主題底色，詳見 `src/city/CLAUDE.md` 與 `src/views/CLAUDE.md`。

## 與上層的關係

開發時依賴根目錄 `docker compose up` 起的 API；正式環境由 nginx 提供（S9）。

- S91～S94 本機變更：城市離線清理、程序竹叢／庭園樹、日月星空與樹冠落葉、附件列表與共用詳情標題。落葉翻轉與大小變化已由使用者確認；正式規格與驗證限制見設計文件對應段落。本輪依 S91～S94 收尾。

- S101：單清單改為 Backlog 風格緊湊父子列，保留表頭、上方分頁，加入預設展開與子任務負責人篩選；到期日完整年月日、無 icon、僅未完成逾期標紅。無後端或部署設定變更。

- S122：八卦山使用附署名的 Park Info Board（CC-BY 3.0），手機八卦板唯讀並跟隨深淺主題；發文需到山頂。

- S122 後續已完成：修正傳聞板深淺模式、補底部說明排版；牌上暖燈與近距離增亮；人口每則一人／每三則一鬼、各十；八卦山／纜車開放攻擊、群眾受擊後重生與狀態同步。623 項前端測試及建置通過，實際戰鬥、雙人同步與燈光待遊玩驗收。

- S126：`public/models/poly-pizza/` 加 `trex.glb`（Quaternius，CC0，變身怪獸）、`tank.glb`（Poly by Google，CC-BY 3.0）、`fighter.glb`（jeremy，CC-BY 3.0），作者寫在同層 `License.txt`

- S130：`public/guild/` 是冒險者公會的素材（`assets/` Ninja Adventure Asset Pack，CC0；`fonts/` 俐方體 11 號，OFL），程式在 `src/guild/`。

- S132：`public/textures/waternormals.jpg` 是海面細紋的法線貼圖（three.js 範例原檔，MIT，作者寫在同層 `License.txt`），`src/city/beachModel.ts` 用。

- S139：`public/models/watercraft-kit/` 是碼頭與船（Kenney Watercraft Kit，CC0，`License.txt` 照原檔；只放用到的 glb 與 `Textures/colormap.png`：`ship-ocean-liner` 郵輪、`boat-speed-a` 快艇、`ramp` 棧板、`buoy`／`buoy-flag` 浮標），`src/city/boatModel.ts` 用；之後的段落（軍港等）從同一包加 glb 放同一層。

- S140：軍港與軍艦的模型：`public/models/watercraft-kit/`（Kenney Watercraft Kit，CC0：貨櫃、散貨、`ramp`，`Textures/colormap.png`、`License.txt` 原樣複製）、`public/models/pirate-kit/`（Kenney Pirate Kit，CC0：`tower-base`、`tower-watch`）、`nature-kit/` 多 `fence_simpleHigh`、`fence_gate`、`poly-pizza/battleship.glb`（「low poly battleship」by angelo raffaele Catalano，CC-BY 3.0，作者寫在同層 `License.txt`）

- S138～S140 整合：2D 海岸使用像素地面取代 3D 沙灘與海床；航行範圍內都有像素海面。船舶碰撞與倒退同步見 `src/city/CLAUDE.md`。

- S142 海戰第一版：新增 Kenney Pirate Kit CC0 `cannon.glb`，`shell.ts` 彈道與射程限制、`seaCombat.ts` 艦砲模型／HUD／水柱；聲音沿用 Web Audio 合成。

- S145：`public/models/sea-monsters/`（海怪與海軍模型，Quaternius CC0／Poly Pizza CC-BY 3.0；2026-11-17 加怪蝠 `bat.glb`，Quaternius CC0）、`public/sounds/sea/`（Freesound CC0 吼聲），作者寫在同層 `License.txt`
- S146：`public/models/city-kit-industrial/` 是軍港的倉庫與海軍司令部（Kenney City Kit Industrial 2.0，CC0，`License.txt` 照原檔；只放 `building-s`、`building-a` 與 `Textures/colormap.png`），`src/city/portModel.ts` 用。

- S191：`public/models/poly-pizza/ambulance.glb`（「Ambulance」by jeremy，CC-BY 3.0，Hop 阿伯事故用），作者寫在同層 `License.txt`
- S158：`public/models/poly-pizza/` 加 `bicycle.glb`、`scooter.glb`（jeremy，CC-BY 3.0）、`bench.glb`（Quaternius，CC0），作者寫在同層 `License.txt`；海邊自行車道用
- S159：`public/models/poly-pizza/exclamation.glb`（Quaternius「Cube Exclamation」，CC0），頭上冒的驚嘆號只用其中一面，作者寫在同層 `License.txt`
- S162～S163：`public/models/office/` 是 OFFICE 室內家具與辦公椅（Kenney、Quaternius，CC0；來源寫在同層 `License.txt`），`src/city/officeModel.ts` 用
- S160 住家：`public/models/home/` 包含住家室內家具與 Poly Pizza CC-BY 遊戲主機（Grab3D 豪宅／車庫外殼 S160 整合時已移除）（作者與來源寫在同層 `License.txt`），另外共用 `office/` 的幾件；載入、縮放、遊戲室 RGB 與屋內外切換在 `src/city/costcoModel.ts`

- S172 住家二樓與自動車庫門已實作、待遊玩驗收：書房、主臥、更衣室與主浴開放，車庫門靠近升起、離開延時關閉並防夾；規格與驗證見主設計文件 S172、`web/src/city/CLAUDE.md`。

- S173 客廳影片按觀看位置載入：屋外只同步狀態、進屋建立 YouTube、離開或切 2D 卸載，回屋對齊共用進度；兩分頁生命週期驗證通過，真實串流與雙人遊玩待驗收。

- S174 快逃電腦已實作：經典 Windows 重複視窗效果，最多 36 窗，E／Esc 離開；瀏覽器九項操作驗證與建置通過，待使用者遊玩確認。見主設計文件 S174 與城市交接文件。

- S183 三款 App 的 151 張原始素材在 `public/peach/assets/`（base／trends），圖檔與使用者 ZIP 逐位元核對。不是 Kenney CC0，也不是遊戲截圖；授權及發布限制在 `docs/peachos-assets/` 與 `src/city/peach/data/` 保留。未核准內容僅開發模式顯示。
- S188：`public/sounds/titan/theme.mp3` 巨人變身時城裡的人播放的音樂（使用者 2026-11-26 提供），來源與授權未記錄，見同層 `License.txt`
- 2026-12-01：`public/sounds/titanic/theme.mp3` 郵輪沉船時船上的人聽到的音樂（使用者提供），來源與授權未記錄，見同層 `License.txt`
- S197：`public/textures/scout/emblem.png` 鉤索兵披風背後的徽章（使用者 2026-11-26 提供的圖，去白底裁切），來源與授權沒記錄，見同層 `License.txt`；`src/city/scoutModel.ts` 用
- S202：`public/models/poly-pizza/sprayer.glb`（milanesa0639）、`hose-reel.glb`（J-Toastie），CC-BY 3.0，後院幫寵物豬洗澡的噴壺與水管捲盤，作者寫在同層 `License.txt`
- S205：`public/flight/<航線>/`（`photo.jpg`、`height.bin`、`meta.json`）是景點航線地標一帶的航空照片與標高：`fuji/` 國土地理院、`yushan/` 內政部國土測繪中心照片＋USGS SRTM 地形（出典要標示，見各自的 `License.txt`），由 `tools/fetch-flight-terrain.cjs` 產生，`src/city/flight/terrain.ts` 讀
- S222／S224：`public/models/poly-pizza/` 加展廳六台車（classic-super、muscle-modern、muscle-classic、jdm-gt、jdm-rotary、luxury-sedan，CC-BY 3.0，作者在同層 `License.txt`）；`public/models/car-kit/`（Kenney Car Kit 3.1，CC0）四種輪子與兩種尾翼給改裝用；`public/models/home/` 加計算機（smallbigsquare，CC0）與衛生紙盒（CreativeTrio，CC0）
- S226：`public/models/poly-pizza/` 加台灣常見車款 scooter125、one-ton、city-car、taxi-tw、city-bus（CC-BY 3.0，作者在同層 `License.txt`）；`public/models/car-kit/` 加 `truck-flat`（發財車）、`garbage-truck`（Kenney，CC0）

- S225：`public/models/cyberpunk-kit/cyberpunk-kit.glb`（Quaternius Cyberpunk Game Kit，CC0，只合併用到的 17 個招牌、冷氣、天線、電視，清單在同層 `License.txt`），賽博龐克城市的外牆裝飾，`src/city/cyberpunkModel.ts` 用
- S232：`public/models/fantasy-town-kit/`（Kenney Fantasy Town Kit 2.0，CC0，只放用到的 14 個零件 glb 與 `Textures/colormap.png`，清單在同層 `License.txt`），巨人城的工單房子、石塔、市政廳、油燈路燈，`src/city/medievalCity.ts` 列零件、`CityScene` 合併畫
- S229：`public/models/castle-kit/`（Kenney Castle Kit 2.0，CC0，只放 18 個 glb 與 `Textures/colormap.png`、`License.txt` 照原檔）、`public/models/graveyard-kit/`（Kenney Graveyard Kit 5.0，CC0，只放燈籠兩款與蠟燭），魔法學院城的屋頂尖塔、學院城堡與浮空燈籠，`src/city/magicModel.ts` 用；兩包都從 OpenGameArt 的 Kenney 鏡像下載（kenney.nl 擋自動下載）
- S229 外觀第二輪：`public/models/magic-town/`（Quaternius「Tree Light」兩款 CC0、Google Data Arts Team「Flying Owl」CC-BY 3.0，作者寫在同層 `License.txt`）是魔法城行道樹與貓頭鷹；`public/textures/stone-paving/`（ambientCG PavingStones070／054，CC0，縮成 512）是石板路貼圖；`graveyard-kit/` 的 `candle` 也拿來當浮空蠟燭。都由 `src/city/magicModel.ts` 用
- GitHub Pages 展示版：`vite.config.ts` 的 `base` 讀 `VITE_BASE`（預設 `/`），路由用 `createWebHistory(BASE_URL)`；**程式裡引用 `public/` 的檔案一律加 `import.meta.env.BASE_URL` 前綴**，寫死 `/models/...` 在 Pages（`/<repo>/`）底下會 404；`VITE_STATIC=on` 見 `src/api/CLAUDE.md`、`docs/deploy.md`。
- S229 噬光幽影：`public/models/wraith/`（Google Data Arts Team「Rising Shadow Man」CC-BY 3.0、Mint「Ghost Character」AI 生成 CC0，作者寫在同層 `License.txt`），`src/city/shadowWraith.ts` 用

- S250 神羅天征獎勵披風使用 public/textures/storm.svg，來源登記於 docs/city-asset-registry。

- S250 魔法城火水對波需要支援 element 的 API，使用 VITE_PLAY_MODE=on。手持書新增水球畫法。

- S251 魔法城掃帚及粒子測試可跑 `npm test -- src/city/magic.test.ts src/city/spellView.test.ts`。

- S251 遠端角色動畫降頻測試可跑 `npm test -- src/city/magicAnimation.test.ts`。

- S251 破壞、復原、斬擊資源釋放可跑 `npm test -- src/city/ruinModel.test.ts`。

- S251 魔法城多人法術測試涵蓋 spellView、magicAnimation 和 spells/blackHole。

- S251 魔法城星盤和極光由 Canvas 繪製，未增加外部素材下載。

- S251 魔法城星光轟炸改為身旁法陣輪射五秒，光束碰撞爆炸，長時間遊玩測試見主設計文件。

- S251 星光轟炸沿用帳號個人色，集火時共用重爆。

- S251 星光轟炸衝擊環依蓄力展開至傷害半徑。
