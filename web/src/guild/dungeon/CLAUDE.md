# web/src/guild/dungeon/

公會勇者雕像園北端東側「🌀 異世界入口」（獨立式 8-bit 符文拱門＋旋轉奇幻漩渦）進入的第一人稱奇幻 2.5D Raycasting 迷宮（S192）。純前端單人無限爬層，不碰專案管理工具與後端 API，與 S190 `brawl/` 橫向地下城並存互不干擾。

## 關鍵檔案

- `types.ts`：地牢格子型別（石磚／青苔／符文柱／木門／三色鎖門／傳送門）、4 把奇幻武器常數（`sword`、`staff`、`crossbow`、`grimoire`）、怪物／已逝勇者／道具／狀態與本機紀錄型別
- `mapGen.ts`（`mapGen.test.ts`）：純函式確定性迷宮生成器；隨層數擴大尺寸與難度、保證起點→（符文鑰匙）→深淵傳送門連通；開局只解鎖短劍與法杖，於側室放寶箱解鎖秘銀散射弩與雷霆魔導書；每層必生至少 1 隻已逝勇者（停用／已離開帳號）菁英怪，沒有停用帳號時回退預設遠古勇者稱號
- `engine.ts`（`engine.test.ts`）：純函式核心模擬（圓形滑牆碰撞、門開關與鑰匙檢查、近戰／火球／散射弩／範圍雷電、怪物 AI 與視線、道具拾取、擊敗已逝勇者彩蛋訊息與必掉補給、爬層與 `localStorage` 最高紀錄 `iini.guild.dungeon.best`）
- `textures.ts`：公會同源 16-bit 像素牆壁、門、火把、第一人稱武器繪製，直接沿用 `web/public/guild/assets/` 道具與魔法火花素材，並把已逝勇者的公會像素角色合成青紫幽靈墮落光環快取
- `raycaster.ts`：低解析度（`384×186`）DDA 2.5D 渲染器、深靛藍距離霧化、Z-Buffer Sprite 繪製與菁英／瞄準頭頂名牌血條
- `hud.ts`：DOOM 經典排版 × 公會木框金邊底部 HUD（`MP`、`HP%`、武器 1–4、玩家自己的公會像素大頭貼、`ARMOR%`、三色符文鑰匙、`B?F / KILLS / BEST`）、Automap 探索圖與復古像素暫停／陣亡選單
- `audio.ts`：8-bit Web Audio 地下城音效與小調冒險 BGM（共用 `guild/sfx.ts` 的靜音開關）
- `index.ts`：覆蓋層 Canvas 掛載、Pointer Lock（含 `←/→` 鍵盤轉向備援）、輸入攔截與生命週期管理
  - 畫面清晰度（使用者：維持相同風格，但文字選單類要清楚）：主畫布用螢幕實際解析度（CSS 顯示大小 × `devicePixelRatio`），每格 `setTransform` 放大、關平滑。3D 畫面仍先畫在 `VIEW_W×VIEW_H` 的低解析度 `world` 畫布再整張貼上——直接在放大的畫布上畫一條條 1 像素寬的牆，倍數不是整數時會出現縫；`raycaster.render` 給 `headers` 時只收怪物名牌位置，貼完再用 `drawEnemyHeader` 在高解析度上畫。HUD、上方訊息、地圖、選單本來就直接畫在主畫布，跟著清楚
