# web/src/city/retro/

> S212：使用者選 shear 俯角 50° 與方案 B（沿用 3D 人物）。美術規範在主規格「美術規範」章，數值改了要連規範一起改；方案 A 的 `spriteAtlas.ts`、`bakeSprites.ts`、`spriteActors.ts` 與圖集是不採用的樣板，階段 05 移除。

Retro 2.5D 重製的樣板（S210 起；主規格 `docs/designs/2026-11-30-city-retro-25d.md`）。最終要取代 `pixel/` 俯視 2D；遷移期間兩者並存，`pixel/` 不動。

## 關鍵檔案

- `camera.ts`（純函式，`camera.test.ts`）：鏡頭參數 `RetroCamParams`（`projection` tilt／shear、`pitch` 俯角、`yaw` 畫面上方朝哪〔0 北、順時針〕、`height` 畫面看得到幾個世界單位）、`DEFAULT_RETRO`、`clampParams`；`screenUp`／`screenRight`（地面上畫面往上／往右的方向，W 往 `screenUp` 走）、`towardCamera`（從目標往鏡頭的方向：沿它排成一列的點畫在同一個位置，遮擋照它判斷）、`shearFactor`、`project`（世界點投到畫面，測試與之後的反投影用）。兩種投影俯角一樣時「高度對地面深度」的比例一樣
- `RetroView.ts`：一顆 `OrthographicCamera` 跟著腳下（`update(target, aspect, dt)`，平滑跟隨、跳太遠直接過去），畫 `CityScene` 同一個 scene。tilt 放在 `towardCamera × RETRO_DISTANCE` 看向目標；shear 放在正上方、`up` 朝 `screenUp`，投影矩陣再乘剪切（觀察空間 y' = y + k × (z + 距離)），`projectionMatrixInverse` 要跟著重算。兩種都靠深度測試排前後（多層高架、建築擋人照真的高度），不靠 Y 軸排序
- `cutaway.ts`：遮擋（比腳低的地面不挖）。`patchCutaway`／`patchCutawayTree` 在材質的 `onBeforeCompile` 接一段（同 `holes.ts`）：離人往鏡頭方向 `CUT_NEAR` 以外、垂直於視線 `retroCutRadius` 內的像素用 4×4 Bayer 網點淡掉（`discard`），邊緣漸變；`setCutaway(中心, 方向, 半徑)`／`cutawayOff()` 是共用 uniform。只套 Lambert／Standard／Basic／Phong 材質；網格標 `userData.noCutaway` 不套。只是畫面，碰撞與遊戲狀態不變；陰影用的深度材質沒套，影子照舊

- `look.ts`（S211，A/B 共用的復古畫面）：`RetroArt`（`mode` none／a／b、`pixel` 低解析度倍數、`bands` 光照分段、`levels` 色階）、`DEFAULT_ART`；`patchToon`／`patchToonTree` 在 `#include <opaque_fragment>` 前把受光（不含自發光）對底色的亮度比例收成幾階、保留光的顏色、最暗那一階以下照原本明暗（不收成全黑；Lambert／Phong／Standard，`setBands` 共用 uniform，0 跳過）；`LowRes` 先畫到 1/pixel 大小、存 sRGB 的 render target（最近鄰），再用一張全螢幕 `MeshBasicMaterial`（透明＋`NoBlending`，alpha 原樣寫回畫布，客廳電視、夜店銀幕的洞才留得住）放大，放大時每個通道收成 `levels` 階；放大那一步暫時關 `renderer.info.autoReset`，數字才是場景加放大
- `spriteAtlas.ts`（S211，純函式，`spriteAtlas.test.ts`）：方案 A 圖集規格——一格 `FRAME_W`×`FRAME_H`、`SPRITE_PPU`、腳底列 `FOOT_ROW`、8 方向、`SPRITE_CLIPS`（idle 2、walk 6、run〔模型的 sprint〕6）、12 個模型照 `AVATARS` 順序、`ATLAS_COLS` 一列幾格；`frameIndex`／`framePixel`／`frameUv`（flipY）、`dirOf(heading, yaw)`（畫面上看到的方向＝heading + yaw）、`spriteClipOf`（沒烤的動作一律待機）、`frameAt`、`modelIndex`。**改了這裡要重烤**
- `bakeSprites.ts`（S211）：烤圖，只給 `tools/bake-retro-sprites.cjs` 在瀏覽器裡呼叫（遊戲不 import）。用 `RetroView` 同一種投影烤（shear、`SPRITE_PITCH`、北朝上），鏡頭中心往北挪讓腳底落在 `FOOT_ROW`；模型縮到 0.47 高（同場景）；`pixelize` 半透明邊收硬邊、描 1 像素外框；光從左前上方。產物 `web/public/sprites/retro-actors/actors.png`（CC0 衍生，`License.txt`）
- `spriteActors.ts`（S211）：`SpriteActors` 一個 `InstancedMesh` 畫全部人物看板（實例屬性 `aFrame` 是分格 UV 偏移、`alphaTest` 0.5、不受光，夜色整體調暗）、一個畫腳下圓影；看板直立、正面朝鏡頭那側（`rotation.y = −yaw`），高度照 shear 換算（`FRAME_H / (PPU × k)`），畫出來跟 3D 角色同大小、同高度，深度跟建築照真的高度比

## 接到 CityScene 的地方

- `setRetro(params | null)`（開的時候先關 2D、放開游標；`setView2d(true)` 會關 Retro）、`retroParams()`、`retroCut`（遮擋半徑，0 關掉）、`liveRetro`（有 Retro 而且在走路才回傳那顆鏡頭、接管畫面，俯瞰照舊）
- `loop` 3D 分支：有 `liveRetro` 時 `renderRetro`（每秒補一次城市與郊區群組的遮擋材質、更新鏡頭與遮擋、霧的起訖這格往後推 `RETRO_DISTANCE` 再畫、畫完放回），標籤用 Retro 鏡頭投影
- `walk()` 的前方改用 `retro.forward()`；`lockPointer` 不鎖；`freeCursor`（2D 或 Retro 接管畫面）時不鎖游標也能打、Tab 換武器、開載具的武器；`updateAvatar` 在 Retro 接管畫面時一律畫出自己；Retro 畫面不跑 `fogCull`（照走路鏡頭算會讓畫面裡的東西忽隱忽現）；住家電視（`renderTv`）照 `eye` 判斷在不在屋裡
- 效能基準：`benchView('tilt'|'shear')`、`benchSnapshot`／`benchRestore` 含 Retro 狀態（`bench.ts`）
- 開發面板 `../CityRetroLab.vue`：網址 `?retro=shear`（或 tilt，可加 `&art=a|b&pitch=&yaw=&zoom=&pixel=&bands=&levels=`），只在開發環境
- A/B（S211）：`retroArt`（公開，面板直接改）；`renderRetro` 每秒補一次城市、郊區的分段光照（選了 A 或 B 才補），B 另外補人物骨架（`characterRoots`）；A 由 `spriteSwap` 把看得到的自己、居民、別人的骨架這格藏起來、照骨架的位置、世界朝向、目前動作與播放進度（`action.time / 長度`）畫 Sprite，畫完放回；A、B 都用 `LowRes` 畫
- 效能基準的 `a`／`b` 畫面、`block` 地點（`benchGo('block')`：蓋好的樓最多那個街區的南側人行道正中間、面向北）

## 還沒做（S210 範圍外）

- 游標選取、瞄準、E 開單：準心、開槍方向與懸停提示仍照原本那顆看不見的第三人稱鏡頭（`this.camera`）算，畫面中央會冒出不相干的工單提示
- 鏡頭距離固定 `RETRO_DISTANCE`，很高的東西（飛機、山頂上方）可能被近平面切掉
- 切 2D 會關掉 Retro；切回 3D 要動一下 Lab 面板才會再開
- `patchCutaway`／`patchToon` 照 `userData.retroCut`／`retroToon` 判斷處理過沒，`Material.clone()` 會複製 userData 但不複製 `onBeforeCompile`，複製出來的材質不會被挖、不會分段
- 開車、搭乘、室內、料理等各自改鏡頭的玩法：照原本的鏡頭邏輯跑，Retro 只換最後畫的那顆
- 分段光照（`setBands`）與遮擋（`cutawayOff`）是共用 uniform：`loop` 每格不是 Retro 畫面就歸零（S211 審查：原本會殘留到一般 3D、2D）；新增會改這兩個 uniform 的地方要守這個
- 看板只照夜色調暗，屋內燈光、舞廳燈不影響人物；圖集每單位 40 像素，只有繪圖緩衝高 720、畫面高 6、低解析度 3 倍時剛好 1:1，看板也沒對齊低解析度像素
- 方案 A 只烤了待機、走路、跑步；其他動作（攻擊、跳、倒地、騎乘、參拜）一律畫待機那張；拿在手上的槍、載具上的人沒換；別人看到的你照他自己的畫面模式
- 色盤目前只是每個通道收階，正式的色盤、飽和度在美術規範（階段 04）定
- 自己開的車在人附近也可能被遮擋挖到一點

## 與上層的關係

`CityScene` 照常模擬，這裡只提供鏡頭與畫面效果；`../bench.ts` 量 `tilt`／`shear` 情境。
