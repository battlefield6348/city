// PS5 開賣搶購賽（S180，純函式）：每 RUSH_EVERY 秒一場，開賣前 RUSH_CALL 秒在賣場起跑線集合，
// 開跑後幾百個 NPC 跟玩家一起沿中央走道衝向賣場最深處唯一一台 PS5；路上撿道具阻止別人，擺錘、旋轉掃桿擋路。
// 座標全用賣場局部座標（u 左右、s 從正門往深處，同 costcoLocal），場景負責換成世界座標。
// 同步：車流主機跑 stepRush、廣播 packRush；其他人 applyRush 照抄，玩家的動作（用道具、搶、推人）送事件給主機。
import { costcoLocal, WAREHOUSE_D, WAREHOUSE_HW, type Costco } from './costco';
import { flowDir, flowField, navGrid, type NavGrid } from './navGrid';
import { seeded } from './rites';
import { moveWithin, type Box, type Point } from './walk';

export const RUSH_EVERY = 600; // 每 10 分鐘一場（照電腦時間，大家算出來一樣，不用同步）
export const RUSH_CALL = 60; // 開賣前廣播、集合
export const RUSH_MAX = 300; // 開跑後最多多久：沒人搶到流標；生存模式時間到就算當時拿著的人
// 生存模式（2026-11-23 使用者）：第一個搶到 PS5 的人變成持有者，拿步槍、手榴彈、火箭筒，撐滿 HOLD_TO_WIN 秒才算贏；
// 持有者有血，被打死時打死他的人接手（重新計時），被打死的回起點
export const HOLD_TO_WIN = 60;
export const HOLDER_HP = 10;
const HOLDER_SHIELD = 2; // 剛接手幾秒打不動（不然一群人圍著馬上又換手）
const HOLDER_DMG: Record<string, number> = { punch: 1, tp: 2, cart: 3, oil: 1, pendulum: 1, sweeper: 1, warp: 3, call: 3 };
export const RUSH_DONE = 12; // 結果停多久
export const RUSH_NPCS = 50; // 使用者 2026-11-23：300 太多，50 個就好

export const START_S = 5; // 起跑線（門內橫向走道後面）
export const LANE_HW = 7.5; // 中央走道半寬（兩側是第 3、4 縱列貨架）
export const PEN = { u0: -7.2, u1: 7.2, s0: 0.7, s1: 4.75 }; // 起跑區
export const GOAL = { u: 0, s: 31.2 }; // PS5 展示台（後牆冷藏長廊前）
export const GRAB_R = 0.8;
export const BELL = { u: 0, s: 2.2, r: 0.6 }; // 開賣鈴：一進正門的正中間（2026-11-23 使用者），離門內按 E 出門的範圍（s ≤ 1.45）有一段；按了 BELL_DELAY 秒後開搶
export const BELL_DELAY = 20;
const BOUNDS: Box = { minX: -LANE_HW, maxX: LANE_HW, minZ: 0.5, maxZ: 32.3 };
// 第二階段追持有者時 NPC 能走整個賣場（2026-11-24 使用者截圖：持有者躲進兩側貨架走道，NPC 被擋在中央走道邊上全部卡住）
const STORE: Box = { minX: -WAREHOUSE_HW + 0.4, maxX: WAREHOUSE_HW - 0.4, minZ: 0.5, maxZ: WAREHOUSE_D - 0.4 };
const NAV_CELL = 0.3;
const CHECKOUT = { u0: 3.3, s1: 3.6 }; // 起跑區右後方是收銀台，不放人

export const RUNNER_R = 0.12;
const NPC_SPEED = 0.8; // NPC 跑速下限；最快 1.4，比玩家衝刺 1.48 慢一點：閃過障礙、用好道具才搶得到
const NPC_SPEED_VAR = 0.6;
const SEPARATE = 0.26; // 兩個人中心至少隔這麼遠

// 擺錘（巨型衛生紙捆）：兩排貨架之間的四道空隙，每道左右各一座、相位相反，中間留 3 寬的縫讓人擠
export const PENDULUM_TOP = 3.1;
export const PENDULUM_LEN = 2.7;
export const PENDULUM_R = 0.42;
const PENDULUM_SWING = 1.0; // 最大擺角（弧度）
const PENDULUM_PERIOD = 3.2;
export const PENDULUMS = [9.8, 14.8, 19.6, 24.6].flatMap((s, i) => [
  { u: -3.75, s, phase: i * 0.9 },
  { u: 3.75, s, phase: i * 0.9 + Math.PI }
]);
// 旋轉掃桿：PS5 展示台前面一根腰部高的長桿繞圈，只能抓時機閃（2026-11-23 使用者：不要要跳的障礙，Shift 加空白鍵會觸發快捷鍵）
export const SWEEPER = { u: 0, s: 28.9, len: 3.4, y: 0.3, speed: 1.5 };
// 紙箱牆（2026-11-23 使用者：路線太直、沒什麼路障）：五道左右交錯，跑起來是 S 形；segs 是牆、gaps 是過得去的缺口（扣掉促銷棧板）
export const WALL_D = 0.5;
export const WALLS: { s: number; past: number; segs: [number, number][]; gaps: [number, number][] }[] = [
  { s: 5.9, past: 6.5, segs: [[-1.6, LANE_HW]], gaps: [[-LANE_HW, -1.6]] },
  { s: 12.2, past: 13.7, segs: [[-LANE_HW, -4.4], [4.4, LANE_HW]], gaps: [[-4.4, -3.85], [-1.55, 1.55], [3.85, 4.4]] },
  { s: 17.1, past: 18.3, segs: [[-LANE_HW, 1.0]], gaps: [[1.0, 1.6], [3.8, LANE_HW]] },
  { s: 22.1, past: 23.3, segs: [[-1.0, LANE_HW]], gaps: [[-LANE_HW, -3.8], [-1.6, -1.0]] },
  { s: 27.1, past: 28.3, segs: [[-LANE_HW, -4.4], [4.4, LANE_HW]], gaps: [[-4.4, -3.8], [-1.6, 1.6], [3.8, 4.4]] }
];
/** 紙箱牆的方框（賣場局部座標，沒加半徑）。 */
export function wallBoxes(): Box[] {
  return WALLS.flatMap((w) => w.segs.map(([a, b]) => ({ minX: a, maxX: b, minZ: w.s - WALL_D / 2, maxZ: w.s + WALL_D / 2 })));
}

export type ItemKind = 'tp' | 'oil' | 'cart' | 'dog' | 'warp' | 'call';
export const ITEM_KINDS: ItemKind[] = ['tp', 'oil', 'cart', 'dog', 'warp', 'call']; // 線上用索引，只往後加
export const ITEM_LABELS: Record<ItemKind, string> = { tp: '衛生紙砲彈', oil: '整桶沙拉油', cart: '暴衝購物車', dog: '50 元熱狗', warp: '退貨單（前面的人送回起點）', call: '店長廣播（第一名送回起點）' };
const WARP_CHANCE = 0.1; // 退貨單太強，少出一點
const CALL_CHANCE = 0.08; // 店長廣播（2026-11-23 使用者：要有針對第一名的武器）更少
const WARP_RANGE = 12; // 前方這麼近的人優先；沒有就送最前面那個
// 道具點：每排兩側加中間（2026-11-23 使用者：中間也要有道具）
export const ITEM_SPOTS = [7.4, 9.8, 14.8, 19.6, 24.6].flatMap((s) => [
  { u: -5.6, s },
  { u: 0, s },
  { u: 5.6, s }
]);
const rollItem = (rand: () => number): ItemKind => {
  const r = rand();
  return r < CALL_CHANCE ? 'call' : r < CALL_CHANCE + WARP_CHANCE ? 'warp' : ITEM_KINDS[Math.floor(rand() * 4)]!;
};
const FIGHT_R = 1.0; // NPC 看到這麼近的人就撲過去打
const HIT_R = 0.38; // 伸手打得到
const ITEM_RESPAWN = 6;
const PICK_R = 0.45;
const SHOT = { tp: { speed: 9, ttl: 1.4, r: 0.3 }, cart: { speed: 5, ttl: 3, r: 0.45 } };
const OIL = { r: 0.85, ttl: 12, back: 0.7 };
export const BOOST = { seconds: 3, factor: 1.6 };
// 第二階段（有人拿著 PS5，2026-11-24 使用者）：持有者移動速度 −10%、其他人 +10%，其他人全部是盟友、互相打不到
export const HOLDER_SPEED = 0.9;
export const CHASER_SPEED = 1.1;
/** 這一刻的移動速度倍率（編號同 winner：玩家是連線編號、NPC 是 -(編號+1)）。 */
export const phaseSpeed = (st: RushState, who: number) => (st.holder === null ? 1 : who === st.holder ? HOLDER_SPEED : CHASER_SPEED);
/** 擺錘：第二階段（有人拿著 PS5）整組拿掉（2026-11-24 使用者）；主機算 NPC、玩家算自己、畫面都照它。 */
export const stagePendulums = (st: RushState, t: number) => (st.holder === null ? pendulumAt(t) : []);
/** a 打 b 算不算打盟友（第二階段、兩個都不是持有者）：盟友的攻擊無效。障礙（a 是 null）、自己不算。 */
export const allied = (st: RushState, a: number | null, b: number) => st.holder !== null && a !== null && a !== b && a !== st.holder && b !== st.holder;

export interface Runner {
  u: number;
  s: number;
  vu: number; // 倒地時滑的速度
  vs: number;
  h: number; // 面向（0 朝 +s）
  st: 0 | 1 | 2; // 0 跑、1 倒地、2 出拳
  timer: number;
  speed: number;
  lane: number;
  shoveCd: number;
  item: ItemKind | null;
  itemT: number;
  boost: number;
  stuck: number;
  side: number; // 卡住時往旁邊閃的剩餘秒數（正負是方向）
  slip: number;
  aggro: number; // 多愛打人（0～1）
  wu: number; // 拿著 PS5 逃跑時想去的點
  ws: number;
  wt: number;
  chase: number; // 正在撲向誰：NPC 編號，玩家是 -(連線編號+1)，沒有是 null 用 NaN
  chaseT: number;
}
export interface Shot {
  kind: 0 | 1; // 0 衛生紙、1 購物車
  u: number;
  s: number;
  vu: number;
  vs: number;
  ttl: number;
  owner: number; // NPC 是 -(編號+1)、玩家是連線編號
}
export interface Oil {
  u: number;
  s: number;
  ttl: number;
  owner: number;
}
/** 傳回起點的原因（線上用索引，只往後加）。 */
export type KnockCause = 'punch' | 'tp' | 'cart' | 'oil' | 'pendulum' | 'sweeper' | 'warp' | 'call' | 'rifle' | 'grenade' | 'rocket';
export const KNOCK_CAUSES: KnockCause[] = ['punch', 'tp', 'cart', 'oil', 'pendulum', 'sweeper', 'warp', 'call', 'rifle', 'grenade', 'rocket'];
/** 主機算出要撞倒哪個玩家（玩家的身體由他自己的分頁動）：n 遞增，收的人只做沒看過的。 */
export interface Knock {
  n: number;
  to: number;
  vu: number;
  vs: number;
  c: KnockCause; // 被什麼打中（被打中的人畫面上照它跳特效）
  at: number; // 比賽時間，太舊的不送
}
export interface RushState {
  id: number; // 開跑那一刻的電腦時間（秒），一場一個
  rand: () => number;
  npcs: Runner[];
  spots: (ItemKind | null)[];
  spotWait: number[];
  holders: Map<number, ItemKind>; // 玩家手上的道具（連線編號 → 道具），主機決定
  shots: Shot[];
  oils: Oil[];
  knocks: Knock[];
  knockSeq: number;
  slipAt: Map<number, number>; // 玩家上次滑倒的比賽時間（油漬不連續滑）
  warps: { owner: number; u: number; s: number; du: number; ds: number; leader?: boolean }[]; // 用了退貨單、還沒挑對象的（下一步 stepRush 才有玩家位置）
  winner: number | null; // 連線編號，NPC 是 -(編號+1)
  wonAt: number | null; // 比賽時間
  holder: number | null; // 生存模式：拿著 PS5 的人（同 winner 的編法），null 是還在展示台上
  holderHp: number;
  holdT: number; // 這個人拿了幾秒
  shieldUntil: number; // 比賽時間，之前打不動
  holderGone: number; // 拿著的玩家不在賣場裡幾秒了（離線、跑出去）
  nav?: { at: { u: number; s: number }; t: number; dist: Float32Array }; // 主機：往持有者的找路（不同步）
}
export interface RushPlayer {
  id: number;
  u: number;
  s: number;
  down: boolean;
}

/** 走道上擋人的東西（貨架、促銷棧板、搶購棧板）換成賣場局部座標的方框，加上人的半徑。 */
export function rushBoxes(c: Costco): Box[] {
  const out: Box[] = [];
  // 整個賣場的貨架、收銀台都算（第二階段 NPC 會進兩側走道）；第一階段 NPC 照樣夾在中央走道 BOUNDS 裡
  for (const b of [...c.racks.map((r) => r.box), c.pallets.ps5.box, c.pallets.gta6.box, c.checkout.box]) {
    const a = costcoLocal(c, { x: b.minX, z: b.minZ });
    const z = costcoLocal(c, { x: b.maxX, z: b.maxZ });
    out.push({ minX: Math.min(a.u, z.u) - RUNNER_R, maxX: Math.max(a.u, z.u) + RUNNER_R, minZ: Math.min(a.s, z.s) - RUNNER_R, maxZ: Math.max(a.s, z.s) + RUNNER_R });
  }
  for (const b of wallBoxes()) out.push({ minX: b.minX - RUNNER_R, maxX: b.maxX + RUNNER_R, minZ: b.minZ - RUNNER_R, maxZ: b.maxZ + RUNNER_R });
  return out;
}
/** 賣場局部座標換世界座標（同 costco.ts 的 W）。 */
export function rushWorld(c: Costco, u: number, s: number): Point {
  return { x: c.door.x + c.right.x * u + c.out.x * s, z: c.door.z + c.right.z * u + c.out.z * s };
}

/** 現在是哪一場、開跑後幾秒（負的是還在集合）。offset 讓開發時可以把場次往前挪。 */
export function rushClock(now: number, offset = 0): { id: number; t: number } {
  const k = now - offset;
  const id = Math.floor((k + RUSH_CALL) / RUSH_EVERY) * RUSH_EVERY + offset;
  return { id, t: now - id };
}

export type RushPhase = 'idle' | 'call' | 'run' | 'done';
/** 這場在哪個階段：集合、比賽中、結果、沒事。有人搶到後 RUSH_DONE 秒結束，沒人搶到 RUSH_MAX 流標。 */
export function rushPhase(t: number, wonAt: number | null): RushPhase {
  if (t < 0) return 'call';
  if (wonAt !== null) return t < wonAt + RUSH_DONE ? 'done' : 'idle';
  if (t < RUSH_MAX) return 'run';
  return t < RUSH_MAX + RUSH_DONE ? 'done' : 'idle';
}

/** 一場的起始狀態：只看場次編號，大家建出來一樣（集合時不用同步）。 */
export function createRush(id: number): RushState {
  const rand = seeded(id);
  const npcs: Runner[] = [];
  const cols = 13; // 起跑區一排幾個（50 人約四排）
  const gap = (PEN.u1 - PEN.u0) / (cols - 1);
  for (let row = 0; npcs.length < RUSH_NPCS; row++) {
    for (let c = 0; c < cols && npcs.length < RUSH_NPCS; c++) {
      const u = PEN.u0 + c * gap + (rand() - 0.5) * 0.08;
      const s = PEN.s1 - 0.15 - row * 0.3 + (rand() - 0.5) * 0.08;
      if (s < PEN.s0) continue;
      if (u > CHECKOUT.u0 && s < CHECKOUT.s1) continue;
      if (Math.hypot(u - BELL.u, s - BELL.s) < 0.4) continue; // 不站在開賣鈴上
      npcs.push({ u, s, vu: 0, vs: 0, h: 0, st: 0, timer: 0, speed: NPC_SPEED + rand() * NPC_SPEED_VAR, lane: (rand() - 0.5) * 2 * (LANE_HW - 1), shoveCd: 1 + rand() * 2, item: null, itemT: 0, boost: 0, stuck: 0, side: 0, slip: 0, aggro: 0.4 + rand() * 0.6, chase: NaN, chaseT: 0, wu: 0, ws: 15, wt: 0 });
    }
    if (row > 40) break;
  }
  return { id, rand, npcs, spots: ITEM_SPOTS.map(() => rollItem(rand)), spotWait: ITEM_SPOTS.map(() => 0), holders: new Map(), shots: [], oils: [], knocks: [], knockSeq: 0, slipAt: new Map(), winner: null, wonAt: null, warps: [], holder: null, holderHp: HOLDER_HP, holdT: 0, shieldUntil: 0, holderGone: 0 };
}

/** 比賽時間 t 時每座擺錘的擺角與錘子（衛生紙捆）位置。 */
export function pendulumAt(t: number) {
  return PENDULUMS.map((p) => {
    const a = PENDULUM_SWING * Math.sin((t / PENDULUM_PERIOD) * Math.PI * 2 + p.phase);
    return { a, u: p.u + Math.sin(a) * PENDULUM_LEN, s: p.s, y: PENDULUM_TOP - Math.cos(a) * PENDULUM_LEN };
  });
}
export function sweeperAngle(t: number) {
  return t * SWEEPER.speed;
}

/** 站在 (u, s) 的人有沒有被擺錘或掃桿打到；打到回把人打飛的速度。跳不過（比賽不用跳）。 */
export function obstacleHit(t: number, u: number, s: number, pend = pendulumAt(t)): { vu: number; vs: number; c: KnockCause } | null {
  for (const p of pend) {
    if (Math.abs(p.s - s) > PENDULUM_R + RUNNER_R || p.y - PENDULUM_R > 0.45) continue;
    const du = u - p.u;
    if (Math.abs(du) > PENDULUM_R + RUNNER_R) continue;
    return { vu: (du >= 0 ? 1 : -1) * 2.6, vs: (s >= p.s ? 1 : -1) * 0.6, c: 'pendulum' }; // 往錘子另一邊打飛
  }
  {
    const a = sweeperAngle(t);
    const du = u - SWEEPER.u;
    const ds = s - SWEEPER.s;
    const along = du * Math.sin(a) + ds * Math.cos(a);
    const across = du * Math.cos(a) - ds * Math.sin(a);
    if (along > 0 && along < SWEEPER.len && Math.abs(across) < RUNNER_R + 0.08) {
      const k = along * SWEEPER.speed * 0.6 + 0.8; // 越外圈越快
      const sgn = across >= 0 ? 1 : -1;
      return { vu: Math.cos(a) * k * sgn, vs: -Math.sin(a) * k * sgn, c: 'sweeper' };
    }
  }
  return null;
}

function knockNpc(n: Runner, vu: number, vs: number, t: number) {
  n.st = 1;
  n.timer = Math.max(n.timer, t);
  n.vu = vu;
  n.vs = vs;
  n.side = 0;
}
// 2026-11-23 使用者：被擊倒、被道具打中、被擺錘甩到的人全部傳回起點——撞倒一律是 t −1（送回起點），參數留著給畫面方向用
function knockPlayer(st: RushState, to: number, vu: number, vs: number, at: number, c: KnockCause) {
  st.knocks.push({ n: ++st.knockSeq, to, vu, vs, c, at });
}

/** 用道具（主機算）：owner 是 NPC 的 -(編號+1) 或玩家連線編號，(du, ds) 是面向。玩家的熱狗加速由用的人自己算。 */
export function useItem(st: RushState, owner: number, kind: ItemKind, u: number, s: number, du: number, ds: number) {
  const len = Math.hypot(du, ds) || 1;
  const fu = du / len;
  const fs = ds / len;
  if (kind === 'tp' || kind === 'cart') {
    const c = SHOT[kind];
    st.shots.push({ kind: kind === 'tp' ? 0 : 1, u: u + fu * 0.3, s: s + fs * 0.3, vu: fu * c.speed, vs: fs * c.speed, ttl: c.ttl, owner });
  } else if (kind === 'oil') st.oils.push({ u: u - fu * OIL.back, s: s - fs * OIL.back, ttl: OIL.ttl, owner });
  else if (kind === 'warp' || kind === 'call') st.warps.push({ owner, u, s, du: fu, ds: fs, leader: kind === 'call' });
  else if (owner < 0) st.npcs[-owner - 1]!.boost = BOOST.seconds;
}

/** 玩家送來的事件（主機收）：用道具要真的拿著、搶 PS5 要在展示台旁邊而且還沒人搶到。 */
export function playerUse(st: RushState, conn: number, u: number, s: number, du: number, ds: number): ItemKind | null {
  const kind = st.holders.get(conn);
  if (!kind) return null;
  st.holders.delete(conn);
  useItem(st, conn, kind, u, s, du, ds);
  return kind;
}
export function playerGrab(st: RushState, conn: number, u: number, s: number, t: number): boolean {
  if (st.winner !== null || st.holder !== null || t < 0 || t >= RUSH_MAX) return false;
  if (Math.hypot(u - GOAL.u, s - GOAL.s) > GRAB_R + 0.5) return false; // 網路延遲多給一點
  takeHold(st, conn, t);
  return true;
}
/** 玩家推 NPC（出拳打到）：撞倒（傳回起點）；打的是持有者就扣血。 */
export function playerShove(st: RushState, npc: number, du: number, ds: number, conn: number, t: number) {
  const n = st.npcs[npc];
  if (!n || n.st === 1 || allied(st, conn, -(npc + 1))) return;
  if (hitHolder(st, -(npc + 1), conn, 'punch', t)) return;
  const len = Math.hypot(du, ds) || 1;
  knockNpc(n, (du / len) * 1.4, (ds / len) * 1.4, 1.2);
}
/** 玩家出拳打到拿著 PS5 的另一個玩家（主機收）。 */
export function playerHitHolder(st: RushState, conn: number, t: number) {
  if (st.holder !== null && st.holder >= 0 && st.holder !== conn) hitHolder(st, st.holder, conn, 'punch', t);
}
/** 持有者用步槍、手榴彈、火箭筒打到 NPC（主機收；只有持有者送的才算）。 */
export function playerZap(st: RushState, conn: number, npc: number) {
  const n = st.npcs[npc];
  if (st.holder !== conn || !n || n.st === 1) return;
  knockNpc(n, 0, 0, 1);
}

/** 拿到 PS5（第一個搶到、或打死持有者接手）：滿血、重新計時、短暫打不動。 */
function takeHold(st: RushState, who: number, t: number) {
  // 進入第二階段：道具全部收掉（地上的、手上的、飛出去的、油漬，2026-11-24 使用者），第二階段不補；PS5 回展示台後照常補
  st.spots = st.spots.map(() => null);
  st.spotWait = st.spotWait.map(() => ITEM_RESPAWN);
  st.holders.clear();
  for (const n of st.npcs) n.item = null;
  st.shots = [];
  st.oils = [];
  st.warps = [];
  st.holder = who;
  st.holderHp = HOLDER_HP;
  st.holdT = 0;
  st.shieldUntil = t + HOLDER_SHIELD;
  st.holderGone = 0;
}

/** 打到的是持有者就扣血（回 true，不傳回起點）；血打光時打死他的人接手、他回起點。障礙（attacker null）打不死。 */
function hitHolder(st: RushState, target: number, attacker: number | null, cause: KnockCause, t: number): boolean {
  if (st.holder === null || target !== st.holder) return false;
  if (t < st.shieldUntil || attacker === target) return true;
  st.holderHp -= HOLDER_DMG[cause] ?? 1;
  if (st.holderHp > 0) return true;
  if (attacker === null) {
    st.holderHp = 1;
    return true;
  }
  const old = st.holder;
  if (old < 0) knockNpc(st.npcs[-old - 1]!, 0, 0, 1);
  else knockPlayer(st, old, 0, 0, t, cause);
  takeHold(st, attacker, t);
  return true;
}

/** 生存模式時持有者在哪。 */
export function holderAt(st: RushState, players: { id: number; u: number; s: number }[]): { u: number; s: number } | null {
  const h = st.holder;
  if (h === null) return null;
  if (h < 0) return st.npcs[-h - 1] ?? null;
  return players.find((p) => p.id === h) ?? null;
}

/** 主機跑一格。t 是比賽時間（開跑後幾秒），players 是在賣場裡的玩家（主機看到的位置）。 */
export function stepRush(st: RushState, t: number, dt: number, boxes: Box[], players: RushPlayer[]) {
  st.knocks = st.knocks.filter((k) => t - k.at < 1.5);
  if (t >= RUSH_MAX && st.winner === null && st.holder !== null) {
    st.winner = st.holder; // 時間到：當時拿著的人
    st.wonAt = t;
  }
  if (t < 0 || st.winner !== null || t >= RUSH_MAX) {
    return;
  }
  // 生存模式：撐滿就贏；拿著的玩家不在賣場裡太久，PS5 回展示台
  if (st.holder !== null) {
    st.holdT += dt;
    if (st.holder >= 0 && !players.some((p) => p.id === st.holder)) {
      st.holderGone += dt;
      if (st.holderGone > 2) st.holder = null;
    } else st.holderGone = 0;
    if (st.holder !== null && st.holdT >= HOLD_TO_WIN) {
      st.winner = st.holder;
      st.wonAt = t;
      return;
    }
  }
  const hold = holderAt(st, players);
  const area = st.holder !== null ? STORE : BOUNDS;
  // 往持有者的找路：從他往外擴散算每格離他幾步，大家共用；他動了一格以上或過了一秒才重算
  const paths = hold ? navOf(boxes) : null;
  if (hold && paths && (!st.nav || t - st.nav.t > 1 || Math.hypot(st.nav.at.u - hold.u, st.nav.at.s - hold.s) > NAV_CELL * 2)) {
    st.nav = { at: { u: hold.u, s: hold.s }, t, dist: flowField(paths, { x: hold.u, z: hold.s }) };
  }
  const rand = st.rand;
  const pend = stagePendulums(st, t);
  // 格子：找附近的人
  const cell = 0.5;
  const grid = new Map<number, number[]>();
  const key = (u: number, s: number) => Math.floor((u + 20) / cell) * 1000 + Math.floor(s / cell);
  st.npcs.forEach((n, i) => {
    const k = key(n.u, n.s);
    (grid.get(k) ?? grid.set(k, []).get(k)!).push(i);
  });
  const near = (u: number, s: number, r: number, fn: (i: number) => void) => {
    const c0 = Math.floor((u - r + 20) / cell);
    const c1 = Math.floor((u + r + 20) / cell);
    const r0 = Math.floor((s - r) / cell);
    const r1 = Math.floor((s + r) / cell);
    for (let cu = c0; cu <= c1; cu++) for (let cs = r0; cs <= r1; cs++) for (const i of grid.get(cu * 1000 + cs) ?? []) fn(i);
  };

  // 道具補貨
  st.spotWait.forEach((w, i) => {
    if (st.spots[i] !== null || st.holder !== null) return; // 第二階段不補道具
    st.spotWait[i] = w - dt;
    if (st.spotWait[i]! <= 0) st.spots[i] = rollItem(rand);
  });
  const takeSpot = (u: number, s: number): ItemKind | null => {
    for (let i = 0; i < ITEM_SPOTS.length; i++) {
      const sp = ITEM_SPOTS[i]!;
      const kind = st.spots[i];
      if (kind && Math.hypot(sp.u - u, sp.s - s) < PICK_R) {
        st.spots[i] = null;
        st.spotWait[i] = ITEM_RESPAWN;
        return kind;
      }
    }
    return null;
  };
  for (const p of players) if (!p.down && !st.holders.has(p.id)) {
    const kind = takeSpot(p.u, p.s);
    if (kind) st.holders.set(p.id, kind);
  }

  st.npcs.forEach((n, i) => {
    if (n.st === 1) {
      // 被打倒（這一步或上一步、玩家推的）：傳回起跑區
      Object.assign(n, penSpot(rand), { st: 0, vu: 0, vs: 0, chase: NaN, side: 0, stuck: 0, timer: 0 });
      return;
    }
    if (n.st === 2) {
      n.timer -= dt;
      if (n.timer <= 0) n.st = 0;
    }
    // 擺錘、掃桿
    const hit = obstacleHit(t, n.u, n.s, pend);
    if (hit && !hitHolder(st, -(i + 1), null, hit.c, t)) {
      knockNpc(n, hit.vu, hit.vs, 1.6);
      return;
    }
    // 油漬
    for (const o of st.oils) {
      if (n.slip > 0 || o.owner === -(i + 1) || allied(st, o.owner, -(i + 1))) continue;
      if (Math.hypot(o.u - n.u, o.s - n.s) < OIL.r) {
        n.slip = 2;
        if (hitHolder(st, -(i + 1), o.owner, 'oil', t)) break;
        knockNpc(n, Math.sin(n.h) * 1.3, Math.cos(n.h) * 1.3, 1);
        return;
      }
    }
    n.slip = Math.max(0, n.slip - dt);
    // 往下一道紙箱牆的缺口跑（過完牆往 PS5）；正在撲人就往那個人
    const foe = chaseTarget(st, n, players);
    if (!foe) n.chase = NaN;
    const mine = st.holder === -(i + 1);
    const aim = mine ? flee(st, n, players, rand, dt) : (foe ?? (hold ? chaseHolder(st, n, hold, paths) : waypoint(n))); // 生存模式：拿著的逃、其他人追他（照找路繞過貨架）
    let du = aim.u - n.u;
    let ds = aim.s - n.s;
    const dl = Math.hypot(du, ds) || 1;
    du /= dl;
    ds /= dl;
    // 跟旁邊的人分開
    let pu = 0;
    let ps = 0;
    const apart = (m: { u: number; s: number }) => {
      const ou = n.u - m.u;
      const os = n.s - m.s;
      const d = Math.hypot(ou, os);
      if (d > 0 && d < SEPARATE) {
        pu += (ou / d) * (SEPARATE - d);
        ps += (os / d) * (SEPARATE - d);
      }
    };
    near(n.u, n.s, SEPARATE, (j) => {
      if (j !== i) apart(st.npcs[j]!);
    });
    for (const p of players) apart(p);
    if (n.side) {
      du = Math.sign(n.side) * 0.9;
      ds = 0.45;
      n.side -= Math.sign(n.side) * Math.min(Math.abs(n.side), dt);
    }
    const speed = n.speed * (n.boost > 0 ? BOOST.factor : 1) * (n.st === 2 ? 0.5 : foe ? 1.15 : 1) * phaseSpeed(st, -(i + 1));
    n.boost = Math.max(0, n.boost - dt);
    const want = { x: n.u + du * speed * dt + pu * 0.5, z: n.s + ds * speed * dt + ps * 0.5 };
    const got = moveWithin({ x: n.u, z: n.s }, want.x - n.u, want.z - n.s, boxes, area);
    const moved = Math.hypot(got.x - n.u, got.z - n.s);
    if (moved > 0.0005) n.h = Math.atan2(got.x - n.u, got.z - n.s);
    n.stuck = moved < speed * dt * 0.25 ? n.stuck + dt : 0;
    if (n.stuck > 0.7 && !n.side) {
      n.side = (rand() < 0.5 ? -1 : 1) * (0.4 + rand() * 0.5);
      n.stuck = 0;
    }
    n.u = got.x;
    n.s = got.z;
    // 撿道具、用道具：衛生紙、購物車瞄前面的人丟，沙拉油等後面有人追才倒，熱狗馬上吃
    if (!n.item) {
      const kind = takeSpot(n.u, n.s);
      if (kind) {
        n.item = kind;
        n.itemT = kind === 'dog' || kind === 'call' ? 0.2 + rand() * 0.5 : 3 + rand() * 2;
      }
    } else {
      n.itemT -= dt;
      const ahead = n.item === 'tp' || n.item === 'cart' ? nearestRunner(st, n, players, 7, 1) : n.item === 'warp' ? nearestRunner(st, n, players, WARP_RANGE, 1) : null;
      const behind = n.item === 'oil' ? nearestRunner(st, n, players, 2.5, -1) : null;
      if (ahead || behind || n.itemT <= 0) {
        const d = ahead ? { u: ahead.u - n.u, s: ahead.s - n.s } : { u: Math.sin(n.h), s: Math.cos(n.h) };
        useItem(st, -(i + 1), n.item, n.u, n.s, d.u, d.s);
        n.item = null;
      }
    }
    // 打人：看到附近的人就撲過去，打得到就出拳打倒
    n.shoveCd -= dt;
    n.chaseT -= dt;
    if (n.shoveCd <= 0 && n.st === 0) {
      n.shoveCd = 0.5 + rand();
      const near1 = nearestRunner(st, n, players, FIGHT_R, 0);
      if (near1 && rand() < n.aggro && !allied(st, -(i + 1), near1.id >= 0 ? -(near1.id + 1) : -near1.id - 1)) {
        n.chase = near1.id;
        n.chaseT = 1.2;
      }
    }
    if (foe && Math.hypot(foe.u - n.u, foe.s - n.s) < HIT_R && n.st === 0) {
      const ku = ((foe.u - n.u) / (Math.hypot(foe.u - n.u, foe.s - n.s) || 1)) * 1.3;
      const ks = ((foe.s - n.s) / (Math.hypot(foe.u - n.u, foe.s - n.s) || 1)) * 1.3;
      const target = n.chase >= 0 ? -(n.chase + 1) : -n.chase - 1;
      if (!allied(st, -(i + 1), target) && !hitHolder(st, target, -(i + 1), 'punch', t)) {
        if (n.chase >= 0) knockNpc(st.npcs[n.chase]!, ku, ks, 1.1);
        else knockPlayer(st, -n.chase - 1, ku, ks, t, 'punch');
      }
      n.st = 2;
      n.timer = 0.4;
      n.chase = NaN;
      n.shoveCd = 0.8 + rand();
    }
    // 追到持有者旁邊就打（不靠隨機的撲人）
    if (hold && !mine && n.st === 0 && Math.hypot(hold.u - n.u, hold.s - n.s) < HIT_R) {
      hitHolder(st, st.holder!, -(i + 1), 'punch', t);
      n.st = 2;
      n.timer = 0.4;
    }
    if (st.holder === null && Math.hypot(n.u - GOAL.u, n.s - GOAL.s) < GRAB_R) takeHold(st, -(i + 1), t);
  });

  // 退貨單：前方最近的人（沒有就最前面那個）送回起跑區；店長廣播：第一名（離 PS5 最近、不含自己）送回去
  for (const w of st.warps.splice(0)) {
    let best: { npc: number; player: number } | null = null;
    let bd = WARP_RANGE;
    let lead: { npc: number; player: number } | null = null;
    let ls = w.leader ? -Infinity : w.s;
    const consider = (npc: number, player: number, u: number, s: number) => {
      if (allied(st, w.owner, npc >= 0 ? -(npc + 1) : player)) return; // 盟友送不回去
      const du = u - w.u;
      const ds = s - w.s;
      const d = Math.hypot(du, ds);
      if (d > 1e-6 && (du * w.du + ds * w.ds) / d > 0.5 && d < bd) {
        bd = d;
        best = { npc, player };
      }
      const g = w.leader ? -Math.hypot(u - GOAL.u, s - GOAL.s) : s; // 店長廣播：離 PS5 最近的就是第一名
      if (g > ls) {
        ls = g;
        lead = { npc, player };
      }
    };
    st.npcs.forEach((m, j) => {
      if (w.owner !== -(j + 1)) consider(j, -1, m.u, m.s);
    });
    for (const p of players) if (p.id !== w.owner) consider(-1, p.id, p.u, p.s);
    let hit = (w.leader ? lead : (best ?? lead)) as { npc: number; player: number } | null;
    // 生存模式的店長廣播：第一名就是拿著 PS5 的人
    if (w.leader && st.holder !== null && st.holder !== w.owner) hit = st.holder < 0 ? { npc: -st.holder - 1, player: -1 } : { npc: -1, player: st.holder };
    if (!hit) continue;
    const cause = w.leader ? 'call' : 'warp';
    if (hitHolder(st, hit.npc >= 0 ? -(hit.npc + 1) : hit.player, w.owner, cause, t)) continue;
    if (hit.npc >= 0) Object.assign(st.npcs[hit.npc]!, penSpot(rand), { st: 0, vu: 0, vs: 0, chase: NaN, side: 0, stuck: 0, timer: 0 }); // 當場搬回起跑區
    else knockPlayer(st, hit.player, 0, 0, t, cause);
  }

  // 飛出去的衛生紙、購物車
  st.shots = st.shots.filter((sh) => {
    sh.ttl -= dt;
    const got = moveWithin({ x: sh.u, z: sh.s }, sh.vu * dt, sh.vs * dt, boxes, BOUNDS);
    const blocked = Math.hypot(got.x - sh.u - sh.vu * dt, got.z - sh.s - sh.vs * dt) > 0.01;
    sh.u = got.x;
    sh.s = got.z;
    if (sh.ttl <= 0 || blocked) return false;
    const r = sh.kind === 0 ? SHOT.tp.r : SHOT.cart.r;
    const sp = Math.hypot(sh.vu, sh.vs);
    const ku = (sh.vu / sp) * 1.6;
    const ks = (sh.vs / sp) * 1.6;
    let spent = false;
    near(sh.u, sh.s, r, (j) => {
      if (spent || sh.owner === -(j + 1) || allied(st, sh.owner, -(j + 1))) return; // 盟友：穿過去
      const m = st.npcs[j]!;
      if (m.st === 1 || Math.hypot(m.u - sh.u, m.s - sh.s) > r) return;
      if (!hitHolder(st, -(j + 1), sh.owner, sh.kind === 0 ? 'tp' : 'cart', t)) knockNpc(m, ku, ks, 1.5);
      if (sh.kind === 0) spent = true;
    });
    for (const p of players) {
      if (spent || p.down || p.id === sh.owner || allied(st, sh.owner, p.id) || Math.hypot(p.u - sh.u, p.s - sh.s) > r) continue;
      if (!hitHolder(st, p.id, sh.owner, sh.kind === 0 ? 'tp' : 'cart', t)) knockPlayer(st, p.id, ku, ks, t, sh.kind === 0 ? 'tp' : 'cart');
      if (sh.kind === 0) spent = true;
    }
    return !spent;
  });
  st.oils = st.oils.filter((o) => (o.ttl -= dt) > 0);
  for (const p of players) {
    if (p.down || t - (st.slipAt.get(p.id) ?? -9) < 2) continue;
    const o = st.oils.find((q) => q.owner !== p.id && !allied(st, q.owner, p.id) && Math.hypot(q.u - p.u, q.s - p.s) < OIL.r);
    if (!o) continue;
    st.slipAt.set(p.id, t);
    if (!hitHolder(st, p.id, o.owner, 'oil', t)) knockPlayer(st, p.id, 0, 1.3, t, 'oil');
  }
}

/** 起跑區裡隨便一點（退貨單送回來、開跑時不在起跑區的玩家）。 */
export function penSpot(rand: () => number): { u: number; s: number } {
  return { u: PEN.u0 + rand() * (CHECKOUT.u0 - PEN.u0), s: PEN.s0 + 0.2 + rand() * (PEN.s1 - PEN.s0 - 0.4) };
}

/** 下一道還沒過的紙箱牆：離自己最近的缺口裡、照自己習慣的那條線（lane）跑；牆都過了就往 PS5。 */
function waypoint(n: Runner): { u: number; s: number } {
  for (const w of WALLS) {
    if (n.s >= w.past - 0.3) continue;
    let best: [number, number] = w.gaps[0]!;
    let bd = Infinity;
    for (const g of w.gaps) {
      const d = n.u < g[0] ? g[0] - n.u : n.u > g[1] ? n.u - g[1] : 0;
      if (d < bd) {
        bd = d;
        best = g;
      }
    }
    const lo = best[0] + RUNNER_R + 0.05;
    const hi = best[1] - RUNNER_R - 0.05;
    const u = lo < hi ? Math.min(hi, Math.max(lo, n.lane)) : (best[0] + best[1]) / 2;
    return { u, s: n.s < w.s ? w.s : w.past };
  }
  return GOAL;
}

/** 往 target 跑：中間隔著紙箱牆就先去那道牆離自己最近的缺口（前後兩個方向都行）。 */
const navs = new WeakMap<Box[], NavGrid>();
function navOf(boxes: Box[]): NavGrid {
  let g = navs.get(boxes);
  if (!g) navs.set(boxes, (g = navGrid(STORE, boxes, NAV_CELL)));
  return g;
}
/** 追持有者：照找路往步數少的那格走（繞過貨架、紙箱牆），很近或找不到路就直接衝過去。 */
function chaseHolder(st: RushState, n: Runner, hold: { u: number; s: number }, grid: NavGrid | null): { u: number; s: number } {
  if (!grid || !st.nav || Math.hypot(hold.u - n.u, hold.s - n.s) < 1) return hold;
  const d = flowDir(grid, st.nav.dist, { x: n.u, z: n.s });
  return d ? { u: n.u + d.x, s: n.s + d.z } : hold;
}

function waypointTo(n: Runner, target: { u: number; s: number }): { u: number; s: number } {
  const dir = Math.sign(target.s - n.s);
  const walls = WALLS.filter((w) => (dir > 0 ? w.s > n.s + 0.1 && w.s < target.s : w.s < n.s - 0.1 && w.s > target.s)).sort((a, b) => Math.abs(a.s - n.s) - Math.abs(b.s - n.s));
  const w = walls[0];
  if (!w) return target;
  let best = w.gaps[0]!;
  let bd = Infinity;
  for (const g of w.gaps) {
    const d = n.u < g[0] ? g[0] - n.u : n.u > g[1] ? n.u - g[1] : 0;
    if (d < bd) {
      bd = d;
      best = g;
    }
  }
  const lo = best[0] + RUNNER_R + 0.05;
  const hi = best[1] - RUNNER_R - 0.05;
  const u = lo < hi ? Math.min(hi, Math.max(lo, target.u)) : (best[0] + best[1]) / 2;
  return { u, s: w.s + dir * 0.6 };
}

/** 拿著 PS5 的 NPC：附近有人就往反方向跑，沒有就去隨便挑的一點（每幾秒換）。 */
function flee(st: RushState, n: Runner, players: RushPlayer[], rand: () => number, dt: number): { u: number; s: number } {
  let au = 0;
  let as = 0;
  const away = (u: number, s: number) => {
    const du = n.u - u;
    const ds = n.s - s;
    const d = Math.hypot(du, ds);
    if (d > 0 && d < 3) {
      au += (du / d) * (3 - d);
      as += (ds / d) * (3 - d);
    }
  };
  for (const m of st.npcs) if (m !== n && m.st !== 1) away(m.u, m.s);
  for (const p of players) if (!p.down) away(p.u, p.s);
  if (Math.hypot(au, as) > 0.5) return { u: n.u + au, s: n.s + as };
  n.wt -= dt;
  if (n.wt <= 0 || Math.hypot(n.wu - n.u, n.ws - n.s) < 0.5) {
    n.wu = (rand() - 0.5) * 2 * (LANE_HW - 0.5);
    n.ws = 6 + rand() * 24;
    n.wt = 3 + rand() * 3;
  }
  return waypointTo(n, { u: n.wu, s: n.ws });
}

/** 最近的人（NPC 或玩家）：dir 1 只看前面、-1 只看後面、0 都看。id 是 NPC 編號，玩家是 -(連線編號+1)。 */
function nearestRunner(st: RushState, n: Runner, players: RushPlayer[], r: number, dir: number): { id: number; u: number; s: number } | null {
  const fu = Math.sin(n.h);
  const fs = Math.cos(n.h);
  let best: { id: number; u: number; s: number } | null = null;
  let bd = r;
  const consider = (id: number, u: number, s: number) => {
    const du = u - n.u;
    const ds = s - n.s;
    const d = Math.hypot(du, ds);
    if (d >= bd || d < 1e-6) return;
    if (dir && (du * fu + ds * fs) / d * dir < 0.5) return; // 前方（或後方）約 60 度內
    bd = d;
    best = { id, u, s };
  };
  st.npcs.forEach((m, j) => {
    if (m !== n && m.st !== 1) consider(j, m.u, m.s);
  });
  for (const p of players) if (!p.down) consider(-(p.id + 1), p.u, p.s);
  return best;
}

/** 正在撲的那個人現在在哪（倒了、跑遠了、撲太久就算了）。 */
function chaseTarget(st: RushState, n: Runner, players: RushPlayer[]): { u: number; s: number } | null {
  if (Number.isNaN(n.chase) || n.chaseT <= 0) return null;
  const m = n.chase >= 0 ? st.npcs[n.chase] : null;
  const p = n.chase < 0 ? players.find((q) => q.id === -n.chase - 1) : null;
  const at = m && m.st !== 1 ? m : p && !p.down ? p : null;
  if (!at || Math.hypot(at.u - n.u, at.s - n.s) > FIGHT_R * 1.5) return null;
  return at;
}


/** 名次：照離 PS5 多遠排（搶到的人第一）。me 是自己的位置。 */
export function rankOf(st: RushState, me: { u: number; s: number }, others: { u: number; s: number }[], meWon: boolean): { rank: number; total: number } {
  const total = st.npcs.length + others.length + 1;
  if (meWon) return { rank: 1, total };
  const d = (p: { u: number; s: number }) => Math.hypot(p.u - GOAL.u, p.s - GOAL.s);
  const mine = d(me);
  let rank = 1 + (st.winner !== null ? 1 : 0);
  st.npcs.forEach((n, i) => {
    if (st.winner === -(i + 1)) return;
    if (d(n) < mine) rank++;
  });
  for (const o of others) if (d(o) < mine) rank++;
  return { rank: Math.min(rank, total), total };
}

// ---- 線上格式：主機廣播 ru（數字都乘 10 取整數，平面陣列） ----

export interface RushWire {
  i: number;
  n: number[]; // 每個 NPC 4 格：u, s, 面向（0～15）, 狀態
  it: number[]; // 每個道具點：道具索引，-1 是空的
  h: number[]; // 玩家手上的道具：[連線編號, 道具索引] 攤平
  p: number[]; // 飛出去的：[種類, u, s, vu, vs] 攤平
  o: number[]; // 油漬：[u, s] 攤平
  k: number[]; // 傳回起點的玩家：[序號, 連線編號, vu, vs, 原因索引] 攤平
  w?: number; // 誰搶到
  wt?: number; // 搶到時的比賽時間 × 10
  hd?: [number, number, number]; // 生存模式：[持有者, 血, 拿了幾秒 × 10]
}
const q = (n: number) => Math.round(n * 10);
const HEAD_STEPS = 16;

export function packRush(st: RushState): RushWire {
  const n: number[] = [];
  for (const r of st.npcs) n.push(q(r.u), q(r.s), ((Math.round((r.h / (Math.PI * 2)) * HEAD_STEPS) % HEAD_STEPS) + HEAD_STEPS) % HEAD_STEPS, r.st);
  const w: RushWire = {
    i: st.id,
    n,
    it: st.spots.map((k) => (k ? ITEM_KINDS.indexOf(k) : -1)),
    h: [...st.holders].flatMap(([c, k]) => [c, ITEM_KINDS.indexOf(k)]),
    p: st.shots.flatMap((s) => [s.kind, q(s.u), q(s.s), q(s.vu), q(s.vs)]),
    o: st.oils.flatMap((o) => [q(o.u), q(o.s)]),
    k: st.knocks.flatMap((k) => [k.n, k.to, q(k.vu), q(k.vs), KNOCK_CAUSES.indexOf(k.c)])
  };
  if (st.winner !== null) {
    w.w = st.winner;
    w.wt = q(st.wonAt ?? 0);
  }
  if (st.holder !== null) w.hd = [st.holder, st.holderHp, q(st.holdT)];
  return w;
}

export const MAX_SHOTS = 40;
export const MAX_OILS = 40;
const MAX_KNOCKS = 40;
const ints = (a: unknown, step: number, max: number, lim = 10000): number[] | null => {
  if (!Array.isArray(a) || a.length % step !== 0 || a.length > step * max) return null;
  for (const v of a) if (typeof v !== 'number' || !Number.isInteger(v) || Math.abs(v) > lim) return null;
  return a as number[];
};

/** 別人送的 ru（不可信）：任何一欄壞掉整包不收。 */
export function parseRush(data: unknown): RushWire | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (typeof d.i !== 'number' || !Number.isInteger(d.i)) return null;
  const n = ints(d.n, 4, RUSH_NPCS, 1000);
  const it = ints(d.it, 1, ITEM_SPOTS.length, ITEM_KINDS.length);
  const h = ints(d.h, 2, 64, 1e9);
  const p = ints(d.p, 5, MAX_SHOTS);
  const o = ints(d.o, 2, MAX_OILS);
  const k = ints(d.k, 5, MAX_KNOCKS, 1e9);
  if (!n || n.length !== RUSH_NPCS * 4 || !it || it.length !== ITEM_SPOTS.length || !h || !p || !o || !k) return null;
  if (it.some((v) => v < -1 || v >= ITEM_KINDS.length)) return null;
  for (let j = 1; j < h.length; j += 2) if (h[j]! < 0 || h[j]! >= ITEM_KINDS.length) return null;
  const w: RushWire = { i: d.i, n, it, h, p, o, k };
  if (d.w !== undefined) {
    if (typeof d.w !== 'number' || !Number.isInteger(d.w) || d.w < -RUSH_NPCS || typeof d.wt !== 'number' || !Number.isFinite(d.wt)) return null;
    w.w = d.w;
    w.wt = d.wt;
  }
  if (d.hd !== undefined) {
    const hd = ints(d.hd, 3, 1, 1e9);
    if (!hd || hd[0]! < -RUSH_NPCS || hd[1]! < 0 || hd[1]! > HOLDER_HP || hd[2]! < 0 || hd[2]! > HOLD_TO_WIN * 10 + 10) return null;
    w.hd = [hd[0]!, hd[1]!, hd[2]!];
  }
  return w;
}

/** 不是主機：照主機的整份換掉（NPC 位置直接改，畫的時候場景自己平滑）。回傳沒做過、打給 me 的撞倒。 */
const clampKnock = (v: number) => Math.max(-5, Math.min(5, v)); // 主機送來的不可信：太快會一格滑穿牆

export function applyRush(st: RushState, w: RushWire, me: number, seen: number): Knock[] {
  for (let j = 0; j < st.npcs.length; j++) {
    const r = st.npcs[j]!;
    r.u = w.n[j * 4]! / 10;
    r.s = w.n[j * 4 + 1]! / 10;
    r.h = (w.n[j * 4 + 2]! / HEAD_STEPS) * Math.PI * 2;
    const s = w.n[j * 4 + 3]!;
    r.st = s === 1 ? 1 : s === 2 ? 2 : 0;
    if (r.st !== 0 && r.timer <= 0) r.timer = 1; // 換成自己當主機時倒地的人不會立刻站起來
  }
  st.spots = w.it.map((v) => (v < 0 ? null : ITEM_KINDS[v]!));
  st.spots.forEach((k, j) => (st.spotWait[j] = k ? 0 : Math.max(st.spotWait[j]!, ITEM_RESPAWN / 2))); // 接手時空的點不會全部同時補
  st.holders = new Map();
  for (let j = 0; j < w.h.length; j += 2) st.holders.set(w.h[j]!, ITEM_KINDS[w.h[j + 1]!]!);
  st.shots = [];
  for (let j = 0; j < w.p.length; j += 5) st.shots.push({ kind: w.p[j] === 1 ? 1 : 0, u: w.p[j + 1]! / 10, s: w.p[j + 2]! / 10, vu: w.p[j + 3]! / 10, vs: w.p[j + 4]! / 10, ttl: 1, owner: 0 });
  st.oils = [];
  for (let j = 0; j < w.o.length; j += 2) st.oils.push({ u: w.o[j]! / 10, s: w.o[j + 1]! / 10, ttl: 1, owner: 0 });
  if (w.w !== undefined && st.winner === null) {
    st.winner = w.w;
    st.wonAt = (w.wt ?? 0) / 10;
  }
  if (w.hd) {
    if (st.holder !== w.hd[0]) st.shieldUntil = 0; // 換手：接手主機時照收到的
    [st.holder, st.holderHp] = [w.hd[0], w.hd[1]];
    st.holdT = w.hd[2] / 10;
  } else st.holder = null;
  const out: Knock[] = [];
  for (let j = 0; j < w.k.length; j += 5) {
    const n = w.k[j]!;
    st.knockSeq = Math.max(st.knockSeq, n);
    if (w.k[j + 1] === me && n > seen) out.push({ n, to: me, vu: clampKnock(w.k[j + 2]! / 10), vs: clampKnock(w.k[j + 3]! / 10), c: KNOCK_CAUSES[w.k[j + 4]!] ?? 'punch', at: 0 });
  }
  return out;
}

// ---- 玩家送給主機的事件 rv：{ i: 場次, e: [[0 用道具, u, s, du, ds] | [1 搶, u, s] | [2 推 NPC, 編號, du, ds] | [3 持有者開槍打到 NPC, 編號] | [4 打到持有的玩家]] }（數字乘 10）----

export type RushEvent = { k: 'use'; u: number; s: number; du: number; ds: number } | { k: 'grab'; u: number; s: number } | { k: 'shove'; npc: number; du: number; ds: number } | { k: 'zap'; npc: number } | { k: 'hitHolder' };
export function packRushEvents(id: number, evs: RushEvent[]) {
  return {
    i: id,
    e: evs.map((e) => (e.k === 'use' ? [0, q(e.u), q(e.s), q(e.du), q(e.ds)] : e.k === 'grab' ? [1, q(e.u), q(e.s)] : e.k === 'shove' ? [2, e.npc, q(e.du), q(e.ds)] : e.k === 'zap' ? [3, e.npc] : [4]))
  };
}
export function parseRushEvents(data: unknown, id: number): RushEvent[] {
  if (!data || typeof data !== 'object') return [];
  const d = data as { i?: unknown; e?: unknown };
  if (d.i !== id || !Array.isArray(d.e)) return [];
  const out: RushEvent[] = [];
  for (const e of d.e.slice(0, 16)) { // 步槍連發：一則最多 16 個
    if (!Array.isArray(e) || !e.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 10000)) continue;
    const [k, a, b, c, f] = e as number[];
    if (k === 0 && e.length === 5) out.push({ k: 'use', u: a! / 10, s: b! / 10, du: c! / 10, ds: f! / 10 });
    else if (k === 1 && e.length === 3) out.push({ k: 'grab', u: a! / 10, s: b! / 10 });
    else if (k === 2 && e.length === 4 && Number.isInteger(a) && a! >= 0 && a! < RUSH_NPCS) out.push({ k: 'shove', npc: a!, du: b! / 10, ds: c! / 10 });
    else if (k === 3 && e.length === 2 && Number.isInteger(a) && a! >= 0 && a! < RUSH_NPCS) out.push({ k: 'zap', npc: a! });
    else if (k === 4 && e.length === 1) out.push({ k: 'hitHolder' });
  }
  return out;
}
