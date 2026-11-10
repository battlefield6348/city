# web/src/city/pixel/

俯視 2D 像素城市（S121，給會 3D 暈的人；設計見 `docs/designs/2026-11-10-city-pixel-2d.md`，計畫見同目錄 `-plan.md`）。

## 關鍵檔案

- `grid.ts`：純計算（有測試）。1 世界單位 = 素材 1 格 = 16px × 縮放；縮放級距 ¼～4（走路最少 1）；畫面上方是北（−z）；人物格號（側面朝右，朝左時左右翻）、屋頂 3×3 拼圖表（狀態 → 哪一套）、用到的其他格號都在這裡，換素材只改這個檔
- `bake.ts`：把佈局畫進 canvas。地面（路網沒變不重烤）、建築與樹（狀態、負責人顏色、篩選一變就重烤）、路燈光暈
- `PixelView.ts`：自己的 scene 與正交鏡頭；`frame()` 每格跟隨、夜色、畫人；`toWorld()` 螢幕座標換地面座標（2D 的點選、準心、標記都靠它）
- `viewPref.ts`：localStorage `iini.city.view`（有測試）

## 慣例

- 3D 的 `CityScene` 照常模擬，2D 只是換一個 scene 與鏡頭畫；CSS2D 標籤留在 3D scene，用像素鏡頭投影
- `CityScene` 裡 2D 的分支一律看 `this.pixelOn`；新玩法要想清楚 2D 怎麼操作（游標當準心、不鎖游標）
- 所有平面都 `depthTest: false`、靠 `renderOrder` 決定先後，**而且都要 `transparent: true`**：不透明的物件會整批比透明的先畫，renderOrder 管不到（人物曾因此被地面蓋掉）
- 貼圖一律 `NearestFilter`、不做 mipmap；鏡頭位置用 `snap()` 對齊整數像素
- 2D 進城（Q）不能在同一個按鍵事件裡進：`CityScene.onKeyDown` 會把同一下 Q 當成回俯瞰。`chooseLanding` 先切 `choose`，下一格 `loop` 才 `enterWalk`
- 車（第 2 段）：`CityScene.pixelCars()` 收車流（含自己開的、停著的、摩托車）、別人開的、自己與別人的警車，`PixelView.drawCars` 用 1×2 格的直式車圖（`grid.ts` 的 `CAR_SPRITES`／`carSprite`，車頭朝上），車頭方向 `snapHeading` 對齊 16 方向；警車用黃車乘紅藍交替的顏色當警燈、燒毀的乘深灰。坐在車裡的人（自己開、別人開、當乘客）不畫人
- 武器（第 3 段）：`aiming()`、Tab 在 2D 不用鎖游標；`aimRay()` 在 2D 從胸口往游標打（`aim.ts` 的 `aimPoint`：游標指著直升機、飛機就瞄它，不然水平），手榴彈用 `lob` 落在游標、蓄力只決定最遠；2D 沒有狙擊鏡（右鍵不理）；游標在走路時是 crosshair，畫面中央的準心不畫
- 特效：彈道、手榴彈、火箭、爆炸、煙、碎屑還是 3D 物件，`CityScene.renderFx` 每格標上 `FX_LAYER`，用像素鏡頭疊畫一層（畫的時候拿掉霧與天空，不然整片變天空色；燈也要標，不然 Lambert 材質全黑）
- 城外（第 4 段）：`CityScene.renderPixel` 分五層畫：① 整個 3D 世界從正上方畫一次當底（城外的郊區、機場、賽道直接是 3D 模型的俯視，不是像素圖）② 像素城市（`pixel.scene`）③ `HIGH_LAYER`：高架、環狀線（`addHigh` 建立時只標整塊離地 `HIGH_MIN_Y` 以上的 mesh——同一組裡有整片郊區草地，整組標會把郊區、神社、機場全蓋掉）與天上的飛機、直升機（每格標）④ 像素的車與人（`pixel.actors`）⑤ 特效。①③⑤ 都要拿掉霧與天空；③⑤ 的燈也要標同一層，不然整片黑。像素城市只烤到城市範圍外 1 單位
- 3D 走路時 `onMove` 不能讀 `getBoundingClientRect`（游標鎖著時事件很密，每下都逼排版會卡頓，使用者回報滑鼠亂跳）；只在 2D 或俯瞰時讀
- 人物也畫城市居民（編號 +1e6）與下了車的警察（+2e6，固定 `COP_CHAR`），倒地的不畫；別人的警察還沒畫
- 用 swiftshader 測兩個視窗時，先把 A 切成 2D 再開 B：兩個 3D 一起跑，載入畫面會卡住不消失
