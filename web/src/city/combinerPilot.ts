// 三軸合神的駕駛（S207 第 3 段，純函式）：合體完成後三人分工操作——腳走路轉身跺地、手出拳蓄力、頭瞄準與必殺技。
// 頭胸那台（單人出擊是自己）算機器人的狀態、附在城市狀態的 cr 廣播；手、腳兩人只送自己的操作 ci，由頭胸那台套用。
// 規格見 docs/designs/2026-11-27-city-combiner.md「駕駛室與分工操作」「同步」。
import { ROLES, type Role } from './combiner';

export const ROBOT_HP = 3000;
export const ROBOT_WALK = 3.2; // 每秒幾單位（同變身怪獸的步調）
export const ROBOT_RUN = 6.5; // 按 Shift 衝刺
export const ROBOT_TURN = 1.1; // A／D 每秒轉幾弧度
export const AIM_SPREAD = 1.05; // 拳頭、光束最多偏離機器人正前方多少（約 60 度）
export const NECK = AIM_SPREAD; // 頭最多往左右轉多少（2026-11-30 使用者：脖子轉不過肩膀；跟拳頭能打的範圍一樣，看得到就打得到）
export const AIM_PITCH: [number, number] = [-0.7, 0.5]; // 頭往下、往上看的範圍
export const PUNCH_SECONDS = 0.75; // 一拳多久（打出去、伸直停一下、收回）
export const PUNCH_HIT = 0.25; // 打出去第幾秒命中
export const PUNCH_HOLD = 0.5; // 伸直停到第幾秒才收（駕駛艙視窗裡看得到拳頭）
export const PUNCH_COOLDOWN = 0.35; // 收拳後多久才能再出
export const PUNCH_REACH = 7; // 拳頭打到機器人前方多遠
export const CHARGE_FULL = 1.5; // 按住多久蓄滿（重拳）
export const PUNCH_R: [number, number] = [3.5, 7]; // 輕拳、蓄滿重拳的破壞半徑
export const CANNON_COOLDOWN = 1.2; // 左手手砲（右鍵）多久能再打一發
export const CANNON_SECONDS = 0.45; // 開砲時左手往前舉、後座的動作
export const CANNON_RANGE = 90;
export const ROBOT_SHELL_SPEED = 55; // 手砲砲彈每秒飛多遠（看得到它飛過去）
export const ROBOT_SHELL_BLAST = 6; // 手砲砲彈落地的破壞半徑（同巨人爆炸那套：倒樓、炸人車、打得到怪獸）
export const STOMP_COOLDOWN = 6;
export const STOMP_SECONDS = 0.8; // 抬腳、踩下
export const STOMP_R = 9; // 震波半徑
export const ENERGY_PER_SECOND = 1 / 75; // 必殺技能量：時間慢慢累積（約 75 秒滿）
export const ENERGY_PER_PUNCH = [0.05, 0.12] as const; // 輕拳、重拳打出去各加多少
export const F_WINDOW = 2; // 三人要在幾秒內都按 F
export const BEAM_SECONDS = 3; // 核心爆流砲噴多久
export const PILOT_LIMIT = 600; // 十分鐘沒分出勝負就撤退
export const ROBOT_HIT_R = 3.2; // 機器人身體當成這麼粗的直立圓柱（被怪獸光束掃到、爆發波及）
export const ROBOT_HEIGHT = 10.6;
export const KAIJU_BEAM_DPS = 70; // 怪獸光束掃在機器人身上每秒扣多少（約 40 秒打爆）
export const TITAN_VENT_DPS = 160; // 巨人蒸氣爆發範圍裡每秒扣多少
export const KAIJU_CLAW_DMG = 260; // 怪獸近身攻擊（咬、甩尾、揮拳）打中機器人一下扣多少

/** 點到線段的最近距離（3D）。 */
function segDist(p: { x: number; y: number; z: number }, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z;
  const len2 = abx * abx + aby * aby + abz * abz || 1;
  const t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / len2, 0, 1);
  return Math.hypot(a.x + abx * t - p.x, a.y + aby * t - p.y, a.z + abz * t - p.z);
}

/** 怪獸的光束（嘴到終點）有沒有掃到機器人身體（直立圓柱，地面 g 起 ROBOT_HEIGHT 高）：取身體中線上下三個點量。 */
export function beamHitsRobot(robot: { x: number; z: number }, g: number, mouth: { x: number; y: number; z: number }, end: { x: number; y: number; z: number }) {
  return [0.25, 0.55, 0.85].some((k) => segDist({ x: robot.x, y: g + ROBOT_HEIGHT * k, z: robot.z }, mouth, end) < ROBOT_HIT_R);
}

/** 某個部位的操作（手、腳的人每次送狀態時帶）：移動、衝刺、跺地次數、出拳次數與那一拳、按著哪隻手蓄力、按 F 次數、頭的瞄準。 */
export interface PilotInput {
  fw: number; // −1～1 前後
  st: number; // −1～1 左右轉（+ 往左）
  run: boolean;
  stomp: number; // 按空白鍵的次數（累計，主機看有沒有變多）
  punch: number; // 出拳次數（累計；左鍵，右拳）
  shot: number; // 開砲次數（累計；右鍵，左手手砲）
  side: -1 | 1; // 最近一拳是哪隻手（−1 左、1 右）
  charge: number; // 最近一拳蓄力幾秒
  hold: number; // 正在按著蓄力：0 沒有、−1 左、1 右
  f: number; // 按 F 的次數（累計）
  yaw: number; // 頭往左右轉多少（相對機器人正面，夾在 ±NECK；身體轉身頭跟著轉）
  pitch: number;
}
export const NO_INPUT: PilotInput = { fw: 0, st: 0, run: false, stomp: 0, punch: 0, shot: 0, side: 1, charge: 0, hold: 0, f: 0, yaw: 0, pitch: 0 };

/** 機器人的狀態（主機算）。 */
export interface Robot {
  x: number;
  z: number;
  heading: number;
  neck: number; // 頭轉了多少（相對正面）
  yaw: number; // 頭瞄的方向（世界＝正面加上頭轉的角度）
  pitch: number;
  hp: number;
  energy: number; // 0～1
  walk: number; // 走路的步伐相位（畫腿擺動）
  moving: number; // 0 停、1 走、2 衝刺
  punch: { side: -1 | 1; t: number; charge: number } | null; // 正在出的那一拳（t 秒）
  hold: number; // 蓄力中的手（畫拉弓）
  cool: number; // 出拳冷卻
  cannon: number; // 開砲動作還剩幾秒
  cannonCool: number;
  stomp: number; // 跺地動作還剩幾秒（> 0 在跺）
  stompCool: number;
  beam: number; // 核心爆流砲還剩幾秒
  fAt: Record<Role, number | null>; // 每個部位最近按 F 的時間（秒，用 t）
  t: number; // 開始駕駛後幾秒
  seen: Record<Role, { stomp: number; punch: number; shot: number; f: number }>; // 上次看到的累計次數
}

export function newRobot(x: number, z: number, heading: number): Robot {
  const zero = () => ({ stomp: 0, punch: 0, shot: 0, f: 0 });
  return { x, z, heading, neck: 0, yaw: heading, pitch: 0, hp: ROBOT_HP, energy: 0, walk: 0, moving: 0, punch: null, hold: 0, cool: 0, cannon: 0, cannonCool: 0, stomp: 0, stompCool: 0, beam: 0, fAt: { head: null, arms: null, legs: null }, t: 0, seen: { head: zero(), arms: zero(), legs: zero() } };
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 這一格發生的事（場景照著畫特效、毀建築）。 */
export type RobotEvent = { kind: 'cannon' } | { kind: 'punch'; side: -1 | 1; x: number; z: number; r: number; heavy: boolean } | { kind: 'stomp'; x: number; z: number; r: number } | { kind: 'beam' };

/** 拳頭、光束往哪打：頭瞄的方向夾在機器人正前方 ±AIM_SPREAD 裡。 */
export const aimOf = (r: Pick<Robot, 'heading' | 'yaw'>) => r.heading + clamp(wrap(r.yaw - r.heading), -AIM_SPREAD, AIM_SPREAD);

/**
 * 走一格。inputs：每個部位的操作；沒人的部位（駕駛離線）是 null，那部分停住不動（規格）。
 * crew：有人駕駛的部位（按 F 只算這些人；單人出擊三個部位都是自己）。keep：把位置推回能走的地方（場景給）。
 */
export function stepRobot(r: Robot, inputs: Record<Role, PilotInput | null>, dt: number, keep: (p: { x: number; z: number }) => { x: number; z: number } = (p) => p): RobotEvent[] {
  const ev: RobotEvent[] = [];
  r.t += dt;
  r.energy = Math.min(1, r.energy + ENERGY_PER_SECOND * dt);
  // 腳：W／S 前後、A／D 轉身、Shift 衝刺、空白鍵跺地
  const legs = inputs.legs;
  r.moving = 0;
  if (legs) {
    r.heading = wrap(r.heading + clamp(legs.st, -1, 1) * ROBOT_TURN * dt);
    const fw = clamp(legs.fw, -1, 1);
    if (fw !== 0 && r.stomp <= 0) {
      const v = (legs.run && fw > 0 ? ROBOT_RUN : ROBOT_WALK) * fw * (fw < 0 ? 0.6 : 1);
      const p = keep({ x: r.x + Math.sin(r.heading) * v * dt, z: r.z + Math.cos(r.heading) * v * dt });
      r.x = p.x;
      r.z = p.z;
      r.moving = legs.run && fw > 0 ? 2 : 1;
      r.walk += dt * (r.moving === 2 ? 5 : 3);
    }
    if (legs.stomp > r.seen.legs.stomp) {
      r.seen.legs.stomp = legs.stomp;
      if (r.stompCool <= 0) {
        r.stomp = STOMP_SECONDS;
        r.stompCool = STOMP_COOLDOWN;
      }
    }
  }
  if (r.stomp > 0) {
    const before = r.stomp;
    r.stomp = Math.max(0, r.stomp - dt);
    if (before > STOMP_SECONDS / 2 && r.stomp <= STOMP_SECONDS / 2) ev.push({ kind: 'stomp', x: r.x, z: r.z, r: STOMP_R });
  }
  r.stompCool = Math.max(0, r.stompCool - dt);
  // 頭：瞄準方向
  const head = inputs.head;
  if (head) r.neck = clamp(head.yaw, -NECK, NECK);
  r.yaw = wrap(r.heading + r.neck); // 沒人管頭時維持原本的轉頭角度、跟著身體轉
  if (head) {
    r.pitch = clamp(head.pitch, AIM_PITCH[0], AIM_PITCH[1]);
  }
  // 手：左右鍵出拳（按住蓄力，放開打出）
  const arms = inputs.arms;
  r.hold = arms && !r.punch ? arms.hold : 0;
  if (arms && arms.punch > r.seen.arms.punch) {
    r.seen.arms.punch = arms.punch;
    if (!r.punch && r.cool <= 0) r.punch = { side: arms.side, t: 0, charge: clamp(arms.charge, 0, CHARGE_FULL) };
  }
  if (r.punch) {
    const before = r.punch.t;
    r.punch.t += dt;
    if (before < PUNCH_HIT && r.punch.t >= PUNCH_HIT) {
      const heavy = r.punch.charge >= CHARGE_FULL;
      const k = r.punch.charge / CHARGE_FULL;
      const a = aimOf(r);
      const reach = PUNCH_REACH + k * 2;
      ev.push({ kind: 'punch', side: r.punch.side, x: r.x + Math.sin(a) * reach, z: r.z + Math.cos(a) * reach, r: PUNCH_R[0] + (PUNCH_R[1] - PUNCH_R[0]) * k, heavy });
      r.energy = Math.min(1, r.energy + ENERGY_PER_PUNCH[heavy ? 1 : 0]);
    }
    if (r.punch.t >= PUNCH_SECONDS) {
      r.punch = null;
      r.cool = PUNCH_COOLDOWN;
    }
  } else r.cool = Math.max(0, r.cool - dt);
  // 手：右鍵左手手砲開一發（有冷卻；砲彈往頭胸瞄的地方飛，場景發射）
  if (arms && arms.shot > r.seen.arms.shot) {
    r.seen.arms.shot = arms.shot;
    if (r.cannonCool <= 0) {
      r.cannon = CANNON_SECONDS;
      r.cannonCool = CANNON_COOLDOWN;
      ev.push({ kind: 'cannon' });
    }
  }
  r.cannon = Math.max(0, r.cannon - dt);
  r.cannonCool = Math.max(0, r.cannonCool - dt);
  // 必殺技：有人駕駛的部位都在 F_WINDOW 秒內按過 F，而且能量滿
  for (const role of ROLES) {
    const inp = inputs[role];
    if (inp && inp.f > r.seen[role].f) {
      r.seen[role].f = inp.f;
      r.fAt[role] = r.t;
    }
  }
  if (r.beam > 0) r.beam = Math.max(0, r.beam - dt);
  else if (r.energy >= 1 && fireReady(r, inputs)) {
    r.beam = BEAM_SECONDS;
    r.energy = 0;
    r.fAt = { head: null, arms: null, legs: null };
    ev.push({ kind: 'beam' });
  }
  return ev;
}

/** 有人駕駛的部位是不是都在 F_WINDOW 秒內按過 F（沒人駕駛的不算；一個人都沒有不算）。 */
export function fireReady(r: Pick<Robot, 'fAt' | 't'>, inputs: Record<Role, PilotInput | null>) {
  const manned = ROLES.filter((role) => inputs[role]);
  return manned.length > 0 && manned.every((role) => r.fAt[role] !== null && r.t - r.fAt[role]! <= F_WINDOW);
}

/** 哪些部位按了 F、還在時間內（HUD 的狀態燈）。 */
export const fPressed = (r: Pick<Robot, 'fAt' | 't'>): Record<Role, boolean> =>
  Object.fromEntries(ROLES.map((role) => [role, r.fAt[role] !== null && r.t - r.fAt[role]! <= F_WINDOW])) as Record<Role, boolean>;

// ── 線上格式 ──
const r2 = (n: number) => Math.round(n * 100) / 100;
const fin = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
const MAX_COORD = 5000;

/** 操作 ci：[部位, fw, st, run, stomp, punch, side, charge, hold, f, yaw, pitch, shot]。 */
export function packInput(role: Role, i: PilotInput): number[] {
  return [ROLES.indexOf(role), r2(i.fw), r2(i.st), i.run ? 1 : 0, i.stomp, i.punch, i.side, r2(i.charge), i.hold, i.f, r2(i.yaw), r2(i.pitch), i.shot];
}

/** 別人送的操作：不可信，部位要認得、數字有限且在範圍內，累計次數是非負整數。 */
export function parseInput(d: unknown): { role: Role; input: PilotInput } | null {
  if (!Array.isArray(d) || d.length !== 13 || !d.every(fin)) return null;
  const [ri, fw, st, run, stomp, punch, side, charge, hold, f, yaw, pitch, shot] = d as number[];
  const role = ROLES[ri!];
  if (!role || ![stomp, punch, f, shot].every((n) => Number.isInteger(n) && n! >= 0 && n! < 1e6)) return null;
  if (Math.abs(fw!) > 1 || Math.abs(st!) > 1 || (run !== 0 && run !== 1) || (side !== 1 && side !== -1) || ![0, 1, -1].includes(hold!)) return null;
  if (charge! < 0 || charge! > CHARGE_FULL + 0.01 || Math.abs(yaw!) > 7 || Math.abs(pitch!) > 2) return null;
  return { role, input: { fw: fw!, st: st!, run: run === 1, stomp: stomp!, punch: punch!, shot: shot!, side: side as 1 | -1, charge: charge!, hold: hold!, f: f!, yaw: yaw!, pitch: pitch! } };
}

/** 機器人狀態 cr（給旁觀與另外兩個駕駛畫）：[x, z, heading, yaw, pitch, hp, energy, walk, moving, 出拳手（0 沒有）, 出拳秒數, 蓄力, 蓄力的手, 跺地剩幾秒, 光束剩幾秒, F 燈位元, 駕駛秒數, 開砲動作剩幾秒]。 */
export function packRobot(r: Robot): number[] {
  const f = fPressed(r);
  const bits = ROLES.reduce((b, role, i) => b | (f[role] ? 1 << i : 0), 0);
  return [r2(r.x), r2(r.z), r2(r.heading), r2(r.yaw), r2(r.pitch), Math.round(r.hp), r2(r.energy), r2(r.walk % 1000), r.moving, r.punch?.side ?? 0, r2(r.punch?.t ?? 0), r2(r.punch?.charge ?? 0), r.hold, r2(r.stomp), r2(r.beam), bits, r2(r.t), r2(r.cannon)];
}

/** 別人送的機器人狀態看起來的樣子（畫用；不能再拿來算）。 */
export interface RobotView {
  x: number; z: number; heading: number; yaw: number; pitch: number; hp: number; energy: number; walk: number; moving: number;
  punch: { side: -1 | 1; t: number; charge: number } | null; hold: number; stomp: number; beam: number; f: Record<Role, boolean>; t: number; cannon: number;
}

export function parseRobot(d: unknown): RobotView | null {
  if (!Array.isArray(d) || d.length !== 18 || !d.every(fin)) return null;
  const [x, z, heading, yaw, pitch, hp, energy, walk, moving, ps, pt, pc, hold, stomp, beam, bits, t, cannon] = d as number[];
  if (Math.abs(x!) > MAX_COORD || Math.abs(z!) > MAX_COORD || hp! < 0 || hp! > ROBOT_HP || energy! < 0 || energy! > 1 || ![0, 1, 2].includes(moving!)) return null;
  if (![0, 1, -1].includes(ps!) || ![0, 1, -1].includes(hold!) || !Number.isInteger(bits) || bits! < 0 || bits! > 7 || t! < 0) return null;
  return {
    x: x!, z: z!, heading: heading!, yaw: yaw!, pitch: pitch!, hp: hp!, energy: energy!, walk: walk!, moving: moving!,
    punch: ps ? { side: ps as 1 | -1, t: clamp(pt!, 0, PUNCH_SECONDS), charge: clamp(pc!, 0, CHARGE_FULL) } : null,
    hold: hold!, stomp: clamp(stomp!, 0, STOMP_SECONDS), beam: clamp(beam!, 0, BEAM_SECONDS),
    f: Object.fromEntries(ROLES.map((role, i) => [role, !!(bits! & (1 << i))])) as Record<Role, boolean>, t: t!, cannon: clamp(cannon!, 0, CANNON_SECONDS)
  };
}

/** 機器人自己的狀態換成畫的樣子（主機自己畫、跟收到的走同一條路）。 */
export const viewOf = (r: Robot): RobotView => parseRobot(packRobot(r))!;

/** 手腳的角度（畫用；同 combinerParts 的 POSE 欄位，k 已乘進去）：走路擺腿、出拳往前伸、蓄力往後拉、跺地抬腳。 */
export interface LimbAngles { shoulderX: number; shoulderZ: number; elbowX: number; elbowZ: number; hipX: number; hipZ: number }
export function limbAngles(v: RobotView, side: -1 | 1, kind: 'arm' | 'leg'): LimbAngles {
  const a: LimbAngles = { shoulderX: 0, shoulderZ: 0.12, elbowX: -0.35, elbowZ: 0, hipX: 0, hipZ: 0.06 };
  if (kind === 'leg') {
    const swing = v.moving ? Math.sin(v.walk * Math.PI) * (v.moving === 2 ? 0.55 : 0.35) * side : 0;
    a.hipX = swing;
    // 跺地：右腳抬起再踩下（前半抬、後半踩）
    if (v.stomp > 0 && side === 1) a.hipX = -Math.sin((1 - v.stomp / STOMP_SECONDS) * Math.PI) * 0.9;
    return a;
  }
  // 手：走路時跟腳反方向擺一點
  if (v.moving) a.shoulderX = -Math.sin(v.walk * Math.PI) * 0.2 * side;
  if (v.hold === side) { a.shoulderX = 0.5; a.elbowX = -1.6; } // 蓄力：手肘彎起往後拉
  if (v.punch?.side === side) {
    const t = v.punch.t;
    const out = t < PUNCH_HIT ? t / PUNCH_HIT : t < PUNCH_HOLD ? 1 : 1 - (t - PUNCH_HOLD) / (PUNCH_SECONDS - PUNCH_HOLD);
    // 整隻手往前上方伸直到跟頭差不多高、往身體中線揮（2026-11-30 使用者：揮拳要大、駕駛艙視窗裡要看得到拳頭）
    a.shoulderX = -1.85 * out;
    a.shoulderZ = 0.12 - 0.45 * out;
    a.elbowX = -0.35 * (1 - out);
  }
  // 開砲：左手往前舉平、砲口朝前，後座往上彈一下
  if (side === -1 && v.cannon > 0) {
    const k = v.cannon / CANNON_SECONDS;
    a.shoulderX = -1.45 - 0.25 * Math.sin(k * Math.PI);
    a.shoulderZ = 0;
    a.elbowX = 0;
  }
  // 光束：兩手往兩側張開
  if (v.beam > 0) { a.shoulderZ = 0.9; a.shoulderX = -0.3; a.elbowX = 0; }
  return a;
}
