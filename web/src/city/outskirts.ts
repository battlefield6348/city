import type { Point } from './walk';
import type { Box } from './walk';

// 城郊過渡（S125，使用者回報各區塊分得太明顯：城市一出外環就是空草地、園區是一塊塊方形地墊）：
// 草地的明暗色塊用的雜訊、外圍的農田、園區地墊外緣的漸層帶（住宅、延伸的樹試過，使用者要先不加）。
// 全部是純函式：同樣的地圖算出同樣的結果（每個分頁一樣、重建不會跳），場景只負責畫。

/** 位置雜湊成 0～1（同一點永遠一樣）。 */
export function hash01(x: number, z: number, salt = 0) {
  const s = Math.sin(x * 127.1 + z * 311.7 + salt * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

/** 平滑的值雜訊（0～1）：格點雜湊、雙線性內插加 smoothstep；scale 是一格多大（世界單位）。 */
export function valueNoise(x: number, z: number, scale: number, salt = 0) {
  const gx = x / scale;
  const gz = z / scale;
  const x0 = Math.floor(gx);
  const z0 = Math.floor(gz);
  const tx = gx - x0;
  const tz = gz - z0;
  const sx = tx * tx * (3 - 2 * tx);
  const sz = tz * tz * (3 - 2 * tz);
  const h = (i: number, j: number) => hash01(x0 + i, z0 + j, salt);
  const a = h(0, 0) + (h(1, 0) - h(0, 0)) * sx;
  const b = h(0, 1) + (h(1, 1) - h(0, 1)) * sx;
  return a + (b - a) * sz;
}

/** 點到方框外緣的距離（在框裡是 0）。 */
export function boxDistance(b: Box, p: Point) {
  const dx = Math.max(b.minX - p.x, 0, p.x - b.maxX);
  const dz = Math.max(b.minZ - p.z, 0, p.z - b.maxZ);
  return Math.hypot(dx, dz);
}

export interface Field { x: number; z: number; w: number; d: number; ry: number; crop: number }

/** 農田：外圍（離城市 35～90）零星幾塊長方形，條紋沿長邊；ok(p, r) 是半徑 r 的圓放得下（用田的外接圓）。 */
export function outskirtFields(city: Box, ok: (p: Point, r: number) => boolean): Field[] {
  const out: Field[] = [];
  const grid = 14;
  for (let x = city.minX - 90; x <= city.maxX + 90; x += grid) {
    for (let z = city.minZ - 90; z <= city.maxZ + 90; z += grid) {
      const d = boxDistance(city, { x, z });
      if (d < 35 || d > 90 || hash01(x, z, 9) > 0.32) continue;
      const w = 7 + hash01(x, z, 10) * 4;
      const dd = 9 + hash01(x, z, 11) * 5;
      const p = { x: x + (hash01(x, z, 12) - 0.5) * 3, z: z + (hash01(x, z, 13) - 0.5) * 3 };
      const r = Math.hypot(w, dd) / 2;
      if (!ok(p, r)) continue;
      if (out.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < r + Math.hypot(f.w, f.d) / 2 + 1)) continue;
      out.push({ ...p, w, d: dd, ry: hash01(x, z, 14) < 0.5 ? 0 : Math.PI / 2, crop: hash01(x, z, 15) });
    }
  }
  return out;
}

/**
 * 園區地墊外緣的漸層帶：沿多邊形每 step 取一點，往外推 width（加一點雜訊，外緣不規則）。回傳內圈、外圈一一對應（封閉）。
 * 多邊形要是逆時針或順時針都可以：往外的方向用「離中心那側」判斷。
 */
export function featherRing(poly: Point[], width: number, step = 1.5, jitter = 0.45): { inner: Point[]; outer: Point[] } {
  const c = poly.reduce((s, p) => ({ x: s.x + p.x / poly.length, z: s.z + p.z / poly.length }), { x: 0, z: 0 });
  const inner: Point[] = [];
  const outer: Point[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    let nx = (b.z - a.z) / len;
    let nz = -(b.x - a.x) / len;
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    if (nx * (mid.x - c.x) + nz * (mid.z - c.z) < 0) [nx, nz] = [-nx, -nz];
    const steps = Math.max(1, Math.round(len / step));
    for (let k = 0; k < steps; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps };
      // 轉角那點往外的方向取兩條邊的平均，不然轉角裂開
      let ox = nx;
      let oz = nz;
      if (k === 0) {
        const pr = poly[(i + n - 1) % n]!;
        const pl = Math.hypot(a.x - pr.x, a.z - pr.z) || 1;
        let px = (a.z - pr.z) / pl;
        let pz = -(a.x - pr.x) / pl;
        const pm = { x: (a.x + pr.x) / 2, z: (a.z + pr.z) / 2 };
        if (px * (pm.x - c.x) + pz * (pm.z - c.z) < 0) [px, pz] = [-px, -pz];
        const l = Math.hypot(nx + px, nz + pz) || 1;
        ox = (nx + px) / l;
        oz = (nz + pz) / l;
      }
      const w = width * (1 - jitter / 2 + jitter * valueNoise(p.x, p.z, 4, 30));
      inner.push(p);
      outer.push({ x: p.x + ox * w, z: p.z + oz * w });
    }
  }
  return { inner, outer };
}
