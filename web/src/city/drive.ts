import { grow, landingSpot, moveWithin, PLAYER_RADIUS, type Box, type Point } from './walk';

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

// 開車的移動：純函式，不碰 Three.js。油門、煞車／倒車、轉向、手煞車側滑；撞建築沿牆滑（跟行走同一套方框，只是加上車身的外框），
// 撞到別的車就停並回報撞到哪一台（場景用 knock 把它撞開、slide 讓它滑）。heading 0 朝 +z，跟 traffic.ts 的 carPose 一樣。

export const CAR_RADIUS = 0.55; // 車流看前方障礙時把車當成多大的圓（寧可早點停）；碰撞照車身長方形算
export const CAR_HALF_LEN = 0.6; // 車身長約 1.2、寬約 0.6
export const CAR_HALF_W = 0.3;
export const MAX_SPEED = 7.4; // 爆胎時的上限照這個的比例算（FLAT_TOP）；2026-11-06 起車子沒有極速，見 accelAt
const UNIT_KMH = 13.5; // 1 單位/秒 ≈ 時速 13.5 公里（METERS_PER_UNIT 3.75 × 3.6）
export const QUICK_SPEED = 120 / UNIT_KMH; // 時速 120（約 8.9）：這之前加速度固定，汽車約 1 秒到
const HIGH_ACCEL = 0.22; // 過了時速 120 的加速度是起步的幾成，再照 (QUICK_SPEED / 車速)^4 越快加得越慢（120→200 約 10 秒、200→250 再約 23 秒）
export const REVERSE_SPEED = 3;
const ACCEL = 9; // 起步到時速 120 的加速度（2026-11-06 使用者要求：0 到 120 約 1 秒，之後一直加速、越快加得越慢；原本 2.5、極速 100）
const TURN_RATE = 2.2; // 弧度/秒（速度到 TURN_FULL 以上）
const TURN_FULL = 3; // 低於這個速度轉得比較慢，停著不能原地轉

/** 車身的半長、半寬（S43：摩托車比汽車短又窄；Pose 沒帶就是汽車）。 */
export interface Body {
  len: number;
  w: number;
}
export const CAR_BODY: Body = { len: CAR_HALF_LEN, w: CAR_HALF_W };
/** 一種車怎麼開：車身、爆胎時的上限基準 top、起步加速度、轉向（弧度/秒）、低於哪個速度轉得比較慢；cap 是真的極速（現在沒有車設，警車 2026-11-06 起也跟玩家一樣一直加速）。 */
export interface Handling {
  body: Body;
  top: number;
  accel: number;
  cap?: number;
  turnRate: number;
  turnFull: number;
  climb?: number; // 不在路上（草坡）最陡爬得上多少坡度（S143；沒給是 OFFROAD_CLIMB）
}
export const CAR: Handling = { body: CAR_BODY, top: MAX_SPEED, accel: ACCEL, turnRate: TURN_RATE, turnFull: TURN_FULL };
// 摩托車（S43，使用者選「更靈活」）：約 2.2 公尺長、0.9 公尺寬，鑽得過汽車過不去的縫；起步快、轉彎小，極速跟汽車差不多
// 車流的汽車款式（模型檔名；新款只往後加：車款編號在線上同步）；supercar（S45）是使用者加的跑車
export const CAR_MODELS = ['sedan', 'taxi', 'suv', 'van', 'hatchback-sports', 'police', 'delivery', 'supercar'];
export const MOTO_VARIANT = CAR_MODELS.length; // 摩托車排在所有汽車後面（車流只生汽車）
// 極速約時速 110 公里（S54，原本 15）
export const MOTO: Handling = { body: { len: 0.3, w: 0.12 }, top: 8.15, accel: 10, turnRate: 3.4, turnFull: 1.5 };
export const AE86_VARIANT = MOTO_VARIANT + 1;
export const NSR_VARIANT = MOTO_VARIANT + 2;
// 腳踏車（S158，海邊自行車道）：公路車約 1.8 公尺長；踩起來極速約時速 30（cap，不像機動車一直加速）、起步慢、轉得急。
// 兩輪的騎法（傾斜、騎士、後座、一條輪胎痕）跟摩托車一樣，所以 isMotorcycle 也算它；要分開看時用 isBicycle
export const BICYCLE_VARIANT = MOTO_VARIANT + 3;
export const BICYCLE: Handling = { body: { len: 0.24, w: 0.08 }, top: 2.2, accel: 1.6, cap: 2.2, turnRate: 3.4, turnFull: 0.8, climb: 0.35 };
export const isBicycle = (variant: number | null | undefined) => variant === BICYCLE_VARIANT;
// 滑板車（S158，使用者追加）：踢的、約 0.9 公尺長，極速約時速 22；站著騎（騎士照 isScooter 換站姿、一腳往後踢）
export const SCOOTER_VARIANT = MOTO_VARIANT + 4;
export const SCOOTER: Handling = { body: { len: 0.12, w: 0.06 }, top: 1.6, accel: 1.1, cap: 1.6, turnRate: 3.4, turnFull: 0.6, climb: 0.25 };
export const isScooter = (variant: number | null | undefined) => variant === SCOOTER_VARIANT;
// 辦公椅（S163，OFFICE 室內）：約 0.65 公尺寬、極速約時速 18；幾乎能原地轉（turnFull 很小）、抓地弱好甩；只在 OFFICE 房間裡騎（CityScene.driveChair）
export const CHAIR_VARIANT = MOTO_VARIANT + 5;
export const CHAIR: Handling = { body: { len: 0.09, w: 0.09 }, top: 1.3, accel: 2.2, cap: 1.3, turnRate: 4, turnFull: 0.05 };
export const isChair = (variant: number | null | undefined) => variant === CHAIR_VARIANT;
// 馬（S197，調查兵團角色叫的）：排在所有車款最後（VEHICLES 的 horse）；約 2.6 公尺長，跑起來約時速 70、起步快、轉得急、草坡爬得上去
export const HORSE_VARIANT = MOTO_VARIANT + 8;
export const HORSE: Handling = { body: { len: 0.32, w: 0.1 }, top: 5.2, accel: 5, cap: 5.2, turnRate: 3.2, turnFull: 0.9, climb: 0.6 };
export const isHorse = (variant: number | null | undefined) => variant === HORSE_VARIANT;
/** 人力的（腳踏車、滑板車、辦公椅），還有馬：沒有大燈、H 是車鈴、撞人只推開、哪裡都能下車。 */
export const isPedaled = (variant: number | null | undefined) => isBicycle(variant) || isScooter(variant) || isChair(variant) || isHorse(variant);
// 小綿羊（S226 台灣常見車款）：接在展廳六台車後面（CityScene 的 TAIWAN_CARS 第一款，載入時檢查編號對得上）；騎法同摩托車
export const SCOOTER125_VARIANT = MOTO_VARIANT + 15;
export const isMotorcycle = (variant: number | null | undefined) => variant === MOTO_VARIANT || variant === NSR_VARIANT || variant === SCOOTER125_VARIANT || isPedaled(variant);
export const handlingOf = (variant: number) => (isHorse(variant) ? HORSE : isBicycle(variant) ? BICYCLE : isScooter(variant) ? SCOOTER : isChair(variant) ? CHAIR : isMotorcycle(variant) ? MOTO : CAR);
const LEAN = 0.05; // 摩托車轉彎傾斜：每（弧度/秒 × 單位/秒）傾斜幾弧度
export const MAX_LEAN = 0.6;

/** 摩托車轉彎往內傾的角度（繞車頭方向轉，正的是往右傾；往左轉 yawRate 是正的、往左傾）。 */
export function lean(yawRate: number, speed: number): number {
  return clamp(-yawRate * speed * LEAN, -MAX_LEAN, MAX_LEAN);
}
/** 踩油門時的加速度：時速 120 以前固定，之後越快越小、但不會到 0（沒有極速）。 */
export function accelAt(v: number, h: Handling): number {
  return v < QUICK_SPEED ? h.accel : h.accel * HIGH_ACCEL * (QUICK_SPEED / v) ** 4;
}
export const BRAKE = 16;
const DRAG = 4; // 放開油門時每秒少多少
export const KILL_SPEED = 1.5; // 撞到人時車速超過這個會撞死（約 20 公里/時；S33 使用者決定慢的只推開）
const KNOCK = 0.5; // 被撞的車拿到撞上時車速的幾成（兩台車差不多重，大約平分；0.9 時最高速撞上去會滑約 50 公尺，使用者回報太遠）
const KNOCK_SPIN = 0.5; // 偏離車頭方向撞時轉多快（乘上被撞的速度）
const BOUNCE = 0.3; // 撞牆時往回彈被擋掉速度的幾成（S55）
const BOUNCE_MIN = 0.5; // 被擋掉的速度比這個小（擦過去）就不彈
export const COAST_FRICTION = 2.5; // 跳車後車子自己往前滑（S55）：每秒少多少速度，時速 100 約滑 40 公尺
const FRICTION = 10; // 滑行每秒少多少速度（輪胎磨地面：最高速撞上去約滑 9 公尺、時速 80 公里約 2 公尺）
const SPIN_DRAG = 3; // 轉速每秒少幾成
const HANDBRAKE = 3.5; // 拉手煞車時車速每秒少多少（不吃油門）；S125 使用者要甩尾像跑跑卡丁車一樣順，從 7 調輕，甩的時候不會一下掉太多速
const DRIFT_TURN = 1.6; // 拉手煞車時轉向是平常的幾倍
const GRIP = 10; // 側滑速度每秒最多收回幾成（沒拉手煞車；慢的時候很快拉正）
// 放開手煞車後側滑收回的時間常數（秒）＝這個 × 整體車速（往前與側滑合起來）（S125 使用者要求：慣性跟速度成正比慢慢回正，不要一放開就打正）：
// 時速約 135（10）約 0.6 秒、更快更久；慢到 1/(GRIP × 這個) 以下就照 GRIP
const RECOVER_PER_SPEED = 0.06;
// 坡度（S125 使用者回報爬山越爬越快：原本速度只算水平、也沒有重力）：速度改成沿坡面，重力沿坡面那一份拉著車
export const GRADE_G = 4; // 場景單位／秒²（同 airborne 的 CAR_GRAVITY）
export const OFFROAD_CLIMB = 0.7; // 汽車、機車在草坡上最陡爬得上的坡度（約 35°，S143 使用者選「太陡爬不上」）
const MAX_GRADE = 1.5; // 坡度（高 ÷ 水平）超過這個當成這麼陡（路緣、階梯那一格的跳動不要算成懸崖）
const DRIFT_GRIP = 1.2; // 拉手煞車時側滑速度每秒收回幾成

export interface DriveState {
  x: number;
  z: number;
  heading: number;
  speed: number; // 往車頭方向為正，倒車為負
  slip: number; // 側滑速度：往車的左邊（heading 0 時是 +x）為正
  // 拉手煞車那一刻是往前（1）還是倒車（-1），放開前方向盤都照這個方向轉；沒拉時沒有
  drift?: 1 | -1;
  // 被撞得打轉的轉速（rad/s，heading 往 +x 轉為正）：轉著的時候輪胎抓不住，側滑照手煞車的抓地力收（rammed 給的）
  spin?: number;
}

export interface DriveInput {
  throttle: number; // 1 油門、-1 煞車／倒車
  steer: number; // 1 往左（往前開時車頭往 +x 偏）、-1 往右
  handbrake?: boolean;
  flats?: number; // 爆掉的輪胎（S35，位元同 combat.ts 的 carTire：1 左前、2 右前、4 左後、8 右後）
  t?: number; // 現在幾秒（爆胎的方向盤亂晃用）
  air?: boolean; // 輪子離地（S50 飛起來）：油門、煞車、阻力都沒作用，往前的速度保持（2026-11-06 使用者回報空中減速太快）
  grade?: number; // 車頭方向的坡度（每水平 1 單位升多少，上坡正）；沒給是平地
  offroad?: boolean; // 輪子在草坡上（S143）：坡越陡引擎出力越少，超過 Handling.climb 爬不上
}

const FLAT_TOP = [1, 0.55, 0.35, 0.2, 0.08]; // 爆了幾個輪胎剩幾成最高速（全爆約時速 15 公里；原本每個少兩成，使用者回報全爆也不夠慢）
const FLAT_PULL = 0.3; // 一邊爆胎時方向盤往那邊偏多少（1 是打滿）
const FLAT_WOBBLE = 0.15; // 每爆一個，方向盤亂晃多少（左右對稱爆也不會抵消，使用者回報打第二個像沒破）
const WOBBLE_HZ = 1.3;

/** 爆胎的影響：最高速、方向盤往哪邊偏（+ 往左）、亂晃的幅度。 */
export function flatEffect(flats = 0, top = MAX_SPEED): { top: number; pull: number; wobble: number } {
  const bit = (b: number) => (flats & b ? 1 : 0);
  const left = bit(1) + bit(4);
  const right = bit(2) + bit(8);
  return { top: top * FLAT_TOP[left + right]!, pull: (left - right) * FLAT_PULL, wobble: (left + right) * FLAT_WOBBLE };
}

export type Pose = Point & { heading: number; body?: Body };

/** 車頭朝 heading 時車身的外框（沿兩個軸的半寬）：汽車順著路開是 0.3 × 0.6，斜的時候比較寬。 */
export function carExtent(heading: number, body = CAR_BODY): Point {
  const s = Math.abs(Math.sin(heading));
  const c = Math.abs(Math.cos(heading));
  return { x: s * body.len + c * body.w, z: c * body.len + s * body.w };
}

/** 點 p 碰到車身（旋轉長方形往外加 pad）。 */
export function touchesCar(p: Point, car: Pose, pad: number): boolean {
  const dx = p.x - car.x;
  const dz = p.z - car.z;
  const s = Math.sin(car.heading);
  const c = Math.cos(car.heading);
  const b = car.body ?? CAR_BODY;
  return Math.abs(dx * s + dz * c) < b.len + pad && Math.abs(dx * c - dz * s) < b.w + pad;
}

// 兩台車的車身（旋轉長方形）有沒有重疊：分離軸，四條邊的方向都投影不開才算重疊
export function carsOverlap(a: Pose, b: Pose): boolean {
  const axes = [a.heading, b.heading].flatMap((h) => [{ x: Math.sin(h), z: Math.cos(h) }, { x: Math.cos(h), z: -Math.sin(h) }]);
  const half = (p: Pose, n: Point) => {
    const { len, w } = p.body ?? CAR_BODY;
    return len * Math.abs(Math.sin(p.heading) * n.x + Math.cos(p.heading) * n.z) + w * Math.abs(Math.cos(p.heading) * n.x - Math.sin(p.heading) * n.z);
  };
  return axes.every((n) => Math.abs((b.x - a.x) * n.x + (b.z - a.z) * n.z) < half(a, n) + half(b, n));
}

// 斜放的車身（長方形）碰到軸對齊的方框沒有：分離軸（x、z、車頭、車側四個方向都分不開才算碰到）
function bodyHitsBox(p: Point, heading: number, body: Body, b: Box): boolean {
  const f = { x: Math.sin(heading), z: Math.cos(heading) };
  const l = { x: f.z, z: -f.x };
  const hx = (b.maxX - b.minX) / 2;
  const hz = (b.maxZ - b.minZ) / 2;
  const dx = (b.minX + b.maxX) / 2 - p.x;
  const dz = (b.minZ + b.maxZ) / 2 - p.z;
  const GAP = 1e-3; // 貼到 1 毫米內就算碰到：停下來留一點縫，下一步才不會算成已經在方框裡
  if (Math.abs(dx) >= body.len * Math.abs(f.x) + body.w * Math.abs(l.x) + hx + GAP) return false;
  if (Math.abs(dz) >= body.len * Math.abs(f.z) + body.w * Math.abs(l.z) + hz + GAP) return false;
  if (Math.abs(dx * f.x + dz * f.z) >= body.len + hx * Math.abs(f.x) + hz * Math.abs(f.z) + GAP) return false;
  return Math.abs(dx * l.x + dz * l.z) < body.w + hx * Math.abs(l.x) + hz * Math.abs(l.z) + GAP;
}

/**
 * 開一步：照車身真正的形狀（斜放的長方形）判斷碰撞，走到碰到前那一點（二分逼近，高速時不會離牆一步就停），
 * 剩下的沿 x 或 z 滑（擦牆）。S55 前是把車身的軸對齊外框加到方框上，斜著開時外框比車身大一圈，使用者回報看起來沒碰到桿子卻卡住。
 * 轉向讓車身轉進方框（起點就碰到）時照舊推到最近那一面外，不然會一路穿牆。
 */
// 回傳的 t 是碰到前走了幾成（沒碰到是 1）：撞擊力道照它換算回撞上去那一刻的速度
export function moveCar(p: Point, dx: number, dz: number, heading: number, body: Body | undefined, boxes: readonly Box[], bounds: Box): Point & { t: number } {
  const b = body ?? CAR_BODY;
  const inBounds = (q: Point) => ({ x: clamp(q.x, bounds.minX + PLAYER_RADIUS, bounds.maxX - PLAYER_RADIUS), z: clamp(q.z, bounds.minZ + PLAYER_RADIUS, bounds.maxZ - PLAYER_RADIUS) });
  // 這一步車身中心只會在起點、終點（夾進邊界前後）圍起來的範圍裡；離那範圍超過車身半長＋半寬的方框怎樣都碰不到，先濾掉
  // （下面二分逼近、沿牆滑要比好幾十次，原本每次都跟全城的方框比：開車每格約 2.3 ms）
  const to = { x: p.x + dx, z: p.z + dz };
  const xs = [p.x, to.x, inBounds(p).x, inBounds(to).x];
  const zs = [p.z, to.z, inBounds(p).z, inBounds(to).z];
  const e = b.len + b.w + 0.01;
  const minX = Math.min(...xs) - e, maxX = Math.max(...xs) + e, minZ = Math.min(...zs) - e, maxZ = Math.max(...zs) + e;
  const near = boxes.filter((o) => o.maxX > minX && o.minX < maxX && o.maxZ > minZ && o.minZ < maxZ);
  const hit = (q: Point) => near.some((o) => bodyHitsBox(q, heading, b, o));
  if (hit(p)) {
    const grown = grow(boxes, carExtent(heading, body));
    return { ...landingSpot(moveWithin(p, dx, dz, grown, bounds), grown, bounds), t: -1 }; // t −1：被推出來的，不算撞擊（drive 不換算、不彈）
  }
  // 從 from 沿 (mx, mz) 最多走得到幾成
  const reach = (from: Point, mx: number, mz: number) => {
    if (!hit(inBounds({ x: from.x + mx, z: from.z + mz }))) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2;
      if (hit(inBounds({ x: from.x + mx * mid, z: from.z + mz * mid }))) hi = mid;
      else lo = mid;
    }
    return lo;
  };
  const t = reach(p, dx, dz);
  let q = inBounds({ x: p.x + dx * t, z: p.z + dz * t });
  if (t < 1) {
    const rx = dx * (1 - t);
    const rz = dz * (1 - t);
    q = inBounds({ x: q.x + rx * reach(q, rx, 0), z: q.z });
    q = inBounds({ x: q.x, z: q.z + rz * reach(q, 0, rz) });
  }
  return { ...q, t };
}

/** 被撞開、正在滑的車：速度（單位/秒）與轉速（弧度/秒）。 */
export interface Slide {
  vx: number;
  vz: number;
  spin: number;
  roll?: 1; // 沒人開、自己往前滑（S55 跳車）：輪子在轉，用比較小的 COAST_FRICTION
}

/** 開 dt 秒；hit 是這格撞到 others 裡的哪一台（沒撞到是 null）。boxes 是沒加半徑的擋路方框（blockers(layout, 0)）；others 是別的車（車身碰到就不再靠近）。 */
export function drive(
  s: DriveState,
  input: DriveInput,
  dt: number,
  boxes: readonly Box[],
  bounds: Box,
  others: Pose[],
  h: Handling = CAR
): DriveState & { hit: number | null; impact: number } {
  const handbrake = !!input.handbrake;
  const flat = flatEffect(input.flats, h.top);
  const wobble = flat.wobble * Math.sin((input.t ?? 0) * WOBBLE_HZ * 2 * Math.PI);
  const steer = clamp(input.steer + flat.pull + wobble, -1, 1);
  let speed = s.speed;
  // 上限：爆胎照 FLAT_TOP 的比例、警車有自己的極速，其他沒有
  const cap = Math.min(h.cap ?? Infinity, input.flats ? flat.top : Infinity);
  // 草坡上往坡上開（S143）：引擎出力乘 1 − (坡度 ÷ 爬坡上限)²，到上限是 0、只剩重力把車拉下去；倒車往坡上一樣
  const grade = input.air ? 0 : clamp(input.grade ?? 0, -MAX_GRADE, MAX_GRADE);
  const traction = (up: number) => (input.offroad && up > 0 ? Math.max(0, 1 - (up / (h.climb ?? OFFROAD_CLIMB)) ** 2) : 1);
  if (input.air) speed = s.speed;
  else if (handbrake) speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - HANDBRAKE * dt);
  else if (input.throttle > 0) speed = speed < 0 ? Math.min(0, speed + BRAKE * dt) : Math.min(cap, speed + accelAt(speed, h) * (flat.top / h.top) * traction(grade) * dt);
  else if (input.throttle < 0) speed = speed > 0 ? Math.max(0, speed - BRAKE * dt) : Math.max(-REVERSE_SPEED, speed - h.accel * traction(-grade) * dt);
  else speed = Math.sign(speed) * Math.max(0, Math.abs(speed) - DRAG * dt);
  if (speed > cap) speed = Math.max(cap, speed - BRAKE * dt); // 開很快時被打爆：慢慢掉到爆胎的最高速
  // 坡度：重力沿坡面那一份（上坡往後拉、下坡往前推）；停著沒踩油門、坡又不夠陡到贏過阻力時不動，不然會在坡上一直慢慢溜
  const pull = (GRADE_G * grade) / Math.sqrt(1 + grade * grade);
  if (pull && (input.throttle || Math.abs(speed) > 0.3 || Math.abs(pull) > DRAG)) speed -= pull * dt;
  const level = 1 / Math.sqrt(1 + grade * grade); // 沿坡面走 1，水平只走這麼多
  // 倒車時 speed 是負的，方向盤自然反過來；側滑中車身打橫、往前的速度很小，轉向改看整體速度。
  // 甩尾時方向照拉手煞車那一刻記下的 drift：車身轉過 90 度後 speed 變負，跟著 speed 的正負會把方向盤反過來，車頭每格左右抖
  const drift = handbrake ? (s.drift ?? (s.speed < 0 ? -1 : 1)) : undefined;
  const turnSpeed = drift ? drift * Math.hypot(speed, s.slip) : speed;
  const heading = s.heading + steer * h.turnRate * (handbrake ? DRIFT_TURN : 1) * dt * clamp(turnSpeed / h.turnFull, -1, 1) + (s.spin ?? 0) * dt;
  let spin = (s.spin ?? 0) * Math.max(0, 1 - SPIN_DRAG * dt);
  if (Math.abs(spin) < 0.05) spin = 0;
  let slip = s.slip;
  if (handbrake || s.spin) {
    // 後輪鎖死：車照原本的方向滑，車身轉過去的那部分變成側滑
    const vx = Math.sin(s.heading) * speed + Math.cos(s.heading) * slip;
    const vz = Math.cos(s.heading) * speed - Math.sin(s.heading) * slip;
    speed = vx * Math.sin(heading) + vz * Math.cos(heading);
    slip = (vx * Math.cos(heading) - vz * Math.sin(heading)) * Math.max(0, 1 - DRIFT_GRIP * dt);
  } else slip *= Math.max(0, 1 - Math.min(GRIP, 1 / (RECOVER_PER_SPEED * Math.max(Math.hypot(speed, slip), 1e-3))) * dt); // 照整體速度（打橫滑的時候往前的速度很小，只看它會一下就打正）
  const f = { x: Math.sin(heading), z: Math.cos(heading) };
  const l = { x: f.z, z: -f.x };
  let p = moveCar(s, (f.x * speed * level + l.x * slip) * dt, (f.z * speed * level + l.z * slip) * dt, heading, h.body, boxes, bounds);
  const hit = hitCar(s, { ...p, heading, body: h.body }, others);
  if (hit >= 0) p = { x: s.x, z: s.z, t: 0 };
  // 被擋住時只剩實際走得出去的那部分：正面撞到歸零，斜著擦牆變慢；側滑撞牆一樣。
  // 撞擊力道 impact（S55）＝被擋掉的速度；撞到牆、建築、桿子（不是別的車，那邊由 knock 推開）照力道往回彈 BOUNCE
  let impact = 0;
  if (dt > 0) {
    const ax = (p.x - s.x) / dt;
    const az = (p.z - s.z) / dt;
    const forward = (ax * f.x + az * f.z) / level; // 換回沿坡面的速度再跟 speed 比
    const side = ax * l.x + az * l.z;
    // 差不到 1e-6 是浮點誤差，不算被擋
    let [lostF, lostS] = [Math.abs(forward) < Math.abs(speed) - 1e-6 ? speed - forward : 0, Math.abs(side) < Math.abs(slip) - 1e-6 ? slip - side : 0];
    // 這一步只有碰到之後那 (1 − t) 被擋掉：除回去才是撞上去那一刻被擋住的速度（不然同樣的撞擊會照碰到的時機忽大忽小）。
    // 不算撞擊的：撞到別的車（自己的全速不是相對速度，由 knock 處理）、轉向讓車身轉進方框被推出來（t −1，審查抓到被放大成全速撞擊、機車一碰牆就甩人）
    const crash = hit < 0 && p.t >= 0;
    const k = crash ? 1 / Math.max(1 - p.t, 0.05) : 1;
    [lostF, lostS] = [clamp(lostF * k, -Math.abs(speed), Math.abs(speed)), clamp(lostS * k, -Math.abs(slip), Math.abs(slip))];
    impact = crash ? Math.hypot(lostF, lostS) : 0;
    // 撞上之後的速度＝撞上去前的速度扣掉被擋住的，撞牆再往回彈（撞車由 knock 處理，不彈）
    const back = impact > BOUNCE_MIN ? 1 + BOUNCE : 1;
    speed -= lostF * back;
    slip -= lostS * back;
  }
  return { x: p.x, z: p.z, heading, speed, slip, ...(drift && { drift }), ...(spin && { spin }), hit: hit >= 0 ? hit : null, impact };
}

/** 撞上 o 那台車時它拿到的速度：沿兩車中心連線、加上一半車頭（倒車是車尾）方向；偏離車頭方向撞會轉，車頭往被推開的那一側甩。 */
export function knock(s: DriveState, o: Point): Slide {
  const f = { x: Math.sin(s.heading), z: Math.cos(s.heading) };
  const back = s.speed < 0 ? -1 : 1;
  // 實際行進方向（往前加側滑；S30 使用者決定打橫滑過去也照這個撞開），沒在動時當成車頭（倒車是車尾）方向
  const vx = f.x * s.speed + f.z * s.slip;
  const vz = f.z * s.speed - f.x * s.slip;
  const speed = Math.hypot(vx, vz);
  const t = speed ? { x: vx / speed, z: vz / speed } : { x: f.x * back, z: f.z * back };
  const len = Math.hypot(o.x - s.x, o.z - s.z) || 1;
  const n = { x: (o.x - s.x) / len, z: (o.z - s.z) / len };
  const dx = n.x + t.x * 0.5;
  const dz = n.z + t.z * 0.5;
  const d = Math.hypot(dx, dz) || 1;
  const v = speed * KNOCK;
  // 撞點在它中心往 −n 的地方，力朝 u：力矩 = r × F，heading 往 +x 轉為正（審查抓到一開始算反，車頭甩回你的路線上）。
  // u 乘回 back：沒側滑時 u 就是車頭方向，倒車撞的轉向跟 S29 一樣
  const u = { x: t.x * back, z: t.z * back };
  return { vx: (dx / d) * v, vz: (dz / d) * v, spin: (u.z * n.x - u.x * n.z) * v * KNOCK_SPIN };
}

/**
 * 自己開的車被 by（警車）撞上：照兩台車的相對速度用 knock 算分到的速度與轉速，加進自己的車速、側滑、轉速
 * （使用者回報被警車撞像撞到山，原本只加一點側滑、下一格就被抓地力收掉）。沒在靠近（相對速度往外）就不變。
 */
export function rammed(me: DriveState, by: DriveState): DriveState {
  const vel = (s: DriveState) => ({ x: Math.sin(s.heading) * s.speed + Math.cos(s.heading) * s.slip, z: Math.cos(s.heading) * s.speed - Math.sin(s.heading) * s.slip });
  const a = vel(by);
  const b = vel(me);
  const [rx, rz] = [a.x - b.x, a.z - b.z];
  if (rx * (me.x - by.x) + rz * (me.z - by.z) <= 0) return me;
  const [fx, fz] = [Math.sin(by.heading), Math.cos(by.heading)];
  const k = knock({ ...by, speed: rx * fx + rz * fz, slip: rx * fz - rz * fx }, me);
  const [mx, mz] = [Math.sin(me.heading), Math.cos(me.heading)];
  return { ...me, speed: me.speed + k.vx * mx + k.vz * mz, slip: me.slip + k.vx * mz - k.vz * mx, spin: (me.spin ?? 0) + k.spin };
}

/** 又被撞到一次時用哪個滑行速度：原本在滑而且比較快就照舊（你追上去再撞一次不會讓它急停；KNOCK 0.5 時你和它一樣快，一定會追上）。 */
/**
 * 擦到高架的護欄（被推回路面 to）：車頭轉成順著護欄、速度只扣掉撞進去的那部分（使用者回報高速公路太卡：
 * 原本每一小步照推多少扣速度，順著彎道擦著護欄開，一秒擦掉大半速度）。幾乎正面撞上去（順著走的成分不到 0.3）就只減速、車頭不轉。
 */
export function scrape(s: DriveState, to: Point): DriveState {
  const nx = to.x - s.x;
  const nz = to.z - s.z;
  const n = Math.hypot(nx, nz);
  if (n < 1e-9) return s;
  const dir = s.speed < 0 ? -1 : 1; // 實際往哪走（倒車是車尾方向）
  const fx = Math.sin(s.heading) * dir;
  const fz = Math.cos(s.heading) * dir;
  const into = (fx * nx + fz * nz) / n; // 負的是往護欄外面衝
  if (into >= 0) return { ...s, x: to.x, z: to.z };
  const tx = fx - (into * nx) / n;
  const tz = fz - (into * nz) / n;
  const along = Math.hypot(tx, tz);
  if (along < 0.3) return { ...s, x: to.x, z: to.z, speed: s.speed * 0.6 };
  return { ...s, x: to.x, z: to.z, heading: Math.atan2(tx * dir, tz * dir), speed: s.speed * along };
}

export function stronger(cur: Slide | undefined, next: Slide): Slide {
  return cur && Math.hypot(cur.vx, cur.vz) >= Math.hypot(next.vx, next.vz) ? cur : next;
}

/** 被撞開的車滑 dt 秒：摩擦減速、邊滑邊轉；撞到建築沿牆滑（被擋的那個方向速度歸零），撞到別的車就停。 */
export function slide(
  p: Pose,
  v: Slide,
  dt: number,
  boxes: readonly Box[],
  bounds: Box,
  others: Pose[]
): { pose: Pose; v: Slide } {
  const speed = Math.hypot(v.vx, v.vz);
  const k = speed > 0 ? Math.max(0, speed - (v.roll ? COAST_FRICTION : FRICTION) * dt) / speed : 0;
  let vx = v.vx * k;
  let vz = v.vz * k;
  const moved = { ...moveCar(p, vx * dt, vz * dt, p.heading, p.body, boxes, bounds), heading: p.heading, body: p.body };
  const to = hitCar(p, moved, others) >= 0 ? p : moved;
  if (dt > 0) {
    if (Math.abs((to.x - p.x) / dt) < Math.abs(vx)) vx = (to.x - p.x) / dt;
    if (Math.abs((to.z - p.z) / dt) < Math.abs(vz)) vz = (to.z - p.z) / dt;
  }
  // 停下來就不再轉；轉速太小直接歸零，才停得下來
  let spin = vx || vz ? v.spin * Math.max(0, 1 - SPIN_DRAG * dt) : 0;
  if (Math.abs(spin) < 0.05) spin = 0;
  return { pose: { x: to.x, z: to.z, heading: p.heading + spin * dt, ...(p.body && { body: p.body }) }, v: { vx, vz, spin, ...(v.roll && { roll: v.roll }) } };
}

/**
 * 車撞人（S33）：人（半徑 PLAYER_RADIUS 的圓）碰到車身（旋轉的長方形）時，車往人衝過來的速度（vel 投影到車中心→人）
 * 超過 KILL_SPEED 撞死——是車撞人才算，自己跑去撞側面、車尾不會死（使用者回報）；其他碰到的把人推到車身側面外；
 * 沒碰到或車停著回 null。vel 是車實際移動的速度（被撞開滑行的車不一定朝車頭方向）。
 */
/** soft（S158 腳踏車、滑板車，使用者決定）：撞不死人、一律推開；toward 是朝人撞過去的速度（場景照它決定騎士摔不摔車），fast 是有沒有超過 KILL_SPEED。 */
export function runOver(p: Point, car: Pose, vel: Point, soft = false): { kill: boolean; push?: Point; fast?: boolean; toward?: number } | null {
  if (!vel.x && !vel.z) return null;
  const f = { x: Math.sin(car.heading), z: Math.cos(car.heading) };
  const l = { x: f.z, z: -f.x };
  const dx = p.x - car.x;
  const dz = p.z - car.z;
  const a = dx * f.x + dz * f.z;
  const b = dx * l.x + dz * l.z;
  const body = car.body ?? CAR_BODY;
  const ha = body.len + PLAYER_RADIUS;
  const hb = body.w + PLAYER_RADIUS;
  if (Math.abs(a) >= ha || Math.abs(b) >= hb) return null;
  const dist = Math.hypot(dx, dz);
  const toward = dist > 1e-6 ? (vel.x * dx + vel.z * dz) / dist : Math.hypot(vel.x, vel.z);
  if (toward > KILL_SPEED && !soft) return { kill: true };
  // 一律往車側推（使用者決定：慢的把人推開、人活下來；往前推的話會被車一路推著加速到撞死）
  const nb = (b < 0 ? -1 : 1) * (hb + 0.01);
  return { kill: false, push: { x: car.x + f.x * a + l.x * nb, z: car.z + f.z * a + l.z * nb }, fast: toward > KILL_SPEED, toward };
}

const dist = (q: Point, o: Point) => Math.hypot(q.x - o.x, q.z - o.z);

/** 人從 from 走到 to 會碰到車身（加上人的半徑）而且還在靠近就留在 from；往遠離的方向走得開。 */
export function stopAtCars(from: Point, to: Point, cars: Pose[]): Point {
  return cars.some((o) => touchesCar(to, o, PLAYER_RADIUS) && dist(to, o) < dist(from, o)) ? { x: from.x, z: from.z } : to;
}

/** 人擋人：中心近於 reach 而且還在靠近就留在 from。 */
export function stopAtPeople(from: Point, to: Point, people: Point[], reach: number): Point {
  return people.some((o) => dist(to, o) < reach && dist(to, o) < dist(from, o)) ? { x: from.x, z: from.z } : to;
}

// 車從 from 開到 to 撞進哪一台（車身重疊而且還在靠近），沒有回 −1
export function hitCar(from: Point, to: Pose, cars: Pose[]): number {
  return cars.findIndex((o) => carsOverlap(to, o) && dist(to, o) < dist(from, o));
}

/** 停著的車擋人：車身的外框（斜停時比車身大一點）加上 radius。 */
export function carBox(p: Pose, radius: number): Box {
  const e = carExtent(p.heading, p.body);
  return { minX: p.x - e.x - radius, maxX: p.x + e.x + radius, minZ: p.z - e.z - radius, maxZ: p.z + e.z + radius };
}
