/**
 * 城市不定時街頭動物（貓、狗、小巷老鼠）＋建築屋頂／空地／高空鳥類＋住家稀有串門子訪客（純邏輯與多人同步協定）。
 * - 由交通主機（trafficHost）驅動生成與 AI，透過精簡 wire（wl）同步給所有玩家。
 * - 支援摸摸（E）與餵食點心（F，餵完會短暫跟隨玩家約 25 秒）。
 * - 鳥類完全不出現在馬路與人行道：停駐於建築物屋頂、神社屋簷、空地草坪，或於高空盤旋。
 * - 老鼠會少量出沒在街道邊緣與小巷子內。
 */
import { moveWithin, type Box, type Point } from './walk';

function separateFromPoints(from: Point, to: Point, people: readonly Point[], minDist: number): Point {
  let x = to.x;
  let z = to.z;
  for (const p of people) {
    const dx = x - p.x;
    const dz = z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < minDist) {
      if (d > 1e-4) {
        x = p.x + (dx / d) * minDist;
        z = p.z + (dz / d) * minDist;
      } else {
        x = from.x;
        z = from.z;
      }
    }
  }
  return { x, z };
}

export const ANIMAL_SPECIES = [
  'cat_orange',
  'cat_tuxedo',
  'cat_calico',
  'cat_black',
  'bird_crow',
  'bird_raven',
  'bird_crow_fly',
  'bird_seagull',
  'bird_seagull_fly',
  'bird_small',
  'bird_small_fly',
  'mouse',
] as const;
export type AnimalSpecies = (typeof ANIMAL_SPECIES)[number];

export const ANIMAL_STATES = ['roam', 'sit', 'follow', 'fly', 'leave'] as const;
export type AnimalStateKind = (typeof ANIMAL_STATES)[number];

export const ANIMAL_LABEL: Record<AnimalSpecies, string> = {
  cat_orange: '橘貓',
  cat_tuxedo: '賓士貓',
  cat_calico: '三花貓',
  cat_black: '黑貓',
  bird_crow: '烏鴉',
  bird_raven: '渡鴉',
  bird_crow_fly: '盤旋烏鴉',
  bird_seagull: '海鷗',
  bird_seagull_fly: '飛翔海鷗',
  bird_small: '白小鳥',
  bird_small_fly: '飛翔白鳥',
  mouse: '小巷老鼠',
};

export const ANIMAL_ICON: Record<AnimalSpecies, string> = {
  cat_orange: '🐱',
  cat_tuxedo: '🐱',
  cat_calico: '🐱',
  cat_black: '🐈‍⬛',
  bird_crow: '🐦‍⬛',
  bird_raven: '🐦‍⬛',
  bird_crow_fly: '🐦‍⬛',
  bird_seagull: '🕊️',
  bird_seagull_fly: '🕊️',
  bird_small: '🕊️',
  bird_small_fly: '🕊️',
  mouse: '🐭',
};

export const isBirdSpecies = (s: AnimalSpecies): boolean => s.startsWith('bird_');
export const isFlyingOnlyBird = (s: AnimalSpecies): boolean => s === 'bird_crow_fly' || s === 'bird_seagull_fly' || s === 'bird_small_fly';
export const isCatSpecies = (s: AnimalSpecies): boolean => s.startsWith('cat_');
export const isDogSpecies = (_s: AnimalSpecies): boolean => false;
export const isMouseSpecies = (s: AnimalSpecies): boolean => s === 'mouse';

export interface BirdRoofSpot {
  x: number;
  z: number;
  y: number;
  maxBirds?: number; // 窄小停駐點（如石燈籠、鳥居）設為 1，避免多隻懸空
}

export interface CityAnimal {
  id: number;
  species: AnimalSpecies;
  x: number;
  y: number; // 地面高度偏移（屋頂高度或飛行高度）
  z: number;
  heading: number;
  state: AnimalStateKind;
  target: Point;
  targetY: number; // 鳥類降落目標高度（屋頂或空地 0）
  perchOrigin: Point | null; // 鳥類停駐屋頂／空地中心點（防止走到道路上）
  flockId?: number; // 同群鳥共用 ID（有時單飛、有時三五成群齊飛）
  takeoffDelay?: number; // 群飛錯開起飛延遲（秒）
  age: number;
  life: number;
  stateTimer: number;
  followConn: number | null; // 餵食後短暫跟隨哪個玩家（connection id，-1 代表本機）
  followLeft: number; // 剩餘跟隨秒數
}

export interface HomeVisitor {
  id: number;
  species: AnimalSpecies;
  inside: boolean; // true=進一樓客廳串門子，false=在前後院晃晃
  x: number; // 住家本地座標
  y: number;
  z: number;
  heading: number;
  state: AnimalStateKind;
  target: Point;
  age: number;
  life: number;
  stateTimer: number;
  followConn: number | null;
  followLeft: number;
  bornT: number;
}

export interface WildlifeWorld {
  nextId: number;
  animals: CityAnimal[];
  spawnTimer: number;
  visitor: HomeVisitor | null;
  visitorCooldown: number; // 下一次住家稀有串門子倒數（180~300 秒）
}

/** dir 是單位向量，maxDist 已包含場景遮擋距離。 */
export function findBirdHit(
  animals: readonly CityAnimal[],
  origin: Point & { y: number },
  dir: Point & { y: number },
  maxDist: number,
  groundAt: (point: Point) => number,
): { id: number; dist: number } | null {
  let best: { id: number; dist: number } | null = null;
  for (const a of animals) {
    if (!isBirdSpecies(a.species)) continue;
    const by = groundAt(a) + a.y + (a.state === 'fly' ? 0.05 : 0.1);
    const rx = a.x - origin.x;
    const ry = by - origin.y;
    const rz = a.z - origin.z;
    const proj = rx * dir.x + ry * dir.y + rz * dir.z;
    if (proj <= 0 || proj >= maxDist) continue;
    const d2 = rx * rx + ry * ry + rz * rz - proj * proj;
    const rad = a.state === 'fly' ? 0.68 : 0.42;
    if (d2 <= rad * rad && (!best || proj < best.dist)) {
      best = { id: a.id, dist: proj };
    }
  }
  return best;
}

export function removeBird(world: WildlifeWorld, id: number): boolean {
  const index = world.animals.findIndex((animal) => animal.id === id && isBirdSpecies(animal.species));
  if (index < 0) return false;
  world.animals.splice(index, 1);
  return true;
}

export const MAX_CITY_ANIMALS = 70;
export const MAX_CITY_MICE = 8;
export const MAX_CITY_CATS = 4;
export const FOLLOW_SECONDS = 25;
export const VISITOR_MIN_CD = 180; // 3 分鐘（稀有驚喜）
export const VISITOR_MAX_CD = 300; // 5 分鐘

const HOME_YARD_SPOTS: readonly Point[] = [
  { x: -1.6, z: 2.9 },
  { x: 0.4, z: 3.1 },
  { x: 1.9, z: 2.6 },
  { x: -2.1, z: 2.2 },
];
const HOME_INDOOR_SPOTS: readonly Point[] = [
  { x: -0.6, z: 0.6 },
  { x: 0.8, z: 0.9 },
  { x: 0.2, z: 1.5 },
  { x: -1.1, z: 1.3 },
];
const VISITOR_SPECIES: readonly AnimalSpecies[] = [
  'cat_orange',
  'cat_calico',
  'cat_tuxedo',
  'cat_black',
  'bird_crow',
  'bird_crow',
  'bird_raven',
];

const CROW_GROUP: readonly AnimalSpecies[] = ['bird_crow', 'bird_raven', 'bird_crow_fly'];
const STREET_SPECIES: readonly AnimalSpecies[] = [
  'cat_orange',
  'cat_tuxedo',
  'cat_calico',
  'cat_black',
];
const BIRD_SPECIES: readonly AnimalSpecies[] = [
  'bird_crow',
  'bird_raven',
  'bird_crow_fly',
];

export function createWildlifeWorld(rng: () => number = Math.random): WildlifeWorld {
  return {
    nextId: 1,
    animals: [],
    spawnTimer: 1.5, // 進城 1.5 秒內先在附近出現首批動物，之後每 20~42 秒不定時補新訪客
    visitor: null,
    visitorCooldown: VISITOR_MIN_CD + rng() * (VISITOR_MAX_CD - VISITOR_MIN_CD),
  };
}

function insideAnyBox(p: Point, boxes?: readonly Box[]): boolean {
  if (!boxes) return false;
  for (const b of boxes) {
    if (p.x >= b.minX && p.x <= b.maxX && p.z >= b.minZ && p.z <= b.maxZ) return true;
  }
  return false;
}

function pickRoamTarget(origin: Point, radius: number, rng: () => number, boxes?: readonly Box[]): Point {
  for (let tries = 0; tries < 10; tries++) {
    const a = rng() * Math.PI * 2;
    const r = Math.min(radius, 2.2 + rng() * radius);
    const cand = { x: origin.x + Math.cos(a) * r, z: origin.z + Math.sin(a) * r };
    if (!insideAnyBox(cand, boxes)) return cand;
  }
  const a = rng() * Math.PI * 2;
  return { x: origin.x + Math.cos(a) * Math.min(radius, 2.0), z: origin.z + Math.sin(a) * Math.min(radius, 2.0) };
}

function pickNearItem<T extends Point>(items: readonly T[], anchor: Point, maxDist: number, rng: () => number): T | null {
  if (!items.length) return null;
  const near = items.filter((p) => Math.hypot(p.x - anchor.x, p.z - anchor.z) <= maxDist);
  const pool = near.length ? near : items;
  return pool[Math.floor(rng() * pool.length)]!;
}

/** 餵食動物：開啟 25 秒短暫跟隨模式。 */
export function feedAnimal(a: Pick<CityAnimal, 'state' | 'followConn' | 'followLeft' | 'y'>, connId: number): void {
  a.followConn = connId;
  a.followLeft = FOLLOW_SECONDS;
  a.state = 'follow';
  if (a.y < 0) a.y = 0;
}

export interface FlightObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
}

export interface WildlifeCollide {
  boxes: readonly Box[];
  area: Box;
  npcs: readonly Point[];
  cars?: readonly Point[]; // 行駛中車輛位置（讓貓咪過馬路會看車避讓，不被車直接穿過）
  birdRoofs?: readonly BirdRoofSpot[];
  birdOpenSpots?: readonly Point[];
  beachSpots?: readonly Point[]; // 海邊沙灘海鷗停駐點
  beachCenter?: Point | null;
  alleySpots?: readonly Point[];
  flightObstacles?: readonly FlightObstacle[]; // 建築物／住家／神社立體量體（讓飛行的鳥自動避開牆面與繞飛，不撞牆也不穿屋）
}

function insideFlightObstacle(p: Point, y: number, obstacles: readonly FlightObstacle[] | undefined, pad = 0.45): FlightObstacle | null {
  if (!obstacles?.length) return null;
  for (const o of obstacles) {
    if (y >= o.topY) continue;
    if (p.x >= o.minX - pad && p.x <= o.maxX + pad && p.z >= o.minZ - pad && p.z <= o.maxZ + pad) return o;
  }
  return null;
}

function segmentHitsObstacle(
  p0: Point,
  p1: Point,
  yClear: number,
  obstacles: readonly FlightObstacle[] | undefined,
  pad = 0.4
): boolean {
  if (!obstacles?.length) return false;
  const dx = p1.x - p0.x;
  const dz = p1.z - p0.z;
  for (const o of obstacles) {
    if (yClear >= o.topY) continue;
    const minX = o.minX - pad;
    const maxX = o.maxX + pad;
    const minZ = o.minZ - pad;
    const maxZ = o.maxZ + pad;
    let tMin = 0.06;
    let tMax = 0.94;
    if (Math.abs(dx) < 1e-6) {
      if (p0.x < minX || p0.x > maxX) continue;
    } else {
      let tx1 = (minX - p0.x) / dx;
      let tx2 = (maxX - p0.x) / dx;
      if (tx1 > tx2) { const tmp = tx1; tx1 = tx2; tx2 = tmp; }
      tMin = Math.max(tMin, tx1);
      tMax = Math.min(tMax, tx2);
      if (tMin > tMax) continue;
    }
    if (Math.abs(dz) < 1e-6) {
      if (p0.z < minZ || p0.z > maxZ) continue;
    } else {
      let tz1 = (minZ - p0.z) / dz;
      let tz2 = (maxZ - p0.z) / dz;
      if (tz1 > tz2) { const tmp = tz1; tz1 = tz2; tz2 = tmp; }
      tMin = Math.max(tMin, tz1);
      tMax = Math.min(tMax, tz2);
      if (tMin > tMax) continue;
    }
    if (tMin <= tMax) return true;
  }
  return false;
}

function steerAroundObstacle(
  cur: Point,
  intentX: number,
  intentZ: number,
  moveDist: number,
  obs: FlightObstacle,
  pad = 0.48
): Point {
  const minX = obs.minX - pad;
  const maxX = obs.maxX + pad;
  const minZ = obs.minZ - pad;
  const maxZ = obs.maxZ + pad;
  const dLeft = Math.abs(cur.x - minX);
  const dRight = Math.abs(maxX - cur.x);
  const dNorth = Math.abs(cur.z - minZ);
  const dSouth = Math.abs(maxZ - cur.z);
  const best = Math.min(dLeft, dRight, dNorth, dSouth);
  let outX = cur.x;
  let outZ = cur.z;
  if (best === dLeft || best === dRight) {
    outX = best === dLeft ? Math.min(cur.x, minX - 0.02) : Math.max(cur.x, maxX + 0.02);
    const dirZ = Math.abs(intentZ) > 1e-4 ? Math.sign(intentZ) : (cur.z >= (minZ + maxZ) * 0.5 ? 1 : -1);
    outZ = cur.z + dirZ * moveDist;
  } else {
    outZ = best === dNorth ? Math.min(cur.z, minZ - 0.02) : Math.max(cur.z, maxZ + 0.02);
    const dirX = Math.abs(intentX) > 1e-4 ? Math.sign(intentX) : (cur.x >= (minX + maxX) * 0.5 ? 1 : -1);
    outX = cur.x + dirX * moveDist;
  }
  return { x: outX, z: outZ };
}

function pickBirdFlockSize(rng: () => number, room: number): number {
  const r = rng();
  // 有時候 1 隻單飛（35%）、有時候 2 隻結伴（25%）、有時候 3~5 隻成群（40%）
  const want = r < 0.35 ? 1 : r < 0.6 ? 2 : 3 + Math.floor(rng() * 3);
  return Math.max(1, Math.min(want, room));
}

function triggerFlockTakeoff(
  w: WildlifeWorld,
  leader: CityAnimal,
  dest: Point,
  destY: number,
  destMaxBirds: number | undefined,
  pickAltLanding: () => { x: number; z: number; y: number; maxBirds?: number } | null,
  rng: () => number
): void {
  if (!leader.flockId) return;
  const isRoof = destY > 0.2;
  let sharedLeft = isRoof ? Math.max(0, (destMaxBirds ?? 2) - 1) : 99;
  for (const mate of w.animals) {
    if (mate.id === leader.id || mate.flockId !== leader.flockId || mate.state === 'fly') continue;
    if (isRoof && sharedLeft <= 0) {
      const alt = pickAltLanding();
      if (alt) {
        mate.target = { x: alt.x, z: alt.z };
        mate.targetY = alt.y;
        mate.perchOrigin = { x: alt.x, z: alt.z };
      } else {
        mate.target = { x: dest.x + (rng() - 0.5) * 4.5, z: dest.z + (rng() - 0.5) * 4.5 };
        mate.targetY = 0;
        mate.perchOrigin = { x: mate.target.x, z: mate.target.z };
      }
    } else {
      if (isRoof) {
        sharedLeft -= 1;
        const side = (sharedLeft % 2 === 0 ? 1 : -1) * (1.05 + rng() * 0.45);
        mate.target = { x: dest.x + side, z: dest.z };
      } else {
        mate.target = { x: dest.x + (rng() - 0.5) * 2.2, z: dest.z + (rng() - 0.5) * 2.2 };
      }
      mate.targetY = destY;
      mate.perchOrigin = { x: mate.target.x, z: mate.target.z };
    }
    mate.takeoffDelay = 0.08 + rng() * 0.24;
  }
}

/** 主機每格更新：不定時在城市生成街頭貓狗、小巷老鼠與屋頂／空地／高空鳥類，以及住家稀有串門子。 */
export function stepWildlife(
  w: WildlifeWorld,
  dt: number,
  anchors: { id: number; x: number; z: number; pig?: boolean }[],
  homeCenter: Point | null,
  poolDoorOpen: boolean,
  rng: () => number = Math.random,
  shrineCenter: Point | null = null,
  collide?: WildlifeCollide
): { visitorArrived?: HomeVisitor; visitorLeft?: AnimalSpecies } {
  const step = Math.max(0, Math.min(0.1, dt));
  const result: { visitorArrived?: HomeVisitor; visitorLeft?: AnimalSpecies } = {};

  const moveGround = (a: { x: number; z: number }, dx: number, dz: number, selfId: number, minAnimalDist = 0.45): boolean => {
    const intended = Math.hypot(dx, dz);
    if (intended < 1e-6) return false;
    // 過馬路前先看車：若前方有行駛中的車靠近，貓咪先停步或往側邊閃避，不被車子直接穿過
    if (collide?.cars?.length) {
      const lookX = a.x + (dx / intended) * 1.1;
      const lookZ = a.z + (dz / intended) * 1.1;
      for (const car of collide.cars) {
        const curDist = Math.hypot(a.x - car.x, a.z - car.z);
        const nextDist = Math.hypot(lookX - car.x, lookZ - car.z);
        if (curDist < 1.85) {
          // 車子非常近時立刻往反方向側閃讓開
          const ax = a.x - car.x;
          const az = a.z - car.z;
          const ad = Math.hypot(ax, az) || 1;
          const evade = moveWithin(
            { x: a.x, z: a.z },
            (ax / ad) * intended * 1.4,
            (az / ad) * intended * 1.4,
            collide.boxes,
            collide.area
          );
          a.x = evade.x;
          a.z = evade.z;
          return false;
        }
        if (nextDist < 2.65 && nextDist < curDist) {
          // 前方有來車經過，先在路邊停下來等車過去再過馬路
          return false;
        }
      }
    }
    let next: Point = collide
      ? moveWithin({ x: a.x, z: a.z }, dx, dz, collide.boxes, collide.area)
      : { x: a.x + dx, z: a.z + dz };
    if (collide && collide.npcs.length) {
      next = separateFromPoints({ x: a.x, z: a.z }, next, collide.npcs, 0.56);
    }
    const otherAnimals = w.animals.filter((o) => o.id !== selfId && o.state !== 'fly' && o.y < 0.4);
    if (otherAnimals.length) {
      next = separateFromPoints({ x: a.x, z: a.z }, next, otherAnimals, minAnimalDist);
    }
    const moved = Math.hypot(next.x - a.x, next.z - a.z);
    a.x = next.x;
    a.z = next.z;
    return moved < intended * 0.45;
  };

  const perchLoad = (spot: BirdRoofSpot): number => {
    let count = 0;
    for (const a of w.animals) {
      if (!isBirdSpecies(a.species) || isFlyingOnlyBird(a.species)) continue;
      const px = a.state === 'fly' ? a.target.x : a.x;
      const pz = a.state === 'fly' ? a.target.z : a.z;
      const py = a.state === 'fly' ? a.targetY : a.y;
      if (Math.hypot(px - spot.x, pz - spot.z) < 1.15 && Math.abs(py - spot.y) < 0.45) count += 1;
    }
    return count;
  };

  const pickBirdLanding = (anchor: Point, preferGround = false, fromY = 0): { x: number; z: number; y: number; maxBirds?: number } | null => {
    const obs = collide?.flightObstacles;
    const allRoofs = (collide?.birdRoofs ?? []).filter((rf) => perchLoad(rf) < (rf.maxBirds ?? 2));
    const allOpens = collide?.birdOpenSpots ?? [];
    // 優先挑「直線飛行不會撞上建築物牆面」且離起飛點夠遠的開闊落點
    const clearRoofs = allRoofs.filter(
      (rf) => Math.hypot(rf.x - anchor.x, rf.z - anchor.z) > 1.6 && !segmentHitsObstacle(anchor, rf, Math.max(fromY, rf.y) + 0.15, obs, 0.42)
    );
    const clearOpens = allOpens.filter(
      (op) => Math.hypot(op.x - anchor.x, op.z - anchor.z) > 1.8 && !segmentHitsObstacle(anchor, op, Math.max(fromY, 0) + 0.15, obs, 0.42)
    );
    const roofs = clearRoofs.length ? clearRoofs : allRoofs;
    const opens = clearOpens.length ? clearOpens : allOpens;
    const roofChance = preferGround ? 0.42 : 0.62;
    const preferRoof = roofs.length > 0 && (opens.length === 0 || rng() < roofChance);
    if (preferRoof) {
      const rf = pickNearItem(roofs, anchor, preferGround ? 22 : 34, rng);
      if (rf) return { x: rf.x, z: rf.z, y: rf.y, maxBirds: rf.maxBirds };
    }
    if (opens.length > 0) {
      const op = pickNearItem(opens, anchor, preferGround ? 20 : 30, rng);
      if (op) return { x: op.x, z: op.z, y: 0 };
    }
    if (roofs.length > 0) {
      const rf = pickNearItem(roofs, anchor, 50, rng);
      if (rf) return { x: rf.x, z: rf.z, y: rf.y, maxBirds: rf.maxBirds };
    }
    return null;
  };

  // 1) 城市不定時生成動物（全城任何地區走到哪裡都保底有 16 隻以上黑鳥與小巷老鼠；已達上限時主動回收遠方動物補生到玩家周圍）
  w.spawnTimer -= step;
  if (w.spawnTimer <= 0 && anchors.length > 0) {
    const anchor = anchors[Math.floor(rng() * anchors.length)]!;
    const nearHome = !!homeCenter && Math.hypot(anchor.x - homeCenter.x, anchor.z - homeCenter.z) < 28;
    const nearShrine = !!shrineCenter && Math.hypot(anchor.x - shrineCenter.x, anchor.z - shrineCenter.z) < 36;
    const beachCenter = collide?.beachCenter ?? null;
    const nearBeach = !!beachCenter && Math.hypot(anchor.x - beachCenter.x, anchor.z - beachCenter.z) < 46;
    const localBirdsNow = w.animals.filter(
      (a) => isBirdSpecies(a.species) && Math.hypot(a.x - anchor.x, a.z - anchor.z) < 28
    ).length;
    const localMiceNow = w.animals.filter(
      (a) => isMouseSpecies(a.species) && Math.hypot(a.x - anchor.x, a.z - anchor.z) < 24
    ).length;
    const needLocalBirds = localBirdsNow < 16;
    const needLocalMice = !nearHome && !nearShrine && !nearBeach && localMiceNow < 2;
    const homeGroundBirds = nearHome && homeCenter
      ? w.animals.filter(
          (a) => isBirdSpecies(a.species) && !isFlyingOnlyBird(a.species) && a.y < 0.35 && Math.hypot(a.x - homeCenter.x, a.z - homeCenter.z) < 12
        ).length
      : 99;
    const needHomeGroundBirds = nearHome && homeGroundBirds < 3;
    const beachSeagullsNow = nearBeach && beachCenter
      ? w.animals.filter(
          (a) => a.species === 'bird_seagull' && a.y < 0.45 && Math.hypot(a.x - beachCenter.x, a.z - beachCenter.z) < 38
        ).length
      : 99;
    const needBeachSeagulls = nearBeach && beachSeagullsNow < 8;

    // 走到新街區（市區／神社／海邊等）或住家地上鳥群被趕光時，回收遠方（> 22 單位）沒在跟隨的動物補生當地鳥群與老鼠
    if (w.animals.length >= MAX_CITY_ANIMALS - 2 && (needLocalBirds || needLocalMice || needHomeGroundBirds || needBeachSeagulls)) {
      for (let rec = 0; rec < 3; rec++) {
        let farIdx = -1;
        let farDist = 22;
        for (let i = 0; i < w.animals.length; i++) {
          const cand = w.animals[i]!;
          if (cand.followLeft > 0) continue;
          const d = Math.min(...anchors.map((p) => Math.hypot(cand.x - p.x, cand.z - p.z)));
          if (d > farDist) {
            farDist = d;
            farIdx = i;
          }
        }
        if (farIdx >= 0) w.animals.splice(farIdx, 1);
        else break;
      }
    }

    if (w.animals.length < MAX_CITY_ANIMALS) {
      const initialWave = w.animals.length < 30 || needLocalBirds || needLocalMice || needBeachSeagulls;
      w.spawnTimer = initialWave ? 0.45 : needHomeGroundBirds ? 6.5 + rng() * 5.5 : 4.5 + rng() * 5.5;
      const currentMice = w.animals.filter((a) => isMouseSpecies(a.species)).length;
      const currentCats = w.animals.filter((a) => isCatSpecies(a.species)).length;

      let species: AnimalSpecies;
      const roll = rng();
      if (needBeachSeagulls) {
        // 海邊保底 8 隻以上站立海鷗＋成群飛翔海鷗
        species = rng() < 0.78 ? 'bird_seagull' : 'bird_seagull_fly';
      } else if (needHomeGroundBirds && !needLocalMice && roll < 0.72) {
        // 住家地上定期補 2~3 隻鳥讓玩家走近驚嚇趕跑（海鷗：烏鴉 ≈ 1.2 : 1）
        species = rng() < 0.55 ? 'bird_seagull' : (rng() < 0.55 ? 'bird_crow' : 'bird_raven');
      } else if ((needLocalMice && roll < 0.35) || (currentMice < MAX_CITY_MICE && !nearHome && !nearShrine && !nearBeach && roll < 0.16)) {
        species = 'mouse';
      } else if (needLocalBirds || (nearShrine && roll < 0.88) || (nearHome && roll < 0.78) || nearBeach) {
        // 全城天空高空盤旋群（60% 白色海鷗／白色小鳥成群飛翔、40% 黑烏鴉）與建築停駐群（含比烏鴉小的白小鳥）
        if (rng() < 0.50) {
          const rSky = rng();
          species = nearBeach
            ? (rSky < 0.72 ? 'bird_seagull_fly' : 'bird_small_fly')
            : (rSky < 0.36 ? 'bird_seagull_fly' : rSky < 0.62 ? 'bird_small_fly' : 'bird_crow_fly');
        } else {
          const rLand = rng();
          species = nearBeach
            ? 'bird_seagull'
            : (rLand < 0.30 ? 'bird_seagull' : rLand < 0.56 ? 'bird_small' : (rng() < 0.55 ? 'bird_crow' : 'bird_raven'));
        }
      } else if (currentCats < MAX_CITY_CATS && roll < 0.22) {
        species = STREET_SPECIES[Math.floor(rng() * STREET_SPECIES.length)]!;
      } else {
        if (rng() < 0.50) {
          const rSky = rng();
          species = rSky < 0.36 ? 'bird_seagull_fly' : rSky < 0.62 ? 'bird_small_fly' : 'bird_crow_fly';
        } else {
          const rLand = rng();
          species = rLand < 0.30 ? 'bird_seagull' : rLand < 0.56 ? 'bird_small' : (rng() < 0.55 ? 'bird_crow' : 'bird_raven');
        }
      }

    if (isFlyingOnlyBird(species)) {
      // 高空盤旋黑鳥群：在玩家目前所在街區／神社／住家上方天空盤旋（高度 5.5~9.2，抬頭就能看到整群！）
      const center = (nearShrine && shrineCenter) ? shrineCenter : (nearHome && homeCenter) ? homeCenter : anchor;
      const ang = rng() * Math.PI * 2;
      const rad = 4.5 + rng() * 9.5;
      const flyY = 5.5 + rng() * 3.6;
      const flockId = w.nextId;
      const count = Math.max(2, pickBirdFlockSize(rng, MAX_CITY_ANIMALS - w.animals.length));
      for (let i = 0; i < count; i++) {
        const aOff = ang + (i === 0 ? 0 : (rng() - 0.5) * 0.35);
        const rOff = rad + (i === 0 ? 0 : (rng() - 0.5) * 2.2);
        const sx = center.x + Math.cos(aOff) * rOff;
        const sz = center.z + Math.sin(aOff) * rOff;
        w.animals.push({
          id: w.nextId++,
          species,
          x: sx,
          y: flyY + (i === 0 ? 0 : (rng() - 0.5) * 0.7),
          z: sz,
          heading: aOff + Math.PI / 2,
          state: 'fly',
          target: { x: center.x + Math.cos(aOff + 1.2) * rOff, z: center.z + Math.sin(aOff + 1.2) * rOff },
          targetY: flyY + (i === 0 ? 0 : (rng() - 0.5) * 0.6),
          perchOrigin: { x: center.x, z: center.z },
          flockId: count > 1 ? flockId : undefined,
          age: 0,
          life: 165 + rng() * 95,
          stateTimer: 8 + rng() * 6,
          followConn: null,
          followLeft: 0,
        });
      }
    } else if (isBirdSpecies(species)) {
      // 停駐鳥類：住家地上少於 3 隻時優先挑住家周圍空地草坪（且離玩家 3.5m 外，不會憑空冒在腳邊），其餘照屋頂／鳥居／空地分配
      const focusSpot = (nearShrine && shrineCenter) ? shrineCenter : (nearHome && homeCenter) ? homeCenter : anchor;
      let spot: { x: number; z: number; y: number; maxBirds?: number } | null = null;
      if (species === 'bird_seagull' && nearBeach && collide?.beachSpots?.length) {
        const pick = collide.beachSpots[Math.floor(rng() * collide.beachSpots.length)]!;
        spot = { x: pick.x, z: pick.z, y: 0, maxBirds: 3 };
      } else if (needHomeGroundBirds && homeCenter && collide?.birdOpenSpots?.length && rng() >= 0.32) {
        const homeOpens = collide.birdOpenSpots.filter(
          (op) =>
            Math.hypot(op.x - homeCenter.x, op.z - homeCenter.z) <= 7.5 &&
            anchors.every((p) => Math.hypot(op.x - p.x, op.z - p.z) >= 3.5)
        );
        const pick = homeOpens.length ? homeOpens[Math.floor(rng() * homeOpens.length)]! : null;
        if (pick) spot = { x: pick.x, z: pick.z, y: 0, maxBirds: 3 };
      }
      if (!spot) spot = pickBirdLanding(focusSpot, nearHome || nearShrine);
      const flockId = w.nextId;
      const isRoof = !!spot && spot.y > 0.2;
      const spotCap = spot?.maxBirds ?? (isRoof ? 2 : 4);
      const alreadyHere = spot
        ? w.animals.filter((a) => isBirdSpecies(a.species) && Math.hypot(a.x - spot.x, a.z - spot.z) < 2.2 && Math.abs(a.y - spot.y) < 0.5).length
        : 0;
      const maxHere = Math.max(0, spotCap - alreadyHere);
      const count = Math.min(maxHere, pickBirdFlockSize(rng, MAX_CITY_ANIMALS - w.animals.length));
      for (let i = 0; i < count; i++) {
        const singlePin = spotCap === 1;
        const spreadX = singlePin || i === 0 ? 0 : (i % 2 === 1 ? 1 : -1) * (isRoof ? 1.05 : 1.25) * Math.ceil(i / 2);
        const spreadZ = singlePin || i === 0 || isRoof ? 0 : (rng() - 0.5) * 1.15;
        const ox = (spot ? spot.x : anchor.x + (rng() - 0.5) * 8) + spreadX;
        const oz = (spot ? spot.z : anchor.z + (rng() - 0.5) * 8) + spreadZ;
        const py = spot ? spot.y : 3.4 + rng() * 1.4;
        w.animals.push({
          id: w.nextId++,
          species,
          x: ox,
          y: py,
          z: oz,
          heading: rng() * Math.PI * 2,
          state: spot ? (isRoof ? 'sit' : 'roam') : 'fly',
          target: { x: ox, z: oz },
          targetY: py,
          perchOrigin: spot ? { x: ox, z: oz } : null,
          flockId: count > 1 ? flockId : undefined,
          age: 0,
          life: 160 + rng() * 90,
          stateTimer: 5 + rng() * 7,
          followConn: null,
          followLeft: 0,
        });
      }
    } else if (isMouseSpecies(species)) {
      // 老鼠：優先在小巷子裡出現，其次在建築牆邊
      const alley = collide?.alleySpots?.length ? pickNearItem(collide.alleySpots, anchor, 24, rng) : null;
      let sx = alley ? alley.x : anchor.x;
      let sz = alley ? alley.z : anchor.z;
      if (!alley) {
        for (let tries = 0; tries < 10; tries++) {
          const ang = rng() * Math.PI * 2;
          const dist = 4 + rng() * 7;
          const cand = { x: anchor.x + Math.cos(ang) * dist, z: anchor.z + Math.sin(ang) * dist };
          if (!insideAnyBox(cand, collide?.boxes)) {
            sx = cand.x;
            sz = cand.z;
            break;
          }
        }
      }
      w.animals.push({
        id: w.nextId++,
        species,
        x: sx,
        y: 0,
        z: sz,
        heading: rng() * Math.PI * 2,
        state: 'roam',
        target: pickRoamTarget({ x: sx, z: sz }, 4.5, rng, collide?.boxes),
        targetY: 0,
        perchOrigin: alley ? { x: alley.x, z: alley.z } : null,
        age: 0,
        life: 95 + rng() * 75,
        stateTimer: 2 + rng() * 3,
        followConn: null,
        followLeft: 0,
      });
    } else {
      // 貓、狗：野狗有 58% 機率 2~4 隻成群結伴漫遊（混搭不同狗種），貓偶爾 2 隻結伴
      let sx = anchor.x;
      let sz = anchor.z;
      for (let tries = 0; tries < 10; tries++) {
        const ang = rng() * Math.PI * 2;
        const dist = initialWave ? 4.5 + rng() * 5.5 : 7 + rng() * 9;
        const cand = { x: anchor.x + Math.cos(ang) * dist, z: anchor.z + Math.sin(ang) * dist };
        if (!insideAnyBox(cand, collide?.boxes)) {
          sx = cand.x;
          sz = cand.z;
          break;
        }
      }
      const count = 1;
      const packId = undefined;
      const sharedTarget = pickRoamTarget({ x: sx, z: sz }, 8, rng, collide?.boxes);
      for (let i = 0; i < count; i++) {
        const sp = i === 0
          ? species
          : STREET_SPECIES[Math.floor(rng() * STREET_SPECIES.length)]!;
        const ox = sx + (i === 0 ? 0 : (rng() - 0.5) * 1.6);
        const oz = sz + (i === 0 ? 0 : (rng() - 0.5) * 1.6);
        w.animals.push({
          id: w.nextId++,
          species: sp,
          x: ox,
          y: 0,
          z: oz,
          heading: rng() * Math.PI * 2,
          state: 'roam',
          target: { x: sharedTarget.x + (i === 0 ? 0 : (rng() - 0.5) * 1.4), z: sharedTarget.z + (i === 0 ? 0 : (rng() - 0.5) * 1.4) },
          targetY: 0,
          perchOrigin: null,
          flockId: packId,
          age: 0,
          life: 130 + rng() * 90,
          stateTimer: 4 + rng() * 6,
          followConn: null,
          followLeft: 0,
        });
      }
    }
    }
  }

  // 2) 更新每隻城市動物
  for (let i = w.animals.length - 1; i >= 0; i--) {
    const a = w.animals[i]!;
    a.age += step;
    if (a.age >= a.life && a.followLeft <= 0) {
      w.animals.splice(i, 1);
      continue;
    }

    const bird = isBirdSpecies(a.species);
    const skyCrow = isFlyingOnlyBird(a.species);

    // 高空盤旋烏鴉：自然從容地在天空畫大圈，遇到高樓會自動拉高飛越不穿樓
    if (skyCrow) {
      const c = a.perchOrigin ?? anchors[0] ?? { x: a.x, z: a.z };
      const ang = Math.atan2(a.z - c.z, a.x - c.x) + step * 0.095;
      const rad = Math.max(5.5, Math.min(13, Math.hypot(a.x - c.x, a.z - c.z) || 8));
      const nx = c.x + Math.cos(ang) * rad;
      const nz = c.z + Math.sin(ang) * rad;
      a.heading = Math.atan2(nx - a.x, nz - a.z);
      a.x = nx;
      a.z = nz;
      const tallHit = insideFlightObstacle({ x: nx, z: nz }, a.y, collide?.flightObstacles, 0.6);
      if (tallHit && a.targetY < tallHit.topY + 1.2) {
        a.targetY = tallHit.topY + 1.2;
      }
      const wantSkyY = a.targetY + Math.sin(a.age * 0.7 + a.id) * 0.3;
      a.y += Math.max(-0.9 * step, Math.min(1.4 * step, wantSkyY - a.y));
      a.state = 'fly';
      continue;
    }

    // 餵食後的短暫跟隨
    if (a.followLeft > 0 && a.followConn !== null) {
      a.followLeft = Math.max(0, a.followLeft - step);
      const leader = anchors.find((p) => p.id === a.followConn);
      if (!leader || a.followLeft <= 0) {
        a.followConn = null;
        a.followLeft = 0;
        if (bird) {
          const landing = pickBirdLanding(anchors[0] ?? { x: a.x, z: a.z });
          a.state = 'fly';
          a.stateTimer = 4 + rng() * 3;
          a.target = landing ? { x: landing.x, z: landing.z } : { x: a.x + 5, z: a.z + 5 };
          a.targetY = landing ? landing.y : 3.2;
          a.perchOrigin = landing ? { x: landing.x, z: landing.z } : null;
        } else {
          a.state = 'roam';
          a.target = pickRoamTarget({ x: a.x, z: a.z }, 7, rng, collide?.boxes);
        }
      } else {
        a.state = 'follow';
        const dx = leader.x - a.x;
        const dz = leader.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.15) {
          const spd = Math.min(2.6, d * 1.9);
          moveGround(a, (dx / d) * spd * step, (dz / d) * spd * step, a.id);
          a.heading = Math.atan2(dx, dz);
        }
        if (bird && a.y > 0.35) a.y = Math.max(0.35, a.y - step * 1.6);
        continue;
      }
    }

    // 同群鳥錯開 0.08~0.32 秒接連展翅起飛
    if (bird && a.takeoffDelay !== undefined && a.state !== 'fly') {
      a.takeoffDelay -= step;
      if (a.takeoffDelay <= 0) {
        a.takeoffDelay = undefined;
        a.state = 'fly';
        a.stateTimer = 4.5 + rng() * 2.8;
      }
    }

    // 停駐鳥類受驚起飛（人類走近會把鳥群趕跑；變成豬的玩家靠近不會嚇跑鳥，鳥照自己的節奏自然飛走）
    if (bird && a.state !== 'fly') {
      const startled = anchors.some((p) => !p.pig && Math.hypot(p.x - a.x, p.z - a.z) < 2.6 && a.y < 1.2);
      if (startled) {
        const landing = pickBirdLanding({ x: a.x, z: a.z }, false, a.y);
        a.state = 'fly';
        a.stateTimer = 4.0 + rng() * 2.5;
        if (landing) {
          a.target = { x: landing.x, z: landing.z };
          a.targetY = landing.y;
          a.perchOrigin = { x: landing.x, z: landing.z };
        } else {
          a.target = pickRoamTarget({ x: a.x, z: a.z }, 10, rng, collide?.boxes);
          a.targetY = 3.6;
        }
        triggerFlockTakeoff(w, a, a.target, a.targetY, landing?.maxBirds, () => pickBirdLanding({ x: a.x, z: a.z }, true, a.y), rng);
      }
    }

    a.stateTimer -= step;
    if (bird && a.state === 'fly') {
      const dx = a.target.x - a.x;
      const dz = a.target.z - a.z;
      const d = Math.hypot(dx, dz);
      // 最佳化鳥類起飛與滑翔節奏：自然拉升（0.68 單位/秒）＋優雅滑翔（0.58），遇到牆面只快速拉高飛越或改選開闊目標，絕不在牆角抖動卡住
      const obs = collide?.flightObstacles;
      const lookDist = Math.min(d, 1.15);
      const aheadHit = d > 0.35 ? insideFlightObstacle({ x: a.x + (dx / d) * lookDist, z: a.z + (dz / d) * lookDist }, a.y, obs, 0.25) : null;
      const cruiseY = Math.max(a.targetY + 1.8, aheadHit ? aheadHit.topY + 0.6 : 3.8);
      const climbing = d > 1.6 && a.y < cruiseY - 0.5;
      const wantY = d > 1.6 || aheadHit ? cruiseY : a.targetY;
      const dy = wantY - a.y;
      const maxVertStep = (aheadHit ? 1.45 : 0.72) * step;
      a.y += Math.max(-maxVertStep, Math.min(maxVertStep, dy));
      const arriveDist = a.targetY > 0.2 ? 0.08 : 0.3;
      if (d > arriveDist) {
        const spd = climbing ? 0.36 : 0.58;
        const move = Math.min(d, spd * step);
        const stepX = (dx / d) * move;
        const stepZ = (dz / d) * move;
        let nx = a.x + stepX;
        let nz = a.z + stepZ;
        const hit = insideFlightObstacle({ x: nx, z: nz }, a.y, obs, 0.28);
        if (hit && a.y < hit.topY) {
          const steered = steerAroundObstacle({ x: a.x, z: a.z }, stepX, stepZ, move, hit, 0.32);
          nx = steered.x;
          nz = steered.z;
          // 若牆面太高擋路且飛行超時，直接換一個開闊目標飛走，絕不在牆邊打轉
          if (a.stateTimer <= 0 && hit.topY > a.y + 0.9) {
            const alt = pickBirdLanding({ x: a.x, z: a.z }, true, a.y);
            if (alt) {
              a.target = { x: alt.x, z: alt.z };
              a.targetY = alt.y;
              a.perchOrigin = { x: alt.x, z: alt.z };
              a.stateTimer = 4.5;
            }
          }
        }
        const mvx = nx - a.x;
        const mvz = nz - a.z;
        if (Math.hypot(mvx, mvz) > 1e-4) a.heading = Math.atan2(mvx, mvz);
        a.x = nx;
        a.z = nz;
      }
      if (d <= arriveDist && Math.abs(a.y - a.targetY) < 0.14) {
        if (a.targetY > 0.2) {
          a.x = a.target.x;
          a.z = a.target.z;
        }
        a.y = a.targetY;
        a.state = a.targetY > 0.2 ? 'sit' : 'roam';
        a.stateTimer = 6 + rng() * 8;
        a.target = { x: a.x + (rng() - 0.5) * 0.4, z: a.z + (rng() - 0.5) * 0.4 };
      }
    } else if (bird) {
      // 屋頂或空地上的鳥類：只在停駐點附近小跳／轉頭，時間到就成群或單隻展翅起飛換點
      if (a.stateTimer <= 0) {
        if (rng() < 0.38) {
          const landing = pickBirdLanding({ x: a.x, z: a.z }, false, a.y);
          if (landing) {
            a.state = 'fly';
            a.stateTimer = 4.5 + rng() * 3;
            a.target = { x: landing.x, z: landing.z };
            a.targetY = landing.y;
            a.perchOrigin = { x: landing.x, z: landing.z };
            triggerFlockTakeoff(w, a, a.target, a.targetY, landing.maxBirds, () => pickBirdLanding({ x: a.x, z: a.z }, true, a.y), rng);
            continue;
          }
        }
        // 屋頂鳥安穩停駐（不來回微跳避免抖動）；地上空地鳥才會小範圍覓食走動
        if (a.targetY > 0.2) {
          a.state = 'sit';
          a.stateTimer = 5 + rng() * 7;
        } else {
          const origin = a.perchOrigin ?? { x: a.x, z: a.z };
          const ang = rng() * Math.PI * 2;
          const r = 0.35 + rng() * 1.25;
          a.target = { x: origin.x + Math.cos(ang) * r, z: origin.z + Math.sin(ang) * r };
          a.state = rng() < 0.55 ? 'sit' : 'roam';
          a.stateTimer = 3.5 + rng() * 5.5;
        }
      } else if (a.state === 'roam') {
        const dx = a.target.x - a.x;
        const dz = a.target.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.08) {
          const spd = 0.48;
          a.x += (dx / d) * spd * step;
          a.z += (dz / d) * spd * step;
          a.heading = Math.atan2(dx, dz);
        } else {
          a.state = 'sit';
        }
      }
    } else if (a.state === 'sit') {
      if (a.stateTimer <= 0) {
        a.state = 'roam';
        a.stateTimer = isMouseSpecies(a.species) ? 2.5 + rng() * 3.5 : 5 + rng() * 6;
        const origin = isMouseSpecies(a.species) && a.perchOrigin ? a.perchOrigin : { x: a.x, z: a.z };
        a.target = pickRoamTarget(origin, isMouseSpecies(a.species) ? 4.2 : 7, rng, collide?.boxes);
      }
    } else {
      const dx = a.target.x - a.x;
      const dz = a.target.z - a.z;
      const d = Math.hypot(dx, dz);
      const spd = isMouseSpecies(a.species) ? 1.35 : isDogSpecies(a.species) ? 1.15 : 0.72;
      if (d > 0.3) {
        const blocked = moveGround(
          a,
          (dx / d) * spd * step,
          (dz / d) * spd * step,
          a.id,
          isMouseSpecies(a.species) ? 0.28 : 0.45
        );
        if (blocked) {
          a.target = pickRoamTarget({ x: a.x, z: a.z }, isMouseSpecies(a.species) ? 4 : 7, rng, collide?.boxes);
          a.heading = Math.atan2(a.target.x - a.x, a.target.z - a.z);
        } else {
          a.heading = Math.atan2(dx, dz);
        }
      } else {
        a.state = rng() < (isMouseSpecies(a.species) ? 0.3 : 0.45) ? 'sit' : 'roam';
        a.stateTimer = isMouseSpecies(a.species) ? 1.2 + rng() * 2.2 : 3 + rng() * 5;
        const origin = isMouseSpecies(a.species) && a.perchOrigin ? a.perchOrigin : { x: a.x, z: a.z };
        const nextT = pickRoamTarget(origin, isMouseSpecies(a.species) ? 4.2 : 7, rng, collide?.boxes);
        a.target = nextT;
        // 成群野狗／結伴貓咪：領頭換方向時，同伴也會跟著往同方向移動保持成群
        if (a.flockId && !isMouseSpecies(a.species)) {
          for (const mate of w.animals) {
            if (mate.id !== a.id && mate.flockId === a.flockId && mate.followLeft <= 0) {
              mate.target = { x: nextT.x + (rng() - 0.5) * 1.5, z: nextT.z + (rng() - 0.5) * 1.5 };
              if (a.state === 'roam' && mate.state === 'sit') mate.state = 'roam';
            }
          }
        }
      }
    }
  }

  // 3) 住家稀有串門子訪客（每 3~5 分鐘隨機來一隻，待 75~115 秒後離開）
  if (homeCenter) {
    if (!w.visitor) {
      w.visitorCooldown -= step;
      if (w.visitorCooldown <= 0) {
        const species = VISITOR_SPECIES[Math.floor(rng() * VISITOR_SPECIES.length)]!;
        const inside = !isBirdSpecies(species) && (poolDoorOpen ? rng() < 0.72 : rng() < 0.32);
        const spots = inside ? HOME_INDOOR_SPOTS : HOME_YARD_SPOTS;
        const start = spots[Math.floor(rng() * spots.length)]!;
        const target = spots[Math.floor(rng() * spots.length)]!;
        w.visitor = {
          id: w.nextId++,
          species,
          inside,
          x: start.x,
          y: isBirdSpecies(species) ? 1.4 : 0,
          z: start.z,
          heading: rng() * Math.PI * 2,
          state: isBirdSpecies(species) ? 'fly' : 'roam',
          target: { ...target },
          age: 0,
          life: 75 + rng() * 40,
          stateTimer: 4 + rng() * 4,
          followConn: null,
          followLeft: 0,
          bornT: Date.now(),
        };
        result.visitorArrived = w.visitor;
      }
    } else {
      const v = w.visitor;
      v.age += step;
      if (v.age >= v.life && v.followLeft <= 0) {
        result.visitorLeft = v.species;
        w.visitor = null;
        w.visitorCooldown = VISITOR_MIN_CD + rng() * (VISITOR_MAX_CD - VISITOR_MIN_CD);
      } else {
        if (v.followLeft > 0 && v.followConn !== null) {
          v.followLeft = Math.max(0, v.followLeft - step);
          const leader = anchors.find((p) => p.id === v.followConn);
          if (!leader || v.followLeft <= 0) {
            v.followConn = null;
            v.followLeft = 0;
            v.state = 'roam';
          } else {
            const lx = Math.max(-2.4, Math.min(2.2, leader.x - homeCenter.x));
            const lz = Math.max(-0.2, Math.min(3.4, leader.z - homeCenter.z));
            const dx = lx - v.x;
            const dz = lz - v.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.7) {
              const spd = Math.min(1.6, d * 2.0);
              v.x += (dx / d) * spd * step;
              v.z += (dz / d) * spd * step;
              v.heading = Math.atan2(dx, dz);
            }
            v.y = Math.max(0, v.y - step * 1.4);
          }
        } else {
          v.stateTimer -= step;
          if (v.y > 0) v.y = Math.max(0, v.y - step * 0.9);
          const dx = v.target.x - v.x;
          const dz = v.target.z - v.z;
          const d = Math.hypot(dx, dz);
          if (v.state === 'sit') {
            if (v.stateTimer <= 0) {
              v.state = 'roam';
              v.stateTimer = 4 + rng() * 5;
              const spots = v.inside ? HOME_INDOOR_SPOTS : HOME_YARD_SPOTS;
              v.target = { ...spots[Math.floor(rng() * spots.length)]! };
            }
          } else if (d > 0.22) {
            const spd = 0.65;
            v.x += (dx / d) * spd * step;
            v.z += (dz / d) * spd * step;
            v.heading = Math.atan2(dx, dz);
          } else {
            v.state = 'sit';
            v.stateTimer = 4 + rng() * 6;
          }
        }
      }
    }
  }

  return result;
}

// ---------------------------------------------------------------- 多人同步編碼（精簡陣列）

export type AnimalWireItem = [number, number, number, number, number, number, number];
export type VisitorWire = [number, number, 0 | 1, number, number, number, number, number];
export interface WildlifeWire {
  a: AnimalWireItem[];
  v?: VisitorWire | null;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function packWildlife(w: WildlifeWorld): WildlifeWire {
  const a: AnimalWireItem[] = w.animals.map((x) => [
    x.id,
    ANIMAL_SPECIES.indexOf(x.species),
    r2(x.x),
    r2(x.z),
    r2(x.heading),
    ANIMAL_STATES.indexOf(x.state),
    r2(x.y),
  ]);
  const v: VisitorWire | null = w.visitor
    ? [
        w.visitor.id,
        ANIMAL_SPECIES.indexOf(w.visitor.species),
        w.visitor.inside ? 1 : 0,
        r2(w.visitor.x),
        r2(w.visitor.z),
        r2(w.visitor.heading),
        ANIMAL_STATES.indexOf(w.visitor.state),
        r2(w.visitor.y),
      ]
    : null;
  return v ? { a, v } : { a };
}

export interface ParsedAnimal {
  id: number;
  species: AnimalSpecies;
  x: number;
  z: number;
  heading: number;
  state: AnimalStateKind;
  y: number;
}

export interface ParsedVisitor extends ParsedAnimal {
  inside: boolean;
}

export interface ParsedWildlife {
  animals: ParsedAnimal[];
  visitor: ParsedVisitor | null;
}

export function parseWildlife(raw: unknown): ParsedWildlife | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as { a?: unknown; v?: unknown };
  if (!Array.isArray(obj.a) || obj.a.length > MAX_CITY_ANIMALS + 4) return null;
  const animals: ParsedAnimal[] = [];
  for (const item of obj.a) {
    if (!Array.isArray(item) || item.length !== 7) continue;
    const [id, spIdx, x, z, h, stIdx, y] = item as unknown[];
    if (
      typeof id !== 'number' ||
      typeof spIdx !== 'number' ||
      spIdx < 0 ||
      spIdx >= ANIMAL_SPECIES.length ||
      typeof x !== 'number' ||
      typeof z !== 'number' ||
      typeof h !== 'number' ||
      typeof stIdx !== 'number' ||
      stIdx < 0 ||
      stIdx >= ANIMAL_STATES.length ||
      typeof y !== 'number'
    ) continue;
    if (![id, x, z, h, y].every(Number.isFinite)) continue;
    animals.push({
      id,
      species: ANIMAL_SPECIES[spIdx]!,
      x,
      z,
      heading: h,
      state: ANIMAL_STATES[stIdx]!,
      y: Math.max(0, Math.min(20, y)),
    });
  }
  let visitor: ParsedVisitor | null = null;
  if (Array.isArray(obj.v) && obj.v.length === 8) {
    const [id, spIdx, inside, x, z, h, stIdx, y] = obj.v as unknown[];
    if (
      typeof id === 'number' &&
      typeof spIdx === 'number' &&
      spIdx >= 0 &&
      spIdx < ANIMAL_SPECIES.length &&
      (inside === 0 || inside === 1) &&
      typeof x === 'number' &&
      typeof z === 'number' &&
      typeof h === 'number' &&
      typeof stIdx === 'number' &&
      stIdx >= 0 &&
      stIdx < ANIMAL_STATES.length &&
      typeof y === 'number' &&
      [id, x, z, h, y].every(Number.isFinite)
    ) {
      visitor = {
        id,
        species: ANIMAL_SPECIES[spIdx]!,
        inside: inside === 1,
        x,
        z,
        heading: h,
        state: ANIMAL_STATES[stIdx]!,
        y: Math.max(0, Math.min(10, y)),
      };
    }
  }
  return { animals, visitor };
}
