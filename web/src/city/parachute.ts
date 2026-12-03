// 頂樓跳傘（S36）：哪些建築能上頂樓、站在哪棟門口、自由落體與開傘的每格計算（純函式，不碰 Three.js）。
// 單位同場景：1 單位 ≈ 3.75 公尺，y 是腳底的世界高度。
import { DECOR_MODELS, decorSpots, type DecorKind } from './decor';
import type { Building, CityLayout } from './layout';
import { DOOR_DIR, FLOOR_HEIGHT, MODELS, doorSide, pickModel, stackedSize } from './model';
import { PLAYER_RADIUS, type Box, type Point } from './walk';

export const TOWER_FLOORS = 10; // 蓋好這麼多層才能上頂樓（使用者決定）
export const DOOR_RANGE = 0.6; // 離門口多近算站在門口（約 2 公尺）

const FALL_GRAVITY = 2.2; // 約 8 m/s²，比真實慢一點：10 層樓掉到底約 2.7 秒（使用者要約 2 秒反應時間）
export const CHUTE_SINK = 1.1; // 開傘後往下約 4 m/s
export const GLIDE_SPEED = 2.2; // 開傘後往前約時速 30 公里；W 快一半、S 剩四成
const CHUTE_DRAG = 4; // 開傘後速度往目標靠的快慢（每秒）
const AIR_CONTROL = 2; // 自由落體時 WASD 微調方向的加速度（使用者決定：才對得準樹叢）
const AIR_MAX = 1.5; // 自由落體時水平速度上限（開傘後收傘的話先保留滑翔速度、慢慢夾回來不會突然停）
const LEAP_OUT = 0.8; // 跳下時往前推出去的速度
const LEAP_UP = 0.6;
const SAFE_LANDING = 2; // 落地時往下的速度超過這個就摔死（約 7.5 m/s）

export const canClimb = (b: Building) => b.builtFloors >= TOWER_FLOORS;

const sideOf = (b: Building, layout: CityLayout) => {
  const d = layout.districts.find((x) => x.key === b.districtKey);
  return d ? doorSide(b, d) : 's';
};

/**
 * 人站上屋頂的高度（離街區面）：模型的屋頂面 × 垂直縮放；模型頂（蓋好的樓層 × 層高）比屋頂面高（女兒牆、機房），
 * 用模型頂的話人浮在屋頂上（使用者實測抓到）。藍圖樓層不算。
 */
export function roofHeight(b: Building, layout: CityLayout): number {
  const m = pickModel(b, sideOf(b, layout));
  return m ? m.sy * stackedSize(m).roof : b.builtFloors * FLOOR_HEIGHT;
}

/** 門在哪、往外是哪個方向；不在街區裡的建築當門朝南。 */
export function door(b: Building, layout: CityLayout): { at: Point; out: Point } {
  const out = DOOR_DIR[sideOf(b, layout)];
  return { at: { x: b.x + (out.x * b.size) / 2, z: b.z + (out.z * b.size) / 2 }, out };
}

/**
 * 停機坪那棟（直升機）：屋頂最高的建築，依序優先挑平屋頂（Commercial 大樓）而且上面沒有藍圖樓層的
 * （斜屋頂的住宅停直升機很怪、藍圖樓層會把直升機包在半透明框裡，都是截圖看到）→ 平屋頂的 → 任何一棟。
 * 一樣高照清單順序；沒有蓋好任何一層的建築時 null。
 */
// 每格都會問（找頂樓門口 towerAt、直升機重生），全城每棟要挑一次模型；同一份佈局答案不變
const padCache = new WeakMap<CityLayout, Building | null>();
export function helipadBuilding(layout: CityLayout): Building | null {
  if (!padCache.has(layout)) padCache.set(layout, findHelipad(layout));
  return padCache.get(layout)!;
}

function findHelipad(layout: CityLayout): Building | null {
  const tallest = (list: Building[]) => {
    let best: Building | null = null;
    let top = 0;
    for (const b of list) {
      const h = roofHeight(b, layout);
      if (h > top) [best, top] = [b, h];
    }
    return best;
  };
  const built = layout.buildings.filter((b) => b.builtFloors > 0);
  const flat = built.filter((b) => {
    const m = pickModel(b, sideOf(b, layout));
    return m && MODELS[m.model]!.kit === 'commercial';
  });
  return tallest(flat.filter((b) => b.builtFloors === b.floors)) ?? tallest(flat) ?? tallest(built);
}

/** 站在哪棟能上頂樓的建築門口；都不是時 null。停機坪那棟不到 TOWER_FLOORS 層也能上（直升機停在上面）。 */
export function towerAt(p: Point, layout: CityLayout): Building | null {
  let best: Building | null = null;
  let bestDist = DOOR_RANGE;
  const pad = helipadBuilding(layout);
  for (const b of layout.buildings) {
    if (!canClimb(b) && b !== pad) continue;
    const { at } = door(b, layout);
    const dist = Math.hypot(p.x - at.x, p.z - at.z);
    if (dist < bestDist) {
      best = b;
      bestDist = dist;
    }
  }
  return best;
}

export interface Fall {
  x: number;
  z: number;
  y: number;
  vx: number;
  vz: number;
  vy: number;
  chute: boolean;
}

/** 從頂樓往 heading（0 是 +z）那邊跳下。 */
export function leap(from: Point & { y: number }, heading: number): Fall {
  return { ...from, vx: Math.sin(heading) * LEAP_OUT, vz: Math.cos(heading) * LEAP_OUT, vy: LEAP_UP, chute: false };
}

/**
 * 算一格：沒開傘時受重力，steer（WASD 換算成的世界方向，長度 0～1）讓水平速度往那邊加、上限 AIR_MAX；
 * 開傘後往下的速度靠向 CHUTE_SINK、水平速度靠向面對的方向 × 滑翔速度。
 * throttle：1 是 W（加速）、−1 是 S（減速）。撞牆由呼叫端處理。
 */
export function stepFall(f: Fall, input: { heading: number; throttle: number; steer?: Point }, dt: number): Fall {
  let { vx, vz, vy } = f;
  if (!f.chute) {
    vy -= FALL_GRAVITY * dt;
    const s = input.steer;
    if (s && (s.x || s.z)) {
      vx += s.x * AIR_CONTROL * dt;
      vz += s.z * AIR_CONTROL * dt;
    }
    const h = Math.hypot(vx, vz);
    if (h > AIR_MAX) {
      const k = Math.max(AIR_MAX / h, Math.exp(-dt));
      vx *= k;
      vz *= k;
    }
  } else {
    const k = 1 - Math.exp(-CHUTE_DRAG * dt);
    const speed = GLIDE_SPEED * (input.throttle > 0 ? 1.5 : input.throttle < 0 ? 0.4 : 1);
    vx += (Math.sin(input.heading) * speed - vx) * k;
    vz += (Math.cos(input.heading) * speed - vz) * k;
    vy += (-CHUTE_SINK - vy) * k;
  }
  return { ...f, vx, vz, vy, x: f.x + vx * dt, z: f.z + vz * dt, y: f.y + vy * dt };
}

/** 落地那格往下的速度夠慢才活著。 */
export const landsAlive = (f: Fall) => -f.vy <= SAFE_LANDING;

// 樹冠、花台（S36）：從上面掉進去不會死；樹冠在空中擋人（從旁邊撞到沿著滑開）
export interface Cushion {
  kind: DecorKind;
  box: Box; // 樹冠（花台）占地加上人的半徑，跟擋人的方框一致
  top: number; // 世界高度
}

// 解析 glb 量到的原始半寬（較寬那邊）與高度，乘上 DECOR_MODELS 的縮放
const DECOR_SIZE: Record<DecorKind, { half: number; height: number }> = {
  'tree-large': { half: 0.121, height: 0.767 },
  'tree-small': { half: 0.121, height: 0.567 },
  planter: { half: 0.2, height: 0.177 }
};

/** 城裡的樹冠與花台；plate 是街區人行道的高度（它們都種在街區上）。 */
export function cushions(layout: CityLayout, plate: number): Cushion[] {
  return decorSpots(layout).map((s) => {
    const { scale } = DECOR_MODELS[s.kind];
    const h = DECOR_SIZE[s.kind].half * scale + PLAYER_RADIUS;
    return { kind: s.kind, box: { minX: s.x - h, maxX: s.x + h, minZ: s.z - h, maxZ: s.z + h }, top: plate + DECOR_SIZE[s.kind].height * scale };
  });
}

const inside = (b: Box, p: Point) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

/** 空中擋人的樹冠：比 y 高的樹（花台太矮，碰到就是落進去了）。 */
export function treeBoxes(cs: Cushion[], y: number): Box[] {
  return cs.filter((c) => c.kind !== 'planter' && c.top > y).map((c) => c.box);
}

/**
 * 這格（prev → next）有沒有落地：這格從上面穿過樹冠或花台的頂是 cushion（不管有沒有開傘都活著）；
 * 掉到 floor（地面或屋頂）以下照落地速度判 safe／dead；還在空中是 null。
 */
export function landing(prev: Fall, next: Fall, floor: number, cs: Cushion[]): 'cushion' | 'safe' | 'dead' | null {
  if (cs.some((c) => prev.y >= c.top && next.y < c.top && c.top > floor && inside(c.box, next))) return 'cushion';
  if (next.y > floor) return null;
  return landsAlive(next) ? 'safe' : 'dead';
}
