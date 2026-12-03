/**
 * 住家旁小空地豬圈（正面朝北 -Z 與住家大門同向、前方可開關木柵欄門、南側遮風避雨豬圈屋、6 隻自然分散不重疊小豬）純邏輯模組。
 * - 6 隻小豬分散在整個豬圈與外面草地，彼此保持間距絕不重疊；同時呈現坐著、趴著睡覺、自由移動、吃飼料等豐富生態。
 * - 壞天氣（下雨／下雪）時，所有小豬會自動走回豬圈並分散窩進南側有屋頂的「豬圈屋」裡避雨睡覺。
 * - 提供整塊豬圈禁區碰撞方框（homePigPenExcludeBox），確保貓咪絕不走進豬圈。
 */
import type { Home } from './costco';
import type { Box, Point } from './walk';

export type PenPigState = 'roam' | 'sit' | 'sleep' | 'shelter' | 'eat' | 'happy';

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
  gateOpen: boolean; // 前方木柵欄門是否開啟（預設開啟讓好天氣小豬自由進出，按 E 可開關）
  feedLeft: number; // 飼料槽剩餘飽足時間（秒）
  badWeather: boolean;
}

export const PIG_PEN_OFFSET: Point = { x: 6.75, z: 0.55 };
export const PIG_PEN_HALF = { x: 2.15, z: 2.1 };
export const PIG_GATE_HALF_W = 0.58; // 北側前門開口寬度（-0.58 ~ +0.58）
export const PIG_TROUGH_LOCAL: Point = { x: 1.38, z: -1.1 };

const GATE_IN: Point = { x: 0, z: -PIG_PEN_HALF.z + 0.48 };
const GATE_OUT: Point = { x: 0, z: -PIG_PEN_HALF.z - 0.5 };
const MIN_PIG_DIST = 0.85;

export function pigPenCenter(home: Home): Point {
  return {
    x: home.center.x + PIG_PEN_OFFSET.x,
    z: home.center.z + PIG_PEN_OFFSET.z,
  };
}

function insideTrough(p: Point): boolean {
  return Math.abs(p.x - PIG_TROUGH_LOCAL.x) < 0.42 && Math.abs(p.z - PIG_TROUGH_LOCAL.z) < 0.58;
}

function pushOutOfTrough(p: { x: number; z: number }): void {
  const halfX = 0.38;
  const halfZ = 0.54;
  const dx = p.x - PIG_TROUGH_LOCAL.x;
  const dz = p.z - PIG_TROUGH_LOCAL.z;
  if (Math.abs(dx) < halfX && Math.abs(dz) < halfZ) {
    const ox = halfX - Math.abs(dx);
    const oz = halfZ - Math.abs(dz);
    if (ox < oz) {
      p.x = PIG_TROUGH_LOCAL.x + (dx >= 0 ? halfX : -halfX);
    } else {
      p.z = PIG_TROUGH_LOCAL.z + (dz >= 0 ? halfZ : -halfZ);
    }
  }
}

function randomInnerSpot(rng: () => number): Point {
  for (let tries = 0; tries < 8; tries++) {
    const cand = {
      x: -1.65 + rng() * 3.3,
      z: -1.55 + rng() * 1.95,
    };
    if (!insideTrough(cand)) return cand;
  }
  return { x: -0.9, z: -0.4 };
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
  // 6 隻小豬一開始就分散在豬圈內外各角落（絕不重疊），同時有坐著、躺睡、移動、吃飼料四種狀態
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
    { name: '粉粉', x: -1.35, z: -0.35, heading: Math.PI + 0.35, state: 'roam', target: { x: -1.05, z: -1.45 }, scale: 0.50, tint: 0xffb3c1 },
    { name: '胖胖', x: -0.1, z: 0.35, heading: Math.PI - 0.2, state: 'sleep', target: { x: -0.1, z: 0.35 }, scale: 0.56, tint: 0xf6a69e },
    { name: '小花', x: 0.95, z: -1.1, heading: Math.PI * 0.5, state: 'eat', target: { x: 0.95, z: -1.1 }, scale: 0.46, tint: 0xf4cfa8 },
    { name: '麻糬', x: -1.15, z: -1.42, heading: Math.PI - 0.4, state: 'sit', target: { x: -1.15, z: -1.42 }, scale: 0.48, tint: 0xffe4e8 },
    { name: '布丁', x: 1.15, z: -2.68, heading: Math.PI + 0.5, state: 'sleep', target: { x: 1.15, z: -2.68 }, scale: 0.51, tint: 0xf7d09c },
    { name: '黑糖', x: -0.95, z: -2.75, heading: Math.PI - 0.6, state: 'roam', target: { x: 0.25, z: -2.95 }, scale: 0.53, tint: 0xd9a282 },
  ];

  return {
    center,
    gateOpen: true,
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

/** 豬圈四面木圍欄碰撞方框（開門時北門開口可通行，關門時全封閉）。 */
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

export function nearHomePigPenGate(pen: HomePigPen | null, p: Point, feetY = 0): boolean {
  if (!pen || feetY > 0.65) return false;
  const gx = pen.center.x;
  const gz = pen.center.z - PIG_PEN_HALF.z;
  return Math.hypot(p.x - gx, p.z - gz) <= 1.55;
}

export function nearHomePigPen(pen: HomePigPen | null, p: Point, feetY = 0): boolean {
  if (!pen || feetY > 0.65) return false;
  return Math.hypot(p.x - pen.center.x, p.z - pen.center.z) <= 3.65
    || pen.pigs.some((pig) => Math.hypot(p.x - (pen.center.x + pig.x), p.z - (pen.center.z + pig.z)) <= 1.35);
}

export function toggleHomePigPenGate(pen: HomePigPen): string {
  pen.gateOpen = !pen.gateOpen;
  return pen.gateOpen
    ? '🚪 打開了豬圈柵欄門！好天氣時小豬們可以自由走出來散步囉～🐷'
    : '🚪 關上了豬圈柵欄門，把豬圈圍好了！';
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

/** 確保 6 隻小豬彼此保持間距、絕不重疊在一起（下雨躲屋內時略微緊密取暖，平時寬鬆分散）。 */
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

  for (let i = 0; i < pen.pigs.length; i++) {
    const pig = pen.pigs[i]!;

    // 1) 開心互動中：原地跳躍一會兒
    if (pig.state === 'happy') {
      pig.moving = false;
      pig.timer -= step;
      if (pig.timer <= 0) {
        pig.state = badWeather ? 'shelter' : 'roam';
        pig.timer = 2.5 + rng() * 3.5;
      }
      continue;
    }

    // 2) 飼料槽倒滿飼料時：分開站好圍在飼料槽旁吃飯（全天候都可以吃）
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

    // 3) 全天候自由分散活動（晴天、下雨、下雪都能出門亂晃或隨地躺睡；想休息時自己決定在外面睡或走回豬圈屋睡）
    const pickNextSpot = (): Point =>
      pickSpacedSpot(pen.pigs, pig.id, () => {
        const r = rng();
        if (pen.gateOpen) {
          const outsideChance = badWeather ? 0.40 : 0.52;
          const shelterChance = badWeather ? 0.35 : 0.16;
          if (r < outsideChance) return randomOutsideSpot(rng);
          if (r < outsideChance + shelterChance) return randomShelterSpot(i, rng);
          return randomInnerSpot(rng);
        }
        // 柵欄門關著時，只會在豬圈內與豬圈屋之間自由活動
        return r < (badWeather ? 0.45 : 0.25) ? randomShelterSpot(i, rng) : randomInnerSpot(rng);
      });

    if (pig.state === 'sit' || pig.state === 'sleep' || pig.state === 'eat' || pig.state === 'shelter') {
      pig.moving = false;
      pig.timer -= step;
      if (pig.timer <= 0) {
        pig.state = 'roam';
        assignPigDestination(pig, pickNextSpot());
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
        const inShelter = pig.z > 0.75;
        const r = rng();
        if (inShelter) {
          pig.state = r < 0.65 ? 'sleep' : 'shelter';
          pig.timer = 6 + rng() * 7;
        } else if (r < 0.34) {
          // 在外面草地／雪地或豬圈內直接躺下休息睡覺
          pig.state = 'sleep';
          pig.timer = 7 + rng() * 8;
        } else if (r < 0.58) {
          pig.state = 'sit';
          pig.timer = 5 + rng() * 6;
        } else if (r < 0.72 && !isOutsidePen(pig)) {
          pig.state = 'eat';
          pig.timer = 5 + rng() * 5;
        } else {
          pig.state = 'roam';
          pig.timer = 4 + rng() * 5;
        }
        assignPigDestination(pig, pickNextSpot());
      }
    }
  }

  separatePigs(pen.pigs, pen.feedLeft > 0 ? 0.52 : MIN_PIG_DIST);
  // 確保任何小豬絕不穿越木頭飼料槽
  for (const pig of pen.pigs) pushOutOfTrough(pig);
}

export function petHomePigPen(pen: HomePigPen, playerPos?: Point): string {
  // 只讓離玩家最近的那一隻小豬自然轉頭開心搖晃互動（不再全部 6 隻同時機械起跳）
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
    ? `🐷 摸了摸正在躲雨的「${nearest.name}」，牠滿足地哼哼叫蹭著你的手～💕`
    : `🐷 輕輕摸了摸「${nearest.name}」，牠開心地晃著身子哼哼撒嬌～💕`;
}

export function feedHomePigPen(pen: HomePigPen): string {
  pen.feedLeft = 14;
  return pen.badWeather
    ? '🌽 在豬圈裡放了香噴噴的玉米飼料！等雨停後小豬們就會跑出來大快朵頤～'
    : '🌽 倒了滿滿一槽玉米飼料！小豬們開心地全部衝回來吃飯了～🐷';
}
