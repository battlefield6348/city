/**
 * 住家旁小空地豬圈（正面朝北 -Z 與住家大門同向、前方可開關木柵欄門、南側遮風避雨豬圈屋、
 * 東側飼料槽＋西側木頭喝水槽、6 隻自然分散不重疊小豬）純邏輯模組。
 * - 玩家不可穿過圍欄；柵欄門開啟時小豬可出門在近處草地亂晃。
 * - 關柵欄門前必須先用「G 鍵趕豬」把所有外面的小豬趕回豬圈內，否則會提醒不可關門。
 * - 支援吃飼料（eat）與喝水（drink）動作與對應視覺特效，且小豬絕不穿越飼料槽或喝水槽。
 */
import type { Home } from './costco';
import type { Box, Point } from './walk';

export type PenPigState = 'roam' | 'sit' | 'sleep' | 'shelter' | 'eat' | 'drink' | 'herd' | 'happy';

export interface PenPig {
  id: number;
  name: string;
  x: number; // 相對豬圈中心的本地座標
  z: number;
  heading: number;
  state: PenPigState;
  moving: boolean;
  target: Point;
  waypoint: Point | null;
  timer: number;
  scale: number;
  tint: number;
}

export interface HomePigPen {
  center: Point; // 世界座標中心（住家東側草坪空地）
  pigs: PenPig[];
  gateOpen: boolean; // 前方木柵欄門是否開啟
  herding: boolean; // 是否正在趕外面小豬回豬圈（按 G 觸發）
  herdTimer: number;
  feedLeft: number; // 飼料槽剩餘飽足時間（秒）
  badWeather: boolean;
}

export const PIG_PEN_OFFSET: Point = { x: 7.0, z: 0.55 };
export const PIG_PEN_HALF = { x: 2.15, z: 2.1 };
export const PIG_GATE_HALF_W = 0.58; // 北側前門開口寬度（-0.58 ~ +0.58）
export const PIG_TROUGH_LOCAL: Point = { x: 1.38, z: -1.1 }; // 東側飼料槽
export const PIG_WATER_LOCAL: Point = { x: -1.38, z: -1.1 }; // 西側木頭喝水槽

const GATE_IN: Point = { x: 0, z: -PIG_PEN_HALF.z + 0.52 };
const GATE_OUT: Point = { x: 0, z: -PIG_PEN_HALF.z - 0.5 };
const MIN_PIG_DIST = 0.85;

export function pigPenCenter(home: Home): Point {
  // 面向住家大門左側（東側 +X 草坪空地，與住家東牆留 0.85m 走道，絕不佔用右側西邊車庫與車道）
  const x = home.box
    ? Math.max(home.box.maxX + 0.85 + PIG_PEN_HALF.x, home.center.x + PIG_PEN_OFFSET.x)
    : home.center.x + PIG_PEN_OFFSET.x;
  return {
    x,
    z: home.center.z + PIG_PEN_OFFSET.z,
  };
}

function insideObstacle(p: Point, center: Point): boolean {
  return Math.abs(p.x - center.x) < 0.44 && Math.abs(p.z - center.z) < 0.58;
}

function insideAnyTrough(p: Point): boolean {
  return insideObstacle(p, PIG_TROUGH_LOCAL) || insideObstacle(p, PIG_WATER_LOCAL);
}

function pushOutOfRect(p: { x: number; z: number }, center: Point): void {
  const halfX = 0.40;
  const halfZ = 0.54;
  const dx = p.x - center.x;
  const dz = p.z - center.z;
  if (Math.abs(dx) < halfX && Math.abs(dz) < halfZ) {
    const ox = halfX - Math.abs(dx);
    const oz = halfZ - Math.abs(dz);
    if (ox < oz) {
      p.x = center.x + (dx >= 0 ? halfX : -halfX);
    } else {
      p.z = center.z + (dz >= 0 ? halfZ : -halfZ);
    }
  }
}

function randomInnerSpot(rng: () => number): Point {
  for (let tries = 0; tries < 10; tries++) {
    const cand = {
      x: -1.65 + rng() * 3.3,
      z: -1.55 + rng() * 1.95,
    };
    if (!insideAnyTrough(cand)) return cand;
  }
  return { x: 0, z: -0.35 };
}

function randomOutsideSpot(rng: () => number): Point {
  // 豬圈正門外近距離小草地（不走太遠離豬圈）
  return {
    x: -1.55 + rng() * 3.25,
    z: -3.25 + rng() * 0.9,
  };
}

function randomShelterSpot(i: number, rng: () => number): Point {
  const cols = [-1.25, 0.0, 1.25];
  const rows = [1.05, 1.55];
  const bx = cols[i % 3]! + (rng() - 0.5) * 0.25;
  const bz = rows[Math.floor(i / 3) % 2]! + (rng() - 0.5) * 0.16;
  return {
    x: Math.max(-1.5, Math.min(1.5, bx)),
    z: Math.max(0.95, Math.min(1.75, bz)),
  };
}

function pickSpacedSpot(
  pigs: readonly PenPig[],
  selfId: number,
  gen: () => Point
): Point {
  let best = gen();
  let bestMin = -1;
  for (let tries = 0; tries < 10; tries++) {
    const cand = gen();
    let minD = Infinity;
    for (const o of pigs) {
      if (o.id === selfId) continue;
      minD = Math.min(minD, Math.hypot(cand.x - o.x, cand.z - o.z), Math.hypot(cand.x - o.target.x, cand.z - o.target.z));
    }
    if (minD >= 0.9) return cand;
    if (minD > bestMin) {
      bestMin = minD;
      best = cand;
    }
  }
  return best;
}

export function createHomePigPen(home: Home): HomePigPen {
  const center = pigPenCenter(home);
  // 6 隻小豬分散各處：吃飼料、喝水、坐著、趴睡、散步同時呈現
  const defs: Array<{
    name: string;
    x: number;
    z: number;
    heading: number;
    state: PenPigState;
    target: Point;
    scale: number;
    tint: number;
  }> = [
    { name: '粉粉', x: -0.92, z: -1.1, heading: -Math.PI * 0.5, state: 'drink', target: { x: -0.92, z: -1.1 }, scale: 0.50, tint: 0xffb3c1 },
    { name: '胖胖', x: -0.05, z: 0.35, heading: Math.PI - 0.2, state: 'sleep', target: { x: -0.05, z: 0.35 }, scale: 0.56, tint: 0xf6a69e },
    { name: '小花', x: 0.92, z: -1.1, heading: Math.PI * 0.5, state: 'eat', target: { x: 0.92, z: -1.1 }, scale: 0.46, tint: 0xf4cfa8 },
    { name: '麻糬', x: -0.25, z: -0.55, heading: Math.PI - 0.4, state: 'sit', target: { x: -0.25, z: -0.55 }, scale: 0.48, tint: 0xffe4e8 },
    { name: '布丁', x: 1.15, z: -2.68, heading: Math.PI + 0.5, state: 'sleep', target: { x: 1.15, z: -2.68 }, scale: 0.51, tint: 0xf7d09c },
    { name: '黑糖', x: -0.95, z: -2.75, heading: Math.PI - 0.6, state: 'roam', target: { x: 0.25, z: -2.95 }, scale: 0.53, tint: 0xd9a282 },
  ];

  return {
    center,
    gateOpen: true,
    herding: false,
    herdTimer: 0,
    feedLeft: 0,
    badWeather: false,
    pigs: defs.map((d, i) => ({
      id: i + 1,
      name: d.name,
      x: d.x,
      z: d.z,
      heading: d.heading,
      state: d.state,
      moving: d.state === 'roam',
      target: { ...d.target },
      waypoint: null,
      timer: 4.0 + i * 1.4,
      scale: d.scale,
      tint: d.tint,
    })),
  };
}

/** 豬圈四面木圍欄碰撞方框（同時用於玩家與動物：開門時北門可進出，關門時北門也封住不能穿過）。 */
export function homePigPenBoxes(pen: HomePigPen | null, radius = 0.16): Box[] {
  if (!pen) return [];
  const cx = pen.center.x;
  const cz = pen.center.z;
  const hx = PIG_PEN_HALF.x;
  const hz = PIG_PEN_HALF.z;
  const t = 0.08;
  const pad = (minX: number, maxX: number, minZ: number, maxZ: number): Box => ({
    minX: cx + minX - radius,
    maxX: cx + maxX + radius,
    minZ: cz + minZ - radius,
    maxZ: cz + maxZ + radius,
  });
  const boxes: Box[] = [
    pad(-hx - t, -hx + t, -hz, hz),
    pad(hx - t, hx + t, -hz, hz),
    pad(-hx, hx, hz - t, hz + t),
    pad(-hx, -PIG_GATE_HALF_W, -hz - t, -hz + t),
    pad(PIG_GATE_HALF_W, hx, -hz - t, -hz + t),
  ];
  if (!pen.gateOpen) {
    boxes.push(pad(-PIG_GATE_HALF_W, PIG_GATE_HALF_W, -hz - t, -hz + t));
  }
  return boxes;
}

/** 整塊豬圈禁區方框：給貓咪與其他地面野生動物用，確保貓咪絕不走進豬圈！ */
export function homePigPenExcludeBox(pen: HomePigPen | null, radius = 0.2): Box[] {
  if (!pen) return [];
  const cx = pen.center.x;
  const cz = pen.center.z;
  return [
    {
      minX: cx - PIG_PEN_HALF.x - radius,
      maxX: cx + PIG_PEN_HALF.x + radius,
      minZ: cz - PIG_PEN_HALF.z - radius,
      maxZ: cz + PIG_PEN_HALF.z + radius,
    },
  ];
}

export function pigsOutsideCount(pen: HomePigPen | null): number {
  if (!pen) return 0;
  return pen.pigs.filter((p) => p.z < -PIG_PEN_HALF.z + 0.12).length;
}

export function nearHomePigPenGate(pen: HomePigPen | null, p: Point, feetY = 0): boolean {
  if (!pen || feetY > 0.65) return false;
  const gx = pen.center.x;
  const gz = pen.center.z - PIG_PEN_HALF.z;
  return Math.hypot(p.x - gx, p.z - gz) <= 1.55;
}

export function nearHomePigPen(pen: HomePigPen | null, p: Point, feetY = 0): boolean {
  if (!pen || feetY > 0.65) return false;
  return Math.hypot(p.x - pen.center.x, p.z - pen.center.z) <= 3.9
    || pen.pigs.some((pig) => Math.hypot(p.x - (pen.center.x + pig.x), p.z - (pen.center.z + pig.z)) <= 1.4);
}

/** 嘗試開關柵欄門：要關門時若還有小豬在外面，會擋下來並提醒玩家先按 G 把豬趕回去。 */
export function toggleHomePigPenGate(pen: HomePigPen): { ok: boolean; message: string } {
  if (pen.gateOpen) {
    const out = pigsOutsideCount(pen);
    if (out > 0) {
      return {
        ok: false,
        message: `🐷 還有 ${out} 隻小豬在外面亂晃！請先按 G 把外面的小豬全部趕回豬圈裡再關門喔～`,
      };
    }
    pen.gateOpen = false;
    pen.herding = false;
    return { ok: true, message: '🚪 關上了豬圈柵欄門，所有小豬都乖乖待在裡面囉！' };
  }
  pen.gateOpen = true;
  return { ok: true, message: '🚪 打開了豬圈柵欄門！現在可以走進去，小豬也能出來散步囉～🐷' };
}

/** 按 G 趕豬回圈：把所有在外面的小豬趕回豬圈裡面。 */
export function herdHomePigPen(pen: HomePigPen): string {
  const out = pigsOutsideCount(pen);
  if (out === 0) {
    return '🐷 所有小豬都已經在豬圈裡面了，可以直接按 E 關上柵欄門！';
  }
  pen.herding = true;
  pen.herdTimer = 14;
  for (let i = 0; i < pen.pigs.length; i++) {
    const pig = pen.pigs[i]!;
    if (pig.z < -PIG_PEN_HALF.z + 0.25) {
      const dest = { x: ((i % 3) - 1) * 0.9, z: -0.35 + Math.floor(i / 3) * 0.75 };
      pig.state = 'herd';
      pig.moving = true;
      pig.target = dest;
      pig.waypoint = { ...GATE_IN };
    }
  }
  return `📣 吹口哨趕豬！外面 ${out} 隻小豬正快步跑回豬圈裡，等全部進去就能關柵欄門囉～🐷`;
}

function isOutsidePen(p: Point): boolean {
  return p.z < -PIG_PEN_HALF.z;
}

function movePigStep(pig: PenPig, dest: Point, spd: number, step: number): boolean {
  const dx = dest.x - pig.x;
  const dz = dest.z - pig.z;
  const d = Math.hypot(dx, dz);
  if (d <= 0.16) return true;
  pig.x += (dx / d) * Math.min(d, spd * step);
  pig.z += (dz / d) * Math.min(d, spd * step);
  const want = Math.atan2(dx, dz);
  const diff = Math.atan2(Math.sin(want - pig.heading), Math.cos(want - pig.heading));
  pig.heading += diff * Math.min(1, step * 6.5);
  return false;
}

function assignPigDestination(pig: PenPig, dest: Point): void {
  const curOut = isOutsidePen(pig);
  const dstOut = isOutsidePen(dest);
  pig.target = { ...dest };
  if (curOut !== dstOut) {
    pig.waypoint = curOut ? { ...GATE_IN } : { ...GATE_OUT };
  } else {
    pig.waypoint = null;
  }
}

function separatePigs(pigs: PenPig[], minDist = MIN_PIG_DIST): void {
  for (let i = 0; i < pigs.length; i++) {
    for (let j = i + 1; j < pigs.length; j++) {
      const a = pigs[i]!;
      const b = pigs[j]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist) {
        const push = (minDist - d) * 0.5;
        const ux = d > 1e-4 ? dx / d : (i % 2 === 0 ? 1 : -1);
        const uz = d > 1e-4 ? dz / d : 0;
        a.x -= ux * push;
        a.z -= uz * push;
        b.x += ux * push;
        b.z += uz * push;
      }
    }
  }
}

export function stepHomePigPen(
  pen: HomePigPen,
  dt: number,
  badWeather: boolean,
  rng: () => number = Math.random
): void {
  const step = Math.max(0, Math.min(0.1, dt));
  pen.badWeather = badWeather;
  if (pen.feedLeft > 0) pen.feedLeft = Math.max(0, pen.feedLeft - step);
  if (pen.herding) {
    // 按 G 趕豬後維持 14 秒乖乖待在圈內，讓玩家有充裕時間走過去按 E 關門，不會剛趕進去又馬上跑出來
    pen.herdTimer = Math.max(0, pen.herdTimer - step);
    if (pen.herdTimer <= 0) {
      pen.herding = false;
    }
  }

  for (let i = 0; i < pen.pigs.length; i++) {
    const pig = pen.pigs[i]!;

    // 1) 開心互動中
    if (pig.state === 'happy') {
      pig.moving = false;
      pig.timer -= step;
      if (pig.timer <= 0) {
        pig.state = 'roam';
        pig.timer = 2.5 + rng() * 3.5;
      }
      continue;
    }

    // 2) 趕豬回圈中（按 G 觸發）：外面的小豬立刻跑過柵欄門回圈內
    if (pen.herding && (pig.state === 'herd' || pig.z < -PIG_PEN_HALF.z + 0.25)) {
      const curGoal = pig.waypoint ?? pig.target;
      const arrived = movePigStep(pig, curGoal, 1.08, step);
      const passedGate = !!pig.waypoint && (arrived || pig.z > -PIG_PEN_HALF.z + 0.28);
      if (passedGate) {
        pig.waypoint = null;
        pig.moving = true;
      } else if (!arrived) {
        pig.moving = true;
        pig.state = 'herd';
      } else {
        pig.moving = false;
        pig.state = 'sit';
        pig.timer = 4 + rng() * 4;
      }
      continue;
    }

    // 3) 飼料槽倒滿飼料時：分開站好圍在飼料槽旁吃飯
    if (pen.feedLeft > 0) {
      const eatSpot = {
        x: PIG_TROUGH_LOCAL.x - 0.55 - (i >= 3 ? 0.62 : 0),
        z: PIG_TROUGH_LOCAL.z - 0.52 + (i % 3) * 0.58,
      };
      const curGoal = isOutsidePen(pig) ? GATE_IN : eatSpot;
      const arrived = movePigStep(pig, curGoal, 0.78, step);
      if (!arrived || curGoal === GATE_IN) {
        pig.moving = true;
        pig.state = 'roam';
      } else {
        pig.moving = false;
        pig.state = 'eat';
        const want = Math.atan2(PIG_TROUGH_LOCAL.x - pig.x, PIG_TROUGH_LOCAL.z - pig.z);
        const diff = Math.atan2(Math.sin(want - pig.heading), Math.cos(want - pig.heading));
        pig.heading += diff * Math.min(1, step * 6);
      }
      continue;
    }

    // 4) 全天候自由分散活動（吃飼料、喝水、趴睡、坐著、散步）
    const pickNextSpot = (): { dest: Point; arriveState?: PenPigState } => {
      const r = rng();
      // 偶爾主動走去喝水槽喝水（16%）或去飼料槽吃幾口（14%）
      if (r < 0.16) {
        return { dest: { x: PIG_WATER_LOCAL.x + 0.52, z: PIG_WATER_LOCAL.z + (rng() - 0.5) * 0.35 }, arriveState: 'drink' };
      }
      if (r < 0.30) {
        return { dest: { x: PIG_TROUGH_LOCAL.x - 0.52, z: PIG_TROUGH_LOCAL.z + (rng() - 0.5) * 0.35 }, arriveState: 'eat' };
      }
      const spot = pickSpacedSpot(pen.pigs, pig.id, () => {
        const rr = rng();
        if (pen.gateOpen && !pen.herding) {
          const outsideChance = badWeather ? 0.38 : 0.48;
          const shelterChance = badWeather ? 0.35 : 0.16;
          if (rr < outsideChance) return randomOutsideSpot(rng);
          if (rr < outsideChance + shelterChance) return randomShelterSpot(i, rng);
          return randomInnerSpot(rng);
        }
        return rr < (badWeather ? 0.45 : 0.25) ? randomShelterSpot(i, rng) : randomInnerSpot(rng);
      });
      return { dest: spot };
    };

    if (pig.state === 'sit' || pig.state === 'sleep' || pig.state === 'eat' || pig.state === 'drink' || pig.state === 'shelter') {
      pig.moving = false;
      if (pig.state === 'eat') {
        const want = Math.atan2(PIG_TROUGH_LOCAL.x - pig.x, PIG_TROUGH_LOCAL.z - pig.z);
        pig.heading += Math.atan2(Math.sin(want - pig.heading), Math.cos(want - pig.heading)) * Math.min(1, step * 5);
      } else if (pig.state === 'drink') {
        const want = Math.atan2(PIG_WATER_LOCAL.x - pig.x, PIG_WATER_LOCAL.z - pig.z);
        pig.heading += Math.atan2(Math.sin(want - pig.heading), Math.cos(want - pig.heading)) * Math.min(1, step * 5);
      }
      pig.timer -= step;
      if (pig.timer <= 0) {
        pig.state = 'roam';
        const { dest } = pickNextSpot();
        assignPigDestination(pig, dest);
        pig.timer = 4 + rng() * 5;
      }
    } else {
      const activeGoal = pig.waypoint ?? pig.target;
      const arrived = movePigStep(pig, activeGoal, 0.56, step);
      const passedGate = !!pig.waypoint && (arrived || Math.hypot(activeGoal.x - pig.x, activeGoal.z - pig.z) <= 0.55);
      if (passedGate) {
        pig.waypoint = null;
        pig.moving = true;
      } else if (!arrived) {
        pig.moving = true;
      } else {
        pig.moving = false;
        const nearWater = Math.hypot(pig.x - PIG_WATER_LOCAL.x, pig.z - PIG_WATER_LOCAL.z) < 0.85;
        const nearFeed = Math.hypot(pig.x - PIG_TROUGH_LOCAL.x, pig.z - PIG_TROUGH_LOCAL.z) < 0.85;
        const inShelter = pig.z > 0.75;
        const r = rng();
        if (nearWater) {
          pig.state = 'drink';
          pig.timer = 5 + rng() * 4;
        } else if (nearFeed) {
          pig.state = 'eat';
          pig.timer = 5 + rng() * 4;
        } else if (inShelter) {
          pig.state = r < 0.65 ? 'sleep' : 'shelter';
          pig.timer = 6 + rng() * 7;
        } else if (r < 0.34) {
          pig.state = 'sleep';
          pig.timer = 7 + rng() * 8;
        } else if (r < 0.58) {
          pig.state = 'sit';
          pig.timer = 5 + rng() * 6;
        } else {
          pig.state = 'roam';
          pig.timer = 4 + rng() * 5;
        }
        const { dest } = pickNextSpot();
        assignPigDestination(pig, dest);
      }
    }
  }

  separatePigs(pen.pigs, pen.feedLeft > 0 || pen.herding ? 0.52 : MIN_PIG_DIST);
  // 確保任何小豬絕不穿越飼料槽或喝水槽，且關門時絕不出圍欄
  for (const pig of pen.pigs) {
    pushOutOfRect(pig, PIG_TROUGH_LOCAL);
    pushOutOfRect(pig, PIG_WATER_LOCAL);
    if (!pen.gateOpen && pig.z < -PIG_PEN_HALF.z + 0.32) {
      pig.z = -PIG_PEN_HALF.z + 0.32;
    }
  }
}

export function petHomePigPen(pen: HomePigPen, playerPos?: Point): string {
  let nearest = pen.pigs[0]!;
  if (playerPos) {
    let bestD = Infinity;
    for (const pig of pen.pigs) {
      const d = Math.hypot(pen.center.x + pig.x - playerPos.x, pen.center.z + pig.z - playerPos.z);
      if (d < bestD) {
        bestD = d;
        nearest = pig;
      }
    }
    nearest.heading = Math.atan2(playerPos.x - (pen.center.x + nearest.x), playerPos.z - (pen.center.z + nearest.z));
  }
  nearest.state = 'happy';
  nearest.moving = false;
  nearest.timer = 2.4;
  return pen.badWeather
    ? `🐷 摸了摸「${nearest.name}」，牠開心地哼哼叫蹭著你的手～💕`
    : `🐷 輕輕摸了摸「${nearest.name}」，牠開心地晃著身子哼哼撒嬌～💕`;
}

export function feedHomePigPen(pen: HomePigPen): string {
  pen.feedLeft = 14;
  return '🌽 倒了滿滿一槽玉米飼料！小豬們開心地全部衝回來吃飯了～🐷';
}

/** 被 UFO 吸走一隻豬後，立刻在豬圈屋內補出一隻新豬，確保豬圈永遠維持 6 隻。 */
export function replenishPigInShelter(pen: HomePigPen, pigId: number, rng: () => number = Math.random): void {
  const pig = pen.pigs.find((p) => p.id === pigId);
  if (!pig) return;
  pig.x = (rng() - 0.5) * 2.1;
  pig.z = 1.22 + (rng() - 0.5) * 0.25;
  pig.heading = Math.PI;
  pig.state = 'roam';
  pig.moving = true;
  pig.waypoint = null;
  pig.target = { x: (rng() - 0.5) * 2.2, z: -0.25 + (rng() - 0.5) * 0.7 };
  pig.timer = 2.5 + rng() * 3;
}
