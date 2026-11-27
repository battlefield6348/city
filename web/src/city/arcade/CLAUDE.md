# web/src/city/arcade/

S204 住家遊戲室的兩台本機街機。遊戲只存在目前瀏覽器，不走 API 或多人同步。

## 分層

- `catalog.ts`：兩台機台的位置、名稱、尺寸、紙條內容與延遲 import；新增機台先從這裡接。
- `cabinets.ts`：Three.js 機台、CRT CanvasTexture、紙條 mesh，以及 off／demo／play 生命週期。離開遊戲室要停 demo；城市重建要 `detach` 後沿用 `HomeArcades`，不可重建 canvas 讓遊戲畫面閃爍。
- `artwork.ts`：跑馬燈與紙條 Canvas 內容。
- `input.ts`：遊戲專用鍵盤、手把（`trackKeys(onChar, pads)`：每個畫面影格輪詢，轉成虛擬鍵碼進 `held`／`edge`，鍵位表在 `keymap.ts` 的 `PADS_*`）、失焦旗標 `blurred`（遊戲用來自動暫停）與固定 60 Hz loop。遊戲鍵在 capture 階段 `stopPropagation`，Escape 留給 `CityArcade` 關閉，不能讓 Enter／E 等漏回城市。
- `sprites.ts`：真實精靈圖的載入快取、`Clip`（橫向條狀圖或圖集單列）、繪製、白閃與色相旋轉（只換用到的那一橫列，第一次畫到才換；離開機台 `releaseRecolors()` 放掉；載入時先 `decode()`，避免第一次畫大圖集卡頓）、`drawCrop` 頭像裁切。素材放 `web/public/arcade/`。
- `fx.ts`：PVFX Foundry 特效圖集（圖加瘦身 json）的播放。模擬器把一次性特效（落地灰塵、衝擊波、爆擊閃光、死亡煙、冰火合流火圈）丟進 `g.fx`，畫面層用 `FxPlayer.take/tick/draw` 播；持續型（蓄力、旋風、覺醒光環）由畫面層看狀態畫。`g.shake` 是畫面震動剩餘格數，用 `shakeOffset` 位移世界層（HUD 不跟著震）。
- `text.ts`：畫面文字。
- `keymap.ts`：P1 的實際鍵位。遊戲讀鍵與招式紙條都從這裡來，改鍵位不用另外改紙條；`[J]` 在紙條文字裡代表手繪鍵帽。
- `audio.ts`：音效、語音與音樂（Web Audio，全部 CC0，檔案在 `public/arcade/audio/`）。音效名稱 `SfxName` 由 `sfx.json`（各音效的版本數）推出，命名與 `voice()` 放在不碰瀏覽器 API 的 `sounds.ts`，模擬器只 import 那支。`an-` 開頭是報幕，排隊播不互蓋；`vo-聲線-台詞` 是角色叫聲，聲線寫在角色資料的 `voice`，男聲沒有喊招就退回出招聲；開打前用 `audio.preload` 先抓場上會用到的檔。**待機示範一律靜音**，只有玩家在玩（`demo === false`）才出聲；模擬器只往 `g.events` 丟 `SfxName`，畫面層 `audio.flush(g.events)` 才播，標題背後的示範對戰直接清掉不播；M 靜音、城市靜音也有效；`mount` 的 stopper 必須呼叫 `audio.stop()`（停音樂、拆節點、沒人用就 `suspend` 共用 context）。名稱對照在 `web/scripts/arcade-audio.py`（重跑後 `git checkout` 回沒換來源的檔，ogg 每次編碼的串流序號都不同；腳本不會整個刪掉 `sfx/`，刪了開發伺服器會抓不到新檔）。
- `artwork.ts` 的紙條用手寫字芫荽 Iansui 子集（`public/arcade/fonts/`，載入後重畫同一張 canvas）；紙條文字改了要重跑 `web/scripts/arcade-font.py`，`notes.test.ts` 會檢查每個字都在子集裡。
- `OFFICIAL_ASSETS.md`：所有素材的名稱、作者、來源、授權、可商用／修改／再散布、原檔與實際使用檔。新增或換素材先更新這份。
- 素材匯入：`python3 web/scripts/arcade-assets.py [原始素材資料夾]`。只會把有用到的檔案複製進 `public/arcade/`，Tasen／Male Tasen 重新打包成小圖集並寫出 `duel/atlas.json`。不准手動把整包素材丟進 repo。
- 角色與場景一律用素材包裡的精靈與背景，不准再用 Canvas 矩形、圓弧、線條拼人物或場景。
- `duel/`、`brawl/`：各遊戲規則、畫面和測試，詳見子目錄文件。

## 生命週期與效能

`mount(canvas, demo)` 必須回傳完整 stopper：取消 RAF、移除鍵盤監聽並清除 debug dataset。機台只在遊戲室可見時才 import 遊戲；沒操作時 demo 以 CRT 上傳 12 FPS，操作時 30 FPS。遊戲本身可以 60 Hz 更新，Three.js texture 不必每格上傳。

`CityArcade.vue` 平常不把遊戲 canvas 放進 DOM；同一 canvas 永遠是 3D CRT 材質來源。按 F（或「放大畫面」）才把**同一張** canvas 搬進覆蓋層放大（不另外複製再畫一份，貼圖照樣更新），再按一次或離開機台就搬回；覆蓋層上的「全螢幕」用 Fullscreen API。

## 驗證

- 純規則放在 `sim.ts`／`moves.ts`，Vitest 不碰 DOM。
- 瀏覽器驗收要真的站到兩台機台前按 E，確認鏡頭推近、單人／雙人按鍵、Escape 還原鏡頭、紙條可讀；不能只直接呼叫 `mount`。
- 開發版 canvas 的 `arcadeDebug()` 供瀏覽器測試讀狀態，production build 由 `import.meta.env.DEV` 移除。
