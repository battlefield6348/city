import { HOME_STORY, type Home } from './costco';
import type { Point } from './walk';

/** S194：住家一樓寵物豬 Zark 的行為狀態機（純邏輯，與 3D 渲染分離）。 */
// S202：wantout 隨機跑到客廳落地窗旁踱步想出門；outing 玩家打開落地窗時從落地窗出去後院（letPigOut）、mud 在泥巴坑打滾、yard 全身泥巴在後院等人洗、washed 洗乾淨說謝謝、homing 回屋裡
export type PigState = 'wander' | 'eat' | 'sleep' | 'play' | 'watch_tv' | 'happy' | 'angry' | 'sunbathe' | 'wantout' | 'outing' | 'mud' | 'yard' | 'washed' | 'homing';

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
  /** S202 洗澡：身上泥巴 0～1、肥皂泡 0～1、抹過肥皂了沒；route 是照順序走的幾個點（出門、回家）；lift 是場景給的地面高（後院平台、草地）。 */
  mud: number;
  foam: number;
  soaped: boolean;
  route: Point[];
  lift: number;
  /** 陽光照進屋（2026-11-27）：場景給地上最大那塊光斑的中心，晚上、陰天、沒光斑是 null。 */
  sunSpot: Point | null;
  /** 頭上泡泡要不要畫（場景給：人在一樓或後院才畫；泡泡是網頁元素，不會被樓板擋住，在二樓也看得到）。 */
  showBubble: boolean;
}

// S202 出門的路與後院泥巴池（住家本地座標）：走客廳南面通往泳池的折疊門出去，
// 沿落地窗外的平台走道（牆與泳池之間，泳池同日往南移讓出約 0.53）往西，到泳池西邊那條平台（x −3.2～−2.2、z 2.54～3.79）上的泥巴池；
// 住家南邊平台外不到 0.3 就是馬路、四周都是柏油，沒有草地，泥巴池做成嵌在平台上的木框池。
// 噴壺立在泥巴池東南、靠泳池那側，水管捲盤靠在西南角。2026-11-27 使用者：不用另外做寵物小門，打開落地窗就好
// 折疊門同日往西加寬到 x −2.95～−0.3（costco.ts 的 HOME_POOL_DOOR），Zark 走西段直接出去到泥巴池
const PIG_DOOR_IN = { x: -2.45, z: 2.05 };
const PIG_DOOR = { x: -2.45, z: 2.4 };
const PIG_DOOR_OUT = { x: -2.45, z: 2.75 };
const PIG_DECK_WEST = { x: -2.6, z: 2.85 };
const PIG_WAIT = [{ x: -2.25, z: 2.0 }, { x: -1.6, z: 2.0 }]; // 想出門時在折疊門前來回踱步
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
// 戶外頭上泡泡（2026-11-27 使用者：比照同事 S199 摸 Zark 的提示句——旁白「Zark＋動作或感受＋表情符號」，不是豬自己說話）
const DIRTY_LINE = 'Zark 全身髒兮兮，眼巴巴地看著噴壺 🛁';
const WASH_LINES = { mud: 'Zark 被水沖得瞇起眼睛 💦', soap: 'Zark 全身冒出香香的泡泡 🫧', rinse: 'Zark 抖了抖身上的泡泡 💦' } as const;
// 洗澡速度（每秒）：沖泥巴、抹肥皂、沖泡泡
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

/** 噴到 Zark：kind 是噴水或噴肥皂，回傳這一步用得上沒有（用錯東西不算）。洗完換 washed 並說謝謝。 */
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
      pig.target = null;
      pig.bubble = 'Zark 開心地甩乾身體，蹭了蹭你的腳！💕';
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

/** 玩家打開落地窗（2026-11-27 使用者：人把門打開，豬就跑到後院）：在屋裡、沒在生氣就衝出去，回傳有沒有出門。 */
export function letPigOut(pig: HomePig): boolean {
  if (pigOutside(pig) || pig.state === 'angry') return false;
  startOuting(pig);
  pig.bubble = '🐽！';
  return true;
}

/** 照 route 一個點一個點走，走完回 true。 */
function followRoute(pig: HomePig, speed: number, dt: number): boolean {
  const next = pig.route[0];
  if (!next) return true;
  if (moveToward(pig, next, speed, dt)) pig.route.shift();
  return pig.route.length === 0;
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
    bubble: '',
    mud: 0,
    foam: 0,
    soaped: false,
    route: [],
    lift: 0,
    sunSpot: null,
    showBubble: true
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
  // 隨機事件（同日使用者）：跑到落地窗前踱步、頭上說想出門，等人來開門；切原本散步那段的前 0.1，吃飯睡覺玩的機率不變
  // 曬太陽（2026-11-27 使用者：陽光照進來時豬會找室內陽光處稍微躺著曬太陽）：有光斑時切原本散步那段的 0.62～0.76
  if (pig.sunSpot && roll >= 0.62 && roll < 0.76) {
    pig.state = 'sunbathe';
    pig.target = { ...pig.sunSpot };
    pig.timer = 10 + rng() * 6;
    pig.bubble = 'Zark 趴在陽光下瞇起眼睛 ☀️';
    return;
  }
  if (roll >= 0.52 && roll < 0.62) {
    pig.state = 'wantout';
    pig.target = { ...PIG_WAIT[0]! };
    pig.timer = 25;
    pig.bubble = 'Zark 在落地窗前走來走去，好像想出去玩 🚪';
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
  opts: { tvWatching: boolean; rng?: () => number; doorOpen?: boolean }
): void {
  const stepDt = Math.max(0, Math.min(0.25, dt));
  const rng = opts.rng ?? Math.random;
  pig.clock += stepDt;
  pig.animTime += stepDt;
  pig.petTimes = pig.petTimes.filter((t) => pig.clock - t <= PIG_PET_WINDOW);

  // S202 想出門：在落地窗前來回踱步；門開著就出去，等太久沒人開就算了
  if (pig.state === 'wantout') {
    if (opts.doorOpen) {
      letPigOut(pig);
      return;
    }
    pig.timer -= stepDt;
    if (pig.target && moveToward(pig, pig.target, WALK_SPEED, stepDt)) {
      pig.target = { ...(pig.target.x === PIG_WAIT[0]!.x ? PIG_WAIT[1]! : PIG_WAIT[0]!) };
    }
    if (pig.timer <= 0) chooseNextIdle(pig, () => 0.99);
    return;
  }
  // S202 後院：出門 → 滾泥巴 → 等人洗 → 洗完說謝謝 → 回屋裡；在外面不跑去看電視
  if (pig.state === 'outing') {
    if (followRoute(pig, WALK_SPEED, stepDt)) {
      pig.state = 'mud';
      pig.timer = MUD_SECONDS;
      pig.bubble = 'Zark 在泥巴裡滾來滾去 🐽';
    }
    return;
  }
  if (pig.state === 'mud') {
    pig.moving = false;
    pig.heading += stepDt * 3.2; // 在泥巴裡打滾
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
    // 全身泥巴在泥巴坑附近晃，等人來洗（洗到一半停下來讓人沖）
    pig.timer -= stepDt;
    if (pig.foam > 0 || pig.mud < 1) {
      pig.moving = false; // 洗到一半停下來讓人沖（泡泡由 sprayPig 照步驟換）
    } else if (pig.target && !moveToward(pig, pig.target, WALK_SPEED * 0.7, stepDt)) {
      // 走著
    } else if (pig.timer <= 0) {
      pig.target = { ...YARD_POINTS[Math.floor(rng() * YARD_POINTS.length) % YARD_POINTS.length]! };
      pig.timer = 4 + rng() * 3;
    }
    if (pig.mud >= 1 && pig.foam <= 0) pig.bubble = DIRTY_LINE; // 還沒開始洗
    return;
  }
  if (pig.state === 'washed') {
    // 洗乾淨：開心蹦跳說謝謝，然後自己回屋裡
    pig.moving = false;
    pig.timer -= stepDt;
    if (pig.timer <= 0) {
      pig.state = 'homing';
      pig.route = [PIG_DECK_WEST, PIG_DOOR_OUT, PIG_DOOR, PIG_DOOR_IN, PIG_WAYPOINTS[0]!].map((p) => ({ ...p }));
      pig.bubble = '💕';
    }
    return;
  }
  if (pig.state === 'homing') {
    if (followRoute(pig, WALK_SPEED, stepDt)) chooseNextIdle(pig, () => 0.99); // 剛回家先散步，不馬上又出門
    return;
  }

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

  if (pig.state === 'sunbathe') {
    if (!pig.sunSpot) { // 太陽下山或變陰天
      chooseNextIdle(pig, rng);
      return;
    }
    if (pig.target && !moveToward(pig, pig.target, WALK_SPEED, stepDt)) return;
    pig.target = null;
    pig.moving = false;
    pig.timer -= stepDt;
    if (pig.timer <= 0) chooseNextIdle(pig, rng);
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
  if (pigOutside(pig)) {
    // 在後院（S202）：全身泥巴摸不得，提醒去拿噴壺；其他時候不打斷牠
    return { reaction: 'happy', message: pig.mud > 0 || pig.foam > 0 ? 'Zark 全身泥巴！去泥巴坑旁邊拿噴壺幫牠洗澡吧 🚿' : 'Zark 開心地哼哼叫 🐷' };
  }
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
