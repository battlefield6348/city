// S229 魔杖施法：畫筆累加、施法種類、招式參數、星星分配目標、同步封包。純函式，不碰 Three.js 與 DOM。
// 場景（CityScene）只做接線：按住右鍵把滑鼠位移丟進 inkStep，放開用 castOf 決定是哪一招、按住左鍵蓄力、放開施放，打中後照 SPELLS 的參數做效果。
import { isTap, recognize, resample, type Point, type SpellShape } from './recognizer';
import { decodeStroke, encodeStroke, normalizeStroke } from './strokeShape';

/** 放出去的種類：點一下的光彈、認得的圖形、認不出來的（照原形狀飛、只有基本傷害）。 */
export type SpellKind = 'tap' | SpellShape | 'none' | 'slash' | 'repulse' | 'blackHole' | 'water';
// 同步封包用索引：新的只往後加（舊索引不換意思）
export const SPELL_KINDS: SpellKind[] = ['tap', 'line', 'circle', 'zigzag', 'triangle', 'star', 'none', 'spiral', 'diamond', 'infinity', 'shield', 'heart', 'cee', 'uncee', 'slash', 'repulse', 'blackHole', 'water'];

/**
 * 招式表（2026-12-08 使用者九格圖，取代之前的定義；顏色照圖）：顏色、飛多快（單位／秒，0 是不飛）、形狀預設大小、每秒轉幾圈（弧度）、名稱。
 * 點一下＝光彈、直線＝斬擊、＞＝推飛；圓＝光明（致盲衛兵）、閃電＝雷電、三角＝火球、橫向波浪＝水球、菱形＝冰霜（定身）、
 * ∞＝傳送、向內螺旋＝黑洞、向下 S＝旋風、盾牌＝護盾、愛心＝治癒、星＝星光轟炸。
 */
export const SPELLS: Record<SpellKind, { color: string; speed: number; size: number; spin: number; label: string }> = {
  tap: { color: '#bfe6ff', speed: 60, size: 0.12, spin: 0, label: '光彈' },
  line: { color: '#7fd8ff', speed: 55, size: 0.45, spin: 2, label: '推飛' },
  circle: { color: '#f5c518', speed: 45, size: 0.4, spin: 9, label: '光明' },
  zigzag: { color: '#5b9cf5', speed: 70, size: 0.45, spin: 3, label: '雷電' },
  triangle: { color: '#ff6319', speed: 9, size: 0.45, spin: 4, label: '火球' },
  water: { color: '#159aff', speed: 9, size: 0.45, spin: -4, label: '水球' },
  diamond: { color: '#22d3ee', speed: 40, size: 0.45, spin: 5, label: '冰霜' },
  infinity: { color: '#a78bfa', speed: 0, size: 0.45, spin: 0, label: '傳送' },
  blackHole: { color: '#ad85ff', speed: 32, size: 0.45, spin: 4, label: '黑洞' },
  spiral: { color: '#34d399', speed: 7, size: 0.45, spin: 0, label: '旋風' },
  shield: { color: '#60a5fa', speed: 0, size: 0.45, spin: 0, label: '護盾' },
  heart: { color: '#f472b6', speed: 0, size: 0.45, spin: 0, label: '治癒' },
  star: { color: '#c084fc', speed: 24, size: 0.45, spin: 0, label: '轟炸' },
  cee: { color: '#a3e635', speed: 50, size: 0.45, spin: 3, label: '變身' },
  uncee: { color: '#a3e635', speed: 0, size: 0.45, spin: 0, label: '變回' },
  repulse: { color: '#fff0c2', speed: 0, size: 0.45, spin: 0, label: '神羅天征' },
  slash: { color: '#e6fbff', speed: 90, size: 0.45, spin: 0, label: '斬擊' },
  none: { color: '#e8e2ff', speed: 45, size: 0.4, spin: 2, label: '光痕' }
};

/** 不發射飛行物、放開就在施法者身上生效的：傳送、護盾、治癒、召喚。 */
export const isSelfSpell = (kind: SpellKind) => kind === 'infinity' || kind === 'shield' || kind === 'heart' || kind === 'uncee';
/** 不帶形狀的（光彈、自己身上生效的、旋風）。 */
const noStroke = (kind: SpellKind) => kind === 'tap' || kind === 'spiral' || kind === 'repulse' || isSelfSpell(kind);

// 招式效果（世界單位；1 單位約 3.75 公尺）
export const PUSH_SECONDS = 0.45; // 推飛：滑出去要多久
export const STUN_SECONDS = 3; // 冰霜：凍住幾秒
export const BLIND_SECONDS = 4; // 光明：衛兵失明幾秒（不攻擊）
export const FIRE_SECONDS = 5; // 火焰：地上留火幾秒
export const FIRE_TICK = 1; // 火焰：每幾秒燒一次
export const TORNADO_RANGE = 14; // 旋風：沿準心方向走多遠
export const TORNADO_SECONDS = 2; // 旋風走完那段要多久（pixelFx 的 tornado 30 格、15 fps）
export const HEAL_AMOUNT = 35; // 治癒：範圍內每個玩家回多少血（MAX_HP 100）
// 魔力（2026-12-09 使用者）：一格是 0.1%，滿 MANA_MAX。護盾一直開著，擋下一下照那下的傷害扣（傷害 25 扣 2.5%）；
// 轟炸施放時扣一次。沒在轟炸、MANA_IDLE 秒沒擋東西就慢慢回，MANA_REFILL 秒回滿
export const MANA_MAX = 1000;
export const MANA_IDLE = 2;
export const MANA_REFILL = 30;
export const BARRAGE_SECONDS = 5;
export const BARRAGE_TICK = 0.1; // 五座法陣輪射
export const BARRAGE_DAMAGE = 4; // 轟炸：每三發的基礎傷害
export const BARRAGE_FLUSH = 0.7; // 打給別人的傷害幾秒合成一下送（不然收的人照武器冷卻擋掉）

/** 擋下 damage 的傷害扣多少魔力：傷害 1 點扣 1 格（0.1%）。 */
export const shieldCost = (damage: number) => Math.max(1, Math.round(damage));
export const OWL_SECONDS = 8; // 召喚：貓頭鷹留幾秒
export const OWL_FIRE_EVERY = 1.2; // 召喚：每隻幾秒攻擊一次
export const OWL_RANGE = 10; // 召喚：攻擊多遠內的敵人
export const STAR_SPEED = 14; // 貓頭鷹放的追蹤小光球每秒飛多遠
export const STAR_LIFE = 2.5; // 小光球最多飛幾秒
/** 冷卻（秒）：沒列的沒有冷卻。冷卻中畫照樣冒小光、不生效。 */
export const COOLDOWN: Partial<Record<SpellKind, number>> = { heart: 10, infinity: 6 };

// 畫筆（按住右鍵時累加滑鼠位移）
export const INK_MIN_STEP = 2; // 位移累積到這麼多像素才記一點
export const INK_MAX_POINTS = 600; // 一筆最多幾點（畫太久後面的不記）

/** 畫筆加一段滑鼠位移：從上一點走 (dx, dy)，夾在畫面內；離上一點太近不記（回原陣列）。points 會被改。 */
export function inkStep(points: Point[], dx: number, dy: number, w: number, h: number, pen: Point): Point[] {
  pen.x = Math.min(w, Math.max(0, pen.x + dx));
  pen.y = Math.min(h, Math.max(0, pen.y + dy));
  const last = points[points.length - 1];
  if (points.length >= INK_MAX_POINTS) return points;
  if (last && Math.hypot(pen.x - last.x, pen.y - last.y) < INK_MIN_STEP) return points;
  points.push({ x: pen.x, y: pen.y });
  return points;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const SPELL_DMG_MIN = 20;
export const SPELL_DMG_MAX = 100;
export function spellDamage(power: number): number {
  return Math.round(lerp(SPELL_DMG_MIN, SPELL_DMG_MAX, Math.min(1, Math.max(0, power))));
}

/** 飛出去的形狀多大（世界單位，外框較長邊）：光彈固定；其他照威力 0.35～1.5。 */
export const spellSize = (kind: SpellKind, power: number) => (kind === 'tap' ? SPELLS.tap.size : lerp(0.35, 1.5, power));

/**
 * 命中後的範圍半徑（世界單位），照威力在兩端之間線性：
 * 攻擊招式（CITY_WIDE）的上端是整座城 full（場景照佈局算，S250 使用者：等比例加大、最大到整個城市），下面的上端只在沒給 full 時用：
 * 直線＝推飛的寬度（打中點這麼近的都推）0.5～1.8；圓＝光明致盲 1～4；閃電＝落雷 0.5～2；三角＝爆炸與地上火 0.7～2.6；
 * 菱形＝冰凍 0.6～2.4；∞＝傳送最遠距離 8～16；螺旋＝旋風捲人的半徑 0.5～1.5；盾牌＝護盾大小 0.5～1；
 * 愛心＝腳下治療光環 1.2～4；星＝命中處轟炸半徑 2～5；光彈、認不出來的沒有範圍（0）。
 */
export const RADIUS: Partial<Record<SpellKind, [number, number]>> = {
  repulse: [2, 12], line: [0.5, 1.8], circle: [1, 4], zigzag: [0.5, 2], triangle: [0.7, 2.6], water: [0.7, 2.6], diamond: [0.6, 2.4], infinity: [8, 16],
  blackHole: [1, 5], spiral: [0.5, 1.5], shield: [0.5, 1], heart: [1.2, 4], star: [2, 5]
};
/** 打人（扣血、推飛、定身、捲人）的範圍跟 RADIUS 不同的招（世界單位，照蓄力線性）；沒列的照 RADIUS。神羅天征另外照全城（場景 hurtOf）。 */
export const HURT_RADIUS: Partial<Record<SpellKind, [number, number]>> = {
  // 2026-12-18 使用者：風雷火水光的範圍全部一樣、都變小（原本照 RADIUS：旋風 0.5～1.5、雷電 0.5～2、火球水球 0.7～2.6、光明 1～4）
  spiral: [0.1, 0.8], zigzag: [0.1, 0.8], triangle: [0.1, 0.8], water: [0.1, 0.8], circle: [0.1, 0.8] // 同日再縮（原本 0.4～1.2）
};
export function hurtRadius(kind: SpellKind, power: number): number {
  const r = HURT_RADIUS[kind];
  return r ? lerp(r[0], r[1], Math.min(1, Math.max(0, power))) : spellRadius(kind, power);
}
const CITY_WIDE: SpellKind[] = ['repulse', 'line', 'circle', 'zigzag', 'triangle', 'diamond', 'spiral', 'blackHole', 'water'];
export function spellRadius(kind: SpellKind, power: number, full = 0): number {
  const r = RADIUS[kind];
  return r ? lerp(r[0], CITY_WIDE.includes(kind) ? Math.max(r[1], full) : r[1], Math.min(1, Math.max(0, power))) : 0;
}
/**
 * 施放畫出來的招式扣多少魔力（MANA_MAX 1000）：範圍越大扣越多，攻擊招式與斬擊 SPELL_COST_MIN～SPELL_COST_MAX（整座城）、
 * 治癒範圍小，最多 HEAL_COST_MAX；光痕、變身沒有範圍，扣最少。
 * 光彈、變回不扣；護盾擋下時另外扣（shieldCost），傳送還沒有效果，都不在這裡扣。
 */
export const SPELL_COST_MIN = 30;
export const SPELL_COST_MAX = 500;
export const HEAL_COST_MAX = 150;
export function spellCost(kind: SpellKind, power: number): number {
  if (kind === 'tap' || (isSelfSpell(kind) && kind !== 'heart')) return 0;
  const max = kind === 'heart' ? HEAL_COST_MAX : kind === 'slash' || CITY_WIDE.includes(kind) ? SPELL_COST_MAX : SPELL_COST_MIN;
  return Math.round(lerp(SPELL_COST_MIN, max, Math.min(1, Math.max(0, power))));
}
// 蓄力與同步封包使用相同精度，滿四秒才覆蓋全城。
export const CHARGE_SECONDS = 4;
export const chargePower = (seconds: number) => Math.floor(Math.min(1, Math.max(0, seconds / CHARGE_SECONDS)) * 100) / 100;
export const pushDist = (power: number, radial = false) => lerp(radial ? 2 : 1.4, radial ? 12 : 3, Math.min(1, Math.max(0, power)));

/** 斬擊掃多遠：照蓄力 8～整座城。 */
export const slashRange = (power: number, full: number) => lerp(8, Math.max(8, full), power);
/** 攻擊範圍的上端：中間大小照半條對角線，蓄滿（power 1）時打中哪裡都蓋得到最遠的角落。 */
export function cityReach(city: { width: number; depth: number }, at: { x: number; z: number }, power: number): number {
  return power >= 1 ? Math.hypot(Math.abs(at.x) + city.width / 2, Math.abs(at.z) + city.depth / 2) : Math.hypot(city.width, city.depth) / 2;
}
// 推飛沿用同步代號 line。檢查兩段斜邊，避免把反 C 的圓弧當成尖角。
function isPush(points: Point[]) {
  const a = points[0]!, b = points[points.length - 1]!;
  const tip = points.reduce((best, p) => p.x > best.x ? p : best);
  const h = Math.abs(b.y - a.y);
  const w = tip.x - Math.max(a.x, b.x);
  if (w < h * 0.35 || w > h * 2 || !w || Math.abs(a.x - b.x) > w * 0.45 ||
      Math.abs(tip.y - (a.y + b.y) / 2) > h * 0.25) return false;
  const turn = points.indexOf(tip);
  return points.every((p, i) => {
    const end = i < turn ? a : b;
    const dx = tip.x - end.x, dy = tip.y - end.y;
    return Math.abs((p.x - end.x) * dy - (p.y - end.y) * dx) <= (dx * dx + dy * dy) * 0.12;
  });
}

// W 的兩個谷底和中央折點。只用於魔杖，避免改變手勢實驗室的辨識結果。
function isRepulse(points: Point[]) {
  if (isTap(points)) return false;
  const [a, b, c, d, e] = resample(points, 5) as [Point, Point, Point, Point, Point];
  const width = e.x - a.x;
  const depth = Math.min(b.y, d.y) - Math.max(a.y, e.y);
  if (depth < 12 || depth < Math.abs(width) * 0.25 || depth > Math.abs(width) * 1.5) return false;
  if (Math.min(b.y, d.y) - c.y < depth * 0.45 || Math.abs(a.y - e.y) > depth * 0.5) return false;
  return [b, c, d].every((p, i) => Math.abs((p.x - a.x) / width - (i + 1) / 4) < 0.17);
}

export const snakeStroke = Array.from({ length: 49 }, (_, i) => ({
  x: 100 - 65 * Math.sin(i * Math.PI / 24), y: 200 * i / 48
}));

// 蛇行要一路向下，左右兩個彎在頭尾之間，排除 Z 的兩段橫線。
function isSnake(points: Point[]) {
  const a = points[0]!, b = points[points.length - 1]!;
  const h = b.y - a.y;
  if (h < 20) return false;
  const path = resample(points, 32);
  const left = path.reduce((l, p) => p.x < l.x ? p : l);
  const right = path.reduce((r, p) => p.x > r.x ? p : r);
  const w = right.x - left.x;
  if (w < h * 0.25 || w > h * 1.6 || Math.abs(a.x - b.x) > w * 0.48) return false;
  const first = (Math.min(left.y, right.y) - a.y) / h;
  const last = (Math.max(left.y, right.y) - a.y) / h;
  return first > 0.13 && first < 0.45 && last > 0.55 && last < 0.87 &&
    path.every((p, i) => !i || p.y >= path[i - 1]!.y - h * 0.04);
}

export const waveStroke = snakeStroke.map(({x, y}) => ({ x: y, y: x }));

function drawnSpell(points: Point[]): SpellKind {
  if (isRepulse(points)) return 'repulse';
  if (isPush(points)) return 'line';
  if (isSnake(points)) return 'spiral';
  const wave = points.map(({x, y}) => ({ x: y, y: x }));
  if (isSnake(wave) || isSnake(wave.reverse())) return 'water';
  const { shape } = recognize(points);
  if (shape === 'line') return 'slash';
  if (shape !== 'spiral') return shape ?? 'none';
  const path = resample(points, 48);
  const x = path.reduce((sum, p) => sum + p.x, 0) / path.length;
  const y = path.reduce((sum, p) => sum + p.y, 0) / path.length;
  const radius = (p: Point) => Math.hypot(p.x - x, p.y - y);
  return radius(path[0]!) > radius(path[path.length - 1]!) ? 'blackHole' : 'none';
}

export function castOf(points: Point[]): { kind: SpellKind; stroke: Point[] } {
  if (isTap(points)) return { kind: 'tap', stroke: [] };
  const kind = drawnSpell(points);
  return { kind, stroke: noStroke(kind) ? [] : normalizeStroke(points) };
}

type V3 = { x: number; y: number; z: number };

/** 追蹤目標：range 內由近到遠、每人一個，最多 n 個（回 targets 的索引；貓頭鷹挑攻擊對象用）。 */
export function pickStarTargets(at: V3, targets: V3[], n: number, range: number): number[] {
  return targets
    .map((t, i) => ({ i, d: Math.hypot(t.x - at.x, t.y - at.y, t.z - at.z) }))
    .filter((t) => t.d <= range)
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((t) => t.i);
}

/** 追蹤光球往目標飛一格：回新位置與到了沒（到了＝離目標 0.15 內）。 */
export function starStep(pos: V3, target: V3, dt: number, speed = STAR_SPEED): { pos: V3; arrived: boolean } {
  const dx = target.x - pos.x, dy = target.y - pos.y, dz = target.z - pos.z;
  const d = Math.hypot(dx, dy, dz);
  const step = speed * dt;
  if (d <= Math.max(0.15, step)) return { pos: { ...target }, arrived: true };
  const k = step / d;
  return { pos: { x: pos.x + dx * k, y: pos.y + dy * k, z: pos.z + dz * k }, arrived: false };
}

/** 被推飛的位移：沿光束飛的方向（水平）推 PUSH_DIST；光束幾乎垂直時改成從打中點往外推。 */
export function pushVector(dir: V3, at: V3, who: { x: number; z: number }, dist: number): { x: number; z: number } {
  let x = dir.x, z = dir.z;
  let l = Math.hypot(x, z);
  if (l < 0.2) [x, z, l] = [who.x - at.x, who.z - at.z, Math.hypot(who.x - at.x, who.z - at.z)];
  if (l < 1e-6) return { x: 0, z: 0 };
  return { x: (x / l) * dist, z: (z / l) * dist };
}

/** 繞中心轉並逐步收攏，依剩餘時間調整，避免低幀率越過中心。 */
export function vortexStep(at: V3, p: { x: number; z: number }, dt: number, remaining: number) {
  const x = p.x - at.x, z = p.z - at.z;
  const scale = Math.max(0, 1 - dt / remaining) * Math.exp(-dt);
  const c = Math.cos(dt * 2) * scale, s = Math.sin(dt * 2) * scale;
  return { x: x * (c - 1) - z * s, z: x * s + z * (c - 1) };
}

/** 水平距離在 r 內（招式範圍用；高度差太大不算，例如在橋上）。 */
export const inReach = (at: V3, p: V3, r: number) => Math.hypot(p.x - at.x, p.z - at.z) < r && Math.abs(p.y - at.y) < Math.max(1.2, r); // 範圍大的打在高處也算得到街上

/** 護盾泡泡的中心離腳多高（人約 0.47 高，中心放在腰）。 */
export const SHIELD_CENTER_Y = 0.25;

/**
 * 絕對防禦（盾牌）：一發攻擊從 from 飛到 to，第一次碰到以 center 為中心、半徑 r 的護盾泡泡的那一點（沒碰到回 null）。
 * from 已經在泡泡裡（貼身開槍、自己放的）也回 null——這種的傷害由各自的扣血處擋掉，只是沒有攔截的畫面。
 */
export function shieldEntry(from: V3, to: V3, center: V3, r: number): V3 | null {
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const fx = from.x - center.x, fy = from.y - center.y, fz = from.z - center.z;
  const c = fx * fx + fy * fy + fz * fz - r * r;
  if (c <= 0) return null;
  const a = dx * dx + dy * dy + dz * dz;
  const b = fx * dx + fy * dy + fz * dz;
  const disc = b * b - a * c;
  if (a < 1e-12 || disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  if (t < 0 || t > 1) return null;
  return { x: from.x + dx * t, y: from.y + dy * t, z: from.z + dz * t };
}

// ---- 同步（狀態的 sp）----

export const MAX_SPELLS = 2; // 一則最多送幾發（一筆最多 64 點 × 2 個整數，兩發約 1.5 KB）
export interface SpellShot { kind: SpellKind; from: V3; to: V3; stroke: Point[]; power: number; blade?: [V3, V3]; block?: number; color?: string }
const r2 = (n: number) => Math.round(n * 100) / 100;

/** 自己放的一發：[種類索引, 起點 xyz, 終點 xyz, 威力 0～100, ...encodeStroke(形狀), ...尾碼]。 */
export function packSpell(kind: SpellKind, from: V3, to: V3, stroke: Point[], power = 0, hit?: [V3, V3] | 0 | 1 | 2, color?: string): number[] {
  // 筆畫永遠成對，奇數尾碼補刀面兩端射線或攔截結果（0 穿過、1 只彈盾、2 在盾上生效）。
  const tail = Array.isArray(hit) ? [...hit.flatMap(v => [v.x, v.y, v.z]), -3] : hit === undefined ? [] : [hit];
  if (kind === 'star' && color && typeof hit === 'number') tail.push(Number.parseInt(color.slice(1), 16), -4);
  return [SPELL_KINDS.indexOf(kind), r2(from.x), r2(from.y), r2(from.z), r2(to.x), r2(to.y), r2(to.z), Math.round(power * 100), ...(noStroke(kind) ? [] : encodeStroke(stroke)), ...tail];
}

/** 別人狀態裡的 `sp`（不可信）：最多 MAX_SPELLS 發，種類、座標要合理，形狀照 decodeStroke 的上限。 */
export function parseSpells(data: unknown): SpellShot[] {
  const list = (data as { sp?: unknown } | null)?.sp;
  if (!Array.isArray(list)) return [];
  const ok = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 10000;
  const out: SpellShot[] = [];
  for (const s of list.slice(0, MAX_SPELLS)) {
    if (!Array.isArray(s) || s.length < 8 || !s.slice(0, 8).every(ok)) continue;
    const kind = SPELL_KINDS[s[0] as number];
    if (!kind || !Number.isInteger(s[0])) continue;
    const [, fx, fy, fz, tx, ty, tz] = s as number[];
    const power = Math.min(1, Math.max(0, (s[7] as number) / 100));
    let end = s.length;
    const extra: Pick<SpellShot, 'blade' | 'block' | 'color'> = {};
    if (end % 2) {
      const flag = s[--end];
      if (kind === 'slash' && flag === -3 && end >= 14) {
        end -= 6;
        const rays = s.slice(end, end + 6);
        if (!rays.every(ok)) continue;
        const ray = (i: number) => ({ x: rays[i]!, y: rays[i + 1]!, z: rays[i + 2]! });
        extra.blade = [ray(0), ray(3)];
        if (!extra.blade.every(v => Math.abs(Math.hypot(v.x, v.y, v.z) - 1) < 0.001)) continue;
      } else if (kind === 'star' && flag === -4 && end >= 10) {
        const rgb = s[--end], block = s[--end];
        if (!Number.isInteger(rgb) || rgb < 0 || rgb > 0xffffff || ![0, 1, 2].includes(block)) continue;
        extra.color = '#' + rgb.toString(16).padStart(6, '0');
        extra.block = block;
      } else if (flag === 0 || flag === 1 || flag === 2) extra.block = flag;
      else continue;
    }
    const stroke = noStroke(kind) ? [] : decodeStroke(s.slice(8, end) as number[]);
    if (!noStroke(kind) && stroke.length < 2) continue;
    out.push({ kind, from: { x: fx!, y: fy!, z: fz! }, to: { x: tx!, y: ty!, z: tz! }, stroke, power, ...extra });
  }
  return out;
}
