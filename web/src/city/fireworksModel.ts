// 海上煙火的樣子（S137）：整片煙火只有一個 Points（一次繪製呼叫）。
// 疊加混色（AdditiveBlending）下顏色越暗越透明，所以每顆火花的淡出直接寫在頂點色，不用每發一份材質。
// 位置每格照 fireworks.ts 的解析解重算（任何時刻直接算，兩個分頁看到同一個畫面）。
import * as THREE from 'three';
import { LIFE, MAX_SHELLS, MOTION, RISE, sparkDirs, sparkOffset, type Shell } from './fireworks';
import type { Point } from './walk';

const SPARKS = 90; // 一發幾顆火花
const TRAIL = 3; // 每顆火花畫幾個點（現在、稍早、更早：拖出一小段尾巴）
const TRAIL_DT = 0.07; // 尾巴每點往前推幾秒
const ROCKET = 8; // 升空時的尾焰點數
const PER_SHELL = SPARKS * TRAIL + ROCKET;
const SPREAD = 45; // 沿岸往兩邊最多偏多遠
const BURST_LOW = 32; // 炸開高度（離海面）
const BURST_HIGH = 55;
const GOLD = new THREE.Color('#ffc65a');

export interface FireworksAt {
  origin: Point; // 外海發射區中心（世界座標）
  lat: Point; // 沿岸方向（單位向量）
  y: number; // 海面高
}

let dotMap: THREE.CanvasTexture | null = null;
function dot() {
  if (dotMap) return dotMap;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#ffffffaa');
  g.addColorStop(1, '#ffffff00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return (dotMap = new THREE.CanvasTexture(c));
}

/** 這一發在哪裡炸開（世界座標）：沿岸照 lat 偏、高度照 height。 */
export function shellBurst(sh: Shell, at: FireworksAt): { x: number; y: number; z: number } {
  return {
    x: at.origin.x + at.lat.x * sh.lat * SPREAD,
    y: at.y + BURST_LOW + sh.height * (BURST_HIGH - BURST_LOW),
    z: at.origin.z + at.lat.z * sh.lat * SPREAD
  };
}

export class FireworksView {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private pos: Float32Array;
  private col: Float32Array;
  private dirs = new Map<number, { x: number; y: number; z: number }[]>(); // seed → 火花方向（同一發不重算）
  private tint = new THREE.Color();

  constructor() {
    const n = MAX_SHELLS * PER_SHELL;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.PointsMaterial({
      size: 2.2,
      map: dot(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false // 外海很遠，走路的霧會把它整個洗掉
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false; // 位置每格變，包圍球只算過一次
    this.points.visible = false;
  }

  /** shells：此刻天上的煙火（`shellsAt`）；minute：遊戲分鐘；at 為 null（沒有海）時整組藏起來。 */
  update(shells: Shell[], minute: number, at: FireworksAt | null) {
    const on = !!at && shells.length > 0;
    this.points.visible = on;
    if (!on) return;
    this.col.fill(0);
    const n = Math.min(shells.length, MAX_SHELLS);
    for (let slot = 0; slot < n; slot++) {
      const sh = shells[slot]!;
      this.drawShell(sh, minute - sh.at, slot * PER_SHELL, at!);
    }
    // 已經落下的那幾發不再需要方向（最多 MAX_SHELLS 發，線性找就好，不用每格配一個 Set）
    for (const seed of this.dirs.keys()) {
      let alive = false;
      for (let slot = 0; slot < n; slot++) if (shells[slot]!.seed === seed) alive = true;
      if (!alive) this.dirs.delete(seed);
    }
    const g = this.points.geometry;
    g.attributes.position!.needsUpdate = true;
    g.attributes.color!.needsUpdate = true;
  }

  private put(i: number, x: number, y: number, z: number, c: THREE.Color, k: number) {
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y;
    this.pos[i * 3 + 2] = z;
    this.col[i * 3] = c.r * k;
    this.col[i * 3 + 1] = c.g * k;
    this.col[i * 3 + 2] = c.b * k;
  }

  private drawShell(sh: Shell, age: number, base: number, at: FireworksAt) {
    if (age < 0 || age >= LIFE) return;
    const { x: x0, y: top, z: z0 } = shellBurst(sh, at);
    const color = sh.pattern === 'willow' ? GOLD : this.tint.setHSL(sh.hue, 0.9, 0.62);
    if (age < RISE) {
      // 升空：越飛越慢（1 − (1 − t)²），尾焰是一串越往下越暗的點
      const rise = (t: number) => at.y + (top - at.y) * (1 - (1 - t) * (1 - t));
      for (let j = 0; j < ROCKET; j++) {
        const t = Math.max(0, age / RISE - j * 0.025);
        this.put(base + j, x0, rise(t), z0, GOLD, (1 - j / ROCKET) * 0.9);
      }
      return;
    }
    const t = age - RISE;
    const m = MOTION[sh.pattern];
    let dirs = this.dirs.get(sh.seed);
    if (!dirs) this.dirs.set(sh.seed, (dirs = sparkDirs(sh.pattern, sh.seed, SPARKS)));
    for (let k = 0; k < TRAIL; k++) {
      const tk = t - k * TRAIL_DT;
      if (tk < 0) continue;
      const life = 1 - tk / m.fade;
      if (life <= 0) continue;
      // 柳型拖得長、會閃；其他照時間平滑淡掉，剛炸開最亮
      const flicker = sh.pattern === 'willow' ? 0.75 + 0.25 * Math.sin(tk * 40 + k) : 1;
      const bright = 1.5 * Math.pow(life, 1.4) * flicker * (1 - k / TRAIL) * (tk < 0.08 ? 1.6 : 1);
      const o = sparkOffset(m, tk);
      for (let i = 0; i < SPARKS; i++) {
        const d = dirs[i]!;
        this.put(base + ROCKET + k * SPARKS + i, x0 + d.x * o.d, top + d.y * o.d - o.drop, z0 + d.z * o.d, color, bright);
      }
    }
  }

  dispose() {
    this.points.geometry.dispose();
    this.points.material.dispose(); // 點的貼圖整頁共用一張，不釋放
  }
}
