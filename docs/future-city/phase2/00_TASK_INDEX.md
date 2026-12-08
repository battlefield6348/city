# 任務索引（只讀當前列及必要相依）

共用入口：README、00_COMMON_RULES。本表的依賴指介面/驗收契約，不表示必須先讀完整相依規格。真實程式路徑由 PROJECT_CONTEXT 填寫。

| ID | 規格 | 優先定位 | 相依契約 | 參考圖 |
|---|---|---|---|---|
| AI-01 | 01_AERIAL_VEHICLES.md | 車輛控制、Hop、多人、碰撞、輸入 | 02 座標/起降點；03 住宅坪；06 高空邊界 | 無本包專屬圖；查素材 manifest |
| AI-02 | 02_WORLD_MAP.md | 地圖、地標、導航、交通資料 | 01 航線/站點；04 地圖入口 | 無 |
| AI-03 | 03_HOME_EXTERIOR.md | 住宅外觀、車庫、門窗、碰撞 | 01/02 起降點；08 空間邊界 | home_01.webp、home_02.webp |
| AI-04 | 04_PHONE_AR.md | PeachOS、App、通知、輸入 | 02 地圖；01 Hop 狀態 | 無 |
| AI-05 | 05_OFFICE.md | OFFICE 場景、遊戲、NPC 行為 | 共用材質、城市主題 | 無 |
| AI-06 | 06_SKYLINE.md | 城市場景、LOD、光照、廣告 | 01 高空視距/碰撞 | skyline.webp |
| AI-07 | 07_PEDESTRIANS.md | npcModel、avatars、npcs、npcSprite | 城市外型池、素材快取 | original_characters.jpg、pedestrian_concepts.png |
| AI-08 | 08_WEAPON_VAULT.md | 住宅、道具、城市切換、動畫 | 03 空間；既有道具契約 | weapon_vault_01.webp、weapon_vault_02.webp |

圖片均位於 references/。無專屬圖不等於取消美術要求。

## 切片與依賴
- AI-00：首次盤點與基準；若已有同用途紀錄，引用即可。
- AI-06：固定視角基準→代表性街景與天際線→批次擴充→高空聯合驗收。
- AI-02：真實地標/座標/交通契約→地圖圖層與操作→交通整合。
- AI-01：模型/起降測試→陸空兩用與共用飛行狀態→Hop 接送→觀光車→多人/高空驗收。
- AI-03：住宅輪廓樣板→車庫及屋頂→起降配套與住宅回歸。
- AI-04：AR 外殼→代表性 App→其餘既有 App→城市/交通回歸。
- AI-05：入口與代表性室內→其他既有區域→玩法回歸。
- AI-07：六款樣板與動畫→審查→批次擴充及群體效能。
- AI-08：位置方案與影響→確認後收藏室；武士刀衍生模型與既有操作驗證可獨立進行。
- FINAL：相依整合與完整回歸。所有切片均以各正式規格的驗收要求為準。

並行前分配共用檔案所有權，特別是城市設定、交通座標、場景載入、PeachOS/Hop、住宅場景。先定契約再並行；避免多 Agent 同時改共用模組。
