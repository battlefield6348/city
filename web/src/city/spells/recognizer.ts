// S229 畫符施法：$1 單筆畫辨識器（Wobbrock 2007）改方向敏感版。
// 封閉圖形多（圓、三角、菱形、盾牌、愛心），原版旋轉不變會互相認錯：S229 不做指示角對齊、只在 ±ANGLE_RANGE 內搜尋，
// 改用「每種多個範本（不同起點、順逆時針）」補起點差異。
// 滑鼠與鏡頭手勢都先變成一串螢幕座標點（y 往下），再進同一個辨識器。
// 純函式、不碰 Three.js，方便單元測試。

export interface Point { x: number; y: number }
export type SpellShape =
  | 'line' | 'circle' | 'zigzag' | 'triangle' | 'diamond' | 'infinity' | 'spiral' | 'shield' | 'heart' | 'star' | 'cee' | 'uncee';
/** score 0～1；低於門檻 shape=null（認不出來，照樣會飛但沒特效）。 */
export interface Recognition { shape: SpellShape | null; score: number }

/** 重取樣點數（$1 原論文用 64）。 */
export const SAMPLE_COUNT = 64;
/** 縮放後的正方形邊長。 */
const SQUARE = 250;
/** 分數門檻：低於這個值當認不出來。調法見同層 CLAUDE.md。 */
export const SCORE_THRESHOLD = 0.8;
/** 直線判定：離頭尾連線最遠的點 ÷ 頭尾距離 ≤ 這個值就是直線（方向不拘）。 */
export const LINE_MAX_DEVIATION = 0.12;
/** 直線判定：頭尾距離 ÷ 總長（重取樣 16 點後算，濾掉手抖）至少要這麼多，排除來回畫。 */
const LINE_MIN_STRAIGHTNESS = 0.8;
/** 長寬比低於這個值視為「扁長」，改等比縮放，避免被拉成正方形變形。 */
const THIN_RATIO = 0.3;
/** 點一下：點數少於這個，或總長／外框對角線短於 TAP_MAX_LENGTH（像素）。 */
export const TAP_MIN_POINTS = 3;
export const TAP_MAX_LENGTH = 24;

/** 螺旋判定（幾何，不走 $1）：繞重心累積轉角至少這麼多度（1.5 圈；圓、三角約 360°）。 */
export const SPIRAL_MIN_TURN = 540;
/** 螺旋判定：半徑對進度的相關係數絕對值至少這麼多（由內往外或由外往內；圓的半徑穩定、星星的半徑忽大忽小都過不了）。 */
export const SPIRAL_MIN_CORR = 0.75;
/** 螺旋判定：頭尾各 1/5 的平均半徑，大的除以小的至少這麼多。 */
const SPIRAL_MIN_SPREAD = 1.8;

/** S229：方向敏感，只容許手歪這麼多（三角尖朝上、盾牌尖朝下要分得出來）。 */
const ANGLE_RANGE = Math.PI / 6; // ±30°
const ANGLE_PRECISION = Math.PI / 90; // 2°
const PHI = 0.5 * (-1 + Math.sqrt(5));
const HALF_DIAGONAL = 0.5 * Math.sqrt(2 * SQUARE * SQUARE);

export function pathLength(points: Point[]): number {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += dist(points[i - 1]!, points[i]!);
  return d;
}

/** 點太少或畫太短＝點一下（呼叫端放基本光彈，不進辨識）。 */
export function isTap(points: Point[]): boolean {
  if (points.length < TAP_MIN_POINTS) return true;
  const b = bounds(points);
  return pathLength(points) < TAP_MAX_LENGTH || Math.hypot(b.w, b.h) < TAP_MAX_LENGTH / 2;
}

export function recognize(points: Point[]): Recognition {
  if (isTap(points)) return { shape: null, score: 0 };
  const line = lineScore(points);
  if (line !== null) return { shape: 'line', score: line };
  const spiral = spiralScore(points);
  if (spiral !== null) return { shape: 'spiral', score: spiral };
  const candidate = normalize(points);
  let best = Infinity;
  let bestShape: SpellShape | null = null;
  for (const t of TEMPLATES) {
    const d = distanceAtBestAngle(candidate, t.points, -ANGLE_RANGE, ANGLE_RANGE, ANGLE_PRECISION);
    if (d < best) { best = d; bestShape = t.shape; }
  }
  const score = Math.max(0, 1 - best / HALF_DIAGONAL);
  return score >= SCORE_THRESHOLD ? { shape: bestShape, score } : { shape: null, score };
}

/**
 * 直線另外判斷：$1 把圖形拉成正方形，對一維的線不準。
 * 是直線就回分數（偏移 0 → 1、偏移到上限 → 門檻），不是回 null。
 */
function lineScore(points: Point[]): number | null {
  const p = resample(points, 16);
  const a = p[0]!;
  const b = p[p.length - 1]!;
  const chord = dist(a, b);
  if (chord === 0 || chord / pathLength(p) < LINE_MIN_STRAIGHTNESS) return null;
  let dev = 0;
  for (const q of p) dev = Math.max(dev, segmentDistance(q, a, b));
  const ratio = dev / chord;
  if (ratio > LINE_MAX_DEVIATION) return null;
  return 1 - (1 - SCORE_THRESHOLD) * (ratio / LINE_MAX_DEVIATION);
}

/**
 * 螺旋另外判斷（S229 回血魔法，2026-12-08 使用者）：繞重心累積轉角 ≥ SPIRAL_MIN_TURN、
 * 半徑隨進度單調變大或變小（相關係數 ≥ SPIRAL_MIN_CORR、頭尾半徑差 SPIRAL_MIN_SPREAD 倍以上）。
 * 順逆時針、由內往外或由外往內都算。是螺旋回分數（相關係數換到門檻～1），不是回 null。
 */
function spiralScore(points: Point[]): number | null {
  const p = resample(points, 96);
  const c = centroid(p);
  let turn = 0;
  let prev = Math.atan2(p[0]!.y - c.y, p[0]!.x - c.x);
  const r: number[] = [];
  for (const q of p) {
    const a = Math.atan2(q.y - c.y, q.x - c.x);
    let d = a - prev;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    turn += d;
    prev = a;
    r.push(Math.hypot(q.x - c.x, q.y - c.y));
  }
  if ((Math.abs(turn) * 180) / Math.PI < SPIRAL_MIN_TURN) return null;
  const n = r.length;
  const mi = (n - 1) / 2;
  const mr = r.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  r.forEach((v, i) => { sxy += (i - mi) * (v - mr); sxx += (i - mi) ** 2; syy += (v - mr) ** 2; });
  const corr = syy > 0 ? Math.abs(sxy / Math.sqrt(sxx * syy)) : 0;
  if (corr < SPIRAL_MIN_CORR) return null;
  const k = Math.max(1, Math.floor(n / 5));
  const head = r.slice(0, k).reduce((a, b) => a + b, 0) / k;
  const tail = r.slice(n - k).reduce((a, b) => a + b, 0) / k;
  if (Math.max(head, tail) < SPIRAL_MIN_SPREAD * Math.max(1e-6, Math.min(head, tail))) return null;
  return SCORE_THRESHOLD + (1 - SCORE_THRESHOLD) * ((corr - SPIRAL_MIN_CORR) / (1 - SPIRAL_MIN_CORR));
}

function segmentDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

// ── $1 前處理 ──

/** 重取樣 → 縮放 → 平移到原點（S229：不旋轉到指示角，保留方向）。 */
export function normalize(points: Point[]): Point[] {
  let p = resample(points, SAMPLE_COUNT);
  p = scaleTo(p, SQUARE);
  return translateTo(p, { x: 0, y: 0 });
}

export function resample(points: Point[], n: number): Point[] {
  const interval = pathLength(points) / (n - 1);
  const src = points.map((p) => ({ x: p.x, y: p.y }));
  const out: Point[] = [{ ...src[0]! }];
  if (interval === 0) {
    while (out.length < n) out.push({ ...src[0]! });
    return out;
  }
  let acc = 0;
  for (let i = 1; i < src.length; i++) {
    const a = src[i - 1]!;
    const b = src[i]!;
    const d = dist(a, b);
    if (acc + d >= interval && d > 0) {
      const t = (interval - acc) / d;
      const q = { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) };
      out.push(q);
      src.splice(i, 0, q); // q 當下一段的起點
      acc = 0;
    } else {
      acc += d;
    }
  }
  // 浮點誤差可能少最後一點
  while (out.length < n) out.push({ ...src[src.length - 1]! });
  return out.slice(0, n);
}

function rotateBy(points: Point[], rad: number): Point[] {
  const c = centroid(points);
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return points.map((p) => ({
    x: (p.x - c.x) * cos - (p.y - c.y) * sin + c.x,
    y: (p.x - c.x) * sin + (p.y - c.y) * cos + c.y,
  }));
}

function scaleTo(points: Point[], size: number): Point[] {
  const b = bounds(points);
  const big = Math.max(b.w, b.h) || 1;
  // 扁長的圖形等比縮放（$1 的 1D 手勢延伸），其他照原論文非等比
  const uniform = Math.min(b.w, b.h) / big < THIN_RATIO;
  const sx = uniform ? size / big : size / (b.w || 1);
  const sy = uniform ? size / big : size / (b.h || 1);
  return points.map((p) => ({ x: p.x * sx, y: p.y * sy }));
}

function translateTo(points: Point[], to: Point): Point[] {
  const c = centroid(points);
  return points.map((p) => ({ x: p.x + to.x - c.x, y: p.y + to.y - c.y }));
}

function distanceAtBestAngle(pts: Point[], tpl: Point[], a: number, b: number, precision: number): number {
  let x1 = PHI * a + (1 - PHI) * b;
  let f1 = distanceAtAngle(pts, tpl, x1);
  let x2 = (1 - PHI) * a + PHI * b;
  let f2 = distanceAtAngle(pts, tpl, x2);
  while (Math.abs(b - a) > precision) {
    if (f1 < f2) {
      b = x2; x2 = x1; f2 = f1;
      x1 = PHI * a + (1 - PHI) * b;
      f1 = distanceAtAngle(pts, tpl, x1);
    } else {
      a = x1; x1 = x2; f1 = f2;
      x2 = (1 - PHI) * a + PHI * b;
      f2 = distanceAtAngle(pts, tpl, x2);
    }
  }
  return Math.min(f1, f2);
}

function distanceAtAngle(pts: Point[], tpl: Point[], rad: number): number {
  const r = rotateBy(pts, rad);
  let d = 0;
  for (let i = 0; i < r.length; i++) d += dist(r[i]!, tpl[i]!);
  return d / r.length;
}

function centroid(points: Point[]): Point {
  let x = 0;
  let y = 0;
  for (const p of points) { x += p.x; y += p.y; }
  return { x: x / points.length, y: y / points.length };
}

function bounds(points: Point[]) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, minY, w: maxX - minX, h: maxY - minY };
}

function dist(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

// ── 範本（螢幕座標，y 往下）──

/** 把頂點連成折線。 */
function polyline(vertices: Point[]): Point[] {
  return vertices.map((v) => ({ ...v }));
}

/** 圓：從 startDeg 開始，dir=1 順時針（螢幕座標）、-1 逆時針，畫一整圈。 */
export function circleStroke(startDeg: number, dir: 1 | -1, steps = 48): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((startDeg + dir * (360 * i) / steps) * Math.PI) / 180;
    out.push({ x: 100 + 100 * Math.cos(a), y: 100 + 100 * Math.sin(a) });
  }
  return out;
}

/**
 * C（開口朝右）與反向 C（開口朝左）：圓弧 span 度、開口置中。from 是起點那一端（'top' 從上端畫下來、'bottom' 從下端畫上去）。
 * S229 變身（2026-12-09 使用者）。
 */
export function arcStroke(open: 'right' | 'left', from: 'top' | 'bottom', span = 270, steps = 36): Point[] {
  const mid = open === 'right' ? 180 : 0; // 弧的中間在開口對面
  const half = span / 2;
  // 螢幕 y 往下：角度 −90 是上方。C 從上端（mid + half 那側往上）經過 mid 到下端
  const topEnd = open === 'right' ? mid + half : mid - half;
  const botEnd = open === 'right' ? mid - half : mid + half;
  const [a0, a1] = from === 'top' ? [topEnd, botEnd] : [botEnd, topEnd];
  const out: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    out.push({ x: 100 + 100 * Math.cos(a), y: 100 + 100 * Math.sin(a) });
  }
  return out;
}

/** 三角形：尖端朝上，從第 start 個頂點開始，dir 決定方向，回到起點。 */
export function triangleStroke(start: number, dir: 1 | -1): Point[] {
  const v: Point[] = [{ x: 100, y: 0 }, { x: 200, y: 173 }, { x: 0, y: 173 }];
  const out: Point[] = [];
  for (let i = 0; i <= 3; i++) out.push(v[(((start + dir * i) % 3) + 3) % 3]!);
  return polyline(out);
}

/** 五角星一筆畫：外圈五點每次跳兩格，從第 start 點開始，dir 決定方向。 */
export function starStroke(start: number, dir: 1 | -1): Point[] {
  const outer: Point[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (-90 + 72 * i) * (Math.PI / 180);
    outer.push({ x: 100 + 100 * Math.cos(a), y: 100 + 100 * Math.sin(a) });
  }
  const out: Point[] = [];
  for (let i = 0; i <= 5; i++) out.push(outer[(((start + dir * 2 * i) % 5) + 5) % 5]!);
  return polyline(out);
}

/** 閃電：Z 字（橫、斜、橫）；mirror 左右翻、reverse 反著畫。 */
export function zigzagStroke(mirror: boolean, reverse: boolean): Point[] {
  let v: Point[] = [{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 200 }, { x: 200, y: 200 }];
  if (mirror) v = v.map((p) => ({ x: 200 - p.x, y: p.y }));
  if (reverse) v = v.reverse();
  return polyline(v);
}

/** 螺旋：turns 圈、dir=1 順時針、outward 由內往外（false 由外往內），半徑 10～100。 */
export function spiralStroke(turns: number, dir: 1 | -1, outward: boolean, steps = 120): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = 10 + 90 * (outward ? t : 1 - t);
    const a = dir * t * turns * 2 * Math.PI;
    out.push({ x: 100 + r * Math.cos(a), y: 100 + r * Math.sin(a) });
  }
  return out;
}

/** 閃電：直立的鋸齒（⚡，四段來回）；mirror 左右翻、reverse 反著畫。 */
export function boltStroke(mirror: boolean, reverse: boolean): Point[] {
  let v: Point[] = [{ x: 120, y: 0 }, { x: 40, y: 100 }, { x: 140, y: 110 }, { x: 60, y: 220 }];
  if (mirror) v = v.map((p) => ({ x: 200 - p.x, y: p.y }));
  if (reverse) v = v.reverse();
  return polyline(v);
}

/** 封閉折線：從第 start 個頂點開始、dir 決定方向，回到起點。 */
function closedPolygon(v: Point[], start: number, dir: 1 | -1): Point[] {
  const n = v.length;
  const out: Point[] = [];
  for (let i = 0; i <= n; i++) out.push({ ...v[(((start + dir * i) % n) + n) % n]! });
  return out;
}

/** 菱形（S229）：四個頂點上、右、下、左，從第 start 個頂點開始，dir=1 順時針（螢幕座標）。 */
export function diamondStroke(start: number, dir: 1 | -1): Point[] {
  return closedPolygon([{ x: 100, y: 0 }, { x: 200, y: 100 }, { x: 100, y: 200 }, { x: 0, y: 100 }], start, dir);
}

/**
 * 盾牌（S229）：上緣寬平邊、兩側直下再往中間收、尖朝下的五邊形；頂點依序左上、上緣中間、右上、右腰、下尖、左腰。
 * 上緣中間不是轉角，列進來是因為很多人從那裡起筆（2026-12-09 使用者畫不出來：從上緣中間起筆的五邊形 95% 被認成圓）。
 */
export function shieldStroke(start: number, dir: 1 | -1): Point[] {
  return closedPolygon(
    [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 110 }, { x: 100, y: 220 }, { x: 0, y: 110 }],
    start, dir,
  );
}

/**
 * 愛心（S229）：一筆畫，上方兩個圓弧、尖朝下。用經典心形參數式
 * x = 16 sin³t、y = 13 cos t − 5 cos 2t − 2 cos 3t − cos 4t（數學座標 y 往上，這裡翻成螢幕座標）。
 * fromTip=false 從上方凹口起筆、true 從下尖起筆；dir=1 先往右畫、-1 先往左畫。
 */
export function heartStroke(fromTip: boolean, dir: 1 | -1, steps = 48): Point[] {
  const out: Point[] = [];
  const t0 = fromTip ? Math.PI : 0;
  for (let i = 0; i <= steps; i++) {
    const t = t0 + dir * (2 * Math.PI * i) / steps;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    out.push({ x: 100 + x * 6, y: 100 - y * 6 });
  }
  return out;
}

/**
 * 無限符號 ∞（S229）：橫的 8 字一筆畫（Gerono 雙紐線 x = cos t、y = sin 2t ÷ 2）。
 * start：'center' 從交叉點、'right'／'left' 從右端／左端起筆；dir 決定往哪邊走；flipY 上下翻（交叉點先往上或先往下）。
 */
export function infinityStroke(start: 'center' | 'right' | 'left', dir: 1 | -1, flipY: boolean, steps = 64): Point[] {
  const t0 = start === 'center' ? Math.PI / 2 : start === 'right' ? 0 : Math.PI;
  const out: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = t0 + dir * (2 * Math.PI * i) / steps;
    const y = Math.sin(2 * t) / 2;
    out.push({ x: 100 + 100 * Math.cos(t), y: 100 + 100 * (flipY ? -y : y) });
  }
  return out;
}

interface Template { shape: SpellShape; points: Point[] }

function buildTemplates(): Template[] {
  const raw: Template[] = [];
  for (const dir of [1, -1] as const) {
    // 方向敏感後起點要多給：圓每 45°一個（再靠 ±30° 搜尋補中間）
    for (let start = 0; start < 360; start += 45) raw.push({ shape: 'circle', points: circleStroke(start, dir) });
    for (const start of [0, 1, 2]) raw.push({ shape: 'triangle', points: triangleStroke(start, dir) });
    for (const start of [0, 1, 2, 3]) raw.push({ shape: 'diamond', points: diamondStroke(start, dir) });
    for (const start of [0, 1, 2, 3, 4, 5]) raw.push({ shape: 'shield', points: shieldStroke(start, dir) });
    for (const start of [0, 1, 2, 3, 4]) raw.push({ shape: 'star', points: starStroke(start, dir) });
    for (const fromTip of [false, true]) raw.push({ shape: 'heart', points: heartStroke(fromTip, dir) });
    for (const start of ['center', 'right', 'left'] as const) {
      for (const flipY of [false, true]) raw.push({ shape: 'infinity', points: infinityStroke(start, dir, flipY) });
    }
  }
  for (const from of ['top', 'bottom'] as const) {
    for (const span of [240, 290]) {
      raw.push({ shape: 'cee', points: arcStroke('right', from, span) });
      raw.push({ shape: 'uncee', points: arcStroke('left', from, span) });
    }
  }
  for (const mirror of [false, true]) {
    for (const reverse of [false, true]) {
      raw.push({ shape: 'zigzag', points: zigzagStroke(mirror, reverse) });
      raw.push({ shape: 'zigzag', points: boltStroke(mirror, reverse) });
    }
  }
  return raw.map((t) => ({ shape: t.shape, points: normalize(t.points) }));
}

const TEMPLATES: Template[] = buildTemplates();
