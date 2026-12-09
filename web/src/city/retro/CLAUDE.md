# web/src/city/retro/

Retro 2.5D 畫面（S210 起；主規格與美術規範 `docs/designs/2026-11-30-city-retro-25d.md`）。最終取代 `pixel/` 俯視 2D；2026-12-01 使用者要先隱藏：只有 `VITE_RETRO=on` 才選得到（開發環境也不預設開）；遷移期間兩者並存，`pixel/` 不動。使用者定案：方案 B 沿用 3D 人物與模型（S211）；鏡頭 S214 改等角（tilt、俯角 35°、方向 45°、畫面高 18；S210 原本選 shear 50°，使用者覺得沒有 2.5D 的感受、視線太窄）；美術規範 S212；S213 起是正式畫面模式（只有 `play.ts` 的 `RETRO` 開著才選得到）。

## 關鍵檔案

- `camera.ts`（純函式，`camera.test.ts`；S219 加 `ROOM_VIEW`：室內的鏡頭 tilt、俯角 55°、北朝上——使用者給 RPG Maker 室內圖要正面看過去；不用 shear 是因為電視、夜店銀幕的 CSS3D 播放器不支援剪切投影）：鏡頭參數 `RetroCamParams`（`projection` tilt／shear、`pitch` 俯角、`yaw` 畫面上方朝哪〔0 北、順時針〕、`height` 畫面看得到幾個世界單位）、`DEFAULT_RETRO`（美術規範：tilt、35°、方向 45°、畫面高 18）、`clampParams`（`HEIGHT_RANGE` 下限放到 0.2）；`screenUp`／`screenRight`（W 往 `screenUp` 走）、`towardCamera`（沿它排成一列的點畫在同一個位置，遮擋照它判斷）、`shearFactor`、`project`。tilt 留著給開發面板比較
- `RetroView.ts`（S219：`active` 是這格實際用的參數，`update(…, view)` 給了就蓋過 `params`——室內換 `ROOM_VIEW`；`toward`、`forward` 照 `active`。S218：鏡頭固定在 `RETRO_DISTANCE`，近裁切面照 `retroDepth(畫面高)` 伸到鏡頭後面、遠裁切面跟著放大——不然俯瞰拉遠時畫面下方的地面會被切掉；不移動鏡頭是因為海、城市的霧照鏡頭距離算，拉遠會整片變白）：一顆 `OrthographicCamera` 跟著腳下（`update(target, aspect, dt, snap)`，指數平滑 `FOLLOW`、跳太遠直接過去；`snap` 是一個低解析度像素幾個世界單位，鏡頭在畫面平面上的位置對齊這個格距——不對齊的話鏡頭每格移動零點幾個像素，整個畫面的像素一格一格閃動，S215 使用者回報「有點卡」），畫 `CityScene` 同一個 scene。shear 放在正上方、`up` 朝 `screenUp`，投影矩陣再乘剪切（觀察空間 y' = y + k × (z + 距離)），`projectionMatrixInverse` 跟著重算——所以**游標射線不能用 `Raycaster.setFromCamera`**（它用固定的鏡頭前方當方向），要用近、遠兩點各自 `unproject`（`CityScene.retroCursorRay`）。兩種投影都靠深度測試排前後
- `cutaway.ts`：遮擋。`patchCutaway`／`patchCutawayTree` 在材質的 `onBeforeCompile` 接一段（同 `holes.ts`）：離人往鏡頭方向 `CUT_NEAR` 以外、垂直於視線 `retroCutRadius` 內、不比腳低的像素用 4×4 Bayer 網點淡掉；`setCutaway`／`cutawayOff` 是共用 uniform。房間模式（S218）：`setRoom(room, toward)` 時範圍外、天花板以上、`base`（沒給是地板）下 0.5 以下全丟，靠鏡頭那兩面牆（照 toward 的水平方向）`WALL_BAND` 以內、比 `base` 高 `WALL_STUB` 的丟（只留牆腳）；住家二樓 `base` 是一樓地面，挑空處看得到一樓（2026-12-01 使用者截圖：原本是一片黑），`cutawayOff` 一起關。只套城市、郊區群組（S218 起加夜店房間 `officeRoom`）的 Lambert／Standard／Basic／Phong 材質；網格標 `userData.noCutaway` 不套；影子照舊
- `instanceCull.ts`（S217）：畫面外的不畫。`InstanceCuller.apply(roots, frustum, margin)` 在 Retro 畫一格前，把 roots 底下開著視錐剔除、至少 4 個實例的 InstancedMesh 照每個實例的世界包圍球（放大 margin）挑出畫面附近的，搬進代理 InstancedMesh（頂點屬性與 index 共用、每實例屬性〔instanceColor、`instanceAccent`、`instanceDim`…〕與矩陣各自一份，每格照挑到的順序複製）畫，原本那批這格藏起來；畫面裡超過 75% 的整批照畫。`restore()` 畫完放回。原本那批不動：點選、上色、碰撞、倒塌照舊用原本的實例編號。包圍球照 `instanceMatrix.version` 與世界矩陣快取；原本那批不在場景裡了（城市重建）代理就收掉（代理自己的每實例屬性 GPU buffer 沒有主動放，重建時會留一點）
- `zoom.ts`（S215，純函式，`zoom.test.ts`）：滾輪縮放就是改畫面高，`zoomStep(height, dir)` 一格乘除 `ZOOM_STEP` 1.15、夾在 `ZOOM_RANGE` 8～48；`loadZoom`／`saveZoom` 記在 localStorage `iini.city.retroZoom`（只影響自己的畫面）
- `look.ts`：Retro 畫面處理（美術規範：三件事一起做）。`RetroArt`（`on`、`pixel` 低解析度倍數、`bands` 光照分段、`levels` 色階）、`DEFAULT_ART`（開、3、3、12）；`patchToon`／`patchToonTree` 在 `#include <opaque_fragment>` 前把受光對底色的亮度比例收成幾階、保留光的顏色、最暗那一階以下照原本明暗（Lambert／Phong／Standard，`setBands` 共用 uniform）；`LowRes` 先畫到 1/pixel 大小、存 sRGB 的 render target（最近鄰），再用全螢幕 `MeshBasicMaterial`（透明＋`NoBlending`，alpha 原樣寫回畫布，客廳電視、夜店銀幕的洞才留得住）放大，放大時每個通道收成 `levels` 階；放大那一步暫時關 `renderer.info.autoReset`

## 接到 CityScene 的地方

- `setRetro(params | null)`：開的時候先關 2D、放開游標；關掉時遮擋與分段光照歸零、**放掉 `LowRes`**（反覆切換資源不累積，S213 實測 Retro↔3D 各 6 次幾何、貼圖不變，著色器程式只在第一次編譯時多）；`setView2d(true)` 會關 Retro。`retroParams()`、`retroCut`、`retroArt`（公開，開發面板直接改）
- `liveRetro`（S216 起：開著 Retro 就回傳鏡頭，俯瞰、選落腳處、走路都接管畫面）、`walkRetro`（只有走路才回傳：游標瞄準、遮擋、走路縮放用）、`freeCursor`（2D 或 Retro 接管畫面：游標不鎖、照樣能打、Tab 換武器、開載具的武器、要記 `pointerAt`）
- `loop`：有 `liveRetro` 時 `renderRetro`（每秒補一次城市與郊區群組的遮擋與分段光照，人物骨架也補分段光照；更新鏡頭與遮擋；霧的起訖往後推 `RETRO_DISTANCE`；`retroArt.on` 時用 `LowRes` 畫），標籤用 Retro 鏡頭投影；**不是 Retro 畫面的每一格都把分段光照、遮擋歸零**（共用 uniform，材質補過就一直帶著）；Retro 畫面不跑 `fogCull`
- 游標互動（S213）：`retroCursorRay`（近遠兩點反投影；鏡頭第一次 `update` 前 `RetroView.ready` 是 false，回 null）、`retroCursorAt(y)`（射線跟水平面交點）、`retroAimTarget`（游標射線離 `aimTargets()` 哪個目標最近、垂直距離在 `RETRO_AIM_SNAP` 內：人 0.35、車 0.6、天上 1.5）；`aimRay` 吸附到目標就往它的實際位置打（打得到直升機、飛機，火箭筒鎖天上目標也靠它），不然從胸口照胸口高度往游標打；手榴彈照游標落點（`lob`，同 2D）；標記（`pingPoint`）落在游標射線跟腳下那層的交點；開 Retro 時丟掉舊的 `pointerAt`、收掉擺盪重蓋；`updateTarget` 照游標射線找第一棟、離人 `TARGET_RANGE` 內才算（E 開的就是它）；`setHovered` 的懸停提示放在游標旁；`startRebuild`（K 擺盪重蓋）在 Retro 不給開
- Retro 俯瞰（S216）：`retroOrbit`（焦點、畫面高，預設 60、`ORBIT_ZOOM_RANGE` 12～240）；開 Retro 時焦點接到 `controls.target`、**關掉 OrbitControls**（等角不能轉），關 Retro 時照模式打開回來，其他會打開 controls 的地方（`setView2d`、`exitWalk` 飛回後）都擋 `this.retro`；俯瞰、選落腳處按著左右鍵拖曳 `retroPan`（螢幕位移換成地面位移，畫面往上那軸 tilt 照 1/sin(俯角) 放大）；`aim(e)` 改用 `retroCursorRay(事件位置)`，所以點建築開單、懸停、`landingPoint` 都照 Retro 鏡頭；跟別人的視角時焦點跟著他；`exitWalk` 把焦點接到人的位置
- `renderRetro` 畫之前 `culler.apply([city, suburbGroup], Retro 鏡頭的視錐, RETRO_CULL_MARGIN 4)`、`finally` 裡 `restore()`；`retroCull`（公開，開發面板可以關掉比較）；`setRetro(null)`、`dispose` 收掉
- 特寫（S219，使用者同意）：`retroCloseup`（料理、街機、坐沙發／書房電腦／書桌〔`homeSeated`〕、參拜臨場、Hop 事故鏡頭、擺盪重蓋、進出城飛行）時 `loop` 改呼叫 `renderRetroCloseup`：畫原本的 3D 鏡頭，照樣分段光照、低解析度、色階，不剖房間、不挖遮擋；這時 `walkRetro` 是 null、`retroCursorRay` 回 null（料理台點暫放格照 3D 鏡頭）
- 方向（S219）：`moveDir()`（Retro 畫面上方，不然 3D 鏡頭朝向）給捷運、纜車、頂樓、跳傘的移動；`actDir()`（Retro 人朝游標、沒游標用角色朝向，不然 3D 鏡頭朝向）給近戰、打 NPC、PS5 搶購攻擊；噴壺在 Retro 照游標射線判斷噴不噴得到豬（範圍放寬到 0.3）；小地圖 `mapView` 在 Retro 固定朝畫面上方
- 室內（S218，室內鏡頭 S219 換成 `ROOM_VIEW` 正面斜俯視，房間取景照它算，使用者：要像冒險者公會那樣是整個場景）：`retroRoom()` 判斷人在哪個房間——夜店（`officeWalk` 範圍、`ROOM_Y` 起 `OFFICE_H × ROOM_SCALE` 高）、住家（主屋或車庫；一樓天花板一層樓高，二樓拿掉屋頂）、好市多賣場（屋頂停車場不算）；`roomFrame()` 照房間八個角投到畫面算框住整個房間的焦點與畫面高（加一成邊，超過 `ROOM_FRAME_MAX` 36 就照常跟著人，好市多會這樣）。`renderRetro` 有房間時 `setRoom`、房間外的人、星空日月（`skyBodies.root`）、天氣粒子、海上煙火這格藏起來（不在城市群組，著色器剖不到）、背景換 `ROOM_BACKDROP` 深色、不要霧，畫完放回
- 滾輪（`onRiteWheel`）：走路（`walkRetro`）縮放走路的畫面高並記下來，俯瞰縮 `retroOrbit.height`（不記）；`setRetro` 新建鏡頭時沒指定畫面高就用 `loadZoom()`；`renderRetro` 照小畫面列數（跟 `LowRes` 同一個 `floor` 算法）算 `snap` 傳給 `update`，畫面處理關掉時不對齊
- `walk()` 的前方是 `retro.forward()`；`lockPointer` 不鎖；`updateAvatar` 在 Retro 接管畫面時一律畫出自己；住家電視（`renderTv`）照 `eye` 判斷在不在屋裡
- 效能基準：`benchView('retro')`（美術規範的預設）、`benchSnapshot`／`benchRestore` 含 Retro 鏡頭、整份 `retroArt` 與 `retroCut`（`../bench.ts`）
- 畫面模式：`CityView` 的 `viewMode`（`3d`／`2d`／`retro`，存 `iini.city.view`；`RETRO` 沒開時存的 retro 退回 3d），`applyView` 呼叫 `setView2d`／`setRetro`；載入畫面在 `RETRO` 開著時多一顆「Retro（開發中）」。`RETRO` 要遊玩模式（`PLAY`）：沒開走不進城市，Retro 選了也跟 3D 一樣
- 開發面板 `../CityRetroLab.vue`：網址 `?retro`（`=tilt`／`=shear` 指定投影，沒指定用預設；可加 `&art=none&pitch=&yaw=&zoom=&pixel=&bands=&levels=`），只在開發環境

## 還沒做

- 畫面高 18、低解析度 3 倍時人物只有約 5 個低解析度像素高；要不要放大、縮放級距在美術規範列為待定
- 遮擋挖掉的那一圈仍然點得到、打得到原本的建築（游標射線照真的幾何，不知道哪裡被挖）
- 開發面板（`?retro=`）跟右上「畫面」按鈕會互相蓋掉：切到 2D 會關掉 Retro，再切回來是預設鏡頭，面板上的數值對不上；面板開著時準心、「點一下繼續走」在 3D 也藏著（只影響開發環境）
- 室內還沒做：聖地室內、軍艦房間（建築是轉過的）；夜店天花板的霓虹燈條是 Line 不是 Mesh，沒套到剖面會伸出房間
- 開車、搭乘、料理等各自改鏡頭的玩法：照原本的鏡頭邏輯跑，Retro 只換最後畫的那顆（階段 09～13）
- 鏡頭距離固定 `RETRO_DISTANCE`，很高的東西（飛機、山頂上方）可能被近平面切掉
- `patchCutaway`／`patchToon` 照 `userData.retroCut`／`retroToon` 判斷處理過沒，`Material.clone()` 會複製 userData 但不複製 `onBeforeCompile`，複製出來的材質不會被挖、不會分段
- 繪圖緩衝高不是 720 的倍數時，低解析度像素不等寬；整數倍縮放待定
- 色盤只是每個通道收階，正式色盤在美術規範列為待定
- 自己開的車在人附近也可能被遮擋挖到一點

## 與上層的關係

`CityScene` 照常模擬，這裡只提供鏡頭與畫面處理；`../bench.ts` 量 `retro` 情境。

- `instanceCull.ts` 的 `InstanceCuller` 2026-12-04 起 3D 走路也用（`CityScene.cullWalk`）：`apply` 多一個選填的 `reach`（離鏡頭超過 `far` 的不畫，頂端高過 `tall` 的照 `tallFar`），Retro 不傳、行為不變。
