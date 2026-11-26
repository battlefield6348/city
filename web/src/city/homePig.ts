import { HOME_STORY, type Home } from './costco';
import type { Point } from './walk';

/** S194：住家一樓寵物豬 Zark 的行為狀態機（純邏輯，與 3D 渲染分離）。 */
export type PigState = 'wander' | 'eat' | 'sleep' | 'play' | 'watch_tv' | 'happy' | 'angry';

export interface HomePig {
  name: string;
  /** 住家本地座標（相對於 home.center） */
  x: number;
  z: number;
  /** 朝向（0 = 朝 +z） */
  heading: number;
  state: PigState;
  timer: number;
  animTime: number;
  moving: boolean;
  target: Point | null;
  bowlSpot: Point;
  tvSpot: Point;
  tvLookAt: Point;
  clock: number;
  petTimes: number[];
  bubble: string;
}

export interface PigPetResult {
  reaction: 'happy' | 'angry';
  message: string;
}

/** 12 秒內互動達 4 次就會把 Zark 惹生氣。 */
export const PIG_PET_WINDOW = 12;
export const PIG_ANGRY_THRESHOLD = 4;

/** 一樓開放區安全巡航點（住家本地座標，避開牆壁、樓梯、沙發、茶几、廚房中島、餐桌與遊戲室隔間）。 */
export const PIG_WAYPOINTS: readonly Point[] = [
  { x: -0.35, z: 0.2 },
  { x: -1.45, z: 0.45 },
  { x: -1.85, z: 1.55 },
  { x: -0.15, z: 1.55 },
  { x: 1.85, z: 0.75 },
  { x: 0.35, z: -0.65 },
  { x: -0.15, z: -1.55 },
  { x: 2.25, z: 1.65 }
];

const WALK_SPEED = 0.48;
const TROT_SPEED = 0.72;

function angleLerp(cur: number, target: number, alpha: number): number {
  let diff = target - cur;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return cur + diff * Math.min(1, alpha);
}

function pickWaypoint(pig: HomePig, rng: () => number): Point {
  const candidates = PIG_WAYPOINTS.filter((w) => Math.hypot(w.x - pig.x, w.z - pig.z) > 0.45);
  const pool = candidates.length ? candidates : PIG_WAYPOINTS;
  const idx = Math.floor(rng() * pool.length) % pool.length;
  return pool[idx] ?? PIG_WAYPOINTS[0]!;
}

export function createHomePig(home: Home): HomePig {
  const bowlSpot = { x: home.pigBowlSpot.x - home.center.x, z: home.pigBowlSpot.z - home.center.z };
  const tvSpot = { x: home.pigTvSpot.x - home.center.x, z: home.pigTvSpot.z - home.center.z };
  const tvLookAt = { x: home.sofaSpot.x - home.center.x, z: 2.28 };
  return {
    name: 'Zark',
    x: -0.35,
    z: 0.2,
    heading: 0,
    state: 'wander',
    timer: 3.5,
    animTime: 0,
    moving: true,
    target: { x: -1.45, z: 0.45 },
    bowlSpot,
    tvSpot,
    tvLookAt,
    clock: 0,
    petTimes: [],
    bubble: ''
  };
}

function moveToward(pig: HomePig, target: Point, speed: number, dt: number): boolean {
  const dx = target.x - pig.x;
  const dz = target.z - pig.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.05) {
    pig.x = target.x;
    pig.z = target.z;
    pig.moving = false;
    return true;
  }
  const step = Math.min(dist, speed * dt);
  pig.x += (dx / dist) * step;
  pig.z += (dz / dist) * step;
  pig.heading = angleLerp(pig.heading, Math.atan2(dx, dz), dt * 8);
  pig.moving = true;
  return false;
}

function chooseNextIdle(pig: HomePig, rng: () => number): void {
  const roll = rng();
  if (roll < 0.2) {
    pig.state = 'eat';
    pig.target = { ...pig.bowlSpot };
    pig.timer = 4.5 + rng() * 2.5;
    pig.bubble = '🍖';
  } else if (roll < 0.34) {
    pig.state = 'sleep';
    pig.target = null;
    pig.moving = false;
    pig.timer = 5 + rng() * 3;
    pig.bubble = 'Zzz';
  } else if (roll < 0.52) {
    pig.state = 'play';
    pig.target = null;
    pig.moving = false;
    pig.timer = 3.5 + rng() * 2;
    pig.bubble = '🎵';
  } else {
    pig.state = 'wander';
    pig.target = { ...pickWaypoint(pig, rng) };
    pig.timer = 5 + rng() * 3;
    pig.bubble = '';
  }
}

export function stepHomePig(
  pig: HomePig,
  dt: number,
  opts: { tvWatching: boolean; rng?: () => number }
): void {
  const stepDt = Math.max(0, Math.min(0.25, dt));
  const rng = opts.rng ?? Math.random;
  pig.clock += stepDt;
  pig.animTime += stepDt;
  pig.petTimes = pig.petTimes.filter((t) => pig.clock - t <= PIG_PET_WINDOW);

  // 互動反應（開心或生氣）優先執行完
  if (pig.state === 'happy' || pig.state === 'angry') {
    pig.timer -= stepDt;
    if (pig.state === 'angry' && pig.target) {
      moveToward(pig, pig.target, TROT_SPEED, stepDt);
    } else {
      pig.moving = false;
    }
    if (pig.timer <= 0) {
      if (opts.tvWatching) {
        pig.state = 'watch_tv';
        pig.target = { ...pig.tvSpot };
        pig.bubble = '📺';
      } else {
        chooseNextIdle(pig, rng);
      }
    }
    return;
  }

  // 有人看電視或電視開著 → 乖乖跑去電視旁小墊子陪大家看電視
  if (opts.tvWatching) {
    if (pig.state !== 'watch_tv') {
      pig.state = 'watch_tv';
      pig.target = { ...pig.tvSpot };
      pig.bubble = '📺';
    }
    const arrived = moveToward(pig, pig.tvSpot, TROT_SPEED * 0.8, stepDt);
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
    const arrived = moveToward(pig, pig.target, WALK_SPEED, stepDt);
    pig.timer -= stepDt;
    if (arrived || pig.timer <= 0) chooseNextIdle(pig, rng);
    return;
  }

  if (pig.state === 'eat') {
    const arrived = moveToward(pig, pig.bowlSpot, WALK_SPEED * 1.15, stepDt);
    if (arrived) {
      // 面向西側飼料盆
      pig.heading = angleLerp(pig.heading, -Math.PI / 2, stepDt * 6);
      pig.timer -= stepDt;
      if (pig.timer <= 0) chooseNextIdle(pig, rng);
    }
    return;
  }

  if (pig.state === 'sleep') {
    pig.moving = false;
    pig.timer -= stepDt;
    if (pig.timer <= 0) chooseNextIdle(pig, rng);
    return;
  }

  if (pig.state === 'play') {
    pig.moving = false;
    pig.heading += stepDt * 2.8;
    pig.timer -= stepDt;
    if (pig.timer <= 0) chooseNextIdle(pig, rng);
  }
}

export function petHomePig(pig: HomePig, playerLocal: Point): PigPetResult {
  pig.petTimes = pig.petTimes.filter((t) => pig.clock - t <= PIG_PET_WINDOW);
  pig.petTimes.push(pig.clock);

  if (pig.state === 'angry' || pig.petTimes.length >= PIG_ANGRY_THRESHOLD) {
    pig.state = 'angry';
    pig.timer = 6;
    pig.bubble = '💢';
    // 找離玩家最遠的一樓安全點氣噗噗跑開
    let farthest = PIG_WAYPOINTS[0]!;
    let bestD = -1;
    for (const w of PIG_WAYPOINTS) {
      const d = Math.hypot(w.x - playerLocal.x, w.z - playerLocal.z);
      if (d > bestD) {
        bestD = d;
        farthest = w;
      }
    }
    pig.target = { ...farthest };
    return { reaction: 'angry', message: 'Zark 生氣了：不要一直吵我啦！！💢' };
  }

  pig.heading = Math.atan2(playerLocal.x - pig.x, playerLocal.z - pig.z);
  pig.state = 'happy';
  pig.timer = 3.2;
  pig.target = null;
  pig.moving = false;
  pig.bubble = '💕';
  const count = pig.petTimes.length;
  const msg =
    count === 1
      ? 'Zark 開心地哼哼叫，蹭了蹭你的腳！💕'
      : count === 2
        ? 'Zark 搖著捲捲小尾巴轉了一圈！🐷'
        : 'Zark 眯起眼睛呼嚕嚕（再一直摸好像會煩喔…）';
  return { reaction: 'happy', message: msg };
}

/** 玩家在一樓且靠近 Zark 時回傳 true。 */
export function nearHomePig(home: Home | null, pig: HomePig | null, player: Point, feet = 0): boolean {
  if (!home || !pig || feet >= HOME_STORY * 0.5) return false;
  const wx = home.center.x + pig.x;
  const wz = home.center.z + pig.z;
  return Math.hypot(wx - player.x, wz - player.z) < 0.72;
}
