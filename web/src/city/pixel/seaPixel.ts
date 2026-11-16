// 2D 的海面日落（S138）：3D 的海面照真的太陽算反光（beachModel.ts），2D 的海是烤好的像素地磚、不會變，
// 所以在海上疊兩層：整片海的色調（黃昏偏橘金、夜裡偏深藍）與一條往太陽方向的閃光帶（像素點點，跟 3D 的光帶同一個方向）。
// 時間、太陽方向都照 3D（`atmosphereAt().bodies.sun`），不另外算一份。
import * as THREE from 'three';
import type { SkyDir } from '../atmosphere';
import { shoreOf } from '../beach';
import type { Suburbs } from '../suburbs';
import type { Point } from '../walk';
import { pixelTexture } from './PixelView';
import { coastOf } from './world';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** 海面色調與閃光帶的強度（純函式）：`sun` 是看得到的太陽方向（單位向量、真的仰角），`out` 是往海的方向。 */
export interface SeaGlow {
  /** 暖色那層（#rrggbb 與不透明度）：黃昏、黎明，太陽剛落下的餘暉也算 */
  warm: number;
  /** 深藍那層的不透明度：夜裡海比陸地暗 */
  dark: number;
  /** 閃光帶的不透明度（0 不畫）：太陽在海那邊、貼近地平線時最亮，高掛時只剩一點點 */
  glitter: number;
}

export function seaGlow(sun: SkyDir, night: number, out: { x: number; z: number }): SeaGlow {
  // 跟 beachModel.ts 的著色器同一組門檻：地平線下 15° 內到地平線上約 25° 是黃昏
  const dusk = smooth(-0.26, -0.02, sun.y) * (1 - smooth(0.2, 0.45, sun.y));
  const h = Math.hypot(sun.x, sun.z) || 1;
  const toSea = smooth(0.2, 0.6, (sun.x * out.x + sun.z * out.z) / h); // 太陽在海那一邊才有光帶（日出在陸地那邊）
  const above = smooth(-0.03, 0.03, sun.y);
  return {
    warm: 0.3 * dusk * (0.4 + 0.6 * toSea),
    dark: 0.35 * smooth(0.3, 1, night) * (1 - dusk),
    glitter: Math.max(0.85 * dusk, 0.12 * above) * toSea
  };
}

const WARM = '#ff9a3c';
const DARK = '#061230';
const STRIP_W = 6; // 閃光帶寬（世界單位）
const STRIP_LEN = 110; // 從海岸往外多長
const STRIP_PX = 4; // 一個世界單位幾個像素（同其他像素圖，點點才是方的）
const TWINKLE = 0.45; // 幾秒換一次閃光的樣子
const ORDER = -0.9; // 城外像素地面（−1）上面、機場地面標線（−0.5）下面

// 閃光帶的圖：中間密、兩邊稀，越往外海越細；兩張輪流換，看起來在閃
function glitterCanvas(seed: number) {
  const w = STRIP_W * STRIP_PX;
  const h = STRIP_LEN * STRIP_PX;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  let s = seed;
  const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let y = 0; y < h; y++) {
    const far = y / h; // 0 岸邊、1 外海
    const half = (w / 2) * (1 - 0.7 * far);
    for (let k = 0; k < 3; k++) {
      const off = (rand() + rand() + rand() - 1.5) / 1.5; // 偏中間
      if (rand() > 0.55) continue;
      const x = Math.round(w / 2 + off * half);
      g.fillStyle = rand() < 0.3 ? '#fff4c8' : '#ffc45a';
      g.fillRect(x, y, rand() < 0.4 ? 2 : 1, 1);
    }
  }
  return c;
}

/** 疊在 2D 海上的色調與閃光帶，放在 `PixelView.world`。 */
export class SeaPixel {
  private warm: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private dark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null = null;
  private strip: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null = null;
  private frames: THREE.Texture[] = [];
  private of: Suburbs | null = null;
  constructor(private world: THREE.Scene) {}

  /** 郊區換了才重建海面那兩層（閃光帶的圖只做一次）。 */
  sync(s: Suburbs | null) {
    if (s === this.of) return;
    this.of = s;
    this.clearSea();
    const coast = s ? coastOf(s) : null;
    if (!coast) return;
    const shape = new THREE.Shape(coast.sea.map((p) => new THREE.Vector2(p.x, -p.z)));
    const layer = (color: string, order: number) => {
      // ShapeGeometry 在 xy 平面，轉到地上：(x, y) → (x, 0, −y)，所以上面用 −z
      const m = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      m.renderOrder = order;
      m.visible = false;
      this.world.add(m);
      return m;
    };
    this.dark = layer(DARK, ORDER);
    this.warm = layer(WARM, ORDER + 0.01);
    if (!this.frames.length) this.frames = [glitterCanvas(11), glitterCanvas(29)].map(pixelTexture);
    const strip = new THREE.Mesh(
      new THREE.PlaneGeometry(STRIP_W, STRIP_LEN).rotateX(-Math.PI / 2).translate(0, 0, -STRIP_LEN / 2), // 本地 −z 從岸邊往外
      new THREE.MeshBasicMaterial({ map: this.frames[0]!, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    strip.renderOrder = ORDER + 0.02;
    strip.visible = false;
    this.world.add(strip);
    this.strip = strip;
  }

  /**
   * 每格：`sun` 看得到的太陽方向、`night` 夜色、`at` 畫面中心（閃光帶從這個位置對到的海岸往太陽那邊伸出去，
   * 3D 從沙灘看海也是正對自己的那一條）、`mix` 遊玩模式的時間漸變（俯瞰沒有時間，不畫）。
   */
  frame(sun: SkyDir, night: number, at: Point, mix: number, seconds: number) {
    const b = this.of?.beach;
    if (!b || !this.warm || !this.dark || !this.strip) return;
    const g = seaGlow(sun, night, b.out);
    const set = (m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>, a: number) => {
      m.material.opacity = a * mix;
      m.visible = m.material.opacity > 0.005;
    };
    set(this.warm, g.warm);
    set(this.dark, g.dark);
    set(this.strip, g.glitter);
    if (!this.strip.visible) return;
    // 從畫面中心沿海岸那點出發，朝太陽的水平方向
    const d = shoreOf(b, at) - (at.x * b.out.x + at.z * b.out.z);
    this.strip.position.set(at.x + b.out.x * d, 0, at.z + b.out.z * d);
    this.strip.rotation.y = Math.atan2(-sun.x, -sun.z); // 本地 −z 轉到 (sun.x, sun.z)
    this.strip.material.map = this.frames[Math.floor(seconds / TWINKLE) % this.frames.length]!;
  }

  private clearSea() {
    for (const m of [this.warm, this.dark, this.strip]) {
      if (!m) continue;
      m.removeFromParent();
      m.geometry.dispose();
      m.material.dispose();
    }
    this.warm = this.dark = this.strip = null;
  }

  dispose() {
    this.clearSea();
    for (const t of this.frames) t.dispose();
    this.frames = [];
  }
}
