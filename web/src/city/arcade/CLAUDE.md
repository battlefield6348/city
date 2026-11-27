# web/src/city/arcade/

S204 住家遊戲室的兩台本機街機。遊戲只存在目前瀏覽器，不走 API 或多人同步。

## 分層

- `catalog.ts`：兩台機台的位置、名稱、尺寸、紙條內容與延遲 import；新增機台先從這裡接。
- `cabinets.ts`：Three.js 機台、CRT CanvasTexture、紙條 mesh，以及 off／demo／play 生命週期。離開遊戲室要停 demo；城市重建要 `detach` 後沿用 `HomeArcades`，不可重建 canvas 讓遊戲畫面閃爍。
- `artwork.ts`：跑馬燈與紙條 Canvas 內容。
- `input.ts`：遊戲專用鍵盤與固定 60 Hz loop。遊戲鍵在 capture 階段 `stopPropagation`，Escape 留給 `CityArcade` 關閉，不能讓 Enter／E 等漏回城市。
- `sprites.ts`：真實精靈圖的載入快取、`Clip`（橫向條狀圖或圖集單列）、繪製、白閃與色相旋轉。素材放 `web/public/arcade/`。
- `fx.ts`：PVFX Foundry 特效圖集（圖加瘦身 json）的播放。
- `text.ts`：畫面文字。
- `OFFICIAL_ASSETS.md`：所有素材的名稱、作者、來源、授權、可商用／修改／再散布、原檔與實際使用檔。新增或換素材先更新這份。
- 素材匯入：`python3 web/scripts/arcade-assets.py [原始素材資料夾]`。只會把有用到的檔案複製進 `public/arcade/`，Tasen／Male Tasen 重新打包成小圖集並寫出 `duel/atlas.json`。不准手動把整包素材丟進 repo。
- 角色與場景一律用素材包裡的精靈與背景，不准再用 Canvas 矩形、圓弧、線條拼人物或場景。
- `duel/`、`brawl/`：各遊戲規則、畫面和測試，詳見子目錄文件。

## 生命週期與效能

`mount(canvas, demo)` 必須回傳完整 stopper：取消 RAF、移除鍵盤監聽並清除 debug dataset。機台只在遊戲室可見時才 import 遊戲；沒操作時 demo 以 CRT 上傳 12 FPS，操作時 30 FPS。遊戲本身可以 60 Hz 更新，Three.js texture 不必每格上傳。

`CityArcade.vue` 不複製遊戲 canvas 到 DOM；同一 canvas 永遠是 3D CRT 材質來源，Vue 疊層只畫操作提示及放大的紙條。

## 驗證

- 純規則放在 `sim.ts`／`moves.ts`，Vitest 不碰 DOM。
- 瀏覽器驗收要真的站到兩台機台前按 E，確認鏡頭推近、單人／雙人按鍵、Escape 還原鏡頭、紙條可讀；不能只直接呼叫 `mount`。
- 開發版 canvas 的 `arcadeDebug()` 供瀏覽器測試讀狀態，production build 由 `import.meta.env.DEV` 移除。
