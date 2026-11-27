// 警方戰鬥機（S179，純函式）：通緝 3 星而且在開戰鬥機時派出，飛過來鎖定、發追蹤飛彈；下機或掉星就飛走。
// 飛法同軍隊戰鬥機（army.ts：直衝、飛過頭再繞回來），鎖定照 lockOn.ts 的 LOCK_SECONDS／LOCK_ANGLE／LOCK_RANGE。
import { LOCK_ANGLE, LOCK_RANGE, LOCK_SECONDS } from './lockOn';

export const JET_COUNT = 2; // 全城一次幾架（使用者決定）
export const JET_RESPAWN = 30; // 打下一架幾秒後補
export const JET_FIRE_EVERY = 6; // 每架最快幾秒一枚飛彈
export const JET_SPAWN = 150; // 從多遠的地方飛進來
export const JET_GONE = 200; // 飛走時離多遠收掉
const JET_SPEED = 32; // 比玩家戰鬥機最快的 30 快一點，追得上
const JET_YAW = 1.4; // 每秒最多轉幾弧度（全速轉一圈約 4.5 秒）
const JET_CLIMB = 12; // 每秒最多升降多少
const OVERSHOOT = 30; // 飛過頭、背對你時，離你這麼遠以內先直飛，飛遠了再轉回來（不然貼著你原地打轉）
export const JET_HIT_CHANCE = 0.2; // 每枚飛彈真的追你的機率（使用者：太容易死，約兩成就好）
export const JET_MISS_BY = 6; // 打偏的改追你旁邊這麼遠的一點：看得到在追、在旁邊炸開，但炸不到（擊墜距離約 2）

/** 開火時決定這枚打不打得中：中了回 null（照舊追你），偏了回要加在你位置上的偏移（長 JET_MISS_BY，方向隨機）。 */
export function missOffset(rand: () => number): Point3 | null {
  if (rand() < JET_HIT_CHANCE) return null;
  const a = rand() * Math.PI * 2;
  const y = rand() * 1.2 - 0.6; // 偏上偏下一點，大多是左右前後
  const h = Math.sqrt(1 - y * y);
  return { x: Math.sin(a) * h * JET_MISS_BY, y: y * JET_MISS_BY, z: Math.cos(a) * h * JET_MISS_BY };
}

export const JET_SEE = 100; // 這麼近算看得到你（通緝不退）；要比 JET_SPAWN 近，不然一生出來就看得到、通緝不會退（審查抓到）

export interface PoliceJet {
  id: number;
  x: number;
  y: number; // 世界高度
  z: number;
  heading: number; // 0 朝 +z
  lockT: number; // 連續對準你幾秒
  cool: number; // 離下一枚還要幾秒
  wreck: number | null; // 被打下來幾秒了（還在飛是 null）
  leaving: boolean;
  fall?: { v: number; vy: number }; // 打下來後的水平速度、往下的速度（2026-11-27 使用者：要帶著速度往前衝下去，不是原地掉）
}

export type Point3 = { x: number; y: number; z: number };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** 在 target 外 JET_SPAWN、比目標高一點的地方生一架，機頭朝目標。angle 是從目標看出去的方位。 */
export function spawnJet(id: number, target: Point3, angle: number): PoliceJet {
  const x = target.x + Math.sin(angle) * JET_SPAWN;
  const z = target.z + Math.cos(angle) * JET_SPAWN;
  return { id, x, y: target.y + 6, z, heading: Math.atan2(target.x - x, target.z - z), lockT: 0, cool: JET_FIRE_EVERY / 2, wreck: null, leaving: false };
}

/**
 * 追一格：朝目標轉、往前飛、高度往目標靠（不低於 floor）。機頭對著目標（水平與垂直都在 LOCK_ANGLE 內）而且在 LOCK_RANGE 內就累積鎖定，
 * 滿 LOCK_SECONDS 而且冷卻好了就開火（回 fire）。lock 是給被鎖的人看的警告：0 沒在鎖、1 鎖定中、2 鎖上了。
 */
const FALL_G = 6; // 打下來往下掉的重力（同 army.ts）
const FALL_DRAG = 0.3; // 水平速度每秒少幾成

/** 打下來的警方戰鬥機往下墜一格：沿原本的航向帶著 JET_SPEED 往前衝、受重力往下、慢慢變慢，落地（ground）停住。不打轉（戰鬥機不是直升機）。 */
export function fallJet(j: PoliceJet, ground: number, dt: number) {
  const f = (j.fall ??= { v: JET_SPEED, vy: 0 });
  if (j.y <= ground) {
    j.y = ground;
    f.v = f.vy = 0;
    return;
  }
  f.vy -= FALL_G * dt;
  f.v *= Math.max(0, 1 - FALL_DRAG * dt);
  j.x += Math.sin(j.heading) * f.v * dt;
  j.z += Math.cos(j.heading) * f.v * dt;
  j.y = Math.max(ground, j.y + f.vy * dt);
}

export function stepJet(j: PoliceJet, target: Point3, floor: number, dt: number): { fire: boolean; lock: 0 | 1 | 2 } {
  const dx = target.x - j.x;
  const dz = target.z - j.z;
  const flat = Math.hypot(dx, dz);
  const toward = Math.atan2(dx, dz);
  const off = wrap(toward - j.heading);
  // 飛過頭（背對你）而且還很近：先直飛拉開距離，再繞回來
  if (!(Math.abs(off) > Math.PI / 2 && flat < OVERSHOOT)) j.heading = wrap(j.heading + Math.sign(off) * Math.min(Math.abs(off), JET_YAW * dt));
  j.x += Math.sin(j.heading) * JET_SPEED * dt;
  j.z += Math.cos(j.heading) * JET_SPEED * dt;
  const wantY = Math.max(floor, target.y);
  j.y += Math.sign(wantY - j.y) * Math.min(Math.abs(wantY - j.y), JET_CLIMB * dt);
  j.cool = Math.max(0, j.cool - dt);
  const dist = Math.hypot(flat, target.y - j.y);
  const pitchOff = Math.abs(Math.atan2(target.y - j.y, Math.max(flat, 1e-6)));
  const aimed = dist < LOCK_RANGE && Math.abs(wrap(toward - j.heading)) < LOCK_ANGLE && pitchOff < LOCK_ANGLE;
  j.lockT = aimed ? j.lockT + dt : 0;
  if (j.lockT >= LOCK_SECONDS && j.cool <= 0) {
    j.cool = JET_FIRE_EVERY;
    j.lockT = 0;
    return { fire: true, lock: 2 };
  }
  return { fire: false, lock: j.lockT >= LOCK_SECONDS ? 2 : j.lockT > 0 ? 1 : 0 };
}

/** 飛走一格：直直往前、往上爬；離 from 超過 JET_GONE 回 true（該收掉了）。 */
export function leaveJet(j: PoliceJet, from: Point3, dt: number): boolean {
  j.leaving = true;
  j.lockT = 0;
  j.x += Math.sin(j.heading) * JET_SPEED * dt;
  j.z += Math.cos(j.heading) * JET_SPEED * dt;
  j.y += JET_CLIMB * 0.5 * dt;
  return Math.hypot(j.x - from.x, j.z - from.z) > JET_GONE;
}

// ---- 線上格式（放進警察狀態 po 的 j）：[編號, x, y, z, 朝向, 0 在追／1 墜毀中／2 飛走中] ----

export type JetWire = [number, number, number, number, number, 0 | 1 | 2];
export interface JetView {
  id: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  wreck: boolean;
  leaving: boolean; // 飛走中：別人不算進全城的名額
}
const MAX_WIRE_JETS = 4; // 2 架在追、2 架墜毀中
const MAX_COORD = 10000;
const r2 = (n: number) => Math.round(n * 100) / 100;

const jetState = (j: PoliceJet): 0 | 1 | 2 => (j.wreck !== null ? 1 : j.leaving ? 2 : 0);

/** 超過上限時在追的排前面、飛走中的最後截（審查抓到：照生出來的順序截會把真正在打的截掉） */
export function packJets(jets: PoliceJet[]): JetWire[] {
  return [...jets]
    .sort((a, b) => (jetState(a) === 2 ? 1 : 0) - (jetState(b) === 2 ? 1 : 0) || jetState(a) - jetState(b))
    .slice(0, MAX_WIRE_JETS)
    .map((j) => [j.id, r2(j.x), r2(j.y), r2(j.z), r2(j.heading), jetState(j)]);
}

/** 別人送的 j（不可信）：不是陣列、超過上限、任何一筆壞掉都整份不收（回 null）；沒帶是空陣列。 */
export function parseJets(data: unknown): JetView[] | null {
  if (data === undefined) return [];
  if (!Array.isArray(data) || data.length > MAX_WIRE_JETS) return null;
  const out: JetView[] = [];
  for (const row of data) {
    if (!Array.isArray(row) || row.length !== 6 || !row.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < MAX_COORD)) return null;
    const [id, x, y, z, heading, w] = row as number[];
    if (!Number.isInteger(id)) return null;
    out.push({ id: id!, x: x!, y: y!, z: z!, heading: heading!, wreck: w === 1, leaving: w === 2 });
  }
  return out;
}
