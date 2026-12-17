# 全城素材清冊

S212 建立（Retro 2.5D 路線圖階段 04）。記錄城市用到的每一包外部素材的來源、作者、授權與在 Classic 3D／Retro 2.5D 的使用狀態，給發布前的授權檢查與之後新增素材時對照。

- **資料在 `docs/city-asset-registry.json`**（機器可讀，這份的總表是照它整理的；改了一邊要改另一邊）。`web/src/assetRegistry.test.ts` 檢查：`web/public` 頂層沒有沒分類的目錄、每個素材目錄都有登記、登記的路徑與授權檔存在、這份總表的編號路徑狀態跟 JSON 一樣、逐檔寫作者的目錄（`poly-pizza`、`home`、`office`、`sprites/sea`）每個模型都寫進授權檔——新加素材沒登記、CC-BY 模型沒寫作者，測試會失敗。
- 各素材包原本的 `License.txt` 照舊保留；料理（`web/public/models/home-cooking/OFFICIAL_ASSETS.md`）與街機（`web/src/city/arcade/OFFICIAL_ASSETS.md`）的逐檔紀錄也保留，這份只到「包」的層級，逐檔作者看各自的授權檔。
- 盤點日期：2026-11-30。授權狀態只看了授權檔與專案內紀錄，沒有上網重新核對素材網站。

## 欄位

| 欄位 | 意思 |
|---|---|
| 編號 | 清冊裡的代號（JSON 的 `id`） |
| 路徑、授權檔 | 相對 `web/public` |
| Classic 3D | 目前 3D 畫面用不用（現有俯視 2D 專用的標「不使用」） |
| Retro | Retro 2.5D（使用者 2026-11-30 選方案 B：沿用 3D 素材，套 Retro 畫面處理）怎麼處理：**沿用**、**退場**（只服務現有 2D，階段 16 跟 `pixel/` 一起移除）、**不適用**（獨立畫面，不受城市畫面模式影響） |
| 授權狀態 | **通過**（CC0 等，有授權檔）、**需標示作者**（CC-BY）、**需標示出處**、**缺授權檔**、**來源不明**、**AI 生成未宣告授權**、**第三方著作權**、**再散布待確認** |

## 總表

| 編號 | 素材包 | 作者 | 授權 | 版本／日期 | 路徑 | 授權檔 | 用在哪 | Classic 3D | Retro | 授權狀態 | 備註 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `kenney-city-commercial` | City Kit Commercial | Kenney | CC0 | 2.1（2025-07-21） | `models/city-kit-commercial` | `models/city-kit-commercial/License.txt` | 工單建築的大樓與摩天樓 | 使用中 | 沿用 | 通過 |  |
| `kenney-city-suburban` | City Kit Suburban | Kenney | CC0 | 2.0（2025-04-23） | `models/city-kit-suburban` | `models/city-kit-suburban/License.txt` | 工單建築的住宅、街樹、花台 | 使用中 | 沿用 | 通過 |  |
| `kenney-city-roads` | City Kit Roads | Kenney | CC0 | 2.2（2026-10-10） | `models/city-kit-roads` | `models/city-kit-roads/License.txt` | 街道零件、路燈、紅綠燈、指示牌、路障 | 使用中 | 沿用 | 通過 |  |
| `kenney-city-industrial` | City Kit Industrial | Kenney | CC0 | 2.0（2026-08-31） | `models/city-kit-industrial` | `models/city-kit-industrial/License.txt` | 軍港倉庫、海軍司令部（只放兩棟） | 使用中 | 沿用 | 通過 |  |
| `kenney-mini-characters` | Mini Characters 1 | Kenney | CC0 | 1.0（2024-07-17） | `models/mini-characters` | `models/mini-characters/License.txt` | 玩家、居民、NPC、警察、士兵的角色模型 | 使用中 | 沿用 | 通過 | 方案 B 的人物就是這套模型套分段光照 |
| `kenney-nature-kit` | Nature Kit | Kenney | CC0 | 2.1（2024-03-27） | `models/nature-kit` | `models/nature-kit/License.txt` | 圍籬、石頭、棕櫚、松樹（只放 6 檔） | 使用中 | 沿用 | 通過 |  |
| `kenney-food-kit` | Food Kit | Kenney | CC0 | 2.0（2024-06-26） | `models/food-kit` | `models/food-kit/License.txt` | 補血零食、吃瓜群眾的西瓜 | 使用中 | 沿用 | 通過 |  |
| `kenney-food-kit-cooking` | Food Kit（料理用） | Kenney；部分衍生網格為 IINI 自製 | CC0 | 2.0（2024-06-26） | `models/home-cooking` | `models/home-cooking/License.txt` | 住家廚房多人料理的食材與器具 | 使用中 | 沿用 | 通過 | 同層 OFFICIAL_ASSETS.md 還寫著料理沙盒時期的路徑，跟城市實際用法對不上，待整理 |
| `kenney-mini-arcade` | Mini Arcade | Kenney | CC0 | 1.0（2024-07-03） | `models/mini-arcade` | `models/mini-arcade/License.txt` | 販賣機（只放 vending-machine.glb） | 使用中 | 沿用 | 通過 |  |
| `kenney-pirate-kit` | Pirate Kit | Kenney | CC0 | 2.1（2026-02-17） | `models/pirate-kit` | `models/pirate-kit/License.txt` | 艦砲、軍港瞭望塔 | 使用中 | 沿用 | 通過 |  |
| `kenney-car-kit` | Car Kit | Kenney | CC0 | 3.1（2026-04-02） | `models/car-kit` | `models/car-kit/License.txt` | 改裝輪框造型（四種輪子）與尾翼（S224）、發財車 truck-flat 與垃圾車 garbage-truck（S226 台灣常見車款）；只放用到的 glb 與 Textures/colormap.png | 使用中 | 沿用 | 通過 |  |
| `kenney-watercraft-kit` | Watercraft Kit | Kenney | CC0 | 2.1（2024-04-19） | `models/watercraft-kit` | `models/watercraft-kit/License.txt` | 碼頭、郵輪、快艇、浮標、貨櫃 | 使用中 | 沿用 | 通過 |  |
| `poly-pizza-vehicles` | Poly Pizza 載具、武器與城市道具 | Quaternius、Poly by Google、jeremy、Ignition Labs、AdamKokrito、Zsky、Bruno Oliveira、angelo raffaele Catalano、J-Toastie、milanesa0639、CreativeTrio、PuKkBuMXDD、Grzybek、David Sirera、IvOfficial、Thomas Saint Pierre、MilkAndBanana、smallbigsquare、Kay Lousberg 等（逐檔記在授權檔） | CC0 與 CC-BY 3.0 混雜 | 逐檔 | `models/poly-pizza` | `models/poly-pizza/License.txt` | 全部汽車（carKit）、摩托車、腳踏車、滑板車、救護車、直升機、飛機、坦克、戰鬥機、軍艦、武器、魔杖（S229）、纜車、告示牌、噴壺等 | 使用中 | 沿用 | 需標示作者 | carKit 跟 Kenney Car Kit 無關，全部從這裡載。CC-BY 3.0 的要逐檔標示作者，清單以 models/poly-pizza/License.txt 為準：supercar、motorcycle（NSR250R 由它改出）、bicycle、scooter、ambulance、helicopter、jet、tank、fighter、battleship、cablecar、lift-pole、park-info-board、sprayer、hose-reel、S222 地下車庫展廳的 classic-super、muscle-modern、muscle-classic、jdm-gt、jdm-rotary、luxury-sedan，S226 台灣常見車款 scooter125、one-ton、city-car、taxi-tw、city-bus（S226 機車配件 bike-topbox、bike-sidecase、bike-crate 是 CC0），武器只有 pistol、m4、minigun（sniper、bazooka、knife、grenade 是 CC0）；S229 魔法城的魔杖 wand-staff 是 Quaternius「Staff」（CC0）。目前沒有統一的作者標示頁 |
| `home-furniture` | 住家家具 | Poly Pizza 多位作者（Poly by Google、Zsky、Alex Safayan、J-Toastie、sirkitree、alwayshasbean 等）、Kenney、Quaternius、CreativeTrio、smallbigsquare（逐檔記在授權檔） | CC0 與 CC-BY 3.0 混雜 | 2026-11-19～12-01 下載 | `models/home` | `models/home/License.txt` | 住家室內家具、廚房設備、遊戲室主機與遊戲機、泳池躺椅陽傘、寵物豬、貓、電競桌計算機 | 使用中 | 沿用 | 需標示作者 | CC-BY 3.0 的要逐檔標示作者，清單以 models/home/License.txt 為準（流理台、爐子、微波爐、豆袋椅、電競電腦、主機與手把、街機、Switch／Game Boy／NES／Atari、咖啡機、水果盤、躺椅、陽傘、太陽眼鏡、貓、寵物豬、OIIA 貓等）。S160 曾用的 Grab3D 外殼與車庫模型已移除 |
| `office-furniture` | OFFICE 家具 | Quaternius、Kenney（Poly Pizza 單件下載） | CC0 | S162～S163 | `models/office` | `models/office/License.txt` | OFFICE 遊樂場與夜店的家具、辦公椅（也是 carKit 的辦公椅） | 使用中 | 沿用 | 通過 |  |
| `sea-monsters` | 海怪與海軍 | Quaternius、S. Paul Michael、Hoai Nguyen、Zsky | CC0 與 CC-BY 3.0 混雜 | — | `models/sea-monsters` | `models/sea-monsters/License.txt` | 北海巨妖、利維坦、怪蝠、海軍船 | 使用中 | 沿用 | 需標示作者 | 授權檔只寫模型名，沒對到 kraken／leviathan／navy／tentacle／bat.glb 檔名，要補對照 |
| `kenney-rpg-urban` | RPG Urban Pack | Kenney | CC0 | 1.0（2019-01-05） | `sprites/kenney-rpg-urban` | `sprites/kenney-rpg-urban/License.txt` | 現有俯視 2D 的地面、屋頂、人物、車 | 不使用 | 退場 | 通過 | 只服務 pixel/，階段 16 跟 pixel/ 一起移除 |
| `baked-actors` | 2D 烘焙角色圖 | 衍生自 Kenney Mini Characters（CC0）與 Poly by Google Motorcycle（CC-BY 3.0） | CC0／CC-BY 3.0（機車） | — | `sprites/baked-actors` | `sprites/baked-actors/License.txt` | 現有俯視 2D 的人物與機車 | 不使用 | 退場 | 需標示作者 | 機車圖衍生自 CC-BY 模型 |
| `sea-sprites` | 海上像素圖 | 衍生自 sea-monsters、watercraft-kit、Poly Pizza 直升機 | CC0／CC-BY 3.0 混雜 | 2026-11-17 | `sprites/sea` | `sprites/sea/License.txt` | 現有俯視 2D 的海怪、海軍、船、直升機 | 不使用 | 退場 | 需標示作者 |  |
| `shrine-pixel` | 神社像素圖 | imagegen 生成 | 未宣告 | — | `sprites/shrine-pixel` | `sprites/shrine-pixel/README.md` | 現有俯視 2D 的神社 | 不使用 | 退場 | AI 生成未宣告授權 | 主規格禁止 AI 圖當正式畫面；Retro 沿用 3D 神社，這組階段 16 移除 |
| `spring-pixel` | 溫泉大姊像素圖 | imagegen 生成（參考使用者提供的真人照片） | 未宣告 | — | `sprites/spring-pixel` | `sprites/spring-pixel/README.md` | 現有俯視 2D 的溫泉大姊 | 不使用 | 退場 | AI 生成未宣告授權 | 以真人照片當參考，發布前要確認當事人同意；Retro 沿用 3D 大姊，這組階段 16 移除 |
| `water-normals` | 海浪法線貼圖 | three.js authors | MIT | r170 | `textures/waternormals.jpg` | `textures/License.txt` | 海面細紋 | 使用中 | 沿用 | 需標示出處 | MIT 要保留版權聲明（授權檔已保留） |
| `storm-cloak` | 曉之披風雷雲紋 | OpenAI Codex | 未另行宣告 | 1 | `textures/storm.svg` | — | 神羅天征獎勵披風背紋 | 使用中 | 沿用 | AI 生成未宣告授權 | 原創紅色雷雲與閃電圖案 |
| `scout-emblem` | 調查兵團徽章 | 《進擊的巨人》原作者與出版社 | 第三方著作權 | — | `textures/scout` | `textures/scout/License.txt` | 鉤索兵披風背後的徽章 | 使用中 | 沿用 | 第三方著作權 | 對外發布前要取得授權或換成原創圖案 |
| `oiia-cat-sound` | OIIA 貓音效 | 不明（網路迷因音訊） | 不明 | — | `sounds/OIIAOIIA CAT but in 4K (Not Actually) copy.mp3` | （無） | 住家貓的 OIIA 旋轉音效 | 使用中 | 沿用 | 缺授權檔 | 沒有授權檔也沒有來源紀錄，第三方權利風險高；發布前要確認或換掉 |
| `sea-roar` | 海怪吼聲 | Bikkit99（Freesound 837799） | CC0 | — | `sounds/sea` | `sounds/sea/License.txt` | 海怪吼叫 | 使用中 | 沿用 | 通過 |  |
| `titan-theme` | 巨人主題曲 | 不明 | 不明 | — | `sounds/titan` | `sounds/titan/License.txt` | 巨人變身時城裡播的音樂 | 使用中 | 沿用 | 來源不明 | 授權檔只是說明，發布前要使用者確認可以使用 |
| `titanic-theme` | 沉船音樂 | 不明 | 不明 | — | `sounds/titanic` | `sounds/titanic/License.txt` | 郵輪撞冰山沉船時船上的人聽到的音樂 | 使用中 | 沿用 | 來源不明 | 授權檔只是說明，發布前要使用者確認可以使用 |
| `flight-fuji` | 富士山航空照片與標高 | 国土地理院 | 国土地理院コンテンツ利用規約（相容 CC BY 4.0） | z11／z12 | `flight/fuji` | `flight/fuji/License.txt` | S205 景點航線 | 使用中 | 不適用 | 需標示出處 | 獨立畫面；畫面右下角已標出處 |
| `flight-yushan` | 玉山航空照片與標高 | 內政部國土測繪中心＋AWS Terrain Tiles（SRTM／USGS） | 政府資料開放授權條款第 1 版＋USGS 公有領域 | z11／z12 | `flight/yushan` | `flight/yushan/License.txt` | S205 景點航線 | 使用中 | 不適用 | 再散布待確認 | 授權檔寫明條款沒有明講圖磚下載後再散布 |
| `ninja-adventure` | Ninja Adventure Asset Pack | Pixel-boy & AAA | CC0 | — | `guild/assets` | `guild/assets/License.txt` | 冒險者公會、地下城；現有俯視 2D 的地表、人物、植栽（src/pixelArt/ninjaAdventure.ts） | 使用中 | 不適用 | 通過 | 公會是獨立畫面照舊；現有 2D 借用的部分階段 16 跟 pixel/ 一起退場 |
| `cubic-11` | 俐方體 11 號（Cubic 11） | ACh-K | SIL Open Font License 1.1 | — | `guild/fonts` | `guild/fonts/Cubic_11_LICENSE.txt` | 公會像素字型 | 使用中 | 不適用 | 通過 | 授權檔只寫授權名稱，沒附 OFL 全文，要補 |
| `peachos` | PeachOS 手機圖示與生成圖 | App 圖示未記錄；生成圖為 AI 生成 | 未宣告 | 1.0-preview | `peach` | （無） | 手機 App 圖示、Messages／Match／Moment 素材 | 使用中 | 不適用 | AI 生成未宣告授權 | 17 個 App 圖示來源沒記錄；151 張生成圖的紀錄在 docs/peachos-assets（manifest 標 not_declared_CC0），正式版預設關閉 |
| `arcade` | 住家街機素材 | Puffolotti、ansimuz、LuizMelo、Pixel VFX Studio、Pixel-boy（Ninja Adventure 音效音樂）、Kenney、cicifyre、qubodup、grizzlymittz、ButTaiwan | 多數 CC0；ansimuz 兩包作者自訂（可商用、修改、再散布）；字型 OFL 1.1；PVFX 附 MIT 致謝聲明 | 2026-11-27 下載 | `arcade` | `arcade/licenses` | S204 兩台街機的遊戲畫面 | 使用中 | 不適用 | 通過 | 獨立畫面；arcade/duel 只有頁面標示 CC0、沒有授權檔（OFFICIAL_ASSETS.md 有記） |
| `cooking-ui` | 料理 HUD 圖示 | Kenney Food Kit 衍生縮圖＋IINI 原創向量圖 | CC0（縮圖）＋專案原創 | v2.18 | `home-cooking` | `home-cooking/ui/License.txt` | 多人料理的介面圖示 | 使用中 | 沿用 | 通過 |  |
| `quaternius-future-downtown` | Downtown City MegaKit — Building Small 1 | Quaternius | CC0 1.0 | Standard 免費版 | `models/future-downtown` | `models/future-downtown/License.txt` | S227 AI 城單棟工單建築樣本 | 使用中 | 沿用 | 通過 | 原始 ZIP 保留於暫存，轉檔腳本見 tools |
| `quaternius-cyberpunk-kit` | Cyberpunk Game Kit（招牌、冷氣、天線、電視） | Quaternius | CC0 | 2022-07 | `models/cyberpunk-kit` | `models/cyberpunk-kit/License.txt` | 賽博龐克主題城市（S225）大樓外牆的霓虹招牌、冷氣、電視與屋頂天線 | 使用中 | 沿用 | 通過 | 17 個 glTF 合成一個 cyberpunk-kit.glb，清單在授權檔 |
| `kenney-fantasy-town-kit` | Fantasy Town Kit | Kenney | CC0 | 2.0（2025-08-03） | `models/fantasy-town-kit` | `models/fantasy-town-kit/License.txt` | 巨人城（S232）工單建築的中世紀房子與石塔（零件拼）、油燈路燈、市政廳（S232） | 使用中 | 沿用 | 通過 | 只放用到的 14 個零件 glb 與 Textures/colormap.png，清單在授權檔 |
| `city-wildlife` | 城市野生動物與街道小動物 | Poly by Google 等（Poly Pizza 單件下載，逐檔記在授權檔） | CC-BY 3.0 | 2026-12-03 下載 | `models/wildlife` | `models/wildlife/License.txt` | 建築屋頂／日本神社鳥居與石燈籠／空地／高空黑色鳥類（Crow、Raven、Flying Crow、Animated Flying Bird）、小巷與街邊老鼠（Spiny mouse） | 使用中 | 沿用 | 需標示作者 | 全部 5 支 GLB 原始檔未修改，逐檔來源列於 models/wildlife/License.txt（含 p4puYPVor6 展翅拍打動畫飛鳥）；貓咪共用 models/home/cat.glb |
| `kenney-castle-kit` | Castle Kit | Kenney | CC0 | 2.0（2024-03-27） | `models/castle-kit` | `models/castle-kit/License.txt` | S229 魔法學院城的屋頂尖塔、塔樓、旗幟、學院城堡地標（只放 18 檔） | 使用中 | 沿用 | 通過 |  |
| `kenney-graveyard-kit` | Graveyard Kit | Kenney | CC0 | 5.0（2025-10-17） | `models/graveyard-kit` | `models/graveyard-kit/License.txt` | S229 魔法學院城的浮空燈籠與浮空蠟燭（只放 3 檔） | 使用中 | 沿用 | 通過 |  |
| `mediapipe-hands` | MediaPipe Tasks Vision（手部關節模型與 wasm） | Google | Apache-2.0 | 1.3.0／float16 latest | `mediapipe` | `mediapipe/LICENSE` | S229 鏡頭手勢測試頁（/gesture-lab）的手部辨識 | 使用中 | 不適用 | 通過 | 程式庫與模型，不是美術素材；只在開鏡頭時下載（約 23 MB） |
| `wraith` | 魔法城的噬光幽影 | Google Data Arts Team（Rising Shadow Man，CC-BY 3.0）、Mint（Ghost Character，AI 生成，CC0）（逐檔記在授權檔） | CC0 與 CC-BY 3.0 混雜 | 逐檔（2026-12-10 下載） | `models/wraith` | `models/wraith/License.txt` | S229 魔法城擊破 50 名後出現的噬光幽影：shadow-man（切掉腿、光霧拖尾）、ghost，都壓成暗紫半透明 | 使用中 | 沿用 | 需標示作者 | shadow-man.glb 是 CC-BY 3.0，要標示 Google Data Arts Team；ghost.glb 是 Mint 的 AI 生成模型，頁面宣告 CC0 |
| `magic-town` | 魔法學院城的魔法樹與貓頭鷹 | Quaternius（Tree Light，CC0）、Google Data Arts Team（Flying Owl，CC-BY 3.0）（逐檔記在授權檔） | CC0 與 CC-BY 3.0 混雜 | 逐檔（2026-12-08 下載） | `models/magic-town` | `models/magic-town/License.txt` | S229 魔法學院城外觀第二輪：行道樹換成會發光的魔法樹（tree-light-double、tree-light）、天上飛過的貓頭鷹（owl-flying） | 使用中 | 沿用 | 需標示作者 | owl-flying.glb 是 CC-BY 3.0，要標示 Google Data Arts Team；兩棵樹是 CC0 |
| `stone-paving` | 石板路貼圖 | ambientCG | CC0 | 2026-12-08 下載，Color 貼圖縮成 512 | `textures/stone-paving` | `textures/stone-paving/License.txt` | S229 魔法學院城外觀第二輪：車道方塊石（cobblestone）、人行道不規則石板（flagstone） | 使用中 | 沿用 | 通過 |  |
| `kaykit-adventurers` | Adventurers Character Pack — Mage | Kay Lousberg（KayKit） | CC0 | 1.0（2026-12-08 下載） | `models/kaykit-adventurers` | `models/kaykit-adventurers/License.txt` | S229 魔法學院城的魔法衛兵（穿長袍、拿法杖，取代警察；只放 mage.glb） | 使用中 | 沿用 | 通過 | 只在魔法城載入；手上的法術書、單手魔杖藏起來只留法杖 |
| `pixelfx` | 魔法命中像素特效 | Patch、Hugo Duprez（pixelfx） | MIT | 0.3.1（5294518，2026-12-16 烤成連續圖） | `textures/pixelfx` | `textures/pixelfx/License.txt` | S229 魔法攻擊招式命中的特效（web/scripts/pixelfx.mjs 產生） | 使用中 | 沿用 | 需標示出處 | MIT 要保留版權聲明（授權檔已保留） |

授權狀態統計：通過 27 項、需標示作者 8 項、AI 生成未宣告授權 3 項、需標示出處 3 項、來源不明 2 項、第三方著作權 1 項、缺授權檔 1 項、再散布待確認 1 項（照 JSON 算的，改了清冊要更新；S229 外觀第二輪重算，含 magic-town、stone-paving、kaykit-adventurers）。

## 發布前要處理的

1. **第三方著作權、來源不明**：`scout-emblem`（調查兵團徽章）、`titan-theme`（巨人主題曲）、`titanic-theme`（沉船音樂）、`oiia-cat-sound`（OIIA 貓音效，連授權檔都沒有）。要嘛取得授權，要嘛換成原創或 CC0 的。
2. **CC-BY 要標示作者**：`poly-pizza-vehicles`、`home-furniture`、`sea-monsters`、`baked-actors`、`sea-sprites`、`magic-town`（貓頭鷹）、`wraith`（Shadow Man）。目前畫面上沒有統一的作者標示頁，要做一個（例如城市右上「城市玩法」裡加一頁「素材作者」），列出所有 CC-BY 模型的作者與來源。
3. **AI 生成、未宣告授權**：`shrine-pixel`、`spring-pixel`（Retro 不用，階段 16 移除）、`peachos`（正式版預設關閉）。
4. **授權檔要補**：`sea-monsters` 的授權檔對不到檔名、`cubic-11` 沒附 OFL 全文、`kenney-food-kit-cooking` 的 OFFICIAL_ASSETS.md 路徑過時、`arcade` 的 duel 沒有授權檔。
5. **再散布待確認**：`flight-yushan`。

## 新增素材的規則（照主規格「素材與授權」）

- 優先 CC0、可免費取得、可商用、可修改、可隨專案散布；非 CC0 要確認再散布與署名義務。
- 一律看下載套件裡實際的授權檔，不只看網站標籤；原本的 `License.txt` 原樣放在素材旁邊。
- 不用商業遊戲擷取的素材、不關 SSL 驗證、不用來源不明或把付費素材當免費。
- 加進 `web/public` 時同一個 commit 更新 `city-asset-registry.json` 與這份總表（測試會擋）。
- Retro 方案 B 沿用 3D 素材：新素材要先在 Retro 畫面（`?retro=shear`）看過，合不合美術規範（主規格「美術規範」）。

## 候選素材（主規格列的，還沒下載）

| 候選 | 現況 | 什麼時候考慮 |
|---|---|---|
| Kenney Train Kit | 沒有 | 階段 10 捷運：現在的列車是方塊拼的，要換時先評估 |
| Kenney Car Kit | 沒有（`carKit` 是 Poly Pizza） | 要減少 CC-BY 車款、或車款風格跟 City Kit 不搭時 |
| Kenney Furniture Kit | 沒有整包（`home`、`office` 有幾件單件） | 階段 12 室內：家具風格不一致時統一換 |
| Quaternius Stylized Nature MegaKit | 沒有 | 階段 08 四季植被：Nature Kit 只放了 6 檔，季節變體不夠時；跟 Kenney 風格差異要先在 Retro 畫面比過 |
| Kenney Roguelike Modern City | 沒有 | 16px 平面圖塊，不貼 3D 建築；最多用在比例合適的平面道具、圖示或小遊戲 |
