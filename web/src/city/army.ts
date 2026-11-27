// 變身怪獸時出動的軍隊（S126，純函式）：坦克、士兵、飛彈車、直升機、戰鬥機圍著怪獸打。
// 使用者決定：打怪獸純氣氛（怪獸無敵、不扣時間），只瞄怪獸，但爆炸範圍內的人車照樣受傷（場景用警用火箭 launch(…, police) 打）。
// 由變身的人自己的分頁算（同警察），packArmy／parseArmy 同步給別人畫。
// shortcut: 地面部隊不看建築、路網，直線開過去（穿過建築）；要真實再接 waypoint／driveBoxes
// 玩家駕駛（S126，使用者要求）：坦克、飛彈車、機場停著的戰鬥機（parked）別人可以開走。開的人自己算移動、送 av 給變身的人，
// 這邊 driveUnit 先到先得記下 driver（之後別人搶不走），電腦不再控制那台；DRIVER_TIMEOUT 沒收到就交還給電腦

export type UnitKind = 'tank' | 'soldier' | 'missile' | 'heli' | 'jet';
export const UNIT_KINDS: UnitKind[] = ['tank', 'soldier', 'missile', 'heli', 'jet'];

export interface Unit {
  id: number;
  kind: UnitKind;
  x: number;
  y: number; // 離地高度（地面部隊 0，場景照地形加上去）
  z: number;
  heading: number; // 0 朝 +z
  cool: number; // 還要幾秒才能再開火
  dead: number | null; // 被打爆幾秒了（活著 null）
  orbit: number; // 直升機繞的角度、戰鬥機這趟從哪個方向來
  driver: number | null; // 玩家在開（連線編號），電腦不控制
  parked: boolean; // 停在機場等人開的戰鬥機（不動、不開火、不算進要補的數量）
  home: number | null; // 從機場第幾個停機位來的（那架打爆了馬上在原位補一架）
  heard: number; // 開的人多久沒送位置了（秒）
  turret?: number; // 玩家開的坦克砲塔指的世界方向（av 第 7 欄；2026-11-17 使用者：別人看得到砲塔轉），沒有就朝車頭
  // 這格的速度（2026-11-27 使用者：被打下來要帶著慣性往下墜，不是原地掉）：活著時照位置變化量（電腦開、玩家開都一樣），打爆後照它掉
  vel?: { x: number; y: number; z: number };
  last?: { x: number; y: number; z: number };
}

export const DRIVABLE: UnitKind[] = ['tank', 'missile', 'jet'];
export const PARKED_JETS = 3; // 機場停幾架戰鬥機給玩家開（全城共用，先搶先贏；開走不補，打爆了馬上在原位補一架）
const CLAIM_RANGE = 15; // 搶的人送的位置離那台這麼近才算（上車距離由開的人判斷；電腦開的坦克在申請送到前還在動，他看到的又是較舊的位置，網路、畫面卡的時候差很多）
export const DRIVER_TIMEOUT = 1.5;

export interface ArmyShot {
  kind: 'shell' | 'bullet' | 'missile';
  from: { x: number; y: number; z: number };
  to: { x: number; y: number; z: number };
}

export interface Army {
  units: Unit[];
  nextId: number;
  reinforce: number; // 還要幾秒補下一個
  stands: { x: number; z: number; heading: number }[]; // 機場給玩家開的戰鬥機停機位
  depot: Stand[]; // 軍事基地停車的位置（S128）：坦克、飛彈車、直升機、戰鬥機從這裡出動、補充；沒有基地是空的
}
export type Stand = { kind: UnitKind; x: number; z: number; heading: number };

// 每種幾個、在怪獸多遠停下來打、多快、多久開一次火
export const ARMY_SIZE: Record<UnitKind, number> = { tank: 4, soldier: 8, missile: 2, heli: 2, jet: 2 };
const STANDOFF: Record<UnitKind, number> = { tank: 26, soldier: 18, missile: 38, heli: 28, jet: 0 };
const SPEED: Record<UnitKind, number> = { tank: 2.5, soldier: 1.4, missile: 3, heli: 0.35, jet: 26 }; // heli 是每秒繞幾弧度
const FIRE_EVERY: Record<UnitKind, number> = { tank: 3, soldier: 0.5, missile: 6, heli: 2.5, jet: 1.2 };
export const UNIT_ALT: Record<UnitKind, number> = { tank: 0, soldier: 0, missile: 0, heli: 16, jet: 24 };
const SPAWN_MIN = 45;
const SPAWN_MAX = 65;
const JET_TURN = 90; // 戰鬥機飛出這麼遠就掉頭再來一趟
const JET_FIRE_RANGE = 45; // 戰鬥機在這個距離內、正朝怪獸飛時才開火
export const WRECK_KEEP = 6; // 打爆的殘骸留幾秒
const REINFORCE = 8; // 少了幾秒補一個
const DEPLOY = 3; // 從基地開過來的地面部隊離停下來的距離還遠（DEPLOY_GAP 外）時，速度乘這個（基地常在一百多單位外，照打仗的速度要開一分鐘）
const DEPLOY_GAP = 20;
const CLIMB = 8; // 從基地起飛的直升機、戰鬥機每秒爬多高
export const FALL_G = 6; // 打下來的飛機往下掉的重力（單位／秒²，比真的小一點，掉得看得清楚）
const FALL_DRAG = 0.35; // 打下來的飛機水平速度每秒少幾成
const MAX_VEL = 40; // 量到的速度上限（剛出生、瞬移、玩家開的位置跳一下時不會量成飛很快）
const HELI_SPIN = 4; // 打下來的直升機每秒打轉幾弧度

/** 打下來的直升機、戰鬥機往下墜一格：帶著被打中當下的速度，受重力往下、水平慢慢變慢，落地停住（直升機邊掉邊打轉）。 */
export function fallWreck(u: Unit, dt: number) {
  const v = (u.vel ??= { x: 0, y: 0, z: 0 });
  if (u.y <= 0) {
    u.y = 0;
    v.x = v.y = v.z = 0;
    return;
  }
  v.y -= FALL_G * dt;
  const keep = Math.max(0, 1 - FALL_DRAG * dt);
  v.x *= keep;
  v.z *= keep;
  u.x += v.x * dt;
  u.z += v.z * dt;
  u.y = Math.max(0, u.y + v.y * dt);
  if (u.kind === 'heli') u.heading += HELI_SPIN * dt;
}

type Rand = () => number;
type Target = { x: number; z: number; height: number };

const unitAt = (id: number, kind: UnitKind, t: Target, rand: Rand): Unit => {
  const a = rand() * Math.PI * 2;
  const r = SPAWN_MIN + rand() * (SPAWN_MAX - SPAWN_MIN);
  const x = t.x + Math.sin(a) * r;
  const z = t.z + Math.cos(a) * r;
  return { id, kind, x, y: UNIT_ALT[kind], z, heading: Math.atan2(t.x - x, t.z - z), cool: rand() * FIRE_EVERY[kind], dead: null, orbit: a, driver: null, parked: false, home: null, heard: 0 };
};

// 第 i 個這種的：基地有這種的停車位就從那裡出發（停在地上，起飛的由 stepArmy 爬升），沒有就在怪獸外圍
const deployAt = (army: Army, id: number, kind: UnitKind, t: Target, rand: Rand, i: number): Unit => {
  const slots = army.depot.filter((s) => s.kind === kind);
  const u = unitAt(id, kind, t, rand);
  const s = slots[i % Math.max(1, slots.length)];
  return s ? { ...u, x: s.x, z: s.z, y: 0, heading: s.heading } : u;
};

/** 出動：每種照 ARMY_SIZE；depot 是軍事基地的停車位（S128，士兵沒有、照舊在怪獸外圍出現）；stands 是停著給玩家開的戰鬥機。 */
export function spawnArmy(t: Target, rand: Rand = Math.random, stands: { x: number; z: number; heading: number }[] = [], depot: Stand[] = []): Army {
  const army: Army = { units: [], nextId: 1, reinforce: REINFORCE, stands: stands.slice(0, PARKED_JETS), depot };
  for (const k of UNIT_KINDS) for (let i = 0; i < ARMY_SIZE[k]; i++) army.units.push(deployAt(army, army.nextId++, k, t, rand, i));
  restock(army, t, rand);
  return army;
}

// 機場停機位上的戰鬥機打爆了（停著被打、開走後墜毀都算）就馬上在原位補一架（使用者：避免沒有戰力）；停著被打爆的殘骸直接換掉
function restock(army: Army, t: Target, rand: Rand) {
  army.stands.forEach((s, i) => {
    if (army.units.some((u) => u.home === i && u.dead === null)) return;
    army.units = army.units.filter((u) => !(u.home === i && u.parked));
    army.units.push({ ...unitAt(army.nextId++, 'jet', t, rand), ...s, y: 0, parked: true, home: i });
  });
}

/** 玩家開的那台（av：[編號, x, 離地高度, z, 朝向, 炸了 0/1]，不可信）：沒人開而且人在旁邊才搶得到，之後只認他。回傳有沒有收。 */
export function driveUnit(army: Army, from: number, av: unknown): boolean {
  // 舊版 6 欄沒有砲塔方向
  if (!Array.isArray(av) || (av.length !== 6 && av.length !== 7) || !av.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 1e4)) return false;
  const [id, x, y, z, heading, crashed, turret = heading] = av as [number, number, number, number, number, number, number?];
  const u = army.units.find((v) => v.id === id);
  if (!u || u.dead !== null || !DRIVABLE.includes(u.kind)) return false;
  if (u.driver === null) {
    if (Math.hypot(u.x - x, u.z - z) > CLAIM_RANGE || (u.kind === 'jet' && !u.parked)) return false; // 天上的戰鬥機搶不到
    u.driver = from;
    u.parked = false;
  } else if (u.driver !== from) return false;
  Object.assign(u, { x, y: Math.max(0, y), z, heading, turret, heard: 0 });
  if (crashed) u.dead = 0;
  return true;
}

const turnTo = (h: number, want: number, rate: number) => {
  const d = Math.atan2(Math.sin(want - h), Math.cos(want - h));
  return h + Math.max(-rate, Math.min(rate, d));
};

// 打怪獸身上的隨機一點（身體中段到頭）
const aimAt = (t: Target, rand: Rand) => ({ x: t.x + (rand() - 0.5) * 3, y: t.height * (0.35 + rand() * 0.5), z: t.z + (rand() - 0.5) * 3 });

/** 走一格：移動、開火（回傳這格要打出去的）、殘骸過期移掉、少了補。shot 的 y 是離地高度。 */
export function stepArmy(army: Army, t: Target, dt: number, rand: Rand = Math.random): ArmyShot[] {
  const shots: ArmyShot[] = [];
  for (const u of army.units) {
    if (u.dead !== null) {
      u.dead += dt;
      if (u.kind === 'heli' || u.kind === 'jet') fallWreck(u, dt); // 打下來的帶著慣性往下墜
      continue;
    }
    // 量這格開始前的速度（上一格的位置變化；玩家開的位置是 driveUnit 收到的，一樣量得到）
    // 平滑平均：玩家開的位置每秒才收十次，逐格量會一下 0 一下很大
    if (u.last && dt > 0) {
      const c = (n: number) => Math.max(-MAX_VEL, Math.min(MAX_VEL, n / dt));
      const v = (u.vel ??= { x: 0, y: 0, z: 0 }), k = Math.min(1, dt * 4);
      v.x += (c(u.x - u.last.x) - v.x) * k;
      v.y += (c(u.y - u.last.y) - v.y) * k;
      v.z += (c(u.z - u.last.z) - v.z) * k;
    }
    if (u.last) { u.last.x = u.x; u.last.y = u.y; u.last.z = u.z; } else u.last = { x: u.x, y: u.y, z: u.z }; // 原地改，不每格新建
    if (u.driver !== null && (u.heard += dt) > DRIVER_TIMEOUT) u.driver = null; // 下車、斷線：交還給電腦
    if (u.driver !== null || u.parked) continue;
    const dx = t.x - u.x;
    const dz = t.z - u.z;
    const dist = Math.hypot(dx, dz);
    const toward = Math.atan2(dx, dz);
    let firing = false;
    if (u.kind === 'heli') {
      u.orbit += SPEED.heli * dt;
      const r = STANDOFF.heli;
      const wx = t.x + Math.sin(u.orbit) * r;
      const wz = t.z + Math.cos(u.orbit) * r;
      const k = Math.min(1, dt * 1.5); // 往繞圈的位置靠（剛出現時從遠處飛過來）
      u.x += (wx - u.x) * k;
      u.z += (wz - u.z) * k;
      u.y = Math.min(UNIT_ALT.heli, u.y + CLIMB * dt); // 從基地停機坪起飛
      u.heading = turnTo(u.heading, toward, dt * 3);
      firing = dist < r * 1.5;
    } else if (u.kind === 'jet') {
      u.y = Math.min(UNIT_ALT.jet, u.y + CLIMB * dt);
      u.x += Math.sin(u.heading) * SPEED.jet * dt;
      u.z += Math.cos(u.heading) * SPEED.jet * dt;
      const ahead = Math.abs(Math.atan2(Math.sin(toward - u.heading), Math.cos(toward - u.heading))) < 0.5;
      // 飛過頭、飛遠了：慢慢轉回來再衝一趟
      if (dist > JET_TURN || (!ahead && dist > 30)) u.heading = turnTo(u.heading, toward, dt * 1.2);
      firing = ahead && dist < JET_FIRE_RANGE;
    } else {
      u.heading = turnTo(u.heading, toward, dt * 2);
      const gap = dist - STANDOFF[u.kind];
      if (Math.abs(gap) > 1) {
        const step = Math.sign(gap) * Math.min(Math.abs(gap), SPEED[u.kind] * (gap > DEPLOY_GAP ? DEPLOY : 1) * dt);
        u.x += Math.sin(toward) * step;
        u.z += Math.cos(toward) * step;
      }
      firing = dist < STANDOFF[u.kind] + 15;
    }
    u.cool -= dt;
    if (!firing || u.cool > 0) continue;
    u.cool = FIRE_EVERY[u.kind] * (0.8 + rand() * 0.4);
    const from = { x: u.x + Math.sin(u.heading) * 1.2, y: u.y + (u.kind === 'soldier' ? 0.3 : u.kind === 'tank' ? 0.55 : 0.4), z: u.z + Math.cos(u.heading) * 1.2 };
    const kind = u.kind === 'soldier' ? 'bullet' : u.kind === 'tank' ? 'shell' : 'missile';
    shots.push({ kind, from, to: aimAt(t, rand) });
    if (u.kind === 'missile') shots.push({ kind, from: { ...from, y: from.y + 0.3 }, to: aimAt(t, rand) }); // 飛彈車一次兩發
  }
  army.units = army.units.filter((u) => u.dead === null || u.dead < WRECK_KEEP);
  restock(army, t, rand);
  // 少了就補（每 REINFORCE 秒一個，補最缺的那種）
  const missing = UNIT_KINDS.map((k) => [k, ARMY_SIZE[k] - army.units.filter((u) => u.kind === k && u.dead === null && u.driver === null && !u.parked).length] as const).sort((a, b) => b[1] - a[1])[0]!;
  if (missing[1] > 0 && (army.reinforce -= dt) <= 0) {
    army.reinforce = REINFORCE;
    army.units.push(deployAt(army, army.nextId++, missing[0], t, rand, Math.floor(rand() * 8)));
  }
  return shots;
}

/** 怪獸的光束從 from 往 dir（單位向量）長 len：碰到的（離光束 radius 內）打爆，回傳打爆的。y 都是離地高度。 */
export function beamHits(army: Army, from: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, len: number, radius: number): Unit[] {
  const hit: Unit[] = [];
  for (const u of army.units) {
    if (u.dead !== null) continue;
    const vx = u.x - from.x;
    const vy = u.y + 0.5 - from.y;
    const vz = u.z - from.z;
    const s = Math.max(0, Math.min(len, vx * dir.x + vy * dir.y + vz * dir.z));
    if (Math.hypot(vx - dir.x * s, vy - dir.y * s, vz - dir.z * s) < radius) {
      u.dead = 0;
      hit.push(u);
    }
  }
  return hit;
}

/** 爆炸範圍內的打爆（光束終點的爆炸、別人的火箭）。 */
export function blastUnits(army: Army, at: { x: number; y: number; z: number }, radius: number): Unit[] {
  const hit = army.units.filter((u) => u.dead === null && Math.hypot(u.x - at.x, u.y - at.y, u.z - at.z) < radius);
  for (const u of hit) u.dead = 0;
  return hit;
}

// 線上格式 ar：[[編號, 種類索引, x, y, z, 朝向, 打爆了 0/1, 誰在開（-1 沒人）, 停在機場 0/1, 砲塔方向], …]（舊版沒有砲塔方向，當朝車頭）
export type ArmyWire = [number, number, number, number, number, number, 0 | 1, number, 0 | 1, number][];
export const MAX_UNITS = 32;
export type UnitView = { id: number; kind: UnitKind; x: number; y: number; z: number; heading: number; dead: boolean; driver: number | null; parked: boolean; turret?: number };

export function packArmy(army: Army): ArmyWire {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return army.units.slice(0, MAX_UNITS).map((u) => [u.id, UNIT_KINDS.indexOf(u.kind), r2(u.x), r2(u.y), r2(u.z), r2(u.heading), u.dead === null ? 0 : 1, u.driver ?? -1, u.parked ? 1 : 0, r2(u.turret ?? u.heading)]);
}

/** 別人送的（不可信）：格式不對整包 null，最多 MAX_UNITS 個。 */
export function parseArmy(data: unknown): UnitView[] | null {
  if (!Array.isArray(data) || data.length > MAX_UNITS) return null;
  const out = [];
  for (const w of data) {
    if (!Array.isArray(w) || (w.length !== 9 && w.length !== 10) || !w.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 2 ** 31)) return null;
    const kind = UNIT_KINDS[w[1]];
    if (!kind || !Number.isInteger(w[0]) || !Number.isInteger(w[7]) || w.slice(2, 6).concat(w.length === 10 ? [w[9]] : []).some((n: number) => Math.abs(n) >= 1e4)) return null;
    out.push({ id: w[0], kind, x: w[2], y: w[3], z: w[4], heading: w[5], dead: w[6] === 1, driver: w[7] >= 0 ? w[7] : null, parked: w[8] === 1, turret: w.length === 10 ? w[9] : w[5] });
  }
  return out;
}
