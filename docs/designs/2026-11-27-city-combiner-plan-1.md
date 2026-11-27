# S207 第 1 段：出擊平台、地下出擊、前往合體地點 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 三個玩家各站一座出擊平台，倒數後各自看自己的載具從地下衝出來（機場跑道下沉、碼頭地面裂開、基地地面鑽破），三台自動開到城市一側的合體地點，城市另一側標出怪獸出現位置。

**Architecture:**
- **純函式 `combiner.ts`**：平台位置、合體與怪獸地點、報到名單、倒數時間、線上格式，以及任一時間點的載具姿態與地面開口。
- **`combinerModel.ts`**：用方塊拼三台載具、平台、地面開口、怪獸標記。
- **同步**：載具位置不另外同步。每個人只送「我站哪個平台、出擊時間」，所有分頁都照同一個出擊時間與固定的平台位置自己算畫面（旁觀者也一樣）。
- **`CityScene`**：負責接 E 鍵、提示、出擊時的鏡頭，以及每格畫載具。

**Tech Stack:** TypeScript、Three.js 0.186、vitest、Vue 3（`CityView.vue` 的提示與名單面板）

**段落設定：** 段落編號 S207（2026-11-27 `git fetch` 確認遠端最新 S206）。規格見 `docs/designs/2026-11-27-city-combiner.md`。

---

## 檔案

| 檔案 | 動作 | 職責 |
|---|---|---|
| `web/src/city/combiner.ts` | 新增 | 純函式：角色、平台、地點、名單、線上格式、時間軸姿態、地面開口 |
| `web/src/city/combiner.test.ts` | 新增 | 上面每個函式的測試 |
| `web/src/city/combinerModel.ts` | 新增 | 三台載具、平台、地面開口、怪獸標記的 Three.js 物件 |
| `web/src/city/peers.ts` | 修改 | `PeerWire.cb`、`PeerState.combiner` |
| `web/src/city/CityScene.ts` | 修改 | 建平台、E 報到、提示、`myState` 送 `cb`、出擊鏡頭、每格畫載具 |
| `web/src/views/CityView.vue` | 修改 | 提示文字、報到名單與倒數面板 |
| `web/src/city/CLAUDE.md`、`docs/designs/2026-10-06-iini-city-design.md`、根目錄 `CLAUDE.md` | 修改 | 文件與進度表 |

---

### Task 0: 開段落

- [ ] **Step 1: 記段落起點**

Run: `~/.claude/scripts/check-claude-md.sh --start-segment`
Expected: 印出「段落起點：…」

- [ ] **Step 2: 在主設計文件進度表加 S207 一列、加 `### S207` 段落**

在 `docs/designs/2026-10-06-iini-city-design.md` 的進度表最後加一列（照既有格式）：

```
| S207 | 三人合體機器人（第 1 段：出擊平台、地下出擊、前往合體地點） | 進行中 | 規格 docs/designs/2026-11-27-city-combiner.md |
```

在 S206 段落後加：

```markdown
### S207 三人合體機器人

規格與分段見 `docs/designs/2026-11-27-city-combiner.md`。第 1 段：出擊平台與報到、三段地下出擊動畫、自動前往合體地點、怪獸出現位置標記。
```

---

### Task 1: 角色、平台與地點（純函式）

**Files:**
- Create: `web/src/city/combiner.ts`
- Test: `web/src/city/combiner.test.ts`

- [ ] **Step 1: 寫失敗的測試**

```ts
import { describe, expect, it } from 'vitest';
import { combinerPads, combinerSites } from './combiner';
import type { Airport } from './airport';
import type { Base } from './base';
import type { SeaLayout } from './seaLayout';

const airport = {
  side: 'e',
  world: (u: number, v: number) => ({ x: u, z: v }),
  runway: { a: { x: 60, z: -45 }, b: { x: 60, z: 45 }, width: 4 }
} as unknown as Airport;
const sea = { pier: { u: 0, root: { x: 0, z: 80 }, tip: { x: 0, z: 114 }, heading: 0 } } as unknown as SeaLayout;
const base = { pads: [{ x: -70, z: 0 }], out: { x: -1, z: 0 } } as unknown as Base;

describe('combinerPads', () => {
  it('三座平台：頭胸在跑道旁、手在碼頭岸上、腳在基地停機坪旁', () => {
    const p = combinerPads(airport, sea, base)!;
    expect(p.head.from).toEqual({ x: 60, z: 0 }); // 跑道正中間下沉
    expect(p.head.stand.x).toBeLessThan(60 - 2); // 站在跑道靠城市那側，不在跑道上
    expect(p.arms.from.z).toBeLessThan(80); // 碼頭往內陸
    expect(p.legs.stand.x).toBeLessThan(-70); // 停機坪往外
  });
  it('少任何一個地點（小城市沒機場、沒海）就沒有', () => {
    expect(combinerPads(null, sea, base)).toBeNull();
    expect(combinerPads(airport, null, base)).toBeNull();
    expect(combinerPads(airport, sea, null)).toBeNull();
  });
});

describe('combinerSites', () => {
  it('合體地點在機場對面那側城外、怪獸在機場那側，隔著整座城市', () => {
    const s = combinerSites({ minX: -30, maxX: 30, minZ: -20, maxZ: 20 }, 'e');
    expect(s.join.x).toBeLessThan(-30);
    expect(s.monster.x).toBeGreaterThan(30);
    expect(s.join.z).toBe(0);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `cd web && npx vitest run src/city/combiner.test.ts`
Expected: FAIL（`combinerPads` 不存在）

- [ ] **Step 3: 寫最少的實作**

```ts
// 三人合體機器人（S207，純函式）：三座出擊平台、合體與怪獸地點、報到名單、線上格式、出擊與前往合體地點的時間軸。
// 載具位置不同步：每個分頁照同一個出擊時間 go 與固定的平台位置自己算。規格見 docs/designs/2026-11-27-city-combiner.md。
import type { Airport, AirportSide } from './airport';
import type { Base } from './base';
import type { SeaLayout } from './seaLayout';
import type { Box, Point } from './walk';

export type Role = 'head' | 'arms' | 'legs';
export const ROLES: Role[] = ['head', 'arms', 'legs'];
export const ROLE_LABELS: Record<Role, string> = { head: '頭胸・噴射機', arms: '手・裝甲車', legs: '腳・鑽頭戰車' };

/** 一座出擊平台：玩家站 stand，載具從 from 的地下衝出來、出擊時朝 heading（0 朝 +z，同車）。 */
export interface Pad { role: Role; stand: Point; from: Point; heading: number }

const headingOf = (dx: number, dz: number) => Math.atan2(dx, dz);

/** 三座平台；機場、碼頭、基地缺一個就沒有（小城市）。 */
export function combinerPads(airport: Airport | null, sea: SeaLayout | null, base: Base | null): Record<Role, Pad> | null {
  if (!airport || !sea || !base?.pads[0]) return null;
  const { a, b, width } = airport.runway;
  const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  const o = airport.world(0, 0), u1 = airport.world(1, 0);
  const ux = u1.x - o.x, uz = u1.z - o.z; // 從城市往外
  const head: Pad = { role: 'head', from: mid, stand: { x: mid.x - ux * (width / 2 + 2.5), z: mid.z - uz * (width / 2 + 2.5) }, heading: headingOf(b.x - a.x, b.z - a.z) };
  const h = sea.pier.heading;
  const inX = -Math.sin(h), inZ = -Math.cos(h); // 碼頭往內陸
  const root = sea.pier.root;
  const arms: Pad = { role: 'arms', from: { x: root.x + inX * 5, z: root.z + inZ * 5 }, stand: { x: root.x + inX * 2, z: root.z + inZ * 2 }, heading: h + Math.PI };
  const pad = base.pads[0];
  const legs: Pad = { role: 'legs', from: { x: pad.x, z: pad.z }, stand: { x: pad.x + base.out.x * 3, z: pad.z + base.out.z * 3 }, heading: headingOf(-base.out.x, -base.out.z) };
  return { head, arms, legs };
}

const SITE_GAP = 4; // 城市外緣再往外多少（高架在 HIGHWAY_GAP 8 外，這塊上方沒有路面）
const SIDE_DIR: Record<AirportSide, Point> = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } };

/** 合體地點在機場對面那側城外正中間，怪獸出現在機場那側，隔著整座城市（bounds 是城市範圍 walkBounds）。 */
export function combinerSites(bounds: Box, airportSide: AirportSide): { join: Point; monster: Point } {
  const cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
  const d = SIDE_DIR[airportSide];
  const reach = (s: number) => ({
    x: d.x === 0 ? cx : s * d.x > 0 ? bounds.maxX + SITE_GAP : bounds.minX - SITE_GAP,
    z: d.z === 0 ? cz : s * d.z > 0 ? bounds.maxZ + SITE_GAP : bounds.minZ - SITE_GAP
  });
  return { join: reach(-1), monster: reach(1) };
}
```

注意 `reach(s)`：`s` 是 1（往機場那側）或 −1（對面）。`d.x === 0` 時沿 x 取中間。

- [ ] **Step 4: 跑測試確認通過**

Run: `cd web && npx vitest run src/city/combiner.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/src/city/combiner.ts web/src/city/combiner.test.ts
git commit -m "feat(city): S207 合體機器人出擊平台與合體、怪獸地點（純函式）

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: 報到名單、出擊時間、線上格式

**Files:**
- Modify: `web/src/city/combiner.ts`
- Test: `web/src/city/combiner.test.ts`

- [ ] **Step 1: 寫失敗的測試**（加在同檔最後）

```ts
import { COUNTDOWN, leaderGo, packCombiner, parseCombiner, roster } from './combiner';

describe('roster／leaderGo', () => {
  it('同一座平台兩人搶，連線編號小的拿到；三座都有人才算齊、由最小編號的人定出擊時間', () => {
    const r = roster([
      { id: 5, role: 'head', go: null },
      { id: 3, role: 'head', go: null },
      { id: 7, role: 'arms', go: null }
    ]);
    expect(r.slots.head).toBe(3);
    expect(r.full).toBe(false);
    expect(leaderGo(r, 3, null, 1000)).toBeNull();
    const full = roster([{ id: 3, role: 'head', go: null }, { id: 7, role: 'arms', go: null }, { id: 9, role: 'legs', go: null }]);
    expect(full.leader).toBe(3);
    expect(leaderGo(full, 3, null, 1000)).toBe(1000 + COUNTDOWN * 1000);
    expect(leaderGo(full, 7, null, 1000)).toBeNull(); // 不是帶頭的人不定時間
    expect(leaderGo(full, 3, 4000, 2000)).toBe(4000); // 定了就不改
  });
  it('出擊時間照帶頭那人送的；有人走掉就沒有', () => {
    const r = roster([{ id: 3, role: 'head', go: 4000 }, { id: 7, role: 'arms', go: null }, { id: 9, role: 'legs', go: null }]);
    expect(r.go).toBe(4000);
    expect(roster([{ id: 3, role: 'head', go: 4000 }, { id: 7, role: 'arms', go: null }]).go).toBeNull();
  });
});

describe('packCombiner／parseCombiner', () => {
  it('來回一樣；壞資料不收', () => {
    expect(parseCombiner(packCombiner('legs', 1700000000000))).toEqual({ role: 'legs', go: 1700000000000 });
    expect(parseCombiner(packCombiner('head', null))).toEqual({ role: 'head', go: null });
    expect(parseCombiner([3])).toBeNull();
    expect(parseCombiner([0, -5])).toBeNull();
    expect(parseCombiner('x')).toBeNull();
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `cd web && npx vitest run src/city/combiner.test.ts`
Expected: FAIL（`roster` 不存在）

- [ ] **Step 3: 實作**（加在 `combiner.ts`）

```ts
export const COUNTDOWN = 3; // 三人到齊後倒數幾秒出擊

/** 某人的報到：站在哪座平台、他知道的出擊時間（電腦時間毫秒，沒有是 null）。 */
export interface Entry { id: number; role: Role; go: number | null }
export interface Roster { slots: Record<Role, number | null>; full: boolean; leader: number | null; go: number | null }

/** 每座平台給連線編號最小的那個人；三座都有人才算齊，出擊時間照帶頭的人（三人裡編號最小）送的。 */
export function roster(entries: Entry[]): Roster {
  const slots: Record<Role, number | null> = { head: null, arms: null, legs: null };
  for (const e of entries) if (slots[e.role] === null || e.id < slots[e.role]!) slots[e.role] = e.id;
  const ids = ROLES.map((r) => slots[r]);
  const full = ids.every((id) => id !== null);
  const leader = full ? Math.min(...(ids as number[])) : null;
  const go = leader === null ? null : (entries.find((e) => e.id === leader)?.go ?? null);
  return { slots, full, leader, go };
}

/** 我（me）要送的出擊時間：我是帶頭的人才定，定了就不改；名單不齊就取消。 */
export function leaderGo(r: Roster, me: number, current: number | null, nowMs: number): number | null {
  if (!r.full || r.leader !== me) return null;
  return current ?? nowMs + COUNTDOWN * 1000;
}

/** 線上格式 cb：[角色編號 0 頭胸／1 手／2 腳, 出擊時間（沒有就不帶）]。 */
export function packCombiner(role: Role, go: number | null): number[] {
  const i = ROLES.indexOf(role);
  return go === null ? [i] : [i, Math.round(go)];
}

/** 別人送的 cb，不可信：角色要認得、時間要是正的有限數。 */
export function parseCombiner(d: unknown): { role: Role; go: number | null } | null {
  if (!Array.isArray(d) || d.length < 1 || d.length > 2) return null;
  const role = ROLES[d[0] as number];
  if (!role || !Number.isInteger(d[0])) return null;
  if (d.length === 1) return { role, go: null };
  const go = d[1];
  return typeof go === 'number' && Number.isFinite(go) && go > 0 ? { role, go } : null;
}
```

- [ ] **Step 4: 跑測試確認通過**

Run: `cd web && npx vitest run src/city/combiner.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add web/src/city/combiner.ts web/src/city/combiner.test.ts
git commit -m "feat(city): S207 合體報到名單、出擊時間與線上格式

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: 出擊與前往合體地點的時間軸

**Files:**
- Modify: `web/src/city/combiner.ts`
- Test: `web/src/city/combiner.test.ts`

- [ ] **Step 1: 寫失敗的測試**

```ts
import { hatchOpen, RUN_END, SORTIE, slotOf, TRAVEL, vehiclePose } from './combiner';

describe('vehiclePose', () => {
  const pads = combinerPads(airport, sea, base)!;
  const join = { x: -40, z: 0 };
  for (const role of ['head', 'arms', 'legs'] as const) {
    it(`${role}：出擊前在地下、全程不瞬移、最後停在合體位置`, () => {
      expect(vehiclePose(pads[role], join, -1).y).toBeLessThan(-1);
      let prev = vehiclePose(pads[role], join, 0);
      for (let t = 0.05; t <= RUN_END; t += 0.05) {
        const p = vehiclePose(pads[role], join, t);
        expect(Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z)).toBeLessThan(12 * 0.05 * 10); // 最快不超過每秒 120
        prev = p;
      }
      const end = vehiclePose(pads[role], join, RUN_END);
      const slot = slotOf(role, join);
      expect(Math.hypot(end.x - slot.x, end.y - slot.y, end.z - slot.z)).toBeLessThan(0.01);
      expect(vehiclePose(pads[role], join, SORTIE).y).toBeGreaterThanOrEqual(0); // 出擊完已經出地面
    });
  }
  it('時間軸長度：出擊 6 秒＋前往 12 秒＋停 3 秒', () => {
    expect(SORTIE).toBe(6);
    expect(TRAVEL).toBe(12);
    expect(RUN_END).toBe(21);
  });
});

describe('hatchOpen', () => {
  it('出擊前關著、前 1.5 秒打開、出擊後 2 秒開始合回、4 秒合好', () => {
    expect(hatchOpen(-1)).toBe(0);
    expect(hatchOpen(1.5)).toBe(1);
    expect(hatchOpen(SORTIE + 1)).toBe(1);
    expect(hatchOpen(SORTIE + 3)).toBeGreaterThan(0);
    expect(hatchOpen(SORTIE + 4)).toBe(0);
  });
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `cd web && npx vitest run src/city/combiner.test.ts`
Expected: FAIL（`vehiclePose` 不存在）

- [ ] **Step 3: 實作**

```ts
export const SORTIE = 6; // 出擊動畫
export const TRAVEL = 12; // 前往合體地點
export const HOLD = 3; // 到了停一下（第 2 段接合體動畫）
export const RUN_END = SORTIE + TRAVEL + HOLD;
const DEPTH = 3; // 地下機庫多深

export interface VehiclePose { x: number; y: number; z: number; heading: number; pitch: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 三台在合體地點的位置：頭胸在上空、手腳左右兩邊。 */
export function slotOf(role: Role, join: Point): { x: number; y: number; z: number } {
  if (role === 'head') return { x: join.x, y: 9, z: join.z };
  return { x: join.x + (role === 'arms' ? 4 : -4), y: 0, z: join.z };
}

/** 出擊（0～SORTIE 秒）：各地點自己的衝出方式，回傳離 from 往 heading 走了多遠（along）與高度、仰角。 */
function sortie(role: Role, t: number): { along: number; y: number; pitch: number } {
  if (role === 'head') {
    // 跑道一側下沉成斜坡：先從地下升到坡底，沿坡滑上地面，點火拉起
    if (t < 2) return { along: 0, y: lerp(-DEPTH, -1.2, smooth(t / 2)), pitch: 0 };
    if (t < 4) { const k = smooth((t - 2) / 2); return { along: 10 * k, y: lerp(-1.2, 0, k), pitch: 0.12 }; }
    const k = (t - 4) / 2;
    return { along: 10 + 40 * k * k, y: 14 * k * k, pitch: 0.12 + 0.25 * smooth(k) };
  }
  if (role === 'arms') {
    // 碼頭地面裂開，升降台推上來，往前衝
    if (t < 2.5) return { along: 0, y: lerp(-DEPTH, 0, smooth(t / 2.5)), pitch: 0 };
    const k = (t - 2.5) / 3.5;
    return { along: 15 * k * k, y: 0, pitch: 0 };
  }
  // 腳：地面龜裂，鑽頭戰車鑽破地面往上跳，落地往前開
  if (t < 1.5) return { along: 0, y: -DEPTH, pitch: 0.6 };
  if (t < 3) { const k = (t - 1.5) / 1.5; return { along: 3 * k, y: lerp(-DEPTH, 0, k) + 1.5 * Math.sin(Math.PI * k), pitch: 0.6 * (1 - k) }; }
  const k = (t - 3) / 3;
  return { along: 3 + 12 * k * k, y: 0, pitch: 0 };
}

/** go 之後 t 秒時載具的樣子（t < 0 停在地下）。每個分頁照同一個 go 算，不用同步位置。 */
export function vehiclePose(pad: Pad, join: Point, t: number): VehiclePose {
  const fx = Math.sin(pad.heading), fz = Math.cos(pad.heading);
  const at = (s: { along: number; y: number; pitch: number }) => ({ x: pad.from.x + fx * s.along, y: s.y, z: pad.from.z + fz * s.along, heading: pad.heading, pitch: s.pitch });
  if (t < 0) return at({ along: 0, y: -DEPTH, pitch: 0 });
  if (t <= SORTIE) return at(sortie(pad.role, t));
  const start = at(sortie(pad.role, SORTIE));
  const slot = slotOf(pad.role, join);
  const k = smooth((t - SORTIE) / TRAVEL);
  const x = lerp(start.x, slot.x, k), z = lerp(start.z, slot.z, k);
  const lift = pad.role === 'head' ? 0 : 6 * Math.sin(Math.PI * k); // 地面載具中途跳起來越過城市（過場，不被建築擋）
  const y = lerp(start.y, slot.y, k) + lift;
  const heading = Math.hypot(slot.x - start.x, slot.z - start.z) > 0.01 ? Math.atan2(slot.x - start.x, slot.z - start.z) : pad.heading;
  // 轉向前 1 秒內從出擊方向轉到朝合體地點
  const turn = smooth((t - SORTIE) / 1);
  const dh = Math.atan2(Math.sin(heading - pad.heading), Math.cos(heading - pad.heading));
  return { x, y, z, heading: pad.heading + dh * turn, pitch: start.pitch * (1 - turn) };
}

/** 地面開口開多大（0 關、1 全開）：出擊前 1.5 秒打開，出擊結束 2 秒後花 2 秒合回。 */
export function hatchOpen(t: number): number {
  if (t < 0) return 0;
  if (t < SORTIE + 2) return smooth(t / 1.5);
  return 1 - smooth((t - SORTIE - 2) / 2);
}
```

注意：前往合體地點那段的 x、z 是直線內插；地面載具要越過城市，所以中途抬高 6（過場，畫面不會被建築擋住）。

- [ ] **Step 4: 跑測試確認通過**

Run: `cd web && npx vitest run src/city/combiner.test.ts`
Expected: PASS。若「全程不瞬移」失敗，檢查 `sortie` 各段交界的 `along`／`y` 是否接得上（例如 head 2 秒時 `y` 都是 −1.2、4 秒時 `along` 都是 10）。

- [ ] **Step 5: Commit**

```bash
git add web/src/city/combiner.ts web/src/city/combiner.test.ts
git commit -m "feat(city): S207 地下出擊與前往合體地點的時間軸

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: 線上欄位 `cb`

**Files:**
- Modify: `web/src/city/peers.ts`（`PeerWire`、`PeerState`、`parsePeer`）
- Test: `web/src/city/peers.test.ts`

- [ ] **Step 1: 寫失敗的測試**（加在 `peers.test.ts`）

```ts
it('合體報到 cb（S207）：走路時收，壞資料當沒有', () => {
  const base = { m: 'walk', x: 1, z: 2, h: 0 };
  expect(parsePeer({ ...base, cb: [1, 1700000000000] }, 8)!.combiner).toEqual({ role: 'arms', go: 1700000000000 });
  expect(parsePeer({ ...base, cb: [9] }, 8)!.combiner).toBeNull();
  expect(parsePeer(base, 8)!.combiner).toBeNull();
});
```

- [ ] **Step 2: 跑測試確認失敗**

Run: `cd web && npx vitest run src/city/peers.test.ts`
Expected: FAIL（`combiner` 是 undefined）

- [ ] **Step 3: 實作**
  - `PeerWire` 加 `cb?: number[]; // 合體機器人報到（S207）：[角色 0～2, 出擊時間毫秒]`。
  - `PeerState` 加 `combiner: { role: Role; go: number | null } | null; // S207`。
  - `parsePeer` 的 `base` 物件加 `combiner: null`。
  - 回傳 walk 的那個物件加 `combiner: d.m === 'walk' ? parseCombiner(d.cb) : null`。
  - import `parseCombiner` 與 `type Role` from `./combiner`。

- [ ] **Step 4: 跑測試確認通過**

Run: `cd web && npx vitest run src/city/peers.test.ts && npx vue-tsc --noEmit -p tsconfig.app.json`
Expected: PASS、型別檢查沒有錯誤（其他建 `PeerState` 的地方若報缺 `combiner`，補 `combiner: null`）

- [ ] **Step 5: Commit**

```bash
git add web/src/city/peers.ts web/src/city/peers.test.ts
git commit -m "feat(city): S207 線上狀態加合體報到 cb

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: 模型（三台載具、平台、地面開口、怪獸標記）

**Files:**
- Create: `web/src/city/combinerModel.ts`

這段是外觀，用瀏覽器截圖驗證，不寫單元測試。

- [ ] **Step 1: 實作**

```ts
// 三人合體機器人的樣子（S207）：三台載具、出擊平台、地面開口、怪獸出現標記，全部方塊與基本幾何拼（原創外型，白、深藍、金、核心水藍）。
import * as THREE from 'three';
import type { Pad, Role } from './combiner';

const WHITE = '#eef1f5', NAVY = '#1d2f6b', GOLD = '#e0b43a', CORE = '#46d8ff', DARK = '#2a2f38';
const mat = (c: string, glow = false) => new THREE.MeshLambertMaterial({ color: c, ...(glow ? { emissive: c, emissiveIntensity: 0.8 } : {}) });
const box = (w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};

/** 一台載具，車頭朝 +z、原點在底部中央（同城市的車）。第 2 段合體時這些零件會拆開重排，所以每塊都命名。 */
export function makeCombinerVehicle(role: Role): THREE.Group {
  const g = new THREE.Group();
  const w = mat(WHITE), n = mat(NAVY), gd = mat(GOLD), d = mat(DARK), c = mat(CORE, true);
  if (role === 'head') {
    // 噴射機：白色機身、深藍三角翼、金色機頭、水藍座艙
    g.add(Object.assign(box(0.9, 0.7, 4.2, w, 0, 0.6, 0), { name: 'body' }));
    g.add(Object.assign(box(0.6, 0.5, 0.9, gd, 0, 0.65, 2.5), { name: 'nose' }));
    g.add(Object.assign(box(0.5, 0.35, 0.9, c, 0, 1.05, 1.3), { name: 'canopy' }));
    g.add(Object.assign(box(4.2, 0.12, 1.6, n, 0, 0.55, -0.4), { name: 'wing' }));
    g.add(Object.assign(box(0.12, 1.1, 0.9, n, 0, 1.3, -1.7), { name: 'fin' }));
    g.add(Object.assign(box(0.5, 0.5, 0.4, mat('#ff8a3a', true), 0, 0.6, -2.2), { name: 'flame' }));
  } else if (role === 'arms') {
    // 重型裝甲車：深藍車身、白色裝甲、金色肩甲、六個輪子
    g.add(Object.assign(box(2.2, 1.0, 4.4, n, 0, 0.8, 0), { name: 'body' }));
    g.add(Object.assign(box(2.0, 0.6, 2.2, w, 0, 1.6, -0.6), { name: 'armor' }));
    g.add(Object.assign(box(0.7, 0.5, 0.9, gd, -0.8, 2.0, -0.6), { name: 'shoulderL' }));
    g.add(Object.assign(box(0.7, 0.5, 0.9, gd, 0.8, 2.0, -0.6), { name: 'shoulderR' }));
    for (const z of [-1.5, 0, 1.5]) for (const x of [-1.15, 1.15]) g.add(box(0.3, 0.7, 0.7, d, x, 0.35, z));
    g.add(Object.assign(box(0.4, 0.2, 0.2, mat('#ff3030', true), 0, 2.0, 1.2), { name: 'beacon' }));
  } else {
    // 鑽頭戰車：白色車身、深藍履帶、金色鑽頭
    g.add(Object.assign(box(2.0, 0.9, 3.8, w, 0, 0.9, 0), { name: 'body' }));
    g.add(Object.assign(box(0.5, 0.8, 4.0, n, -1.15, 0.4, 0), { name: 'trackL' }));
    g.add(Object.assign(box(0.5, 0.8, 4.0, n, 1.15, 0.4, 0), { name: 'trackR' }));
    const drill = new THREE.Mesh(new THREE.ConeGeometry(0.8, 1.8, 8), gd);
    drill.rotation.x = Math.PI / 2;
    drill.position.set(0, 0.9, 2.8);
    drill.name = 'drill';
    g.add(drill);
  }
  return g;
}

/** 出擊平台：地上發光圓環，上方浮部位名稱由場景用 CSS2D 加。 */
export function makeCombinerPad(): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.9, 32), new THREE.MeshBasicMaterial({ color: CORE, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.name = 'ring';
  g.add(ring);
  return g;
}

/** 地面開口：兩片地板照 open（0～1）往兩側滑開或下沉。head 是跑道一側下沉成斜坡、arms 左右滑開、legs 龜裂碎塊往外推。 */
export function makeHatch(pad: Pad): { obj: THREE.Group; set: (open: number) => void } {
  const g = new THREE.Group();
  g.position.set(pad.from.x, 0, pad.from.z);
  g.rotation.y = pad.heading;
  const floor = mat('#5d6470');
  const pit = box(3, 0.05, 6, mat('#0b0d12'), 0, -0.6, 0); // 底下黑洞
  g.add(pit);
  const a = box(1.5, 0.12, 6, floor), b = box(1.5, 0.12, 6, floor);
  g.add(a, b);
  const set = (open: number) => {
    pit.visible = open > 0.01;
    if (pad.role === 'head') {
      // 跑道一側下沉：a 沿長邊的一側往下傾成斜坡，b 不動（跑道另一半）
      a.position.set(-0.75, -0.6 * open, 0);
      a.rotation.z = 0;
      a.rotation.x = -0.2 * open;
      b.position.set(0.75, -0.9 * open, 0);
      b.rotation.x = -0.2 * open;
    } else if (pad.role === 'arms') {
      a.position.set(-0.75 - 1.6 * open, 0.06, 0);
      b.position.set(0.75 + 1.6 * open, 0.06, 0);
    } else {
      a.position.set(-0.75 - 0.6 * open, 0.06 + 0.2 * open, 0);
      b.position.set(0.75 + 0.6 * open, 0.06 + 0.2 * open, 0);
      a.rotation.z = 0.35 * open;
      b.rotation.z = -0.35 * open;
    }
    a.visible = b.visible = open > 0.01;
  };
  set(0);
  return { obj: g, set };
}

/** 怪獸出現地點：地上一圈脈動的紅圈，第 4 段換成怪獸。 */
export function makeMonsterMark(): { obj: THREE.Group; update: (t: number) => void } {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(3, 3.6, 48), m);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  g.add(ring);
  return { obj: g, update: (t) => { const s = 1 + 0.15 * Math.sin(t * 4); ring.scale.set(s, s, s); m.opacity = 0.5 + 0.3 * Math.sin(t * 4); } };
}
```

- [ ] **Step 2: 型別檢查**

Run: `cd web && npx vue-tsc --noEmit -p tsconfig.app.json`
Expected: 沒有錯誤

- [ ] **Step 3: Commit**

```bash
git add web/src/city/combinerModel.ts
git commit -m "feat(city): S207 三台載具、出擊平台、地面開口、怪獸標記模型

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: 場景接上（平台、報到、出擊、畫載具）

**Files:**
- Modify: `web/src/city/CityScene.ts`

以下每一步都只動 `CityScene.ts`，改完都跑 `cd web && npx vue-tsc --noEmit -p tsconfig.app.json`。

- [ ] **Step 1: 欄位與 import**

在 `combiner`、`combinerModel` 的 import 加入：

```ts
import { combinerPads, combinerSites, hatchOpen, leaderGo, packCombiner, roster, RUN_END, ROLE_LABELS, ROLES, slotOf, vehiclePose, type Entry, type Pad, type Role } from './combiner';
import { makeCombinerPad, makeCombinerVehicle, makeHatch, makeMonsterMark } from './combinerModel';
```

在 `private connId` 附近加欄位：

```ts
  // 三人合體機器人（S207）：平台位置、我站哪座、我送的出擊時間、正在出擊的那一輪
  private cbPads: Record<Role, Pad> | null = null;
  private cbSites: { join: { x: number; z: number }; monster: { x: number; z: number } } | null = null;
  private cbRole: Role | null = null;
  private cbGo: number | null = null;
  private cbRun: { role: Role; go: number } | null = null;
  private cbView: { vehicles: Map<Role, THREE.Group>; hatches: Map<Role, ReturnType<typeof makeHatch>>; mark: ReturnType<typeof makeMonsterMark> } | null = null;
  private cbLast = '';
```

- [ ] **Step 2: 建平台（`buildCity` 算完高架、郊區、`seaLayout` 之後）**

找到 `buildCity` 裡 `seaLayout(suburbs)` 那段之後（`const lay = PLAY && s ? seaLayout(s) : null;` 附近），加入：

```ts
    // 合體機器人（S207）：機場、碼頭、基地都有才放平台
    this.cbPads = PLAY ? combinerPads(this.highway?.airport ?? null, lay, s?.base ?? null) : null;
    this.cbSites = this.cbPads && this.highway?.airport ? combinerSites(walkBounds(layout), this.highway.airport.side) : null;
    if (this.cbPads) for (const role of ROLES) {
      const p = this.cbPads[role];
      const pad = makeCombinerPad();
      pad.position.set(p.stand.x, this.groundAt(p.stand, 0), p.stand.z);
      const label = document.createElement('div');
      label.className = 'city-combiner-pad';
      label.textContent = `出擊平台・${ROLE_LABELS[role]}`;
      const tag = new CSS2DObject(label);
      tag.position.set(0, 1.6, 0);
      pad.add(tag);
      this.city.add(pad);
    }
```

（`this.city` 是重建時會清掉的群組；CSS2D 標籤的 DOM 要在 `clearCity` 時移除，照現有 `clearCity` 移除 CSS2D 的做法：若現有程式只對特定標籤 `remove()`，在這裡把 `label` 推進同一份清單。）

- [ ] **Step 3: 站上平台、E 報到、提示**

加兩個方法（放在 `nearGate` 旁）：

```ts
  /** 站在哪座出擊平台上（S207）：走路、不在載具、沒在出擊。 */
  private cbPadHere(): Role | null {
    if (!this.cbPads || this.mode !== 'walk' || this.driving || this.inVehicle || this.tower || this.dead !== null || this.cbRun) return null;
    for (const role of ROLES) { const p = this.cbPads[role].stand; if (Math.hypot(this.eye.x - p.x, this.eye.z - p.z) < 1) return role; }
    return null;
  }

  private toggleCombinerPad() {
    if (this.paused) return false;
    const here = this.cbPadHere();
    if (!here) return false;
    this.cbRole = this.cbRole === here ? null : here;
    this.cbGo = null;
    return true;
  }
```

`onKeyDown` 的 E 鏈，在 `openGate()` 那行前面加：

```ts
    else if (e.code === 'KeyE' && !e.repeat && this.toggleCombinerPad()) e.preventDefault();
```

`CarHint` 型別加 `'combiner-pad' | 'combiner-wait'`。`updateCarHint` 那串 `?? (this.nearGate() ? 'terminal' : null)` 前面加：

```ts
?? (this.cbPadHere() ? (this.cbRole ? 'combiner-wait' : 'combiner-pad') : null)
```

- [ ] **Step 4: 名單、出擊時間、送出 `cb`**

加方法（每格在 `loop` 的走路／行走分支前呼叫一次，跟 `updateCarHint` 同處）：

```ts
  /** 報到名單與出擊（S207）：走出平台就取消；三人到齊由編號最小的人定出擊時間；時間到了進入出擊。 */
  private updateCombiner() {
    if (!this.cbPads) return;
    const me = this.connId ?? -1;
    if (this.cbRole && !this.cbRun && this.cbPadHere() !== this.cbRole) { this.cbRole = null; this.cbGo = null; }
    const entries: Entry[] = [];
    if (this.cbRole) entries.push({ id: me, role: this.cbRole, go: this.cbGo });
    for (const [id, p] of this.peers) if (p.state.combiner) entries.push({ id, role: p.state.combiner.role, go: p.state.combiner.go });
    const r = roster(entries);
    if (this.cbRole && r.slots[this.cbRole] === me) this.cbGo = leaderGo(r, me, this.cbGo, Date.now());
    const go = r.go;
    if (!this.cbRun && this.cbRole && r.slots[this.cbRole] === me && go !== null && Date.now() >= go) {
      this.cbRun = { role: this.cbRole, go };
      this.cbGo = go;
      this.stopAiming(); this.keys.clear();
    }
    // 給畫面：名單誰在哪座、倒數
    const names = ROLES.map((role) => { const id = r.slots[role]; return id === null ? null : id === me ? '你' : (this.peers.get(id)?.name.textContent ?? '?'); });
    const left = go !== null && !this.cbRun ? Math.max(0, Math.ceil((go - Date.now()) / 1000)) : null;
    const view = { mine: this.cbRole, names, left, running: !!this.cbRun };
    const key = JSON.stringify(view);
    if (key !== this.cbLast) { this.cbLast = key; this.events.combiner?.(view); }
  }
```

`CitySceneEvents` 加：

```ts
  combiner?: (view: { mine: Role | null; names: (string | null)[]; left: number | null; running: boolean }) => void;
```

`myState` 裡（`if (this.npc) …` 那行後）加：

```ts
    if (w.m === 'walk' && this.cbRole) w.cb = packCombiner(this.cbRole, this.cbGo);
```

- [ ] **Step 5: 出擊中的鏡頭與自己**

`loop` 裡原本呼叫 `walk(dt)` 的分支，最前面加（出擊中取代走路）：

```ts
      if (this.cbRun) this.runCombiner();
      else …原本的走路分支…
```

加方法：

```ts
  /** 出擊中（S207）：人不動、角色藏起來，鏡頭跟著自己的載具；結束時站到合體地點。 */
  private runCombiner() {
    const run = this.cbRun!;
    const t = (Date.now() - run.go) / 1000;
    const pad = this.cbPads?.[run.role];
    if (!pad || !this.cbSites || t >= RUN_END) {
      const slot = this.cbSites ? slotOf(run.role, this.cbSites.join) : null;
      this.cbRun = null; this.cbRole = null; this.cbGo = null;
      if (slot) { this.eye.set(slot.x, this.groundAt(slot, 0) + EYE_HEIGHT, slot.z); this.settle(); }
      return;
    }
    const v = vehiclePose(pad, this.cbSites.join, t);
    this.eye.set(v.x, Math.max(v.y, 0) + EYE_HEIGHT, v.z); // 別人那邊照 eye 收到位置
    const back = t < 2 ? 9 : 10, up = t < 2 ? 5 : 3.5;
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
    const cam = t < 2
      ? new THREE.Vector3(pad.from.x + Math.cos(pad.heading) * 8, 4, pad.from.z - Math.sin(pad.heading) * 8) // 前 2 秒從側面看地面打開
      : new THREE.Vector3(v.x - fx * back, v.y + up, v.z - fz * back);
    this.camera.position.lerp(cam, t < 2 ? 1 : 0.15);
    this.camera.lookAt(v.x, v.y + 1, v.z);
  }
```

（`loop` 會每格先把角色藏起來，`runCombiner` 不呼叫 `updateAvatar`，所以自己的角色不畫。）

- [ ] **Step 6: 每格畫所有人的載具、地面開口、怪獸標記（含旁觀者）**

加方法並在 `loop` 每格（`placeCars` 之後）呼叫：

```ts
  /** 畫合體出擊（S207）：照名單裡的出擊時間，三台載具、三個地面開口、怪獸標記；不在出擊時間內就收掉。 */
  private drawCombiner() {
    if (!this.cbPads || !this.cbSites) return;
    let go: number | null = this.cbRun?.go ?? null;
    if (go === null) for (const p of this.peers.values()) { const g = p.state.combiner?.go; if (g && Date.now() >= g) { go = g; break; } }
    const t = go === null ? null : (Date.now() - go) / 1000;
    if (t === null || t > RUN_END + 4) {
      if (this.cbView) { for (const o of [...this.cbView.vehicles.values(), ...[...this.cbView.hatches.values()].map((h) => h.obj), this.cbView.mark.obj]) this.dropModel(o); this.cbView = null; }
      return;
    }
    if (!this.cbView) {
      const vehicles = new Map(ROLES.map((r) => [r, makeCombinerVehicle(r)] as const));
      const hatches = new Map(ROLES.map((r) => [r, makeHatch(this.cbPads![r])] as const));
      const mark = makeMonsterMark();
      mark.obj.position.set(this.cbSites.monster.x, 0, this.cbSites.monster.z);
      for (const o of [...vehicles.values(), ...[...hatches.values()].map((h) => h.obj), mark.obj]) this.scene.add(o);
      this.cbView = { vehicles, hatches, mark };
    }
    for (const role of ROLES) {
      const v = vehiclePose(this.cbPads[role], this.cbSites.join, t);
      const o = this.cbView.vehicles.get(role)!;
      o.visible = t <= RUN_END;
      o.position.set(v.x, v.y, v.z);
      o.rotation.set(-v.pitch, v.heading, 0, 'YXZ');
      this.cbView.hatches.get(role)!.set(hatchOpen(t));
    }
    this.cbView.mark.update(t);
  }
```

`dispose()` 裡收掉 `cbView`（同上面那串 `dropModel`）。`die()`、`exitWalk()` 開頭：`this.cbRole = null; this.cbGo = null;`（出擊中 `cbRun` 不清，出擊時不會死：`runCombiner` 期間 `canFight()` 要回 false——在 `canFight` 最前面加 `if (this.cbRun) return false;`）。

- [ ] **Step 7: 別人在出擊中時藏他的角色與名牌**

`updatePeers` 畫別人角色的地方：若 `p.state.combiner?.go` 存在且 `Date.now()` 在 `[go, go + RUN_END*1000)` 之間，`rig.root.visible = false`、`tag.visible = false`。

- [ ] **Step 8: 型別檢查、相關測試**

Run: `cd web && npx vue-tsc --noEmit -p tsconfig.app.json && npx vitest run src/city/combiner.test.ts src/city/peers.test.ts`
Expected: 沒有錯誤、PASS

- [ ] **Step 9: Commit**

```bash
git add web/src/city/CityScene.ts
git commit -m "feat(city): S207 出擊平台報到、地下出擊、前往合體地點畫進城市

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: 畫面（提示文字、名單與倒數）

**Files:**
- Modify: `web/src/views/CityView.vue`

- [ ] **Step 1: 提示文字**（`terminal: '機場航廈 · 按 E 選景點航線',` 那張表加兩行）

```ts
  'combiner-pad': '合體出擊平台 · 按 E 待命（三座平台都有人就出擊）',
  'combiner-wait': '待命中 · 再按 E 或走開取消',
```

- [ ] **Step 2: 名單面板**

`<script setup>` 加：

```ts
const combinerView = ref<{ mine: string | null; names: (string | null)[]; left: number | null; running: boolean } | null>(null);
```

場景事件接上（照其他事件掛法，在建 `CityScene` 時的 events 物件加）：

```ts
combiner: (v) => { combinerView.value = v.mine || v.running || v.names.some(Boolean) ? v : null; },
```

模板（放在 HUD 疊層裡，照 `kaiju-title` 那類疊層的位置）：

```html
<div v-if="combinerView" class="combiner-roster" data-testid="city-combiner">
  <div class="combiner-title">{{ combinerView.running ? '出擊！' : combinerView.left !== null ? `${combinerView.left} 秒後出擊` : '三軸合神・出擊待命' }}</div>
  <div v-for="(n, i) in combinerView.names" :key="i" class="combiner-slot">{{ ['頭胸・噴射機', '手・裝甲車', '腳・鑽頭戰車'][i] }}：{{ n ?? '（空）' }}</div>
</div>
```

樣式（scoped）：

```css
.combiner-roster { position: absolute; top: 120px; left: 50%; transform: translateX(-50%); background: #0d1630e0; color: #fff; border: 1px solid #46d8ff; border-radius: 8px; padding: 8px 14px; pointer-events: none; font-size: 14px; }
.combiner-title { font-weight: 700; color: #46d8ff; margin-bottom: 4px; text-align: center; }
```

平台上的 CSS2D 標籤樣式放在 CityView 不加 scoped 的那塊：

```css
.city-combiner-pad { color: #46d8ff; font-weight: 700; font-size: 13px; text-shadow: 0 0 4px #000; white-space: nowrap; }
```

- [ ] **Step 3: 型別檢查與建置**

Run: `cd web && npx vue-tsc --noEmit -p tsconfig.app.json && VITE_PLAY_MODE=on npm run build`
Expected: 建置成功

- [ ] **Step 4: Commit**

```bash
git add web/src/views/CityView.vue
git commit -m "feat(city): S207 合體出擊平台提示與報到名單倒數面板

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: 瀏覽器實測（三人＋旁觀者）

照 `web/src/city/CLAUDE.md` 的 playwright 慣例：每人一個 `browser.newContext()`，Chromium 加 `--use-angle=swiftshader --enable-unsafe-swiftshader`。dev server 用 5178（`VITE_PLAY_MODE=on npx vite --port 5178 --strictPort`），不要動使用者的 5173。

- [ ] **Step 1: 建 3 個臨時帳號**（DB `iini`）

```bash
cd api && for u in cb1 cb2 cb3; do echo -n 'pass1234' | DATABASE_URL=postgres://iini:iini@localhost:5432/iini?sslmode=disable go run ./cmd/admin -username $u -name $u; done
```

（API 要連 `iini`：`IINI_DB=iini docker compose up -d --build api`）

- [ ] **Step 2: 腳本走完流程並截圖**
  1. 三個 context 各自登入、進城（`chooseLanding` 後點地面）。
  2. 用 `window.__city` 把三人的 `eye` 設到三座平台的 `cbPads[role].stand`，各按 E。
  3. 確認三個畫面的 `[data-testid=city-combiner]` 顯示倒數。
  4. 輪詢等到 `cbRun` 不是 null。
  5. 在 t≈1、3、8、15 秒各截一張圖存 `.screenshots/s207-*.png`：
     - 地面打開、載具衝出來。
     - 前往合體地點途中。
     - 怪獸紅圈在城市另一側。
  6. 第四個 context（旁觀者）站在合體地點附近，截圖確認看得到三台載具飛來。
  7. 等 `RUN_END` 後確認三人站在合體地點、可以走動。

- [ ] **Step 3: 取消流程**：倒數中把一人移出平台，確認倒數消失、沒有出擊。

- [ ] **Step 4: 清掉臨時帳號**

```bash
docker compose exec -T postgres psql -U iini -d iini -c "UPDATE users SET active=false, deleted_at=now() WHERE username IN ('cb1','cb2','cb3');"
```

然後不帶 `IINI_DB` 再跑一次 `docker compose up -d --build api` 切回。

---

### Task 9: 開發流程收尾（照根目錄 CLAUDE.md 步驟 3～8）

- [ ] **Step 1:** 跑 code-simplifier：範圍 `git diff <起點>`。
- [ ] **Step 2:** 跑 code-review：範圍 `git diff <起點>` 加 `git ls-files --others --exclude-standard`。修掉 Critical／Important。
- [ ] **Step 3:** 再測：
  - `cd web && npm test && VITE_PLAY_MODE=on npm run build`。
  - 重跑 Task 8 的主流程截圖。
- [ ] **Step 4:** 更新文件：
  - `web/src/city/CLAUDE.md` 加 S207 一條：`combiner.ts`、`combinerModel.ts`、`cbPads`／`cbRun`／`drawCombiner` 的職責與「位置不同步、照 go 自己算」。
  - 主設計文件 S207 段落寫本段完成內容與待遊玩驗收。
  - 根目錄 `CLAUDE.md`「目前開發」加 S207 一行。
- [ ] **Step 5:** commit；步驟 8 照指令算出範圍內的 CLAUDE.md，用 claude-md-improver 審。

---

## 自查

- 規格第 1 段的每一項都有對應的 Task：
  - 出擊平台與報到：Task 1、2、6 的 Step 2～4、Task 7。
  - 倒數、取消：Task 2、6 的 Step 4、Task 8 的 Step 3。
  - 三段地下出擊：Task 3 的 `sortie`、`hatchOpen`，Task 5 的 `makeHatch`，Task 6 的 Step 5～6。
  - 前往合體地點：Task 3、6。
  - 怪獸出現位置標記：Task 1 的 `combinerSites`、Task 5 的 `makeMonsterMark`、Task 6 的 Step 6。
  - 旁觀者看得到：Task 6 的 Step 6、Task 8。
- 型別名稱前後一致：`Role`、`Pad`、`Entry`、`Roster`、`VehiclePose`、`cbPads`、`cbRun`、`cbView`。
- 規格裡同一時間全城只有一台：本段由 `roster` 只認一組名單達成（每座平台一個人）；合體進行中平台熄燈的部分放到第 2 段，跟機器人存在的狀態一起做。
