# S190 公會地下城橫向闖關 實作計畫

> 規格：`docs/designs/2026-10-06-iini-city-design.md` 的 S190。照任務順序做，每個任務做完跑它的測試再 commit。

**目標**：公會大廳樓梯開房（最多 4 人、房主電腦當主機）的 2D 帶狀捲軸打鬥，無限段數、升級三選一、掉落絕招、友軍傷害碎嘴、倒地救人與幽靈，個人最佳紀錄存伺服器。

**架構**：純邏輯（規則、線上格式、物理）跟畫面分檔，純邏輯有單元測試。同步走城市既有 WebSocket 的 `{brawl: …}`（同公會 `{guild: …}`，後端只轉送）。每個客戶端每 100 毫秒送一則（伺服器限流每秒 20 則，公會在線心跳另外每秒 1 則）。後端只有紀錄表。

**技術**：Go + gin + gorm（後端）；TypeScript + Canvas 2D（前端，不用 Vue，同公會）。

---

## 檔案

| 檔案 | 職責 |
|---|---|
| `api/migrations/202611261200_create_brawl_records.go` | 表 `brawl_records` |
| `api/internal/brawl/brawl.go`、`api_test.go`、`CLAUDE.md` | `GET`／`POST /api/city/brawl/records` |
| `api/internal/server/router.go`（`Register` 那段） | 掛路由 |
| `web/src/guild/brawl/rules.ts`（`rules.test.ts`） | 數值、升級、掉落、倒地狀態、碎嘴、每段敵人 |
| `web/src/guild/brawl/sim.ts`（`sim.test.ts`） | 玩家物理、敵人 AI、攻擊判定 |
| `web/src/guild/brawl/wire.ts`（`wire.test.ts`） | `{brawl}` 打包與驗證（不可信資料） |
| `web/src/guild/brawl/net.ts` | 房間、主機選舉與換手、收送 |
| `web/src/guild/brawl/view.ts` | 畫布繪製、HUD、選單（房間、升級、結算） |
| `web/src/guild/brawl/main.ts` | `open()`／`close()`、迴圈、按鍵 |
| `web/src/guild/brawl/CLAUDE.md` | 說明 |
| `web/src/guild/world.ts`、`main.ts`、`ui.ts` | 樓梯站點 `dungeon`、紀錄碑站點 `records` |
| `web/src/views/CityView.vue:1287` | 城市收訊息也跳過 `brawl` |

角色圖（Ninja Adventure `SpriteSheet.png`，16px 一格，4 欄 × 7 列）：欄 = 下、上、左、右；列 0～3 走路、列 4 出手、列 5 跳、列 6 特殊姿勢。橫向打鬥只用左（欄 2）、右（欄 3）。

---

### 任務 1：後端紀錄

- [ ] migration `202611261200_create_brawl_records`（照 `202611251200_create_city_rebuilds.go`，加進 `migrations.go` 清單最後）：

```sql
CREATE TABLE brawl_records (
  user_id BIGINT PRIMARY KEY REFERENCES users(id),
  stage INT NOT NULL, kills INT NOT NULL, max_combo INT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now())
```

- [ ] `internal/brawl/brawl.go`：
  - `GET /city/brawl/records` → `{top: [{user, name, avatar, stage, kills, max_combo}] (前 10，依 stage DESC, kills DESC, updated_at ASC，只列 active 且沒刪的人), mine: 同格式或 null}`
  - `POST /city/brawl/records` body `{stage, kills, max_combo}`：`1 ≤ stage ≤ 10000`、`0 ≤ kills ≤ stage*60`、`0 ≤ max_combo ≤ 10000`，不合 400；`INSERT … ON CONFLICT (user_id) DO UPDATE … WHERE (EXCLUDED.stage, EXCLUDED.kills) > (brawl_records.stage, brawl_records.kills)`；回 `{best: bool}`（這次有沒有更新）。檢視者照 `auth` 慣例（S189 一樣 403）
  - 路由參數不用 `:key`
- [ ] `api_test.go`：檢視者 403、超出範圍 400、第一次寫入 best=true、較差的不蓋 best=false、同段數擊倒多才蓋、列表排序與 mine
- [ ] `server` 掛 `brawl.Register(authed, db)`
- [ ] 跑：`cd api && gofmt -l . && go vet ./... && go test ./internal/brawl/...`
- [ ] commit

### 任務 2：`rules.ts`（純函式）

```ts
export const SPECIALS = ['fire', 'thunder', 'whirl', 'shield'] as const;
export type Special = (typeof SPECIALS)[number];
export const UPGRADES = ['hp', 'atk', 'speed', 'special'] as const;
export type Upgrade = (typeof UPGRADES)[number];
export interface Stats { maxHp: number; atk: number; speed: number; special: number } // atk/speed 倍率、special 加成比例
export const BASE: Stats = { maxHp: 100, atk: 1, speed: 1, special: 0 };
export const STEP = { hp: 0.2, atk: 0.15, speed: 0.1, special: 0.2 };
export const CAP = { speed: 1.5, special: 1 };
export const FRIENDLY = 0.3, DROP_MINION = 0.1, DROP_BARREL = 0.15;
export const DOWN_SECONDS = 15, REVIVE_SECONDS = 2, REVIVE_HP = 0.3, RESPAWN_HP = 0.5, DOWNS_TO_GHOST = 3, GHOST_SPEED = 2;
export const PICK_SECONDS = 15, MAX_PLAYERS = 4, CHATTER_GAP = 3;
export const CHATTER = ['欸欸欸，打屁喔', '北七喔，我隊友欸', '你很故意捏', '齁～又來', '打那麼大力是在哈囉', '我會記住你的',
  '是在哭喔', '你手是借來的喔', '蛤？', '回公會你就知道', '下班不要走', '我要跟主管講'];
export type Life = 'up' | 'down' | 'ghost';

export const isBoss = (stage: number) => stage % 5 === 0;
export function applyUpgrade(s: Stats, u: Upgrade, boss: boolean): Stats;   // boss 加倍；照 CAP 夾；hp 加的是 BASE.maxHp*STEP 的倍數
export function rollUpgrades(s: Stats, rand: () => number): Upgrade[];       // 不重複抽 3 個，已到上限的不抽（不夠 3 個就少給）
export function rollDrop(src: 'minion' | 'barrel' | 'boss', rand: () => number): Special | null;
export function hit(base: number, atk: number, friendly: boolean): number;   // round(base*atk*(friendly?FRIENDLY:1))，最少 1
export function specialPower(k: Special, bonus: number): { range: number; damage: number; seconds: number };
export function zeroHp(downs: number): Life;                                // downs 是這段已經倒過幾次（不含這次）；downs+1 >= 3 → ghost
export function wiped(lives: Life[]): boolean;                              // 沒有任何 'up'
export interface Spawn { kind: 'grunt' | 'thrower' | 'brute' | 'boss'; hp: number; dmg: number; speed: number }
export function stageSpawns(stage: number, players: number, rand: () => number): Spawn[];
// 數量 3 + floor(stage/2)，上限 12，再乘 (1 + 0.5*(players-1)) 取整；hp/dmg 乘 1 + 0.12*(stage-1)、hp 再乘 1 + 0.4*(players-1)
// stage 1～2 只有 grunt；3 起加 thrower；4 起加 brute；boss 段多一隻 boss（hp 是 grunt 的 15 倍）
```

- [ ] `rules.test.ts`：升級加倍與上限、抽 3 個不重複且不含已滿、掉落三種來源（rand 固定值）、友軍 30% 最少 1、倒地第三次變幽靈、全倒判定（單人倒地即 wiped）、敵人數量照人數與上限、boss 段
- [ ] 跑 `cd web && npx vitest run src/guild/brawl/rules.test.ts`，commit

### 任務 3：`sim.ts`（純函式）

場地座標：`x` 往右（像素，無限）、`y` 深度 0～`DEPTH`(64)、`z` 跳躍高度。畫面寬 `VIEW_W` 320、高 180，放大整數倍。

```ts
export interface Body { x: number; y: number; z: number; vz: number; face: 1 | -1 }
export interface Input { dx: number; dy: number; atk: boolean; jump: boolean; dash: boolean; special: boolean; grab: boolean }
export interface Fighter extends Body { hp: number; act: Act; actT: number; combo: number; downs: number; life: Life; downT: number; reviveT: number; held: 'crate' | 'rock' | null; special: Special | null; shieldT: number; hurtT: number }
export type Act = 'idle' | 'walk' | 'atk1' | 'atk2' | 'atk3' | 'jump' | 'jatk' | 'dash' | 'throw' | 'cast' | 'hurt' | 'down' | 'ghost';
export function stepFighter(f: Fighter, inp: Input, stats: Stats, dt: number, camL: number): void; // 移動、跳、連擊計時（0.35 秒內再按 Z 接下一段）、衝刺、夾在 [camL, camL+VIEW_W] 與 [0, DEPTH]
export function attackBox(f: Fighter): Box | null;   // 出手那一格才有；寬 18、深 ±8、z 差 < 16 才算中
export function overlaps(a: Box, b: Body): boolean;
export interface Enemy extends Body { id: number; kind: Spawn['kind']; hp: number; maxHp: number; dmg: number; speed: number; cd: number; hurtT: number; target: number | null }
export function stepEnemies(es: Enemy[], targets: { id: number; f: Fighter }[], dt: number, rand: () => number): { enemy: number; to: number; dmg: number }[];
// grunt/brute 走向最近的 'up' 目標、貼近 18 出手（cd 1.2/2 秒），brute 衝撞；thrower 保持 80 距離丟石頭（投射物也在 es 外的 projectiles，回傳命中事件）；boss = brute 放大 2 倍
```

- [ ] `sim.test.ts`：走路被夾在畫面、跳起落地、三段連擊時序、攻擊框命中與 z 差太大不中、敵人走向最近活人不追倒地與幽靈、幽靈 2 倍速
- [ ] 跑、commit

### 任務 4：`wire.ts`（不可信資料）

每個客戶端每 100 毫秒送 `{brawl: Msg}`：

```ts
export interface PlayerWire { x: number; y: number; z: number; f: 1 | -1; a: Act; hp: number; mh: number; l: Life; av: string | null; sp: Special | null; c?: number /*碎嘴第幾句，送一次*/ }
export interface Msg {
  r: number;                    // 房號（建房的人當時的連線編號）
  lobby?: { host: number; open: boolean; members: number[] /*連線編號*/; stage: number };  // 主機才送
  join?: 1; leave?: 1;          // 想加入／離開
  p?: PlayerWire;               // 自己（開打後）
  hits?: [number, number][];    // [敵人 id, 傷害] → 主機扣
  ff?: [number, number][];      // [隊友連線編號, 傷害] → 那個人自己扣
  rv?: number;                  // 正在救的隊友連線編號（按住 E）
  pick?: number;                // 第幾段的升級選好了
  w?: WorldWire;                // 主機才送
}
export interface WorldWire { s: number; ph: 'fight' | 'go' | 'pick' | 'over'; cam: number; e: [id, kind, x, y, z, hp, maxHp, face][]; pr: [x, y, z, kind][] /*石頭、箱子、木桶*/; d: [id, x, y, kind, owner][] /*掉落：owner 連線編號*/; ph2?: [to, dmg][] /*敵人打到誰*/; rv?: [to][] /*被救起的人*/; seed: number }
export function parseMsg(data: unknown): Msg | undefined;  // 不是 {brawl} 回 undefined；數字要有限、陣列長度上限（e 60、pr 40、d 20、hits/ff 20、members 4）、字串枚舉不認得就丟整則
export function packWorld(...): WorldWire;  // 數字取到 0.1
```

- [ ] `wire.test.ts`：合法來回、壞資料整則丟、超長陣列丟、未知枚舉丟、打包後大小 < 8KB（60 敵人＋40 道具）
- [ ] 跑、commit

### 任務 5：`net.ts`

- `rooms`：收到別人 `lobby` 的房（`open` 的列在樓梯清單），5 秒沒消息移掉
- 自己開房：`r = connectionId()`、自己是主機；加入：送 `join` 直到出現在對方 `lobby.members`
- 主機：`members` 最多 4，`start()` 後 `open=false`
- 換主機：收到 `left` 或主機 5 秒沒消息 → 剩下 members 裡連線編號最小的接手，從最後一份 `WorldWire` 接著跑
- `send(msg)` 每 100 毫秒一則（`sendCity({brawl: msg})`），離開送 `{brawl: {r, leave: 1}}`
- 註冊 `onCity` 一次；`CityView.vue:1287` 改成 `'guild' in e.data || 'brawl' in e.data` 就 return

### 任務 6：`view.ts` + `main.ts`

- 畫布 `#brawl-root`（`position: fixed; z-index: 1600`，蓋在公會上），`imageSmoothingEnabled = false`，320×180 整數放大置中
- 背景：`TilesetFloor`／`TilesetInteriorFloor` 地磚鋪地面帶、上方牆面一排；每過一次 Boss 用 `filter: hue-rotate` 換色調
- 角色：自己與隊友照 `ninjaCharacterFor`、敵人：grunt `NinjaGray`、thrower `Villager3`、brute `GladiatorBlue`、boss `RedGladiator` 放大 2 倍；影子畫在 y、身體往上 z
- HUD：每人頭像＋血條＋絕招圖示（`Items/Scroll`）、段數、擊倒、連擊；倒地倒數與救援進度圈；碎嘴泡泡 2 秒
- 選單：房間清單（開新房／加入／開始／離開）、升級三選一（1/2/3 或點選，15 秒倒數）、結算（段數、擊倒、最高連擊、新紀錄）→ `POST /city/brawl/records`
- 按鍵：方向鍵、Z、X、C、E（救人）、左右 0.25 秒內連按兩下衝刺、Esc 離開（開打中先確認）
- 迴圈：`requestAnimationFrame`，`dt` 上限 0.05；主機跑 `stepEnemies`、判定、掉落、段數流程；每人跑自己 `stepFighter`；別人的位置往收到的值靠
- 友軍：自己的攻擊框掃到隊友（`up` 才算）→ `ff`；收到 `ff` 打自己的 → `hit(…, true)` 扣血，`CHATTER_GAP` 秒內沒冒過就挑一句放 `c`
- 音效：`guild/sfx.ts` 既有的 `play('hit'|…)`（沒有的名稱用最接近的）

### 任務 7：接到公會

- `world.ts`：`INTERACTABLES.dungeon`（樓梯）、`INTERACTABLES.records`（紀錄碑），位置在大廳空地（先用 `SEATS_DEBUG` 截圖找沒擋路的 2×2，候選 `[25, 9]`、碑 `[27, 9]`），`drawStairs`、碑畫法同 `drawStele`
- `main.ts`：`go('dungeon')` → `game.setPaused(true)`、`brawl.open({ exit: () => game.setPaused(false) })`；`onKey` 在地下城開著時直接 return；底部列與 `?` 說明加上兩個站點（數字鍵 9＝地下城）
- `ui.ts`：`BUILDERS.records` 打 `GET /city/brawl/records` 列前 10 與自己
- 跑 `npm test && VITE_PLAY_MODE=on npm run build`、commit

### 任務 8：驗證與文件

- playwright 兩個 `browser.newContext()`：兩人進公會 → 一人開房另一人加入 → 開始 → 互打看碎嘴 → 打完一段選升級 → 倒地被救 → 全倒結算、`docker compose logs api` 看兩筆 POST；截圖存 `.screenshots/`
- `guild/brawl/CLAUDE.md`、`guild/CLAUDE.md`、`api/internal/brawl/CLAUDE.md`、`api/CLAUDE.md`（若列了套件）、根 `CLAUDE.md`「目前開發」、設計文件 S190 驗證紀錄
- `node tools/check-guide-impact.mjs --base 4992c25`
