import { HOME_D, HOME_EAST, HOME_STORY, HOME_W, type Home } from './costco';
import type { Box, Point } from './walk';

/** S199／S202／S203：住家寵物豬的行為狀態機（純邏輯，與 3D 渲染分離）。 */
// S202：wantout 隨機跑到客廳落地窗旁踱步想出門；outing 玩家打開落地窗時從落地窗出去後院（letPigOut）、mud 在泥巴坑打滾、yard 全身泥巴在後院等人洗、washed 洗乾淨說謝謝、homing 回屋裡
export type PigState =
  | 'wander'
  | 'eat'
  | 'sleep'
  | 'play'
  | 'watch_tv'
  | 'happy'
  | 'flee'
  | 'charge'
  | 'angry'
  | 'sunbathe'
  | 'wantout'
  | 'outing'
  | 'mud'
  | 'yard'
  | 'washed'
  | 'homing';

export interface HomePig {
  /** 住家本地座標（相對於 home.center） */
  x: number;
  z: number;
  /** 朝向（0 = 朝 +z） */
  heading: number;
  state: PigState;
  timer: number;
  animTime: number;
  moving: boolean;
  speed: number;
  target: Point | null;
  bowlSpot: Point;
  tvSpot: Point;
  tvLookAt: Point;
  /** 一樓室內障礙物（牆、家具、沙發、貓），小豬在屋內絕不穿越 */
  obstacles: Box[];
  clock: number;
  petTimes: number[];
  slapTimes: number[];
  stuckTime: number;
  bubble: string;
  /** S202 洗澡：身上泥巴 0～1、肥皂泡 0～1、抹過肥皂了沒；route 是照順序走的幾個點（出門、回家）；lift 是場景給的地面高（後院平台、草地）。 */
  mud: number;
  foam: number;
  soaped: boolean;
  route: Point[];
  lift: number;
  /** S203 陽光照進屋：場景給地上最大那塊光斑的中心，晚上、陰天、沒光斑是 null。 */
  sunSpot: Point | null;
  /** 頭上泡泡要不要畫（場景給：人在一樓或後院才畫；泡泡是網頁元素，不會被樓板擋住，在二樓也看得到）。 */
  showBubble: boolean;
  /** 豬突猛進：蓄力階段剩餘秒數（>0 蓄力跺腳，<=0 高速衝撞） */
  chargeWindup: number;
  /** 豬突猛進撞到玩家時設為 true（由 CityScene 讀取後扣一半血並清除） */
  chargeHit: boolean;
}

const PIG_DOOR_IN = { x: -2.45, z: 2.05 };
const PIG_DOOR = { x: -2.45, z: 2.4 };
const PIG_DOOR_OUT = { x: -2.45, z: 2.75 };
const PIG_DECK_WEST = { x: -2.6, z: 2.85 };
const PIG_WAIT = [{ x: -2.25, z: 2.0 }, { x: -1.6, z: 2.0 }];
export const PIG_MUD = { x: -2.78, z: 3.2 };
export const PIG_MUD_R = 0.3;
export const PIG_SPRAYER = { x: -2.38, z: 3.6 };
export const PIG_REEL = { x: -3.08, z: 3.68 };
const YARD_POINTS: readonly Point[] = [
  { x: -2.5, z: 2.95 },
  { x: -3.0, z: 3.5 },
  { x: -2.55, z: 3.45 },
  { x: -3.0, z: 2.85 }
];
const MUD_SECONDS = 4;
const DIRTY_LINE = '小豬全身髒兮兮，眼巴巴地看著噴壺 🛁';
const WASH_LINES = {
  mud: '小豬被水沖得瞇起眼睛 💦',
  soap: '小豬全身冒出香香的泡泡 🫧',
  rinse: '小豬抖了抖身上的泡泡 💦'
} as const;
const RINSE_MUD = 0.32;
const SOAP_ON = 0.45;
const RINSE_FOAM = 0.42;

/** 是不是在屋外（出門、滾泥巴、等洗、洗完、回家路上）：這時不跑去看電視。 */
export function pigOutside(pig: HomePig): boolean {
  return pig.state === 'outing' || pig.state === 'mud' || pig.state === 'yard' || pig.state === 'washed' || pig.state === 'homing';
}

export type WashStage = 'none' | 'mud' | 'soap' | 'rinse';
/** 洗到哪一步：mud 先用水沖掉泥巴 → soap 抹肥皂 → rinse 再用水沖掉泡泡；none 是不用洗。 */
export function washStage(pig: HomePig): WashStage {
  if (pig.state !== 'yard' && pig.state !== 'mud') return 'none';
  if (pig.mud > 0) return 'mud';
  if (!pig.soaped) return 'soap';
  return 'rinse';
}

/** 噴到小豬：kind 是噴水或噴肥皂，回傳這一步用得上沒有（用錯東西不算）。洗完換 washed 並說謝謝。 */
export function sprayPig(pig: HomePig, kind: 'water' | 'soap', dt: number): boolean {
  const stage = washStage(pig);
  if (stage === 'mud' && kind === 'water') {
    pig.bubble = WASH_LINES.mud;
    pig.mud = Math.max(0, pig.mud - RINSE_MUD * dt);
    return true;
  }
  if (stage === 'soap' && kind === 'soap') {
    pig.bubble = WASH_LINES.soap;
    pig.foam = Math.min(1, pig.foam + SOAP_ON * dt);
    if (pig.foam >= 1) pig.soaped = true;
    return true;
  }
  if (stage === 'rinse' && kind === 'water') {
    pig.bubble = WASH_LINES.rinse;
    pig.foam = Math.max(0, pig.foam - RINSE_FOAM * dt);
    if (pig.foam <= 0) {
      pig.soaped = false;
      pig.state = 'washed';
      pig.timer = 4;
      pig.moving = false;
      pig.speed = 0;
      pig.target = null;
      pig.bubble = '小豬開心地甩乾身體，蹭了蹭你的腳！💕';
    }
    return true;
  }
  return false;
}

/** 洗到幾成（給提示用）：0～1。 */
export function washProgress(pig: HomePig): number {
  const stage = washStage(pig);
  return stage === 'mud' ? 1 - pig.mud : stage === 'soap' ? pig.foam : stage === 'rinse' ? 1 - pig.foam : 1;
}

function startOuting(pig: HomePig) {
  pig.state = 'outing';
  pig.route = [PIG_DOOR_IN, PIG_DOOR, PIG_DOOR_OUT, PIG_DECK_WEST, PIG_MUD].map((p) => ({ ...p }));
  pig.target = pig.route[0] ?? null;
  pig.bubble = '🐽';
}

/** 玩家打開落地窗：在屋裡、沒在生氣就衝出去，回傳有沒有出門。 */
export function letPigOut(pig: HomePig): boolean {
  if (pigOutside(pig) || pig.state === 'angry') return false;
  startOuting(pig);
  pig.bubble = '🐽！';
  return true;
}

function followRoute(pig: HomePig, speed: number, dt: number): boolean {
  const next = pig.route[0];
  if (!next) return true;
  if (moveToward(pig, next, speed, dt, null, false)) pig.route.shift();
  return pig.route.length === 0;
}

export interface PigInteractResult {
  reaction: 'happy' | 'flee' | 'angry' | 'feed';
  message: string;
  bonk?: boolean;
  /** 連續攻擊家豬第 3 次時掉落神秘卷軸（不永久儲存）。 */
  dropScroll?: boolean;
}

export const PIG_PET_WINDOW = 12;
export const PIG_ANGRY_THRESHOLD = 4;
export const PIG_RADIUS = 0.24;
const PLAYER_PIG_DIST = 0.42;

export const PIG_WAYPOINTS: readonly Point[] = [
  { x: -0.35, z: 0.15 },
  { x: -1.45, z: 0.55 },
  { x: -1.85, z: 1.55 },
  { x: -0.25, z: 1.65 },
  { x: 1.85, z: 0.85 },
  { x: 0.35, z: -0.65 },
  { x: -0.1, z: -1.45 },
  { x: 2.2, z: 1.65 }
];

const WALK_SPEED = 0.46;
const TROT_SPEED = 0.7;
const FLEE_SPEED = 1.05;
const CHARGE_SPEED = 2.65;
const CHARGE_HIT_DIST = 0.56;

function angleLerp(cur: number, target: number, alpha: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * Math.min(1, alpha);
}

function pickWaypoint(pig: HomePig, rng: () => number, awayFrom?: Point): Point {
  if (awayFrom) {
    let best = PIG_WAYPOINTS[0]!;
    let bestD = -1;
    for (const w of PIG_WAYPOINTS) {
      const d = Math.hypot(w.x - awayFrom.x, w.z - awayFrom.z);
      if (d > bestD && Math.hypot(w.x - pig.x, w.z - pig.z) > 0.6) {
        bestD = d;
        best = w;
      }
    }
    return best;
  }
  const candidates = PIG_WAYPOINTS.filter((w) => Math.hypot(w.x - pig.x, w.z - pig.z) > 0.55);
  const pool = candidates.length ? candidates : PIG_WAYPOINTS;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx] ?? PIG_WAYPOINTS[0]!;
}

function buildLocalObstacles(home: Home): Box[] {
  const cx = home.center.x;
  const cz = home.center.z;
  const toLocal = (b: Box): Box => ({
    minX: b.minX - cx,
    maxX: b.maxX - cx,
    minZ: b.minZ - cz,
    maxZ: b.maxZ - cz
  });
  const sx = home.sofaSpot.x - cx;
  const sz = home.sofaSpot.z - cz;
  return [
    ...home.walls.map(toLocal),
    ...home.props.map(toLocal),
    { minX: sx - 0.46, maxX: sx + 0.46, minZ: sz - 0.36, maxZ: sz + 0.24 },
    { minX: home.stair.x0 - 0.05, maxX: home.stair.x1 + 0.05, minZ: home.stair.z0, maxZ: home.stair.z1 }
  ];
}

function resolveCollisions(pig: HomePig, playerLocal?: Point | null): boolean {
  let hit = false;
  const minX = -HOME_W / 2 + 0.18 + PIG_RADIUS;
  const maxX = HOME_W / 2 + HOME_EAST - 0.18 - PIG_RADIUS;
  const minZ = -HOME_D / 2 + 0.18 + PIG_RADIUS;
  const maxZ = HOME_D / 2 - 0.18 - PIG_RADIUS;

  if (pig.x < minX) { pig.x = minX; hit = true; }
  if (pig.x > maxX) { pig.x = maxX; hit = true; }
  if (pig.z < minZ) { pig.z = minZ; hit = true; }
  if (pig.z > maxZ) { pig.z = maxZ; hit = true; }

  for (let pass = 0; pass < 2; pass++) {
    for (const b of pig.obstacles) {
      const closestX = Math.max(b.minX, Math.min(pig.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pig.z, b.maxZ));
      const dx = pig.x - closestX;
      const dz = pig.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < PIG_RADIUS * PIG_RADIUS) {
        hit = true;
        if (distSq > 1e-8) {
          const d = Math.sqrt(distSq);
          const push = PIG_RADIUS - d;
          pig.x += (dx / d) * push;
          pig.z += (dz / d) * push;
        } else {
          const dl = Math.abs(pig.x - b.minX);
          const dr = Math.abs(b.maxX - pig.x);
          const dt = Math.abs(pig.z - b.minZ);
          const db = Math.abs(b.maxZ - pig.z);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) pig.x = b.minX - PIG_RADIUS;
          else if (m === dr) pig.x = b.maxX + PIG_RADIUS;
          else if (m === dt) pig.z = b.minZ - PIG_RADIUS;
          else pig.z = b.maxZ + PIG_RADIUS;
        }
      }
    }
    if (playerLocal) {
      const dx = pig.x - playerLocal.x;
      const dz = pig.z - playerLocal.z;
      const dist = Math.hypot(dx, dz);
      if (dist < PLAYER_PIG_DIST) {
        hit = true;
        const nx = dist > 1e-4 ? dx / dist : 1;
        const nz = dist > 1e-4 ? dz / dist : 0;
        const push = PLAYER_PIG_DIST - dist;
        pig.x += nx * push;
        pig.z += nz * push;
      }
    }
  }
  return hit;
}

export function createHomePig(home: Home): HomePig {
  const bowlSpot = { x: home.pigBowlSpot.x - home.center.x + 0.16, z: home.pigBowlSpot.z - home.center.z };
  const tvSpot = { x: home.pigTvSpot.x - home.center.x, z: home.pigTvSpot.z - home.center.z };
  const tvLookAt = { x: home.sofaSpot.x - home.center.x, z: 2.28 };
  return {
    x: -0.35,
    z: 0.15,
    heading: 0,
    state: 'wander',
    timer: 3.5,
    animTime: 0,
    moving: true,
    speed: WALK_SPEED,
    target: { x: -1.45, z: 0.55 },
    bowlSpot,
    tvSpot,
    tvLookAt,
    obstacles: buildLocalObstacles(home),
    clock: 0,
    petTimes: [],
    slapTimes: [],
    stuckTime: 0,
    bubble: '',
    mud: 0,
    foam: 0,
    soaped: false,
    route: [],
    lift: 0,
    sunSpot: null,
    showBubble: true,
    chargeWindup: 0,
    chargeHit: false
  };
}

function moveToward(
  pig: HomePig,
  target: Point,
  speed: number,
  dt: number,
  playerLocal?: Point | null,
  collide = true
): boolean {
  const dx = target.x - pig.x;
  const dz = target.z - pig.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.06) {
    if (!collide) {
      pig.x = target.x;
      pig.z = target.z;
    }
    pig.moving = false;
    pig.speed = 0;
    pig.stuckTime = 0;
    return true;
  }
  const prevX = pig.x;
  const prevZ = pig.z;
  const step = Math.min(dist, speed * dt);
  pig.x += (dx / dist) * step;
  pig.z += (dz / dist) * step;
  if (collide) resolveCollisions(pig, playerLocal);

  const moved = Math.hypot(pig.x - prevX, pig.z - prevZ);
  if (moved > 0.002) {
    pig.heading = angleLerp(pig.heading, Math.atan2(pig.x - prevX, pig.z - prevZ), dt * 9);
    pig.moving = true;
    pig.speed = moved / Math.max(dt, 1e-4);
    pig.stuckTime = 0;
  } else {
    pig.moving = false;
    pig.speed = 0;
    pig.stuckTime += dt;
  }
  return false;
}

function chooseNextIdle(pig: HomePig, rng: () => number): void {
  const roll = rng();
  if (pig.sunSpot && roll >= 0.62 && roll < 0.76) {
    pig.state = 'sunbathe';
    pig.target = { ...pig.sunSpot };
    pig.timer = 10 + rng() * 6;
    pig.bubble = '小豬側躺在陽光下瞇起眼睛 ☀️';
    return;
  }
  if (roll >= 0.52 && roll < 0.62) {
    pig.state = 'wantout';
    pig.target = { ...PIG_WAIT[0]! };
    pig.timer = 25;
    pig.bubble = '小豬在落地窗前走來走去，好像想出去玩 🚪';
    return;
  }
  if (roll < 0.2) {
    pig.state = 'eat';
    pig.target = { ...pig.bowlSpot };
    pig.timer = 4.5 + rng() * 2.5;
    pig.bubble = '🍖';
  } else if (roll < 0.34) {
    pig.state = 'sleep';
    pig.target = null;
    pig.moving = false;
    pig.speed = 0;
    pig.timer = 5 + rng() * 3;
    pig.bubble = 'Zzz';
  } else if (roll < 0.52) {
    pig.state = 'play';
    pig.target = null;
    pig.moving = false;
    pig.speed = 0;
    pig.timer = 3.5 + rng() * 2;
    pig.bubble = '🎵';
  } else {
    pig.state = 'wander';
    pig.target = { ...pickWaypoint(pig, rng) };
    pig.timer = 5.5 + rng() * 3;
    pig.bubble = '';
  }
}

export function stepHomePig(
  pig: HomePig,
  dt: number,
  opts: { tvWatching: boolean; rng?: () => number; doorOpen?: boolean; playerLocal?: Point | null; matOccupied?: boolean }
): void {
  const stepDt = Math.max(0, Math.min(0.25, dt));
  const rng = opts.rng ?? Math.random;
  pig.clock += stepDt;
  pig.animTime += stepDt;
  pig.petTimes = pig.petTimes.filter((t) => pig.clock - t <= PIG_PET_WINDOW);
  pig.slapTimes = pig.slapTimes.filter((t) => pig.clock - t <= PIG_PET_WINDOW);

  // S202 想出門
  if (pig.state === 'wantout') {
    if (opts.doorOpen) {
      letPigOut(pig);
      return;
    }
    pig.timer -= stepDt;
    if (pig.target && moveToward(pig, pig.target, WALK_SPEED, stepDt, opts.playerLocal)) {
      pig.target = { ...(pig.target.x === PIG_WAIT[0]!.x ? PIG_WAIT[1]! : PIG_WAIT[0]!) };
    }
    if (pig.timer <= 0) chooseNextIdle(pig, () => 0.99);
    return;
  }

  // S202 後院（出門 → 滾泥巴 → 等人洗 → 洗完說謝謝 → 回屋裡；走專屬路徑不受室內外牆阻擋）
  if (pig.state === 'outing') {
    if (followRoute(pig, WALK_SPEED, stepDt)) {
      pig.state = 'mud';
      pig.timer = MUD_SECONDS;
      pig.bubble = '小豬在泥巴裡滾來滾去 🐽';
    }
    return;
  }
  if (pig.state === 'mud') {
    pig.moving = false;
    pig.speed = 0;
    pig.heading += stepDt * 3.2;
    pig.mud = Math.min(1, pig.mud + stepDt / MUD_SECONDS);
    pig.timer -= stepDt;
    if (pig.timer <= 0) {
      pig.mud = 1;
      pig.state = 'yard';
      pig.target = { ...YARD_POINTS[Math.floor(rng() * YARD_POINTS.length) % YARD_POINTS.length]! };
      pig.timer = 4;
      pig.bubble = DIRTY_LINE;
    }
    return;
  }
  if (pig.state === 'yard') {
    pig.timer -= stepDt;
    if (pig.foam > 0 || pig.mud < 1) {
      pig.moving = false;
      pig.speed = 0;
    } else if (pig.target && !moveToward(pig, pig.target, WALK_SPEED * 0.7, stepDt, null, false)) {
      // 走著
    } else if (pig.timer <= 0) {
      pig.target = { ...YARD_POINTS[Math.floor(rng() * YARD_POINTS.length) % YARD_POINTS.length]! };
      pig.timer = 4 + rng() * 3;
    }
    if (pig.mud >= 1 && pig.foam <= 0) pig.bubble = DIRTY_LINE;
    return;
  }
  if (pig.state === 'washed') {
    pig.moving = false;
    pig.speed = 0;
    pig.timer -= stepDt;
    if (pig.timer <= 0) {
      pig.state = 'homing';
      pig.route = [PIG_DECK_WEST, PIG_DOOR_OUT, PIG_DOOR, PIG_DOOR_IN, PIG_WAYPOINTS[0]!].map((p) => ({ ...p }));
      pig.bubble = '💕';
    }
    return;
  }
  if (pig.state === 'homing') {
    if (followRoute(pig, WALK_SPEED, stepDt)) chooseNextIdle(pig, () => 0.99);
    return;
  }

  // 豬突猛進（一直煩小豬時蓄力 0.55 秒後高速衝撞玩家，撞到扣一半生命）
  if (pig.state === 'charge') {
    pig.timer -= stepDt;
    const aim = opts.playerLocal ?? pig.target;
    if (pig.chargeWindup > 0) {
      pig.chargeWindup = Math.max(0, pig.chargeWindup - stepDt);
      pig.moving = false;
      pig.speed = 0;
      if (aim) pig.heading = angleLerp(pig.heading, Math.atan2(aim.x - pig.x, aim.z - pig.z), stepDt * 14);
      return;
    }
    if (aim) {
      // 衝撞中不先被玩家圓形推開，碰到距離就直接撞擊！
      moveToward(pig, aim, CHARGE_SPEED, stepDt, null, true);
      if (opts.playerLocal && Math.hypot(pig.x - opts.playerLocal.x, pig.z - opts.playerLocal.z) <= CHARGE_HIT_DIST) {
        pig.chargeHit = true;
        pig.state = 'angry';
        pig.timer = 2.5;
        pig.petTimes = [];
        pig.slapTimes = [];
        pig.bubble = '💢';
        pig.target = { ...pickWaypoint(pig, rng, opts.playerLocal) };
        return;
      }
    }
    if (pig.timer <= 0 || pig.stuckTime > 0.5) {
      pig.state = 'angry';
      pig.timer = 2.2;
      pig.petTimes = [];
      pig.slapTimes = [];
      pig.bubble = '💢';
      pig.target = { ...pickWaypoint(pig, rng, opts.playerLocal ?? undefined) };
    }
    return;
  }

  // 屋內靜止時也避免與走近的玩家重疊
  if (!pig.moving && opts.playerLocal) resolveCollisions(pig, opts.playerLocal);

  // 大豬霸佔小豬專屬地墊時，趕走小豬去別的地方
  if (opts.matOccupied && pig.state !== 'flee' && (pig.state === 'watch_tv' || Math.hypot(pig.x - pig.tvSpot.x, pig.z - pig.tvSpot.z) < 0.72)) {
    shooHomePigFromMat(pig, rng);
  }

  if (pig.state === 'happy' || pig.state === 'flee' || pig.state === 'angry') {
    pig.timer -= stepDt;
    if ((pig.state === 'flee' || pig.state === 'angry') && pig.target) {
      const arrived = moveToward(pig, pig.target, pig.state === 'flee' ? FLEE_SPEED : TROT_SPEED * 1.1, stepDt, opts.playerLocal);
      if (arrived || pig.stuckTime > 0.6) {
        if (pig.state === 'flee' && pig.timer > 0.8 && opts.playerLocal) {
          pig.target = { ...pickWaypoint(pig, rng, opts.playerLocal) };
        } else {
          pig.target = null;
          pig.moving = false;
          pig.speed = 0;
        }
      }
    } else {
      pig.moving = false;
      pig.speed = 0;
    }
    if (pig.timer <= 0) {
      if (opts.tvWatching && !opts.matOccupied) {
        pig.state = 'watch_tv';
        pig.target = { ...pig.tvSpot };
        pig.bubble = '📺';
      } else {
        chooseNextIdle(pig, rng);
      }
    }
    return;
  }

  if (opts.tvWatching && !opts.matOccupied) {
    if (pig.state !== 'watch_tv') {
      pig.state = 'watch_tv';
      pig.target = { ...pig.tvSpot };
      pig.bubble = '📺';
    }
    const arrived = moveToward(pig, pig.tvSpot, TROT_SPEED, stepDt, opts.playerLocal);
    if (arrived) {
      const lookHeading = Math.atan2(pig.tvLookAt.x - pig.x, pig.tvLookAt.z - pig.z);
      pig.heading = angleLerp(pig.heading, lookHeading, stepDt * 6);
    }
    return;
  }

  if (pig.state === 'watch_tv') {
    chooseNextIdle(pig, rng);
    return;
  }

  if (pig.state === 'wander') {
    if (!pig.target) pig.target = { ...pickWaypoint(pig, rng) };
    const arrived = moveToward(pig, pig.target, WALK_SPEED, stepDt, opts.playerLocal);
    pig.timer -= stepDt;
    if (arrived || pig.timer <= 0 || pig.stuckTime > 0.8) chooseNextIdle(pig, rng);
    return;
  }

  if (pig.state === 'eat') {
    const arrived = moveToward(pig, pig.bowlSpot, WALK_SPEED * 1.15, stepDt, opts.playerLocal);
    if (arrived) {
      pig.heading = angleLerp(pig.heading, -Math.PI / 2, stepDt * 6);
      pig.timer -= stepDt;
      if (pig.timer <= 0) chooseNextIdle(pig, rng);
    } else if (pig.stuckTime > 1.2) {
      chooseNextIdle(pig, rng);
    }
    return;
  }

  if (pig.state === 'sunbathe') {
    if (!pig.sunSpot) {
      chooseNextIdle(pig, rng);
      return;
    }
    if (pig.target && !moveToward(pig, pig.target, WALK_SPEED, stepDt, opts.playerLocal)) return;
    pig.target = null;
    pig.moving = false;
    pig.speed = 0;
    pig.timer -= stepDt;
    if (pig.timer <= 0) chooseNextIdle(pig, rng);
    return;
  }

  if (pig.state === 'sleep') {
    pig.moving = false;
    pig.speed = 0;
    pig.timer -= stepDt;
    if (pig.timer <= 0) chooseNextIdle(pig, rng);
    return;
  }

  if (pig.state === 'play') {
    pig.moving = false;
    pig.speed = 0;
    pig.heading += stepDt * 2.6;
    pig.timer -= stepDt;
    if (pig.timer <= 0) chooseNextIdle(pig, rng);
  }
}

function triggerBoarCharge(pig: HomePig, playerLocal: Point): PigInteractResult {
  pig.heading = Math.atan2(playerLocal.x - pig.x, playerLocal.z - pig.z);
  pig.state = 'charge';
  pig.chargeWindup = 0.55;
  pig.chargeHit = false;
  pig.timer = 2.6;
  pig.moving = false;
  pig.speed = 0;
  pig.target = { ...playerLocal };
  pig.bubble = '💢 豬突猛進！！';
  return { reaction: 'angry', message: '💢 小豬徹底怒了：豬突猛進！！快閃開！！' };
}

export function petHomePig(pig: HomePig, playerLocal: Point): PigInteractResult {
  if (pigOutside(pig)) {
    return {
      reaction: 'happy',
      message: pig.mud > 0 || pig.foam > 0 ? '小豬全身泥巴！去泥巴坑旁邊拿噴壺幫牠洗澡吧 🚿' : '小豬開心地哼哼叫 🐷'
    };
  }
  if (pig.state === 'charge') {
    return { reaction: 'angry', message: '💢 小豬正在豬突猛進，快閃開！！' };
  }
  pig.petTimes = pig.petTimes.filter((t) => pig.clock - t <= PIG_PET_WINDOW);
  pig.petTimes.push(pig.clock);

  if (pig.state === 'angry' || pig.petTimes.length >= PIG_ANGRY_THRESHOLD) {
    return triggerBoarCharge(pig, playerLocal);
  }

  pig.heading = Math.atan2(playerLocal.x - pig.x, playerLocal.z - pig.z);
  pig.state = 'happy';
  pig.timer = 3.0;
  pig.target = null;
  pig.moving = false;
  pig.speed = 0;
  pig.bubble = '💕';
  const count = pig.petTimes.length;
  const msg =
    count === 1
      ? '小豬開心地哼哼叫，蹭了蹭你的腳！💕'
      : count === 2
        ? '小豬搖著尾巴開心轉了一圈！🐷'
        : '小豬眯起眼睛呼嚕嚕（再一直摸好像會煩喔…）';
  return { reaction: 'happy', message: msg };
}

export function slapHomePig(pig: HomePig, playerLocal: Point): PigInteractResult {
  if (pigOutside(pig)) {
    return { reaction: 'flee', message: '小豬在後院玩泥巴中，先拿噴壺幫牠洗澡吧 🚿' };
  }
  if (pig.state === 'charge') {
    return { reaction: 'angry', message: '💢 小豬正在豬突猛進，快閃開！！' };
  }
  pig.slapTimes = pig.slapTimes.filter((t) => pig.clock - t <= PIG_PET_WINDOW);
  pig.slapTimes.push(pig.clock);

  if (pig.slapTimes.length >= 4) {
    return triggerBoarCharge(pig, playerLocal);
  }

  pig.state = 'flee';
  pig.timer = pig.slapTimes.length === 1 ? 2.4 : 4.2;
  pig.target = { ...pickWaypoint(pig, Math.random, playerLocal) };
  if (pig.slapTimes.length === 3) {
    return {
      reaction: 'flee',
      message: '啪！小豬連挨三下，從肚子底下掉出一卷神秘卷軸《登出職場秘寶》！📜',
      dropScroll: true,
    };
  }
  const msg =
    pig.slapTimes.length === 1
      ? '啪！小豬嚇了一跳「嗷嗚！」往前溜開了！'
      : '小豬邊哼叫邊加速逃跑，別再追打牠啦！💨';
  return { reaction: 'flee', message: msg };
}

export function feedHomePig(pig: HomePig): PigInteractResult {
  if (pigOutside(pig)) {
    return { reaction: 'feed', message: '倒好飼料了！等小豬洗完澡回屋就會來吃 🍖' };
  }
  pig.state = 'eat';
  pig.target = { ...pig.bowlSpot };
  pig.timer = 6.0;
  return { reaction: 'feed', message: '倒滿飼料了！小豬聞到香味立刻小跑過來吃飯 🍖' };
}

export function nearHomePig(home: Home | null, pig: HomePig | null, player: Point, feet = 0): boolean {
  if (!home || !pig || feet >= HOME_STORY * 0.5) return false;
  const wx = home.center.x + pig.x;
  const wz = home.center.z + pig.z;
  return Math.hypot(wx - player.x, wz - player.z) < 0.92;
}

export function shooHomePigFromMat(pig: HomePig, rng: () => number = Math.random): void {
  if (pigOutside(pig) || pig.state === 'charge') return;
  pig.state = 'flee';
  pig.timer = 2.8;
  pig.target = { ...pickWaypoint(pig, rng, pig.tvSpot) };
  pig.bubble = '小豬的地墊被搶走了，去別處晃晃 🐽';
}

export function nearHomePigBowl(home: Home | null, player: Point, feet = 0): boolean {
  if (!home || feet >= HOME_STORY * 0.5) return false;
  return Math.hypot(home.pigBowlSpot.x - player.x, home.pigBowlSpot.z - player.z) < 0.65;
}

export function nearHomePigMat(home: Home | null, player: Point, feet = 0): boolean {
  if (!home || feet >= HOME_STORY * 0.5) return false;
  return Math.hypot(home.pigTvSpot.x - player.x, home.pigTvSpot.z - player.z) < 0.65;
}
