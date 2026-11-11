import type { Point } from './walk';

// 城郊過渡（S125，使用者回報各區塊分得太明顯：城市一出外環就是空草地、園區是一塊塊方形地墊）：
// 草地的明暗色塊用的雜訊、園區地墊外緣的漸層帶（住宅、延伸的樹、外圍農田試過，使用者不要）。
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

/**
 * 園區地墊外緣的漸層帶：沿多邊形每 step 取一點，往外推 width（加一點雜訊，外緣不規則）。回傳內圈、外圈一一對應（封閉）。
 * 多邊形逆時針或順時針都可以：往外的方向照繞向（有向面積）判斷——凹多邊形用「離中心那側」會有邊判反、漸層帶蓋進地墊裡。
 */
export function featherRing(poly: Point[], width: number, step = 1.5, jitter = 0.45): { inner: Point[]; outer: Point[] } {
  const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]!; return s + p.x * q.z - q.x * p.z; }, 0);
  const sign = area > 0 ? 1 : -1;
  const inner: Point[] = [];
  const outer: Point[] = [];
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 1e-6) continue;
    const nx = (sign * (b.z - a.z)) / len;
    const nz = (-sign * (b.x - a.x)) / len;
    const steps = Math.max(1, Math.round(len / step));
    for (let k = 0; k < steps; k++) {
      const p = { x: a.x + ((b.x - a.x) * k) / steps, z: a.z + ((b.z - a.z) * k) / steps };
      // 轉角那點往外的方向取兩條邊的平均，不然轉角裂開
      let ox = nx;
      let oz = nz;
      if (k === 0) {
        const pr = poly[(i + n - 1) % n]!;
        const pl = Math.hypot(a.x - pr.x, a.z - pr.z) || 1;
        const px = (sign * (a.z - pr.z)) / pl;
        const pz = (-sign * (a.x - pr.x)) / pl;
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
