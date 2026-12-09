/**
 * 異世界無重力垃圾場（Void Junkyard）純邏輯：
 * - 無邊無際循環漂浮空間（超過半徑 VOID_WRAP_R 自動無縫折返到前方，永遠游不到盡頭）
 * - 儲存被 UFO 吸進來的物體（汽車、小豬、NPC、動物、礦石、沙發、紙箱、太空殘骸）失重緩慢翻滾
 * - 玩家採 3D 無重力游泳物理（朝準心推進＋Space 上浮 / Shift 下潛＋慣性阻尼）
 * - 紫色蟲洞傳送門：游進傳送門（或按 Q）即可脫離異世界返回原城市
 */

export type JunkKind = 'car' | 'pig' | 'npc' | 'bird' | 'cat' | 'animal' | 'crate' | 'sofa' | 'ore' | 'debris';

export interface FloatingJunk {
  id: number;
  kind: JunkKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  color: number;
}

export interface VoidPlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  swimPhase: number;
}

export interface VoidJunkyardState {
  active: boolean;
  player: VoidPlayerState;
  items: FloatingJunk[];
  portal: { x: number; y: number; z: number };
  nextId: number;
  clock: number;
}

export const VOID_WRAP_R = 46; // 單軸循環半徑（直徑 92m，移動時無縫折返營造無限空間）
export const VOID_PORTAL_R = 2.6; // 觸碰紫色蟲洞傳送門半徑
export const VOID_UFO_CHANCE = 0.25; // 一般 UFO 光線 25% 機率把目標送進異世界無重力垃圾場

const JUNK_COLORS: readonly number[] = [
  0xa855f7, 0x38bdf8, 0xf472b6, 0xfacc15, 0x22d3ee, 0xf97316, 0x94a3b8, 0x4ade80,
];

const DEFAULT_KINDS: readonly JunkKind[] = [
  'npc', 'car', 'npc', 'car', 'bird', 'cat', 'npc', 'car', 'pig', 'sofa', 'ore', 'crate', 'debris',
];

function makeJunkItem(id: number, kind: JunkKind, px: number, py: number, pz: number, rng: () => number): FloatingJunk {
  // 避開玩家正中心 4m 內，避免一進場臉貼物體
  let ox = (rng() * 2 - 1) * VOID_WRAP_R;
  let oy = (rng() * 2 - 1) * (VOID_WRAP_R * 0.72);
  let oz = (rng() * 2 - 1) * VOID_WRAP_R;
  if (Math.hypot(ox, oy, oz) < 5.5) oz += oz >= 0 ? 7 : -7;
  return {
    id,
    kind,
    x: px + ox,
    y: py + oy,
    z: pz + oz,
    vx: (rng() - 0.5) * 0.65,
    vy: (rng() - 0.5) * 0.45,
    vz: (rng() - 0.5) * 0.65,
    rx: rng() * Math.PI * 2,
    ry: rng() * Math.PI * 2,
    rz: rng() * Math.PI * 2,
    vrx: (rng() - 0.5) * 1.65,
    vry: (rng() - 0.5) * 1.65,
    vrz: (rng() - 0.5) * 1.35,
    scale: 0.85 + rng() * 0.6,
    color: JUNK_COLORS[Math.floor(rng() * JUNK_COLORS.length)]!,
  };
}

/** 建立異世界無重力垃圾場初始狀態（內建 110 個豐富漂浮物：多款真車、多位男女 NPC、飛鳥、貓咪、小豬、家具與殘骸）。 */
export function createVoidJunkyard(extraKinds: readonly JunkKind[] = [], rng: () => number = Math.random): VoidJunkyardState {
  const items: FloatingJunk[] = [];
  let nextId = 1;
  for (let i = 0; i < 110; i++) {
    const kind = DEFAULT_KINDS[i % DEFAULT_KINDS.length]!;
    items.push(makeJunkItem(nextId++, kind, 0, 0, 0, rng));
  }
  for (const kind of extraKinds) {
    items.push(makeJunkItem(nextId++, kind, 0, 0, 0, rng));
  }
  return {
    active: false,
    player: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, swimPhase: 0 },
    items,
    portal: { x: 0, y: 2.2, z: -22 },
    nextId,
    clock: 0,
  };
}

/** 啟動進入異世界垃圾場（一進來就帶失重初速與 360° 自由翻滾）。 */
export function enterVoidJunkyard(state: VoidJunkyardState): void {
  state.active = true;
  state.player = { x: 0, y: 0, z: 0, vx: 0.9, vy: 0.55, vz: -0.7, rx: 0, ry: 0, rz: 0, swimPhase: 0 };
  state.portal = { x: 0, y: 1.8, z: -24 };
}

/** 離開異世界垃圾場。 */
export function leaveVoidJunkyard(state: VoidJunkyardState): void {
  state.active = false;
}

/** 把 UFO 吸走的物件丟進異世界垃圾場（最多累積 150 件以維持流暢效能）。 */
export function addJunkToVoid(state: VoidJunkyardState, kind: JunkKind, rng: () => number = Math.random): FloatingJunk {
  if (state.items.length >= 150) state.items.shift();
  const p = state.player;
  const item = makeJunkItem(state.nextId++, kind, p.x, p.y, p.z, rng);
  state.items.push(item);
  return item;
}

export interface VoidSwimInput {
  forward: number; // -1..1（W/S）
  right: number; // -1..1（D/A）
  up: number; // -1..1（Space/Shift）
  lookX: number; // 鏡頭前向單位向量（含俯仰，往上看就往上游！）
  lookY: number;
  lookZ: number;
  rightX: number;
  rightZ: number;
}

function wrapAround(val: number, center: number, radius: number): number {
  const span = radius * 2;
  let d = val - center;
  while (d > radius) d -= span;
  while (d < -radius) d += span;
  return center + d;
}

/** 每幀推進異世界無重力游泳物理、漂浮垃圾循環與蟲洞傳送門碰撞。 */
export function stepVoidJunkyard(
  state: VoidJunkyardState,
  dt: number,
  input: VoidSwimInput
): { exitedByPortal: boolean; speed: number } {
  if (!state.active) return { exitedByPortal: false, speed: 0 };
  state.clock += dt;

  const p = state.player;
  const accel = 9.2;
  let ax = input.lookX * input.forward + input.rightX * input.right;
  let ay = input.lookY * input.forward + input.up * 0.9;
  let az = input.lookZ * input.forward + input.rightZ * input.right;
  const alen = Math.hypot(ax, ay, az);
  if (alen > 1) {
    ax /= alen;
    ay /= alen;
    az /= alen;
  }

  p.vx += (ax * accel + Math.sin(state.clock * 0.95) * 0.95) * dt;
  p.vy += (ay * accel + Math.cos(state.clock * 0.78) * 0.8) * dt;
  p.vz += (az * accel + Math.sin(state.clock * 0.85 + 1.4) * 0.95) * dt;

  // 太空無重力微阻尼（保有強烈漂浮滑行感）
  const drag = Math.exp(-1.15 * dt);
  p.vx *= drag;
  p.vy *= drag;
  p.vz *= drag;

  const maxSpeed = 7.5;
  const spd = Math.hypot(p.vx, p.vy, p.vz);
  if (spd > maxSpeed) {
    const k = maxSpeed / spd;
    p.vx *= k;
    p.vy *= k;
    p.vz *= k;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.z += p.vz * dt;
  // 360° 全方位失重翻滾旋轉（不靠按鍵也會持續 360° 亂轉亂飄）
  p.rx = (p.rx + dt * (1.15 + spd * 0.18)) % (Math.PI * 2);
  p.ry = (p.ry + dt * (0.88 + spd * 0.14)) % (Math.PI * 2);
  p.rz = (p.rz + dt * (1.32 + spd * 0.2)) % (Math.PI * 2);
  p.swimPhase += dt * (2.2 + Math.min(4.5, spd * 0.75));

  // 讓所有漂浮垃圾失重翻滾，並相對玩家位置無縫循環折返（無邊無際感）
  const wrapY = VOID_WRAP_R * 0.72;
  for (const it of state.items) {
    it.x = wrapAround(it.x + it.vx * dt, p.x, VOID_WRAP_R);
    it.y = wrapAround(it.y + it.vy * dt, p.y, wrapY);
    it.z = wrapAround(it.z + it.vz * dt, p.z, VOID_WRAP_R);
    it.rx += it.vrx * dt;
    it.ry += it.vry * dt;
    it.rz += it.vrz * dt;
  }

  // 檢查是否游進紫色蟲洞傳送門
  const dPortal = Math.hypot(p.x - state.portal.x, p.y - state.portal.y, p.z - state.portal.z);
  if (dPortal <= VOID_PORTAL_R) {
    state.active = false;
    return { exitedByPortal: true, speed: spd };
  }
  return { exitedByPortal: false, speed: spd };
}
