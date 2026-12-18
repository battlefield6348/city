// S250 魔法城破壞：哪一招打到建築變成什麼樣子、每種樣子隨時間怎麼動、整點起算每 10 分鐘一起復原、同步格式。純函式，不碰 Three.js。
// 場景把結果畫出來（ruinModel.ts）；誰的招式由誰判定，再把結果送給別人（CityView 的 {ru}）。
import type { SpellKind } from './wandSpell';

export const RESTORE_SECONDS = 180; // 多久復原一次（2026-12-18 使用者：每三分鐘）；照電腦時間切（:00、:03、:06…），每台不用對時就一起復原
export const ruinEpoch = (wall: number) => Math.floor(wall / RESTORE_SECONDS);

// 同步用索引：新的只往後加
export const RUIN_STYLES = ['fall', 'bolt', 'burn', 'ice', 'shatter', 'lean', 'topple', 'lift', 'sink', 'cut', 'crumble', 'implode', 'blast', 'scatter', 'shred'] as const;
export type RuinStyle = (typeof RUIN_STYLES)[number];
/** 切面：法向量（y ≥ 0，指向掉下去的那半）與常數，n·p = c 的點在切面上（世界座標）。 */
export type CutPlane = [number, number, number, number];
export interface Ruin { style: RuinStyle; dir: number; at: number; center?: [number, number, number]; cut?: CutPlane } // at：電腦時間（秒）

export const BURN_SECONDS = 6; // 火焰：燒多久才垮
export const CHIP_HP = 20; // 光彈、光痕一點一點打，累積到這麼多就垮
export const RUBBLE_LEFT = 0.06; // 瓦礫剩幾成高（跟 collapse.ts 的 RUBBLE 一樣）
const LEAN = 0.3; // 推歪的角度（弧度）
export const BLAST_SLIDE = 3; // 神羅天征：整棟或瓦礫被衝擊波往外推多遠
const SHRED_LEFT = 0.4; // 旋風：上半截被捲碎，剩幾成高
const SECONDS: Record<RuinStyle, number> = { fall: 2.5, bolt: 1.2, burn: BURN_SECONDS + 2.5, ice: 0, shatter: 0.4, lean: 0.9, topple: 2, lift: 3, sink: 3, cut: 3, crumble: 1.6, implode: 2, blast: 2, scatter: 1.5, shred: 2.2 };
/** 這種樣子動多久；之後就停住等復原。 */
export const ruinSeconds = (s: RuinStyle) => SECONDS[s];
/** 樓還站著（還擋子彈、還有屋頂）：推歪、冰封、還在燒。 */
export const standing = (s: RuinStyle, age: number) => s === 'ice' || s === 'lean' || (s === 'burn' && age < BURN_SECONDS);

/** 這一招打到目前是 prev 的建築（null 是完好）會變成什麼；null 是沒有變化。up：prev 還站著（燒到一半的樓）。 */
export function nextRuin(kind: SpellKind, prev: RuinStyle | null, up = prev === null || prev === 'ice' || prev === 'lean'): RuinStyle | null {
  if (kind === 'repulse') { // 衝擊波：站著的整棟往外推倒，倒了的瓦礫一起往外推；吸走、沉下、推過的不再動
    if (up) return 'blast';
    return prev === 'blast' || prev === 'scatter' || prev === 'implode' || prev === 'sink' ? null : 'scatter';
  }
  if (kind === 'blackHole' && (prev === 'ice' || prev === 'lean')) return 'implode';
  if (prev === 'ice') return 'shatter'; // 冰封的樓再挨任何一下就碎
  if (prev === 'lean') return kind === 'tap' || kind === 'none' ? null : 'topple'; // 已經歪了，再一下就倒
  if (prev === 'cut') return kind === 'tap' || kind === 'none' ? null : 'crumble'; // 剩下的半截從半截開始垮（不是整棟重倒一次）
  if (prev !== null) return null;
  const first: Partial<Record<SpellKind, RuinStyle>> = { blackHole: 'implode', repulse: 'topple', line: 'lean', circle: 'sink', zigzag: 'bolt', triangle: 'burn', water: 'topple', diamond: 'ice', spiral: 'shred', slash: 'cut' };
  return first[kind] ?? null;
}
/** 範圍魔法的破壞從打中點往外擴（單位／秒）；再大也在 2 秒內到邊緣。分批倒也不會一格擠進幾百棟。 */
export const waveSpeed = (r: number) => Math.max(25, r / 2);
export const MAX_CUTS = 24; // 同時最多切開幾棟：切開的不能合併繪製，多的改成直接垮

/** squash 垂直縮放、tilt 往 dir 倒幾弧度、flat 倒下後再壓扁、twist 水平轉、lift 往上幾單位、sink 沉下去幾成高、size 整體縮放、slide 往 dir 滑幾單位。 */
export interface RuinShape { squash: number; tilt: number; flat: number; twist: number; lift: number; sink: number; size: number; slide: number }
const still: RuinShape = { squash: 1, tilt: 0, flat: 1, twist: 0, lift: 0, sink: 0, size: 1, slide: 0 };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** 第 age 秒的樣子（cut、crumble 的上半截另外由 ruinModel 的 pieceMatrix 算）。 */
export function ruinShape(style: RuinStyle, age: number): RuinShape {
  const p = Math.min(1, Math.max(0, age) / (SECONDS[style] || 1));
  switch (style) {
    case 'crumble': return { ...still, squash: mix(1, RUBBLE_LEFT, p * p) };
    case 'fall': return { ...still, squash: mix(1, RUBBLE_LEFT, p * p), tilt: 0.12 * Math.sin(p * Math.PI) };
    case 'bolt': return { ...still, squash: mix(1, RUBBLE_LEFT, p ** 3), tilt: 0.05 * Math.sin(p * 40) * (1 - p) };
    case 'burn': {
      if (age < BURN_SECONDS) return { ...still, tilt: 0.008 * Math.sin(age * 23) * (Math.max(0, age) / BURN_SECONDS) };
      const q = Math.min(1, (age - BURN_SECONDS) / (SECONDS.burn - BURN_SECONDS));
      return { ...still, squash: mix(1, RUBBLE_LEFT, q * q), tilt: 0.12 * Math.sin(q * Math.PI) };
    }
    case 'shatter': return { ...still, squash: mix(1, 0.03, p * p) };
    case 'lean': return { ...still, tilt: LEAN * Math.min(1, p * 1.4) * (1 + 0.3 * Math.sin(p * Math.PI)) };
    case 'topple': return { ...still, tilt: mix(LEAN, 1.5, p * p), flat: mix(1, RUBBLE_LEFT, Math.max(0, (p - 0.75) / 0.25)) };
    case 'blast': return { ...still, tilt: mix(LEAN, 1.5, p * p), slide: BLAST_SLIDE * (1 - (1 - p) ** 2) }; // 整棟往外倒、被推著滑出去，不壓扁
    case 'scatter': return { ...still, squash: RUBBLE_LEFT, slide: BLAST_SLIDE * (1 - (1 - p) ** 2) };
    case 'shred': return { ...still, squash: mix(1, SHRED_LEFT, p), twist: 0.06 * Math.sin(p * 45) * (1 - p) }; // 風颳到的上半截碎掉，地基留著
    case 'implode': return { ...still, size: 1 - p ** 3 };
    case 'lift': return p >= 1 ? { ...still, squash: 0.03 } : { ...still, twist: 14 * p * p, lift: 9 * p * p, size: 1 - 0.95 * p * p }; // 捲走後只剩地基
    case 'sink': return { ...still, sink: (1 - RUBBLE_LEFT) * p * p, tilt: 0.02 * Math.sin(p * 50) * (1 - p) };
    default: return still;
  }
}

/** 切面在建築中心軸上多高（離地，夾在 0～h）；切面接近垂直時另一半還站著，算原本的高度。 */
export function cutHeight([nx, ny, nz, c]: CutPlane, b: { x: number; z: number }, ground: number, h: number): number {
  return ny < 0.3 ? h : Math.min(h, Math.max(0, (c - nx * b.x - nz * b.z) / ny - ground));
}

type V3 = { x: number; y: number; z: number };
const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: V3, b: V3): V3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
/** 一刀掃過的扇形：從眼睛 eye 到筆畫頭尾兩個方向 d0、d1 之間。 */
export interface Slash { eye: V3; d0: V3; d1: V3; n: V3; range: number }
export function slashOf(eye: V3, d0: V3, d1: V3, range: number): Slash | null {
  const n = cross(d0, d1);
  const l = Math.hypot(n.x, n.y, n.z);
  return l < 1e-4 ? null : { eye, d0, d1, n: { x: n.x / l, y: n.y / l, z: n.z / l }, range };
}
/** 切面（法向量翻成朝上）。 */
export function planeOf(s: Slash): CutPlane {
  const k = s.n.y < 0 ? -1 : 1;
  return [s.n.x * k, s.n.y * k, s.n.z * k, dot(s.n, s.eye) * k];
}
/** 從 foot 往上 h 高的東西（人、樹）有沒有被這一刀掃到；回離眼睛多遠，沒有回 null。 */
export function slashHits(s: Slash, foot: V3, h: number): number | null {
  const a = dot({ x: foot.x - s.eye.x, y: foot.y - s.eye.y, z: foot.z - s.eye.z }, s.n);
  // 這條直立線段離切面最近的點；刀有一點厚度（THICK），直著切也掃得到
  const t = Math.abs(s.n.y) < 1e-6 ? 0 : Math.min(1, Math.max(0, -a / (s.n.y * h)));
  const v = { x: foot.x - s.eye.x, y: foot.y + h * t - s.eye.y, z: foot.z - s.eye.z };
  const d = Math.hypot(v.x, v.y, v.z);
  if (d > s.range || Math.abs(dot(v, s.n)) > 0.25) return null;
  return dot(cross(s.d0, v), s.n) >= -0.25 && dot(cross(v, s.d1), s.n) >= -0.25 && dot(v, s.d0) > 0 ? d : null;
}

/** 地面痕跡：哪一招、打在哪、多大、往哪邊；樹、燈籠照它算倒下，斬到的樹一棵一筆。 */
export interface RuinMark { at?: number; kind: SpellKind; x: number; y: number; z: number; r: number; dir: number }
export const MARK_KINDS: SpellKind[] = ['line', 'circle', 'zigzag', 'triangle', 'diamond', 'spiral', 'slash', 'repulse', 'blackHole', 'water']; // 同步用索引，只往後加
export const MAX_MARKS = 150;
export const MAX_RUINS = 500;
export const markKey = (m: RuinMark) => `${m.kind}:${r2(m.x)}:${r2(m.z)}${m.kind === 'repulse' || m.kind === 'blackHole' ? ':' + r2(m.r) : ''}`;
/** 這個痕跡會不會弄倒 (x, z) 的樹（冰霜只結冰，不倒）。 */
export const fells = (m: RuinMark, x: number, z: number) => m.kind !== 'diamond' && Math.hypot(m.x - x, m.z - z) <= m.r;
/** 燈籠：雷電會讓附近一大圈停電，其他照範圍。 */
export const breaksLantern = (m: RuinMark, x: number, z: number) => m.kind !== 'slash' && Math.hypot(m.x - x, m.z - z) <= m.r * (m.kind === 'zigzag' ? 4 : 1);

// ---- 同步 {ru: [第幾輪, 建築[], 痕跡[]]} ----
const r2 = (n: number) => Math.round(n * 100) / 100;
const r4 = (n: number) => Math.round(n * 10000) / 10000;
export function packRuins(epoch: number, ruins: Iterable<[string, Ruin]>, marks: Iterable<RuinMark>) {
  return [
    epoch,
    [...ruins].slice(0, MAX_RUINS).map(([k, r]) => [k, RUIN_STYLES.indexOf(r.style), r2(r.dir), r2(r.at - epoch * RESTORE_SECONDS), ...(r.center ?? r.cut ?? []).map(r4)]),
    [...marks].slice(-MAX_MARKS).map((m) => [MARK_KINDS.indexOf(m.kind), r2(m.x), r2(m.y), r2(m.z), r2(m.r), r2(m.dir), ...(m.at === undefined ? [] : [r2(m.at - epoch * RESTORE_SECONDS)])])
  ];
}
/** 別人送的（不可信）：只收這一輪的、認得的建築、合理的數字。 */
export function parseRuins(data: unknown, wall: number, known: (key: string) => boolean): { ruins: [string, Ruin][]; marks: RuinMark[] } | null {
  const epoch = ruinEpoch(wall);
  if (!Array.isArray(data) || data[0] !== epoch || !Array.isArray(data[1]) || !Array.isArray(data[2])) return null;
  const num = (a: unknown[]): a is number[] => a.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000);
  const ruins: [string, Ruin][] = [];
  for (const row of data[1].slice(0, MAX_RUINS)) {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || !known(row[0]) || !num(row.slice(1))) continue;
    const [key, s, dir, t, ...cut] = row as [string, number, number, number, ...number[]];
    const style = RUIN_STYLES[s];
    if (!style || typeof dir !== 'number' || typeof t !== 'number' || t < 0) continue;
    const needs = style === 'cut' || style === 'crumble';
    if (needs && (cut.length !== 4 || Math.abs(Math.hypot(cut[0]!, cut[1]!, cut[2]!) - 1) > 0.01)) continue;
    if (style === 'implode' && cut.length !== 3) continue;
    ruins.push([key, { style, dir, ...(style === 'implode' ? { center: cut as [number, number, number] } : {}), at: Math.min(wall, epoch * RESTORE_SECONDS + t), ...(needs ? { cut: cut as CutPlane } : {}) }]);
  }
  const marks: RuinMark[] = [];
  for (const m of data[2].slice(0, MAX_MARKS)) {
    if (!Array.isArray(m) || (m.length !== 6 && m.length !== 7) || !num(m)) continue;
    const kind = MARK_KINDS[m[0]!];
    if (m.length === 7 && (kind !== 'blackHole' || m[6]! < 0 || m[6]! > RESTORE_SECONDS)) continue;
    if (kind && m[4]! > 0 && m[4]! <= 1000) marks.push({ kind, ...(m[6] === undefined ? {} : { at: Math.min(wall, epoch * RESTORE_SECONDS + m[6]) }), x: m[1]!, y: m[2]!, z: m[3]!, r: m[4]!, dir: m[5]! });
  }
  return { ruins, marks };
}
/** 兩邊看到的不一樣時誰算數：倒了的贏過還站著的；一樣的保留原本的。 */
const rank = (r: Ruin) => (r.style === 'ice' || r.style === 'lean' ? 0 : r.style === 'cut' ? 1 : r.style === 'burn' ? 1.5 : r.style === 'scatter' ? 3 : 2);
export const overrides = (next: Ruin, prev: Ruin | undefined) => !prev || rank(next) > rank(prev);
