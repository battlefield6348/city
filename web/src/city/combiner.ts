// 三人合體機器人（S207，純函式）：三座出擊平台、合體與怪獸地點、報到名單、線上格式、出擊與前往合體地點的時間軸。
// 載具位置不同步：每個分頁照同一個出擊時間 go 與固定的平台位置自己算。規格見 docs/designs/2026-11-27-city-combiner.md。
import type { Airport, AirportSide } from './airport';
import type { Base } from './base';
import { highwayHeight, type Highway } from './highway';
import { mountainSurface, SUMMIT_Y, type Mountain } from './mountain';
import { inCountry, onSand, roadDist, type Suburbs } from './suburbs';
import type { Box, Point } from './walk';
import { COMBINE, FORMATION, GROW, RISE } from './combinerParts';

export type Role = 'head' | 'arms' | 'legs';
export const ROLES: Role[] = ['head', 'arms', 'legs'];
export const ROLE_LABELS: Record<Role, string> = { head: '頭胸・噴射機', arms: '手・裝甲車', legs: '腳・鑽頭戰車' };

/** 一座出擊平台：玩家站 stand，載具從 from 的地下衝出來、出擊時朝 heading（0 朝 +z，同車）。
 *  runway：噴射機的整條跑道（from 是 A 端、往 B 端）：B 端不動、A 端沉到地下 DEPTH 成一道長斜坡，長 len、寬 w。
 *  face：鑽頭戰車從山體破出來——出口在山坡上高 y、山坡往外下降的斜度 tilt（弧度）、往前跳 leap 落到山腳高 land 的地面。 */
export interface Pad { role: Role; stand: Point; from: Point; heading: number; runway?: { len: number; w: number }; face?: { y: number; tilt: number; leap: number; land: number } }

const headingOf = (dx: number, dz: number) => Math.atan2(dx, dz);

/** 三座平台；機場、八卦山、基地缺一個就沒有（小城市）。 */
export function combinerPads(airport: Airport | null, hill: Mountain | null, base: Base | null): Record<Role, Pad> | null {
  if (!airport || !hill || !base) return null;
  const { a, b, width } = airport.runway;
  const o = airport.world(0, 0), u1 = airport.world(1, 0);
  const ux = u1.x - o.x, uz = u1.z - o.z; // 從城市往外
  // 頭胸：整條跑道是斜坡（使用者：B 端不動、A 端下沉，戰機從 A 端底下沿整條跑道往 B 衝出去）；人站在 A 端那頭跑道旁
  const len = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
  const near = { x: a.x + dx * 6, z: a.z + dz * 6 };
  const head: Pad = { role: 'head', from: a, stand: { x: near.x - ux * (width / 2 + 2.5), z: near.z - uz * (width / 2 + 2.5) }, heading: headingOf(dx, dz), runway: { len, w: width + 0.4 } };
  // 手（裝甲車）放在基地大門外的門前廣場（外環入口與圍牆大門中間）：圍牆裡面一進去衛兵就通緝（使用者提醒），人站在出擊口旁邊
  const gate = { x: (base.gate.x + base.door.x) / 2, z: (base.gate.z + base.door.z) / 2 };
  const side = { x: -base.out.z, z: base.out.x };
  const arms: Pad = { role: 'arms', from: gate, stand: { x: gate.x + side.x * 3, z: gate.z + side.z * 3 }, heading: headingOf(-base.out.x, -base.out.z) };
  // 腳（鑽頭戰車）從八卦山山體中間破山而出（使用者：畢竟是鑽頭），車頭朝城市；人在山腳停車場報到
  const lot = hill.parking, back = lot.heading + Math.PI;
  const legs: Pad = { role: 'legs', from: { x: lot.x, z: lot.z }, stand: { x: lot.x + Math.sin(back) * 3.5, z: lot.z + Math.cos(back) * 3.5 }, heading: back };
  const face = mountainFace(hill);
  if (face) Object.assign(legs, face);
  return { head, arms, legs };
}

export const FACE_AT = 0.4; // 破山出口在山頂高度的幾成

/** 從停車場往山頂走，第一個地面高過 SUMMIT_Y × FACE_AT 的點是出口；再往回找山腳（地面幾乎平了）當落地點。 */
function mountainFace(hill: Mountain): Pick<Pad, 'from' | 'heading' | 'face'> | null {
  const lot = hill.parking, top = hill.summit;
  const len = Math.hypot(top.x - lot.x, top.z - lot.z);
  const ux = (top.x - lot.x) / len, uz = (top.z - lot.z) / len;
  const at = (d: number) => ({ x: lot.x + ux * d, z: lot.z + uz * d });
  const h = (d: number) => mountainSurface(hill, at(d)) ?? 0;
  let d = 0;
  while (d < len && h(d) < SUMMIT_Y * FACE_AT) d += 0.5;
  if (d >= len) return null;
  let foot = d;
  while (foot > 0 && h(foot) > 0.15) foot -= 0.5;
  return { from: at(d), heading: headingOf(-ux, -uz), face: { y: h(d), tilt: Math.atan2(h(d + 1) - h(d - 1), 2), leap: d - foot + 2, land: h(foot - 2) } };
}

export const SITE_GAP = 4; // 城市外緣再往外多少（高架在 HIGHWAY_GAP 8 外，這塊上方沒有路面）
const SIDE_DIR: Record<AirportSide, Point> = { n: { x: 0, z: -1 }, s: { x: 0, z: 1 }, e: { x: 1, z: 0 }, w: { x: -1, z: 0 } };

/** 合體地點在機場對面那側城外正中間，怪獸出現在機場那側，隔著整座城市（bounds 是城市範圍 walkBounds）。
 *  open：合體地點要找空地（使用者：原本在城市與高架中間，高架擋著看不到合體）——從那一點往外、往兩旁找第一塊 SITE_R 內都是空地的地方。 */
export function combinerSites(bounds: Box, airportSide: AirportSide, open?: (p: Point) => boolean): { join: Point; monster: Point; ring: Box } {
  const cx = (bounds.minX + bounds.maxX) / 2, cz = (bounds.minZ + bounds.maxZ) / 2;
  const d = SIDE_DIR[airportSide];
  // s 是 1（機場那側）或 −1（對面）
  const reach = (s: number) => ({
    x: d.x === 0 ? cx : s * d.x > 0 ? bounds.maxX + SITE_GAP : bounds.minX - SITE_GAP,
    z: d.z === 0 ? cz : s * d.z > 0 ? bounds.maxZ + SITE_GAP : bounds.minZ - SITE_GAP
  });
  const ring = { minX: bounds.minX - SITE_GAP, maxX: bounds.maxX + SITE_GAP, minZ: bounds.minZ - SITE_GAP, maxZ: bounds.maxZ + SITE_GAP };
  const edge = reach(-1);
  return { join: open ? openSpot(edge, { x: -d.x, z: -d.z }, open) ?? edge : edge, monster: reach(1), ring };
}

export const SITE_R = 16; // 合體地點要多大一塊空地（機器人變大後連翅膀約 ±12，再留一點給落雷、衝擊波）

/** 從 from 沿 out 往外、沿邊往兩旁找，第一個圓心與 SITE_R 圓周上都 open 的點；離 from 越近越好（往兩旁的算一半）。 */
export function openSpot(from: Point, out: Point, open: (p: Point) => boolean): Point | null {
  const side = { x: -out.z, z: out.x };
  const ring = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
  const ok = (c: Point) => open(c) && [SITE_R, SITE_R / 2].every((r) => ring.every((a) => open({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r })));
  const tries: { p: Point; cost: number }[] = [];
  for (let f = 0; f <= 200; f += 4) for (let l = -160; l <= 160; l += 4) tries.push({ p: { x: from.x + out.x * f + side.x * l, z: from.z + out.z * f + side.z * l }, cost: f + Math.abs(l) / 2 });
  tries.sort((a, b) => a.cost - b.cost);
  return tries.find((t) => ok(t.p))?.p ?? null;
}

/** 郊區空草地：在郊區範圍裡，不在高架、公路、山路、園區、好市多、實驗室、基地、八卦山、沙灘海上。 */
export function openGround(s: Suburbs, hw: Highway, hill: Mountain | null): (p: Point) => boolean {
  const pad = 2;
  const boxes: Box[] = [...s.plazas.map((z) => boxOfPts(z.area)), ...s.tracks.map((t) => boxOfPts(t.area)), ...(s.costco ? [s.costco.box] : []), ...(s.lab ? [s.lab.box] : []), ...(s.base ? [s.base.box] : []), ...(hill ? [hill.box] : [])];
  return (p) =>
    inCountry(s, p, pad) && !onSand(s, p) && highwayHeight(hw, p) === null &&
    boxes.every((b) => p.x < b.minX - pad || p.x > b.maxX + pad || p.z < b.minZ - pad || p.z > b.maxZ + pad) &&
    s.roads.every((r) => roadDist(r.pts, p) > r.w / 2 + pad);
}

const boxOfPts = (pts: Point[]): Box => ({ minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)), minZ: Math.min(...pts.map((p) => p.z)), maxZ: Math.max(...pts.map((p) => p.z)) });

export const COUNTDOWN = 3; // 三人到齊後倒數幾秒出擊

/** 某人的報到：站在哪座平台、他知道的出擊時間（電腦時間毫秒，沒有是 null）。 */
export interface Entry { id: number; role: Role; go: number | null }
export interface Roster { slots: Record<Role, number | null>; full: boolean; leader: number | null; go: number | null }

/** 每座平台給連線編號最小的那個人；三座都有人才算齊，出擊時間照帶頭的人（三人裡編號最小）送的。 */
export function roster(entries: Entry[]): Roster {
  const slots: Record<Role, number | null> = { head: null, arms: null, legs: null };
  for (const e of entries) if (slots[e.role] === null || e.id < slots[e.role]!) slots[e.role] = e.id;
  const ids = ROLES.map((r) => slots[r]);
  const full = ids.every((id) => id !== null);
  const leader = full ? Math.min(...(ids as number[])) : null;
  // 出擊時間：三人齊了是帶頭的人定的；不齊時有人按 R「不等了」也會送（2026-11-30 使用者：兩個人也能開，缺的交給頭胸），取最早那個
  const gos = entries.filter((e) => slots[e.role] === e.id && e.go !== null).map((e) => e.go!);
  const go = gos.length ? Math.min(...gos) : null;
  return { slots, full, leader, go };
}

/** 算機器人狀態的那台：頭胸那個人；頭胸沒人就是出擊的人裡連線編號最小的。 */
export function crewHost(crew: Record<Role, number | null>): number | null {
  if (crew.head !== null) return crew.head;
  const ids = ROLES.map((r) => crew[r]).filter((id): id is number => id !== null);
  return ids.length ? Math.min(...ids) : null;
}

/** 我管哪些部位：自己進來的那個；我是算狀態的那台的話，沒人的部位也歸我（缺的交給頭胸控制）。 */
export function myRoles(crew: Record<Role, number | null>, me: number, role: Role): Role[] {
  return crewHost(crew) === me ? ROLES.filter((r) => r === role || crew[r] === null) : [role];
}

/** 我（me）要送的出擊時間：我是帶頭的人才定，定了就不改；名單不齊就取消。 */
export function leaderGo(r: Roster, me: number, current: number | null, nowMs: number): number | null {
  if (!r.full || r.leader !== me) return null;
  return current ?? nowMs + COUNTDOWN * 1000;
}

/** 線上格式 cb：[角色編號 0 頭胸／1 手／2 腳, 出擊時間（沒有就不帶）]。 */
export function packCombiner(role: Role, go: number | null): number[] {
  const i = ROLES.indexOf(role);
  return go === null ? [i] : [i, Math.round(go)];
}

/** 別人送的 cb，不可信：角色要認得、時間要是正的有限數。 */
export function parseCombiner(d: unknown): { role: Role; go: number | null } | null {
  if (!Array.isArray(d) || d.length < 1 || d.length > 2 || !Number.isInteger(d[0])) return null;
  const role = ROLES[d[0] as number];
  if (!role) return null;
  if (d.length === 1) return { role, go: null };
  const go = d[1];
  return typeof go === 'number' && Number.isFinite(go) && go > 0 ? { role, go } : null;
}

export const SORTIE = 6; // 出擊動畫
export const TRAVEL = 15; // 前往合體地點（地面載具繞城市邊開，路比較長）
export const ARRIVE = SORTIE + TRAVEL; // 三台到合體地點，接著合體
export const POSE = 4; // 合體完成擺姿勢多久（第 3 段接駕駛室）
export const RUN_END = ARRIVE + COMBINE + POSE;
export const DEPTH = 3; // 地下機庫多深
export const RAMP_L = 10; // 沒給跑道時的斜坡長（測試用）；實際是整條跑道（Pad.runway）
export const RAMP_W = 4.6; // 斜坡多寬（比翼展寬）

export interface VehiclePose { x: number; y: number; z: number; heading: number; pitch: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => { const c = clamp01(v); return c * c * (3 - 2 * c); };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** 三台在合體地點的位置：頭胸在上空、手腳左右兩邊。 */
export function slotOf(role: Role, join: Point): { x: number; y: number; z: number } {
  if (role === 'head') return { x: join.x, y: 9, z: join.z };
  return { x: join.x + (role === 'arms' ? 4 : -4), y: 0, z: join.z };
}

/** 出擊（0～SORTIE 秒）：各地點自己的衝出方式，回傳離 from 往 heading 走了多遠（along）與高度、仰角。 */
function sortie(pad: Pad, t: number): { along: number; y: number; pitch: number } {
  const { role, face } = pad;
  if (role === 'head') {
    // 整條跑道往 A 端斜下去（B 端不動）：噴射機在 A 端坡底等開好，沿整條跑道加速滑上 B 端，出跑道接著拉起
    const L = pad.runway?.len ?? RAMP_L, slope = Math.atan2(DEPTH, L);
    const rampY = (a: number) => -DEPTH * (1 - a / L);
    const bottom = 1.5;
    if (t < 1.5) return { along: bottom, y: rampY(bottom), pitch: slope };
    if (t < 5) { const k = (t - 1.5) / 3.5, a = lerp(bottom, L, k * k); return { along: a, y: rampY(a), pitch: slope }; }
    const k = t - 5, v = (2 * (L - bottom)) / 3.5; // 衝出跑道時的速度接著飛
    return { along: L + v * k + 10 * k * k, y: 12 * k * k, pitch: lerp(slope, 0.37, smooth(k)) };
  }
  if (role === 'arms') {
    // 基地門前地面裂開，升降台推上來，警示燈轉一下，原地噴射升空
    if (t < 2.5) return { along: 0, y: lerp(-DEPTH, 0, smooth(t / 2.5)), pitch: 0 };
    return { along: 0, y: 0, pitch: 0 };
  }
  if (face) {
    // 腳：山體裡轟鳴、鑽頭破山而出，往前一躍越過山坡落到山腳，再開走
    const { y, leap, land } = face;
    if (t < 1.5) return { along: -3, y, pitch: 0 };
    if (t < 2.5) return { along: lerp(-3, 1.5, smooth(t - 1.5)), y, pitch: 0 };
    if (t < 5) { const k = (t - 2.5) / 2.5; return { along: lerp(1.5, leap, k), y: lerp(y, land, k * k) + LEAP_HUMP * Math.sin(Math.PI * k), pitch: lerp(0.3, -0.4, k) }; }
    return { along: leap, y: land, pitch: 0 };
  }
  // 腳（沒有山的舊路線）：地面龜裂，鑽頭戰車鑽破地面往上跳（只往前一點）
  if (t < 1.5) return { along: 0, y: -DEPTH, pitch: 0.6 };
  if (t < 3) { const k = (t - 1.5) / 1.5; return { along: 1.2 * k, y: lerp(-DEPTH, 0, k) + 1.5 * Math.sin(Math.PI * k), pitch: 0.6 * (1 - k) }; }
  return { along: 1.2, y: 0, pitch: 0 };
}

export const LEAP_HUMP = 3; // 破山而出那一躍比直線多高

function sortiePose(pad: Pad, t: number): VehiclePose {
  const s = sortie(pad, t);
  return { x: pad.from.x + Math.sin(pad.heading) * s.along, y: s.y, z: pad.from.z + Math.cos(pad.heading) * s.along, heading: pad.heading, pitch: s.pitch };
}

/** go 之後 t 秒時載具的樣子（t < 0 停在地下）。每個分頁照同一個 go 算，不用同步位置。cruise：前往途中最低要飛多高（全城最高的建築再高一點，越過城市不穿樓）。 */
export function vehiclePose(pad: Pad, join: Point, t: number, cruise = 0, ring: Box | null = null): VehiclePose {
  if (t <= SORTIE) return sortiePose(pad, Math.max(0, t));
  if (pad.role !== 'head' && ring) return groundPose(pad, join, t, ring);
  // 前往：三次 Hermite 曲線接上出擊結束時的速度（不會在半空急停再出發），到合體位置時速度歸零
  const p0 = sortiePose(pad, SORTIE), before = sortiePose(pad, SORTIE - 0.05);
  const m = { x: ((p0.x - before.x) / 0.05) * TRAVEL, y: ((p0.y - before.y) / 0.05) * TRAVEL, z: ((p0.z - before.z) / 0.05) * TRAVEL };
  const p1 = slotOf(pad.role, join);
  const k = clamp01((t - SORTIE) / TRAVEL);
  const at = (k: number) => {
    const h00 = 2 * k ** 3 - 3 * k ** 2 + 1, h10 = k ** 3 - 2 * k ** 2 + k, h01 = -2 * k ** 3 + 3 * k ** 2;
    // 中段抬到 cruise 以上：sin 曲線頭尾為 0，接得上出擊與落地
    const hop = Math.max(0, cruise - Math.max(p0.y, p1.y)) * Math.sin(Math.PI * k);
    return { x: h00 * p0.x + h10 * m.x + h01 * p1.x, y: h00 * p0.y + h10 * m.y + h01 * p1.y + hop, z: h00 * p0.z + h10 * m.z + h01 * p1.z };
  };
  const p = at(k);
  // 朝向照曲線切線；最後速度趨近 0，量一點點前面的切線
  const kk = Math.min(k, 0.97), a = at(kk), b = at(kk + 0.02);
  const dx = b.x - a.x, dz = b.z - a.z, dy = b.y - a.y;
  const flat = Math.hypot(dx, dz);
  return { ...p, heading: flat > 1e-6 ? Math.atan2(dx, dz) : pad.heading, pitch: pad.role === 'head' ? Math.atan2(dy, Math.max(flat, 1e-6)) * 0.6 : 0 };
}

/** 機器人面向怪獸。 */
export const robotHeading = (join: Point, monster: Point) => Math.atan2(monster.x - join.x, monster.z - join.z);

export interface Frame extends VehiclePose { scale: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** 載具整台的位置（零件「載具時」的座標照它擺）：到合體地點前同 vehiclePose；合體開始後 RISE 秒內升到 FORMATION、轉向、變大 GROW 倍。 */
export function vehicleFrame(pad: Pad, join: Point, heading: number, t: number, cruise = 0, ring: Box | null = null): Frame {
  if (t <= ARRIVE) return { ...vehiclePose(pad, join, t, cruise, ring), scale: 1 };
  const from = vehiclePose(pad, join, ARRIVE, cruise, ring);
  const k = smooth((t - ARRIVE) / RISE);
  const f = FORMATION[pad.role];
  const c = Math.cos(heading), s = Math.sin(heading); // 機器人座標 → 世界（同 three 的 rotation.y）
  const to = { x: join.x + f.p[0] * c + f.p[2] * s, y: f.p[1], z: join.z - f.p[0] * s + f.p[2] * c };
  const h = from.heading + wrap(heading + f.heading - from.heading) * k;
  return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k), z: lerp(from.z, to.z, k), heading: h, pitch: from.pitch * (1 - k), scale: lerp(1, GROW, k) };
}

/** 地面載具的路線（使用者：在地面開到目的地，不是用飛的）：出擊口 → 城市外圍那一圈空地（ring，城市邊再往外 SITE_GAP，合體地點就在這圈上）最近的點
 *  → 沿這圈走比較短的方向繞到合體地點 → 停到合體位置。 */
export function groundRoute(from: Point, join: Point, ring: Box, end: Point): Point[] {
  const corners: Point[] = [{ x: ring.minX, z: ring.minZ }, { x: ring.maxX, z: ring.minZ }, { x: ring.maxX, z: ring.maxZ }, { x: ring.minX, z: ring.maxZ }];
  const perim = 2 * (ring.maxX - ring.minX + ring.maxZ - ring.minZ);
  // 矩形周長上的位置（從 minX,minZ 角順時針算起）與反過來
  const posOf = (p: Point) => {
    const w = ring.maxX - ring.minX, d = ring.maxZ - ring.minZ;
    const x = Math.min(ring.maxX, Math.max(ring.minX, p.x)), z = Math.min(ring.maxZ, Math.max(ring.minZ, p.z));
    const dist = [z - ring.minZ, ring.maxX - x, ring.maxZ - z, x - ring.minX];
    const side = dist.indexOf(Math.min(...dist));
    return side === 0 ? x - ring.minX : side === 1 ? w + (z - ring.minZ) : side === 2 ? w + d + (ring.maxX - x) : 2 * w + d + (ring.maxZ - z);
  };
  const cornerPos = [0, ring.maxX - ring.minX, ring.maxX - ring.minX + ring.maxZ - ring.minZ, 2 * (ring.maxX - ring.minX) + ring.maxZ - ring.minZ];
  const pointAt = (s: number): Point => {
    const w = ring.maxX - ring.minX, d = ring.maxZ - ring.minZ;
    s = ((s % perim) + perim) % perim;
    if (s <= w) return { x: ring.minX + s, z: ring.minZ };
    if (s <= w + d) return { x: ring.maxX, z: ring.minZ + (s - w) };
    if (s <= 2 * w + d) return { x: ring.maxX - (s - w - d), z: ring.maxZ };
    return { x: ring.minX, z: ring.maxZ - (s - 2 * w - d) };
  };
  const a = posOf(from), b = posOf(join);
  const fwd = (((b - a) % perim) + perim) % perim;
  const dir = fwd <= perim / 2 ? 1 : -1;
  const len = dir === 1 ? fwd : perim - fwd;
  const pts: Point[] = [from, pointAt(a)];
  // 依行進方向列出途中經過的角
  const passed = cornerPos.map((c, i) => ({ i, d: dir === 1 ? (((c - a) % perim) + perim) % perim : (((a - c) % perim) + perim) % perim })).filter((c) => c.d > 1e-6 && c.d < len - 1e-6).sort((x, y) => x.d - y.d);
  for (const c of passed) pts.push(corners[c.i]!);
  pts.push(pointAt(b), end);
  return pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1]!.x, p.z - pts[i - 1]!.z) > 1e-6);
}

function along(pts: Point[], s: number): Point {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!, l = Math.hypot(b.x - a.x, b.z - a.z);
    if (s <= l || i === pts.length - 1) { const k = l > 0 ? Math.min(1, Math.max(0, s / l)) : 1; return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k) }; }
    s -= l;
  }
  return pts[pts.length - 1]!;
}

/** 地面載具前往途中：照路線長度平滑加速減速，朝向看前後 1.5 的方向（過角時順順轉過去）。 */
function groundPose(pad: Pad, join: Point, t: number, ring: Box): VehiclePose {
  const start = sortiePose(pad, SORTIE), slot = slotOf(pad.role, join);
  const pts = groundRoute(start, join, ring, slot);
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z);
  const s = total * smooth((t - SORTIE) / TRAVEL);
  const p = along(pts, s), a = along(pts, Math.max(0, s - 1.5)), b = along(pts, Math.min(total, s + 1.5));
  const heading = Math.hypot(b.x - a.x, b.z - a.z) > 1e-3 ? Math.atan2(b.x - a.x, b.z - a.z) : pad.heading;
  return { x: p.x, y: start.y * clamp01(1 - (t - SORTIE)), z: p.z, heading, pitch: 0 }; // 山腳落地點比平地高一點，第一秒開下來
}

/** 地面開口開多大（0 關、1 全開）：出擊前 1.5 秒打開，出擊結束 2 秒後花 2 秒合回。 */
export function hatchOpen(t: number): number {
  if (t < 0) return 0;
  if (t < SORTIE + 2) return smooth(t / 1.5);
  return 1 - smooth((t - SORTIE - 2) / 2);
}
