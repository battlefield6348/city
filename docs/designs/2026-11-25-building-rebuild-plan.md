# 大樓擺盪重蓋（S189）實作計畫

> 規格：主設計文件 `2026-10-06-iini-city-design.md` 的「S189 大樓擺盪重蓋」。每個任務完成跑對應測試再 commit。

**目標**：玩家對 Done 的大樓按 K，在原地用吊鉤擺盪一層層重蓋；結果存伺服器、全城共用；完美度 ≥ 95% 的大樓加上尖塔、探照燈、紅毯、獎牌立牌，並在完成時放一次煙火。

**架構**：後端新增 `api/internal/rebuild`（一張表、GET 全部、PUT 一棟，靠即時同步中介層通知 `rebuilds`）。前端拆成純函式 `web/src/city/rebuild.ts`（擺盪、落點判定、完美度、資料驗證，含測試）、場景裡的「畫歪房子」與「遊戲進行」兩塊、CityView 接 API 與 HUD。

**技術**：Go + gin + gorm、Vue 3、Three.js（沿用 `kitModel.ts` 的 `sliceY` 切樓層、`addLayer` 畫成可點的 layer、`FireworksView` 放煙火）。

**觸發鍵**：設計文件草案寫 B，但 B 已經是標記「前往這裡」的快捷鍵，改成 **K**（城市程式碼沒用到），設計文件跟著改。

---

## 檔案

| 檔案 | 動作 | 職責 |
|---|---|---|
| `api/migrations/202611251200_create_city_rebuilds.go` | 新增 | 建 `city_rebuilds` 表 |
| `api/migrations/migrations.go` | 改 | 註冊 migration |
| `api/internal/rebuild/rebuild.go` | 新增 | GET／PUT 與驗證 |
| `api/internal/rebuild/api_test.go`、`CLAUDE.md` | 新增 | 測試、說明 |
| `api/internal/server/server.go` | 改 | `rebuild.Register(authed, db)` |
| `api/internal/realtime/hub.go` | 改 | `/api/city/rebuilds` → 資源 `rebuilds` |
| `docs/api.md` | 改 | 端點兩列 |
| `web/src/city/rebuild.ts`、`rebuild.test.ts` | 新增 | 純函式 |
| `web/src/city/rebuildModel.ts` | 新增 | 尖塔、探照燈、紅毯、立牌、吊鉤的 Three.js 物件 |
| `web/src/city/CityScene.ts` | 改 | 畫歪房子、遊戲狀態、K 鍵、事件 |
| `web/src/views/CityView.vue` | 改 | 讀寫 API、即時同步、提示、HUD、煙火觸發 |
| `web/src/city/CLAUDE.md`、`web/src/views/CLAUDE.md`、`api/internal/server`（若有）CLAUDE.md、設計文件 | 改 | 文件 |

---

## 規則（前後端共用的數字）

- 錯開量 = 跟下面那層中心的水平差 ÷ 占地寬（`BUILDING_SIZE`），`[dx, dz]` 世界座標方向
- 單層 `|o| ≤ SNAP 0.05` 吸附成 0（「完美！」）；`≤ MAX_STEP 0.30` 留下；累積（從地基中心）`≤ MAX_LEAN 0.50` 才留下；否則掉落重丟
- 單層分數 = `1 − max(0, |o| − 0.05) / 0.25`（≤5% 滿分、30% 剩 0）；完美度 = 平均；`≥ 0.95` 是華麗版
- 樓層數 = `floorsOf(story_points)`（前端 `layout.ts`；後端同一條：`max(1, ceil(points ?? 1))`）

---

### Task 1：後端表與 API

**migration** `202611251200_create_city_rebuilds.go`：

```go
var createCityRebuilds = &gormigrate.Migration{
	ID: "202611251200_create_city_rebuilds",
	Migrate: func(tx *gorm.DB) error {
		return tx.Exec(`CREATE TABLE city_rebuilds (
   issue_number INT PRIMARY KEY,
   offsets JSONB NOT NULL,
   builder_id BIGINT NOT NULL REFERENCES users(id),
   updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`).Error
	},
	Rollback: func(tx *gorm.DB) error { return tx.Exec("DROP TABLE city_rebuilds").Error },
}
```
（`migrations.go` 的清單加在 `createCityNotebook` 後面。）

**`rebuild.go`**：
- `GET /city/rebuilds` → `[{key, offsets, builder, updated_at}]`（join users 取 display_name；key 用 issue 套件既有的單號格式化——先 grep `issue` 套件把 number 轉成 `IINI-123` 的函式，有就用，沒有就 `fmt.Sprintf("IINI-%d", n)` 跟 `parseKey` 對稱）
- `PUT /city/rebuilds/:key`，body `{offsets: [[dx,dz],...]}`，`MaxBytesReader` 16 KB：
  - `issue.FindActive(db, key)` 找不到 404；`Status != "done"` 400「只有完成的大樓能重蓋」
  - `len(offsets) != floors(StoryPoints)` 400「層數不對」；層數上限 1000（點數 999）
  - 每個值有限數、`hypot ≤ 0.30 + 1e-6`；累積 `hypot ≤ 0.50 + 1e-6`，否則 400「太歪了」
  - upsert（`ON CONFLICT (issue_number) DO UPDATE`），回 200 同 GET 的單筆
  - 檢視者被 `authed`（`RequireWriter`）擋
- realtime `resourceOf` 加 `case strings.HasPrefix(path, "/api/city/rebuilds"): return "rebuilds"`；`add(c.Param("key"))` 會帶單號

**測試** `api_test.go`（照 notebook 的 `testutil.NewEnv` 寫法）：建一張 done 2 點的單、一張 in_progress；驗：viewer 403、不是 done 400、層數不對 400、單層 0.31 400、累積 0.6 400、合法 200、GET 看得到 builder、再 PUT 蓋掉。

跑：`cd api && gofmt -l . && go vet ./... && go test ./internal/rebuild/... ./internal/realtime/...` → commit。

### Task 2：前端純函式 `rebuild.ts`

```ts
export const SNAP = 0.05, MAX_STEP = 0.3, MAX_LEAN = 0.5, GRAND = 0.95;
export type Offset = [number, number];
export interface Rebuild { key: string; offsets: Offset[]; builder: string; updatedAt: number }

// 擺盪：第 n 層（0 起）在時間 t 的水平位移（占地寬的比例），層數越高越快越寬
export function swingAt(n: number, t: number): number {
  const amp = Math.min(0.55, 0.25 + n * 0.03);
  const hz = Math.min(1.1, 0.35 + n * 0.05);
  return amp * Math.sin(t * hz * Math.PI * 2);
}

// 落下：below 是下面那層累積的位置、at 是這層的位置（都是占地寬比例）；回放下的累積位置或 null（掉落）
export function land(below: Offset, at: Offset): { pos: Offset; perfect: boolean } | null {
  const d: Offset = [at[0] - below[0], at[1] - below[1]];
  const step = Math.hypot(d[0], d[1]);
  if (step <= SNAP) return { pos: [...below] as Offset, perfect: true };
  if (step > MAX_STEP || Math.hypot(at[0], at[1]) > MAX_LEAN) return null;
  return { pos: at, perfect: false };
}

export const floorScore = (o: Offset) => Math.max(0, 1 - Math.max(0, Math.hypot(o[0], o[1]) - SNAP) / (MAX_STEP - SNAP));
export const perfection = (offsets: Offset[]) => (offsets.length ? offsets.reduce((s, o) => s + floorScore(o), 0) / offsets.length : 0);
export const isGrand = (offsets: Offset[]) => perfection(offsets) >= GRAND;

// 每層相對下一層 → 每層離地基中心的累積位置
export function cumulative(offsets: Offset[]): Offset[] { … }

// 伺服器回的資料不全信：格式壞掉的那筆略過
export function parseRebuilds(data: unknown): Map<string, Rebuild> { … }
```

測試：`land` 三種結果（吸附、留下、單層太歪、累積太歪）、`perfection`（全 0 → 1、一層 0.175 → 0.5 平均）、`swingAt` 振幅上限、`parseRebuilds` 丟掉壞的。`cd web && npx vitest run src/city/rebuild.test.ts` → commit。

### Task 3：場景畫歪房子

- `CityScene.setRebuilds(map: Map<string, Rebuild>)`：存起來；跟現在的建築比對「有效」的那組（單號在佈局裡、`stage === 'done'`、`offsets.length === b.floors`），組成簽章字串，變了才用同一份佈局重建（同 `setOwnerColors` 的做法）
- `addModels`：有效重蓋的那棟不進 `groups`，改呼叫 `addRebuilt(set, b, door, offsets)`：
  - 用 `pickModel` 拿到 placement，照 `put` 的同一套算出每個零件（`#lo`／`#band`／`#hi` 或整棟）的矩陣（旋轉 `ry`、縮放 `sx/sy/sz`、位移 y），對每個零件的每個 mesh：`geo.clone().applyMatrix4(局部矩陣)` 得到以棟中心為原點、單位是世界的幾何
  - 對 f = 0..N−1：`sliceY(geo, f * FLOOR_HEIGHT, (f + 1) * FLOOR_HEIGHT)`（最後一層 hi 放寬到無限，屋頂突出物才不會被切掉），用 `addLayer(slice, mat, [{ b, x: b.x + cum[f][0] * size, y: PLATE_TOP, z: b.z + cum[f][1] * size, color: white }], { pickable: true, dimInShader: true, accent })`——點選、篩選、倒塌照舊
  - 影子代投方塊那棟改成每層一個方塊跟著錯開
- 華麗版（`isGrand`）：`rebuildModel.ts` 的 `makeSpire()`（金色尖塔）、`makeSearchlights()`（兩道半透明圓錐，`nightFx` 登記成夜裡才亮、`update(t)` 左右掃）放在最上層頂；`makeCarpet()`（門那面 `DOOR_DIR` 往外的紅毯）、`makePlaque(name)`（canvas 寫「完美重蓋 by 名字」，材質 dispose 時放貼圖，同 `drawBase` 警告牌）；都用 `addProp` 掛在這棟（倒塌時跟著藏）
- `roofTop` 不改（shortcut：碰撞、屋頂照原本直筒）

驗：`npm test`、`VITE_PLAY_MODE=on npm run build`；playwright 對 `window.__city.setRebuilds` 塞一筆歪的、一筆完美的，截圖看。commit。

### Task 4：場景遊戲

狀態 `rebuildGame: { b, offsets: Offset[], cum: Offset[], floor, t0, phase: 'swing'|'drop'|'fall', drop?: {...}, axis: [ax, az] } | null`

- `onKeyDown`：`e.code === 'KeyK' && !e.repeat` 而且走路中、`canFight()`、沒開車沒載具、`this.hovered` 那棟 `stage === 'done'` → `startRebuild(b)`；遊戲中 Esc → `cancelRebuild()`、空白鍵或左鍵（`onDown` 最前面攔）→ `dropFloor()`；遊戲中其他鍵不處理
- `startRebuild`：`stopAiming`、放開游標、記住原本鏡頭；鏡頭放在門那面斜前方，距離照樓高（`max(8, N × FLOOR_HEIGHT × 1.6)`）；擺盪軸 = 鏡頭的右手方向（水平）；那棟藏起來（`hiddenRebuild = key` → `paint` 時把那棟 instance 縮成 0，跟 `collapseBase` 同一套矩陣替換）；發 `rebuild({ floor: 0, total: N, state: 'start' })`
- `loop`：`this.rebuildGame` 時跑 `stepRebuild(dt)` 取代走路那串（放在 `updateFlight` 之後第一個分支）：
  - 已放好的層用暫時的 group 畫（同 Task 3 的切片幾何，各自一個 Mesh，結束時釋放）
  - swing：吊鉤（`rebuildModel.makeHook()`：一條纜線＋鉤）在已蓋高度上方 2 層處，這層的位置 = 下面那層累積 + 軸 × `swingAt(floor, t)`
  - drop：放開後 0.4 秒落到目標高度（重力），落定呼叫 `land`；成功 → 加入、`floor++`、鏡頭跟著往上移；`perfect` 發 `rebuild({state: 'perfect'})`；失敗 → phase `fall`：往錯開那邊翻倒掉到地上 1 秒後消失、`addPuff` 揚灰，發 `rebuild({state: 'miss'})`，再吊同一層
  - 最後一層落定 → 發 `rebuilt(key, offsets)`，`endRebuild()` 還原鏡頭、取消藏
- `cancelRebuild`／`exitWalk`／`die`／`setPaused(true)` 期間：exitWalk、die 都要先 `endRebuild()`

驗：playwright 走到 Done 大樓、按 K、多次按空白鍵直到完成（測試時用 `window.__city.rebuildGame` 讀狀態）；截圖擺盪中與完成。commit。

### Task 5：CityView 接起來

- `rebuilds = ref(new Map())`；`loadRebuilds()` 在 `load` 裡一起抓（`api('GET', '/city/rebuilds')` → `parseRebuilds`），`watch` → `scene.setRebuilds`
- `onDataChange` 多一個資源：`onDataChange(loadRebuilds, ['rebuilds'])`；重抓後若某棟 `updatedAt` 在 30 秒內、比上次看過的新、`isGrand` → `scene.celebrate(key)`（場景在那棟頂上放一場煙火：沿用 `FireworksView`，給一個臨時的 `FireworksAt` 與 shells，10 秒後收掉）
- 場景事件 `rebuilt(key, offsets)` → `api('PUT', '/city/rebuilds/' + key, { offsets })`，成功更新本地 map、自己是完美的也 `celebrate`；失敗 `message.error`
- 提示：walk 模式的 `tip` 在 Done 建築多一行「K 重蓋」；完美的那棟 tip 多「完美重蓋 by …」
- HUD：`rebuild` 事件驅動畫面中央上方一行「第 n／N 層 · 空白鍵放下 · Esc 放棄」，`perfect` 閃「完美！」、`miss` 閃「太歪了，重丟」
- `setPaused` 的 watch 不變；遊戲中按 T（手機）等直接忽略（`rebuilding` ref 時擋）

驗：`npm test && VITE_PLAY_MODE=on npm run build`；兩個 browser context 各登入，A 蓋完 B 看到大樓變歪（看 `docker compose logs api` 有 PUT），A 蓋完美 B 看到煙火。commit。

### Task 6：文件

- `docs/api.md` 城市段加兩列（GET、PUT 欄位與檢查）
- `api/internal/rebuild/CLAUDE.md`、`web/src/city/CLAUDE.md`（`rebuild.ts`、`rebuildModel.ts`、場景段落）、`web/src/views/CLAUDE.md`
- 設計文件 S189：觸發鍵改 K、加入「完美度 ≥ 95% 華麗版」條目、驗證紀錄
- 根目錄 CLAUDE.md「目前開發」加 S189 一行
- `node tools/check-guide-impact.mjs --base <起點>`（城市功能，預期無需改指南，寫理由）

之後照專案流程：simplifier、code-review、步驟 5 重測、最終 commit。
