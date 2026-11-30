# web/src/city/retro/

Retro 2.5D 重製的樣板（S210 起；主規格 `docs/designs/2026-11-30-city-retro-25d.md`）。最終要取代 `pixel/` 俯視 2D；遷移期間兩者並存，`pixel/` 不動。

## 關鍵檔案

- `camera.ts`（純函式，`camera.test.ts`）：鏡頭參數 `RetroCamParams`（`projection` tilt／shear、`pitch` 俯角、`yaw` 畫面上方朝哪〔0 北、順時針〕、`height` 畫面看得到幾個世界單位）、`DEFAULT_RETRO`、`clampParams`；`screenUp`／`screenRight`（地面上畫面往上／往右的方向，W 往 `screenUp` 走）、`towardCamera`（從目標往鏡頭的方向：沿它排成一列的點畫在同一個位置，遮擋照它判斷）、`shearFactor`、`project`（世界點投到畫面，測試與之後的反投影用）。兩種投影俯角一樣時「高度對地面深度」的比例一樣
- `RetroView.ts`：一顆 `OrthographicCamera` 跟著腳下（`update(target, aspect, dt)`，平滑跟隨、跳太遠直接過去），畫 `CityScene` 同一個 scene。tilt 放在 `towardCamera × RETRO_DISTANCE` 看向目標；shear 放在正上方、`up` 朝 `screenUp`，投影矩陣再乘剪切（觀察空間 y' = y + k × (z + 距離)），`projectionMatrixInverse` 要跟著重算。兩種都靠深度測試排前後（多層高架、建築擋人照真的高度），不靠 Y 軸排序
- `cutaway.ts`：遮擋（比腳低的地面不挖）。`patchCutaway`／`patchCutawayTree` 在材質的 `onBeforeCompile` 接一段（同 `holes.ts`）：離人往鏡頭方向 `CUT_NEAR` 以外、垂直於視線 `retroCutRadius` 內的像素用 4×4 Bayer 網點淡掉（`discard`），邊緣漸變；`setCutaway(中心, 方向, 半徑)`／`cutawayOff()` 是共用 uniform。只套 Lambert／Standard／Basic／Phong 材質；網格標 `userData.noCutaway` 不套。只是畫面，碰撞與遊戲狀態不變；陰影用的深度材質沒套，影子照舊

## 接到 CityScene 的地方

- `setRetro(params | null)`（開的時候先關 2D、放開游標；`setView2d(true)` 會關 Retro）、`retroParams()`、`retroCut`（遮擋半徑，0 關掉）、`liveRetro`（有 Retro 而且在走路才回傳那顆鏡頭、接管畫面，俯瞰照舊）
- `loop` 3D 分支：有 `liveRetro` 時 `renderRetro`（每秒補一次城市與郊區群組的遮擋材質、更新鏡頭與遮擋、霧的起訖這格往後推 `RETRO_DISTANCE` 再畫、畫完放回），標籤用 Retro 鏡頭投影
- `walk()` 的前方改用 `retro.forward()`；`lockPointer` 不鎖；`freeCursor`（2D 或 Retro 接管畫面）時不鎖游標也能打、Tab 換武器、開載具的武器；`updateAvatar` 在 Retro 接管畫面時一律畫出自己；Retro 畫面不跑 `fogCull`（照走路鏡頭算會讓畫面裡的東西忽隱忽現）；住家電視（`renderTv`）照 `eye` 判斷在不在屋裡
- 效能基準：`benchView('tilt'|'shear')`、`benchSnapshot`／`benchRestore` 含 Retro 狀態（`bench.ts`）
- 開發面板 `../CityRetroLab.vue`：網址 `?retro=tilt|shear`（可加 `&pitch=&yaw=&zoom=`），只在開發環境

## 還沒做（S210 範圍外）

- 游標選取、瞄準、E 開單：準心、開槍方向與懸停提示仍照原本那顆看不見的第三人稱鏡頭（`this.camera`）算，畫面中央會冒出不相干的工單提示
- 鏡頭距離固定 `RETRO_DISTANCE`，很高的東西（飛機、山頂上方）可能被近平面切掉
- 切 2D 會關掉 Retro；切回 3D 要動一下 Lab 面板才會再開
- `patchCutaway` 照 `userData.retroCut` 判斷處理過沒，`Material.clone()` 會複製 userData 但不複製 `onBeforeCompile`，複製出來的材質不會被挖
- 開車、搭乘、室內、料理等各自改鏡頭的玩法：照原本的鏡頭邏輯跑，Retro 只換最後畫的那顆
- 人物美術（方案 A Sprite／方案 B 復古 3D）、低解析度渲染、色盤：S211 的 A/B 樣板
- 自己開的車在人附近也可能被遮擋挖到一點

## 與上層的關係

`CityScene` 照常模擬，這裡只提供鏡頭與畫面效果；`../bench.ts` 量 `tilt`／`shear` 情境。
