// 車流同步（S32-3，純函式，不碰 Three.js）：主機把整個車流打包廣播，其他分頁拆開照著校正；其他分頁的搶車、撞車、停車送事件給主機算。
// 別人送的資料伺服器不檢查（只補 from／user），車道編號超出範圍會讓 stepTraffic 拋例外、整座城停住，所以每個欄位都要驗。

import { ROOM_Y } from './warshipRooms';
import type { Slide } from './drive';
import { stepTraffic, type Car, type Obstacle, type Traffic } from './traffic';
import { SNACK_KINDS } from './snacks';

// 一台車；數字取過小數（每秒十包 × 每個人）
export interface CarWire {
  i: number; // 編號
  l: number; // 車道
  s: number;
  v: number; // 車款
  t?: [from: number, next: number, t: number, len: number, p0x: number, p0z: number, p1x: number, p1z: number, p2x: number, p2z: number];
  n?: number; // 挑好的下一條車道
  f?: [x: number, z: number, heading: number]; // 離開車流（停著、滑行中）
  w?: number; // 等了幾秒
  sl?: [vx: number, vz: number, spin: number] | [vx: number, vz: number, spin: number, roll: 1]; // 滑行中的速度（第 4 個是 1：跳車後自己往前滑，S55）
  wr?: number; // 被撞開的車還剩幾秒消失
  sp?: number; // 車速（S33）
  y?: number; // 讓人讓了幾秒（S33；不同步的話別人那邊每包都歸零、永遠讓不滿，車會直接穿過人）
  ft?: number; // 爆掉的輪胎（S35）
  b?: 1; // 被火箭轟爆（S35）
  fl?: number; // 停著的車在哪一層（S39，Car.level）
}

export interface TrafficWire {
  r: string; // 路網雜湊：佈局不一樣（單資料重抓的時間差）時車道對不上，不收
  sd: number; // 亂數種子：挑路一樣，兩邊各自跑也不會馬上分岔
  ni: number; // 下一台車的編號
  c: CarWire[];
  ts?: number; // 主機送出時的電腦時間（毫秒，Date.now）：收的人照它把車流快轉到現在，抵掉網路延遲（2026-11-27 正式版車子每 0.1 秒被拉回一次、前後抖）
}

export type TrafficEvent =
  | { k: 'take'; i: number } // 搶走這台（主機把它移出車流並補一台）
  | { k: 'knock'; i: number; vx: number; vz: number; spin: number } // 撞開這台（速度是 knock() 算好的）
  | { k: 'park'; x: number; z: number; h: number; v: number; ft?: number; b?: 1; y?: number; vx?: number; vz?: number } // 下車，車停在這裡（ft：爆掉的輪胎；b：在車裡被炸，燒黑的殘骸；y：停在哪一層，S39；vx、vz：開著跳車，車往前滑的速度，S55）
  | { k: 'tire'; i: number; t: number } // 射爆這台的輪胎（S35）
  | { k: 'blast'; i: number; vx: number; vz: number; spin: number } // 火箭轟爆這台、往外炸飛（S35）
  | { k: 'snack'; x: number; z: number; s: number } // 落進樹叢，在這裡彈出第 s 種零食（S36-6）
  | { k: 'eat'; i: number } // 撿起這個零食（S36-6：主機照先撿先贏決定給誰）
  | { k: 'vend'; i: number } // 一拳打在第 i 台販賣機上（S37：掉不掉由主機決定）
  | { k: 'npc'; i: number } // 打倒編號 i 的居民（S53：主機驗距離後才倒）
  | { k: 'gate'; i: number } // 巨人城門口按 E 開第 i 座城門（S234：主機驗站在門口、沒有攻城巨人在門外才開）
  | { k: 'cop'; i: number }; // 這台車流裡的警車被叫去追人（S56：主機移出車流、不補；沒人被追時主機自己慢慢補回來）

const MAX_CARS = 150; // 一台最多約 150 bytes（轉彎中、滑行中），150 台遠小於後端的 32KB
const MAX_COORD = 10000;
const MAX_SPEED = 50; // 撞開的速度上限（實際最多約 MAX_SPEED × KNOCK，遠小於這個）

const round = (n: number, k: number) => Math.round(n * k) / k;
const r3 = (n: number) => round(n, 1000);

/** 路網的雜湊（FNV-1a）：傳整串 JSON 太大。 */
export function roadsHash(roads: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < roads.length; i++) h = Math.imul(h ^ roads.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/**
 * 打包整個車流；skip 是主機自己正在開的車（別人從主機的狀態看到它）。
 * shortcut: 最多 MAX_CARS 台（車流在前，停著的車照停的順序），超過的別人那邊看不到；停著的車真的會累積到幾百台再改成分批送
 */
export function packTraffic(tr: Traffic, roads: string, skip: Car | null, slides: Map<Car, Slide>, wrecks: Map<Car, number>): TrafficWire {
  const c: CarWire[] = [];
  for (const car of tr.cars) {
    if (c.length >= MAX_CARS) break;
    if (car === skip || car.id === undefined) continue;
    const w: CarWire = { i: car.id, l: car.lane, s: r3(car.s), v: car.variant };
    const t = car.turn;
    if (t) w.t = [t.from, t.next, round(t.t, 10000), r3(t.len), r3(t.p0.x), r3(t.p0.z), r3(t.p1.x), r3(t.p1.z), r3(t.p2.x), r3(t.p2.z)];
    if (car.next !== undefined) w.n = car.next;
    if (car.free) w.f = [r3(car.free.x), r3(car.free.z), r3(car.free.heading)];
    if (car.waited !== undefined) w.w = r3(car.waited);
    if (car.v) w.sp = r3(car.v);
    if (car.yielded) w.y = r3(car.yielded);
    if (car.flats) w.ft = car.flats;
    if (car.burnt) w.b = 1;
    if (car.level) w.fl = r3(car.level);
    const sl = slides.get(car);
    if (sl) w.sl = sl.roll ? [r3(sl.vx), r3(sl.vz), r3(sl.spin), 1] : [r3(sl.vx), r3(sl.vz), r3(sl.spin)];
    const wr = wrecks.get(car);
    if (wr !== undefined) w.wr = r3(wr);
    c.push(w);
  }
  return { r: roadsHash(roads), sd: tr.seed, ni: tr.nextId, c };
}

const MAX_LEVEL = 10; // 停車那層的高度上限（橫貫線 2.6）
// 停在地圖底下房間（OFFICE 的辦公椅，S163）那層也算：原本只收 ±MAX_LEVEL，ROOM_Y −400 的辦公椅讓整包被丟掉，
// 不是主機的人從頭到尾對不上車流、叫車都叫不出來（2026-11-26 使用者回報線上叫不出馬時查到）
const levelOk = (v: unknown): v is number => num(v, MAX_LEVEL) || v === ROOM_Y;
const num = (n: unknown, max = MAX_COORD): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < max;
const int = (n: unknown, min: number, max: number): n is number => Number.isInteger(n) && (n as number) >= min && (n as number) < max;
const nums = (a: unknown, len: number): a is number[] => Array.isArray(a) && a.length === len && a.every((n) => num(n));

export interface SyncedCar {
  car: Car;
  slide?: Slide;
  wreck?: number;
}

/** 拆開主機的車流；路網不同或任何一台車壞掉就整包不收（回 null）。 */
/** 延遲補償（2026-11-27）：剛套用的快照是 ageSec 秒前（主機送出時）的車流，照同一套 stepTraffic 快轉到 nowSec，每步最多 0.05 秒。
 *  不補的話每收一包就把車拉回網路延遲那麼遠，正式環境看起來車子前後抖。 */
/** 畫面上的位置跟模擬位置的差（2026-11-27 正式版車子抖：時鐘差、哪台 FPS 不到 10 都讓收到的快照跟本機算的差一截，
 *  直接套用就每 0.1 秒跳一下）。套用快照時記下差多少，畫的時候照 LAG_TAU 指數收掉；差超過 LAG_SNAP 當瞬移，直接跳。 */
export interface CarLag { dx: number; dz: number; dh: number; at: number }
export const LAG_TAU = 0.1;
const LAG_SNAP = 3;
type Spot = { x: number; z: number; heading: number };
/** nowSec 時還剩多少差。 */
export function lagNow(l: CarLag, nowSec: number): CarLag {
  const k = Math.exp(-Math.max(0, nowSec - l.at) / LAG_TAU);
  return { dx: l.dx * k, dz: l.dz * k, dh: l.dh * k, at: nowSec };
}
/** 畫面上原本在 shown、模擬換成 next：要補多少差才看起來沒跳（瞬移回 null）。 */
export function carryLag(shown: Spot, next: Spot, nowSec: number): CarLag | null {
  const dx = shown.x - next.x, dz = shown.z - next.z;
  if (Math.hypot(dx, dz) > LAG_SNAP) return null;
  const dh = Math.atan2(Math.sin(shown.heading - next.heading), Math.cos(shown.heading - next.heading));
  return { dx, dz, dh, at: nowSec };
}

export function catchUp(tr: Traffic, ageSec: number, nowSec: number, obstacles: Obstacle[] = []) {
  let left = Math.max(0, ageSec);
  let t = nowSec - left;
  while (left > 1e-4) {
    const h = Math.min(0.05, left);
    t += h;
    stepTraffic(tr, h, t, obstacles);
    left -= h;
  }
}

export function unpackTraffic(
  data: unknown, tr: Traffic, roads: string, variants: number
): { seed: number; nextId: number; cars: SyncedCar[]; ts: number | null } | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  if (d.r !== roadsHash(roads) || !int(d.sd, 0, 2147483648) || !int(d.ni, 1, 2 ** 31)) return null;
  if (!Array.isArray(d.c) || d.c.length > MAX_CARS) return null;
  const lanes = tr.lanes.length;
  const seen = new Set<number>();
  const cars: SyncedCar[] = [];
  for (const raw of d.c as unknown[]) {
    if (typeof raw !== 'object' || raw === null) return null;
    const w = raw as Record<string, unknown>;
    if (!int(w.i, 1, 2 ** 31) || seen.has(w.i) || !int(w.l, 0, lanes) || !num(w.s) || !int(w.v, 0, variants)) return null;
    seen.add(w.i);
    const car: Car = { id: w.i, lane: w.l, s: w.s, turn: null, variant: w.v };
    if (w.t !== undefined) {
      const t = w.t;
      if (!nums(t, 10) || !int(t[0], 0, lanes) || !int(t[1], 0, lanes) || t[2]! < 0 || t[2]! > 1 || !(t[3]! > 0)) return null;
      const [from, next, tt, len, p0x, p0z, p1x, p1z, p2x, p2z] = t as number[];
      car.turn = { from: from!, next: next!, t: tt!, len: len!, p0: { x: p0x!, z: p0z! }, p1: { x: p1x!, z: p1z! }, p2: { x: p2x!, z: p2z! } };
    }
    if (w.n !== undefined) {
      if (!int(w.n, 0, lanes)) return null;
      car.next = w.n;
    }
    if (w.f !== undefined) {
      if (!nums(w.f, 3)) return null;
      const [x, z, heading] = w.f as number[];
      car.free = { x: x!, z: z!, heading: heading! };
    }
    if (w.w !== undefined) {
      if (!num(w.w) || w.w < 0) return null;
      car.waited = w.w;
    }
    if (w.sp !== undefined) {
      if (!num(w.sp, MAX_SPEED) || w.sp < 0) return null;
      car.v = w.sp;
    }
    if (w.y !== undefined) {
      if (!num(w.y) || w.y < 0) return null;
      car.yielded = w.y;
    }
    if (w.ft !== undefined) {
      if (!int(w.ft, 0, 16)) return null;
      car.flats = w.ft;
    }
    if (w.b === 1) car.burnt = true;
    if (w.fl !== undefined) {
      if (!levelOk(w.fl)) return null;
      car.level = w.fl;
    }
    const synced: SyncedCar = { car };
    if (w.sl !== undefined) {
      const roll = nums(w.sl, 4) && w.sl[3] === 1;
      if (!nums(w.sl, 3) && !roll) return null;
      const [vx, vz, spin] = w.sl as number[];
      synced.slide = { vx: vx!, vz: vz!, spin: spin!, ...(roll && { roll: 1 as const }) };
    }
    if (w.wr !== undefined) {
      if (!num(w.wr) || w.wr < 0) return null;
      synced.wreck = w.wr;
    }
    cars.push(synced);
  }
  return { seed: d.sd, nextId: d.ni, cars, ts: typeof d.ts === 'number' && Number.isFinite(d.ts) ? d.ts : null };
}

/** 驗證別的分頁送來的車流事件。 */
export function parseTrafficEvent(data: unknown, variants: number): TrafficEvent | null {
  if (typeof data !== 'object' || data === null) return null;
  const e = data as Record<string, unknown>;
  if (e.k === 'take' && int(e.i, 1, 2 ** 31)) return { k: 'take', i: e.i };
  if ((e.k === 'knock' || e.k === 'blast') && int(e.i, 1, 2 ** 31) && num(e.vx, MAX_SPEED) && num(e.vz, MAX_SPEED) && num(e.spin, MAX_SPEED)) {
    return { k: e.k, i: e.i, vx: e.vx, vz: e.vz, spin: e.spin };
  }
  if (e.k === 'park' && num(e.x) && num(e.z) && num(e.h) && int(e.v, 0, variants)) {
    return { k: 'park', x: e.x, z: e.z, h: e.h, v: e.v, ...(int(e.ft, 1, 16) ? { ft: e.ft } : {}), ...(e.b === 1 ? { b: 1 as const } : {}), ...(levelOk(e.y) ? { y: e.y } : {}), ...(num(e.vx, MAX_SPEED) && num(e.vz, MAX_SPEED) ? { vx: e.vx, vz: e.vz } : {}) };
  }
  if (e.k === 'tire' && int(e.i, 1, 2 ** 31) && int(e.t, 1, 16)) return { k: 'tire', i: e.i, t: e.t };
  if (e.k === 'snack' && num(e.x) && num(e.z) && int(e.s, 0, SNACK_KINDS.length)) return { k: 'snack', x: e.x, z: e.z, s: e.s };
  if (e.k === 'eat' && int(e.i, 1, 2 ** 31)) return { k: 'eat', i: e.i };
  if (e.k === 'vend' && int(e.i, 0, 64)) return { k: 'vend', i: e.i };
  if (e.k === 'npc' && int(e.i, 1, 2 ** 31)) return { k: 'npc', i: e.i };
  if (e.k === 'cop' && int(e.i, 1, 2 ** 31)) return { k: 'cop', i: e.i };
  if (e.k === 'gate' && int(e.i, 0, 8)) return { k: 'gate', i: e.i };
  return null;
}
