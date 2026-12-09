// 測試用：程式產生加雜訊、旋轉、縮放的手畫軌跡（只給 *.test.ts 用）。
import {
  arcStroke,
  boltStroke, circleStroke, diamondStroke, heartStroke, infinityStroke, shieldStroke, spiralStroke, starStroke,
  triangleStroke, zigzagStroke, type Point, type SpellShape,
} from './recognizer';

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** 把頂點折線加密成每 step 像素一點。 */
export function densify(vertices: Point[], step = 4): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < vertices.length; i++) {
    const a = vertices[i - 1]!;
    const b = vertices[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  out.push({ ...vertices[vertices.length - 1]! });
  return out;
}

/** 頂點抖動 vertexJitter（相對大小）、每點雜訊 noise（像素）、旋轉 maxRotDeg、縮放 0.5～2、平移。 */
export function distort(
  vertices: Point[],
  rand: () => number,
  opts: { vertexJitter?: number; noise?: number; maxRotDeg?: number } = {},
): Point[] {
  // S229 辨識改方向敏感：預設旋轉上限 ±20°（手歪的程度），不再測大角度旋轉
  const { vertexJitter = 0.06, noise = 2, maxRotDeg = 20 } = opts;
  const size = 200;
  const jv = vertices.map((p) => ({
    x: p.x + (rand() - 0.5) * 2 * vertexJitter * size,
    y: p.y + (rand() - 0.5) * 2 * vertexJitter * size,
  }));
  const dense = densify(jv);
  const rot = ((rand() - 0.5) * 2 * maxRotDeg * Math.PI) / 180;
  const scale = 0.5 + rand() * 1.5;
  const sx = scale * (0.85 + rand() * 0.3);
  const sy = scale * (0.85 + rand() * 0.3);
  const tx = rand() * 800;
  const ty = rand() * 600;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  return dense.map((p) => {
    const x = (p.x - 100) * sx;
    const y = (p.y - 100) * sy;
    return {
      x: x * cos - y * sin + tx + (rand() - 0.5) * 2 * noise,
      y: x * sin + y * cos + ty + (rand() - 0.5) * 2 * noise,
    };
  });
}

/** 亂畫：隨機 5～9 個頂點的折線。 */
export function scribble(rand: () => number): Point[] {
  const n = 5 + Math.floor(rand() * 5);
  const v: Point[] = [];
  for (let i = 0; i < n; i++) v.push({ x: rand() * 200, y: rand() * 200 });
  return densify(v);
}

const pick = <T,>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
const sign = (r: () => number): 1 | -1 => (r() < 0.5 ? 1 : -1);

/** 每種圖形的頂點產生器（螢幕座標、y 往下），隨機挑起點與方向；再丟給 distort 加雜訊。 */
export const shapeMakers: Record<SpellShape, (r: () => number) => Point[]> = {
  line: (r) => {
    const a = r() * Math.PI * 2; // 方向不拘
    return [{ x: 100, y: 100 }, { x: 100 + 200 * Math.cos(a), y: 100 + 200 * Math.sin(a) }];
  },
  circle: (r) => {
    const c = circleStroke(r() * 360, sign(r), 24);
    // 手畫圓常多畫一點或少畫一點
    const extra = Math.floor((r() - 0.3) * 4);
    return extra >= 0 ? [...c, ...c.slice(1, 1 + extra)] : c.slice(0, c.length + extra);
  },
  triangle: (r) => triangleStroke(Math.floor(r() * 3), sign(r)),
  diamond: (r) => diamondStroke(Math.floor(r() * 4), sign(r)),
  shield: (r) => shieldStroke(Math.floor(r() * 6), sign(r)),
  star: (r) => starStroke(Math.floor(r() * 5), sign(r)),
  heart: (r) => heartStroke(r() < 0.5, sign(r), 24),
  infinity: (r) => infinityStroke(pick(r, ['center', 'right', 'left'] as const), sign(r), r() < 0.5, 32),
  zigzag: (r) => (r() < 0.5 ? zigzagStroke : boltStroke)(r() < 0.5, r() < 0.5),
  // 螺旋（S229 回血）：1.6～3 圈、順逆時針、由內往外或由外往內
  cee: (r) => arcStroke('right', r() < 0.5 ? 'top' : 'bottom', 230 + r() * 70, 24),
  uncee: (r) => arcStroke('left', r() < 0.5 ? 'top' : 'bottom', 230 + r() * 70, 24),
  spiral: (r) => spiralStroke(1.6 + r() * 1.4, sign(r), r() < 0.5, 48),
};
