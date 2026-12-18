// S229 魔杖施法的畫面：按住右鍵時疊在畫面上的 2D 光痕（SpellInk）、飛出去的發光形狀與招式特效（SpellFx）。
// 規則與參數在 spells/wandSpell.ts（純函式）；這裡只畫，打中誰由 CityScene 在發射當下判定好、飛到才跑 onLand。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { pressure, type Clash } from './spells/elements';
import type { Point } from './spells/recognizer';
import { circleStroke, shieldStroke, starStroke } from './spells/recognizer';
import { normalizeStroke, toLinePositions } from './spells/strokeShape';
import pixelFx from './spells/pixelFx.json';
import { BARRAGE_SECONDS, SHIELD_CENTER_Y, SPELLS, STAR_LIFE, starStep, type SpellKind } from './spells/wandSpell';
import { waveSpeed } from './spells/ruin';

type V3 = { x: number; y: number; z: number };

/** 按住右鍵時（與畫好等發射時）的 2D 光痕：蓋在城市畫面上的 canvas（不擋滑鼠），每加一點重畫整筆。 */
export class SpellInk {
  readonly canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d');
  private dpr = 1;

  constructor(private host: HTMLElement) {
    Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '3', display: 'none' });
    this.canvas.dataset.testid = 'city-spell-ink';
    host.appendChild(this.canvas);
  }

  /** 畫面大小（CSS 像素）：畫筆座標的範圍。 */
  size() {
    return { w: this.host.clientWidth, h: this.host.clientHeight };
  }

  show(on: boolean, opacity = 1) {
    this.canvas.style.display = on ? 'block' : 'none';
    this.canvas.style.opacity = String(opacity);
    if (!on) return;
    const { w, h } = this.size();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  draw(points: Point[]) {
    const c = this.ctx;
    if (!c) return;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!points.length) return;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    // 外圈柔光＋白芯
    for (const [width, color, blur] of [[10, 'rgba(150, 200, 255, 0.35)', 18], [3.5, '#f4f8ff', 8]] as const) {
      c.beginPath();
      c.moveTo(points[0]!.x, points[0]!.y);
      for (const p of points) c.lineTo(p.x, p.y);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.shadowColor = '#9fd0ff';
      c.shadowBlur = blur;
      c.stroke();
    }
    const tip = points[points.length - 1]!;
    c.beginPath();
    c.arc(tip.x, tip.y, 5, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
  }

  dispose() {
    this.canvas.remove();
  }
}

// 把折線加密成每 step 一點（發光點排成線，比 1 像素的 THREE.Line 看得清楚）
function dotted(line: Float32Array, step: number, closed = false): Float32Array {
  const out: number[] = [];
  const n = line.length / 3;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = i * 3, b = ((i + 1) % n) * 3;
    const d = Math.hypot(line[b]! - line[a]!, line[b + 1]! - line[a + 1]!, line[b + 2]! - line[a + 2]!);
    const k = Math.max(1, Math.ceil(d / step));
    for (let j = 0; j < k; j++) out.push(line[a]! + ((line[b]! - line[a]!) * j) / k, line[a + 1]! + ((line[b + 1]! - line[a + 1]!) * j) / k, line[a + 2]! + ((line[b + 2]! - line[a + 2]!) * j) / k);
  }
  if (!closed && n) out.push(line[(n - 1) * 3]!, line[(n - 1) * 3 + 1]!, line[(n - 1) * 3 + 2]!);
  return new Float32Array(out);
}

const STAR_SHAPE = normalizeStroke(starStroke(0, 1));
const RING_SHAPE = normalizeStroke(circleStroke(0, 1, 32));
const SHIELD_SHAPE = normalizeStroke(shieldStroke(0, 1));
const WARD_SECONDS = 0.5; // 擋下一發的小盾：彈出、停一下、縮掉
export const FUNNELS = 4; // 浮游盾幾片（2026-12-18 使用者：護盾像浮游砲在身邊亂飄、有攻擊才飛過去擋）
const FUNNEL_HOLD = 0.5; // 飛去擋的那片停在攔截點幾秒
const FUNNEL_SNAP = 25; // 飛過去多快（指數趨近的速率，約 0.1 秒到）
const FUNNEL_DRIFT = 6; // 平常跟上亂飄路線多快
const Z_AXIS = new THREE.Vector3(0, 0, 1);

/** 浮游盾平常的位置（相對泡泡中心）：每片照 seed 繞身體亂飄：水平離中心 r 的 0.55～0.95、高低 ±0.45 r（純函式，測試用）。 */
export function funnelDrift(seed: number, t: number, r: number, out = new THREE.Vector3()) {
  const a = seed * Math.PI * 2 + t * (0.6 + seed * 0.35) + Math.sin(t * 1.3 + seed * 11) * 0.9;
  const rad = r * (0.75 + 0.2 * Math.sin(t * 1.7 + seed * 7));
  return out.set(Math.sin(a) * rad, r * 0.45 * Math.sin(t * 0.9 + seed * 5), Math.cos(a) * rad);
}
const AURA_FADE = 0.3; // 護盾泡泡淡入淡出幾秒
const TRAIL = 90; // 光尾留幾個點（每 TRAIL_STEP 一點，2026-12-08 使用者：光尾拉長、更亮）
const TRAIL_STEP = 0.08;
const SHOCK_SECONDS = 0.55; // 地上的擴散衝擊環
const SPARK_SECONDS = 0.8; // 命中粒子

interface Flight {
  shotId?: number;
  speed: number;
  root: THREE.Group; // 位置與朝向（+z 朝回施法的人，形狀照畫的樣子給後面的人看）
  spin: THREE.Group; // 繞前進方向轉
  trail: THREE.Points;
  hist: Float32Array;
  from: THREE.Vector3;
  dir: THREE.Vector3;
  len: number;
  d: number;
  age: number;
  kind: SpellKind;
  color: string;
  onLand: (() => void) | null;
  grow: number;
}

interface Star { obj: THREE.Group; pos: V3; vel: V3; age: number; target: (() => V3 | null) | null; hit: (() => void) | null }
interface Ring { obj: THREE.Group; age: number; life: number; follow: (() => V3 | null) | null }
interface Flash { obj: THREE.Sprite; age: number; scale: number }
interface Shock { obj: THREE.Mesh; age: number; r: number; tint: THREE.Color }
interface Sparks { absorb?: V3; pos: Float32Array; color: THREE.Color; vel: Float32Array; age: number; life: number; gravity: number; size: number; grow: number; alpha: number }

// 煙霧和發光粒子混色方式不同，各用一個固定容量的點雲。
const MAX_SPARKS = 8192;
class SparkCloud {
  readonly bursts: Sparks[] = [];
  readonly positions = new THREE.BufferAttribute(new Float32Array(MAX_SPARKS * 3), 3).setUsage(THREE.DynamicDrawUsage);
  readonly colors = new THREE.BufferAttribute(new Float32Array(MAX_SPARKS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  readonly sizes = new THREE.BufferAttribute(new Float32Array(MAX_SPARKS), 1).setUsage(THREE.DynamicDrawUsage);
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  count = 0;

  constructor(glow: THREE.Texture, dark: boolean) {
    const geo = new THREE.BufferGeometry().setAttribute('position', this.positions)
      .setAttribute('color', this.colors).setAttribute('sparkSize', this.sizes);
    const mat = new THREE.PointsMaterial({ map: glow, vertexColors: true, transparent: true, depthWrite: false,
      blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending });
    mat.onBeforeCompile = shader => {
      shader.vertexShader = 'attribute float sparkSize;\n' + shader.vertexShader.replace('gl_PointSize = size;', 'gl_PointSize = size * sparkSize;');
    };
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  update(dt: number) {
    if (!this.count) return;
    let next = 0, alive = 0;
    for (const s of this.bursts) {
      s.age += dt;
      if (s.age >= s.life) continue;
      this.bursts[alive++] = s;
      const k = s.age / s.life, fade = 1 - k;
      const size = s.size * (1 + (s.grow - 1) * k);
      const cos = s.absorb ? Math.cos(k * 5) * fade : 0;
      const sin = s.absorb ? Math.sin(k * 5) * fade : 0;
      const { pos, vel, absorb, color } = s;
      for (let i = 0; i < pos.length; i += 3) {
        vel[i + 1]! -= s.gravity * dt;
        const x = pos[i]! += vel[i]! * dt;
        const y = pos[i + 1]! += vel[i + 1]! * dt;
        const z = pos[i + 2]! += vel[i + 2]! * dt;
        if (absorb) {
          const dx = x - absorb.x, dz = z - absorb.z;
          this.positions.setXYZ(next, absorb.x + dx * cos + dz * sin, absorb.y + (y - absorb.y) * fade, absorb.z + dz * cos - dx * sin);
        } else this.positions.setXYZ(next, x, y, z);
        this.colors.setXYZW(next, color.r, color.g, color.b, s.alpha * fade);
        this.sizes.setX(next++, size);
      }
    }
    this.bursts.length = alive;
    this.count = next;
    this.points.visible = next > 0;
    this.points.geometry.setDrawRange(0, next);
    if (next) for (const attr of [this.positions, this.colors, this.sizes]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, next * attr.itemSize);
      attr.needsUpdate = true;
    }
  }
}

interface Pillar { obj: THREE.Mesh; age: number }
interface Ward { obj: THREE.Group; age: number; size: number }
/** 命中的像素特效（pixelfx，MIT；連續圖由 web/scripts/pixelfx.mjs 烤）。 */
export type PixelName = keyof typeof pixelFx.sheets;
interface Pixel { obj: THREE.Sprite; name: PixelName; age: number; step?: (at: THREE.Vector3, dt: number, remaining: number) => void }
const PIXEL_URL = `${import.meta.env.BASE_URL}textures/pixelfx/`;

interface Funnel { g: THREE.Group; seed: number; guard: { at: THREE.Vector3; out: THREE.Vector3; until: number } | null }
interface Aura { obj: THREE.Group; bubble: THREE.Mesh; glyphs: THREE.Group; funnels: Funnel[]; r: number; start: number; age: number; life: number; follow: () => V3 | null }
const MAX_EXTRA_PIXELS = 30;
const SLASH_FADE = 0.35; // 斬擊掃過的光面
const PILLAR_SECONDS = 1.6; // 治療光柱

/** 連續圖第 frame 格的四角 UV（左下、右下、右上、左上）。 */
export function pixelUv(name: PixelName, frame: number): number[] {
  const { cols, rows } = pixelFx.sheets[name];
  const u = (frame % cols) / cols, v = 1 - (Math.floor(frame / cols) + 1) / rows;
  const [u1, v1] = [u + 1 / cols, v + 1 / rows];
  return [u, v, u1, v, u1, v1, u, v1];
}


// 五陣沿施法者兩側展開，中間留出準心。陣心同時是射線起點。
const portals = Array.from({ length: 5 }, (_, i) => {
  const a = (i - 2) * 0.78;
  return new THREE.Vector3(Math.sin(a) * 0.92, 0.52 + Math.cos(a) * 0.67, 0.55 + Math.cos(a) * 0.35);
});

function barrageGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (const origin of portals) {
    for (const r of [0.17, 0.21]) parts.push(new THREE.TorusGeometry(r, 0.005, 4, 32).translate(...origin.toArray()));
    for (let j = 0; j < 5; j++) {
      parts.push(new THREE.BoxGeometry(0.32, 0.007, 0.007).translate(0, 0.052, 0)
        .rotateZ(j * Math.PI * 2 / 5).translate(...origin.toArray()));
    }
  }
  return mergeGeometries(parts);
}

// 衝擊環與向外迸射的尖焰合併繪製，整輪只改縮放與透明度。
function blastGeometry() {
  const parts: THREE.BufferGeometry[] = [
    new THREE.TorusGeometry(1, 0.014, 4, 56).rotateX(Math.PI / 2),
    new THREE.TorusGeometry(0.84, 0.007, 4, 48).rotateX(Math.PI / 2 - 0.15),
  ];
  for (let i = 0; i < 23; i++) {
    const length = 0.4 + (i * 7 % 11) * 0.07;
    const spike = new THREE.ConeGeometry(i % 3 ? 0.025 : 0.06, length, 4)
      .translate(0, length / 2 + 0.08, 0).rotateZ(0.18 + (i * 5 % 13) * 0.12).rotateY(i * 2.4);
    parts.push(spike);
  }
  return mergeGeometries(parts);
}

/** 飛出去的魔法：發光形狀、光尾、星星分裂、定身光環、命中閃光。只有畫面。 */
export class SpellFx {
  private blastGeo?: THREE.BufferGeometry;
  private barrageGeo?: THREE.BufferGeometry;
  private pulseGeo = new THREE.CylinderGeometry(0.018, 0.035, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  private barrages = new Map<number, { mesh: THREE.Mesh; beam: THREE.Mesh; blast: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; burstAt: number; radius: number; mat: THREE.MeshBasicMaterial; color: string; off: number; until: number }>();

  barrage(owner: number, feet: THREE.Vector3, target: THREE.Vector3, color = SPELLS.star.color) {
    let b = this.barrages.get(owner);
    if (!b) {
      // 每組陣與短光束共用一份材質，避免不同玩家互相染色。一般混色也能顯示黑色。
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false });
      const mesh = new THREE.Mesh(this.barrageGeo ??= barrageGeometry(), mat);
      const beam = new THREE.Mesh(this.pulseGeo, mat);
      beam.visible = false;
      const blast = new THREE.Mesh(this.blastGeo ??= blastGeometry(), new THREE.MeshBasicMaterial({
        color: 0xffad48, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      blast.visible = false;
      this.scene.add(mesh, beam, blast);
      b = { mesh, beam, blast, burstAt: -Infinity, radius: 0, mat, color, off: 0, until: performance.now() / 1000 + BARRAGE_SECONDS };
      this.barrages.set(owner, b);
    }
    if (b.color !== color) {
      b.color = color;
      b.mat.color.set(color);
    }
    b.mesh.position.copy(feet);
    b.mesh.rotation.y = Math.atan2(target.x - feet.x, target.z - feet.z);
  }

  barrageOrigin(owner: number, seq: number) {
    return this.barrages.get(owner)!.mesh.localToWorld(portals[seq % portals.length]!.clone());
  }

  pulse(owner: number, from: THREE.Vector3, hit: THREE.Vector3, radius: number) {
    const b = this.barrages.get(owner)!;
    b.beam.position.copy(from);
    b.beam.lookAt(hit);
    const scale = radius / 2.65; // 舊版爆炸最大半徑，保留相同的光束與粒子比例。
    b.beam.scale.set(scale, scale, from.distanceTo(hit));
    b.beam.visible = true;
    const now = performance.now() / 1000;
    b.off = now + 0.045;
    // 多人集火同一處時共用重爆，保留每道光束，避免爆心整片過曝。
    if (owner !== -1) for (const other of this.barrages.values()) {
      const age = now - other.burstAt;
      if (other === b || age >= 0.38 || other.blast.position.distanceToSquared(hit) > 1) continue;
      other.radius = Math.max(other.radius, radius);
      if (age >= 0.08) this.spark(hit, b.color, 5, 6, { life: 0.14, size: 0.18 });
      return false;
    }
    this.spark(hit, '#fff4cb', 3, 0.6, { life: 0.095, size: 1.55 * scale, grow: 0.5 });
    this.spark(hit, '#ff7928', 22, 9 * scale, { life: 0.28, gravity: 18, size: 0.25 * scale, grow: 0.12, spread: 0.15 });
    this.spark(hit, b.color, 10, 4 * scale, { life: 0.18, grow: 2, size: 0.44 * scale, spread: 0.18 });
    // 每發都有爆心，重爆分開播放，避免十道衝擊波疊在一起。
    if (now - b.burstAt < 0.38) return false;
    b.burstAt = now;
    b.radius = radius;
    b.blast.position.copy(hit);
    b.blast.position.y += 0.06;
    b.blast.rotation.y = Math.random() * Math.PI * 2;
    b.blast.scale.setScalar(radius * 0.17);
    b.blast.material.opacity = 1;
    b.blast.visible = true;
    this.spark(hit, '#ff5114', 20, 4 * scale, { life: 0.34, size: 0.85 * scale, grow: 1.6, spread: 0.25 * scale, alpha: 0.8 });
    this.spark(hit, '#44273c', 10, 2.8, { dark: true, life: 0.62, rise: 1.8, size: 0.55 * scale, grow: 3, alpha: 0.48 });
    return true;
  }

  stopBarrage(owner: number) {
    const b = this.barrages.get(owner);
    if (!b) return;
    b.mesh.removeFromParent();
    b.beam.removeFromParent();
    b.blast.removeFromParent();
    b.blast.material.dispose();
    b.mat.dispose();
    this.barrages.delete(owner);
  }

  private flights: Flight[] = [];
  private duels = new Map<number, { root: THREE.Group; joint: THREE.Sprite; arms: THREE.Group[]; state: Clash; ratio: number; follow?: (shot: Clash['a']) => THREE.Vector3 }>();
  private balls = new Map<string, THREE.ShaderMaterial>();
  private stars: Star[] = [];
  private rings: Ring[] = [];
  private flashes: Flash[] = [];
  private shocks: Shock[] = [];
  private sparks = new Map<boolean, SparkCloud>();
  private pillars: Pillar[] = [];
  private wards: Ward[] = [];
  private auras: Aura[] = [];
  private tmp = new THREE.Vector3();
  private tmp2 = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private pixels: Pixel[] = [];
  private slashes: Pillar[] = [];
  private pixelMats = new Map<PixelName, THREE.SpriteMaterial>();
  private bubbleGeo = new THREE.SphereGeometry(1, 32, 20);
  private pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true).translate(0, 0.5, 0);
  private mats = new Map<string, { mat: THREE.PointsMaterial; users: number }>();
  private trailMat: THREE.PointsMaterial;
  private shockGeo = new THREE.RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2);

  constructor(private scene: THREE.Scene, private glow: THREE.Texture) {
    this.trailMat = new THREE.PointsMaterial({ map: glow, size: 0.13, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    // 一開始就載：第一發飛到時圖要在了
    const loader = new THREE.TextureLoader();
    for (const name of Object.keys(pixelFx.sheets) as PixelName[]) {
      const map = loader.load(`${PIXEL_URL}${name}.png`);
      map.colorSpace = THREE.SRGBColorSpace;
      map.magFilter = map.minFilter = THREE.NearestFilter;
      map.generateMipmaps = false;
      this.pixelMats.set(name, new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    }
  }

  private dots(color: string, size: number) {
    const key = `${color}:${size}`;
    let m = this.mats.get(key);
    if (!m) {
      const mat = new THREE.PointsMaterial({ map: this.glow, color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      mat.name = key;
      m = { mat, users: 0 };
      this.mats.set(key, m);
    }
    m.users++;
    return m.mat;
  }

  private orb(color: string, scale: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(scale);
    return s;
  }

  // 火球、水球的樣子（S251 使用者：不要都只是一顆圓球）。球的 +z 朝施法的人＝飛行的後方。
  // 火球：前端白熱、往後拉成會跳動的火舌（雜訊挖洞），疊加發光；水球：表面一直晃動變形的半透明水團，邊緣亮、裡面有流動的水紋與高光。
  private ball(kind: 'triangle' | 'water', size: number) {
    let material = this.balls.get(kind);
    if (!material) {
      const noise = `
        float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vnoise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`;
      const fire = kind === 'triangle';
      material = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 } },
        transparent: true,
        depthWrite: false,
        vertexShader: noise + (fire ? `
          uniform float time;
          varying vec3 pos, n, eye;
          void main() {
            vec3 p = position;
            float back = max(p.z, 0.);
            float tongue = vnoise(vec3(p.xy * 3., time * 6. - p.z * 2.));
            p.xy *= 1. - .6 * back;                       // 往後收成尖尾
            p.z += back * back * (2.2 + 1.6 * tongue);    // 火舌一伸一縮
            p.xy += back * .25 * vec2(sin(time * 13. + p.z * 5.), cos(time * 11. + p.z * 4.));
            pos = p;
            vec4 mv = modelViewMatrix * vec4(p, 1.);
            n = normalMatrix * normal;
            eye = -mv.xyz;
            gl_Position = projectionMatrix * mv;
          }` : `
          uniform float time;
          varying vec3 pos, n, eye;
          void main() {
            vec3 p = position;
            float wob = .09 * sin(p.x * 4. + time * 6.) * sin(p.y * 3.5 + time * 5.) + .06 * sin(p.z * 5. + time * 8.) + .05 * (vnoise(p * 2.5 + time * 1.5) - .5);
            p *= 1. + wob;
            p.z *= 1.15 + .05 * sin(time * 7.);           // 飛的時候往後拉一點，像一團水
            pos = p;
            vec4 mv = modelViewMatrix * vec4(p, 1.);
            n = normalMatrix * normalize(normal + wob * 2. * normal.yzx);
            eye = -mv.xyz;
            gl_Position = projectionMatrix * mv;
          }`),
        fragmentShader: noise + (fire ? `
          uniform float time;
          varying vec3 pos, n, eye;
          void main() {
            float face = abs(dot(normalize(n), normalize(eye)));
            float back = clamp(pos.z / 3.4, 0., 1.);
            float flame = vnoise(pos * 4. + vec3(0., 0., -time * 9.)) * .6 + vnoise(pos * 9. + vec3(time * 3., 0., -time * 14.)) * .4;
            float a = smoothstep(back * .9, back * .9 + .25, flame + .25 - back * .2); // 尾巴被雜訊吃成一條條火舌
            if (a < .02) discard;
            float heat = clamp(face * .95 - back * 1.2 + flame * .3, 0., 1.);
            vec3 col = mix(vec3(.55, .04, .02), vec3(1., .38, .05), smoothstep(.05, .45, heat));
            col = mix(col, vec3(1., .86, .35), smoothstep(.45, .8, heat));
            col = mix(col, vec3(1., .98, .82), smoothstep(.9, 1.05, heat));
            gl_FragColor = vec4(col, a * (.75 + .25 * face) * (1. - back * .35));
            #include <colorspace_fragment>
          }` : `
          uniform float time;
          varying vec3 pos, n, eye;
          void main() {
            vec3 nn = normalize(n), e = normalize(eye);
            float face = abs(dot(nn, e));
            float rim = pow(1. - face, 2.5);
            float flow = sin(pos.y * 9. + time * 4. + 3. * vnoise(pos * 3. + time)) * .5 + .5;
            vec3 col = mix(vec3(.02, .22, .55), vec3(.12, .62, .95), face * .7 + flow * .25);
            col += vec3(.75, .97, 1.) * rim;
            col += vec3(1.) * pow(max(dot(reflect(-e, nn), normalize(vec3(.4, .8, .45))), 0.), 40.) * 1.4; // 高光
            col += vec3(.5, .9, 1.) * smoothstep(.92, 1., flow) * face * .35;                              // 水裡反光的水紋
            gl_FragColor = vec4(col, .5 + .45 * rim);
            #include <colorspace_fragment>
          }`)
      });
      this.balls.set(kind, material);
    }
    const ball = new THREE.Mesh(this.bubbleGeo, material);
    ball.scale.setScalar(size);
    return ball;
  }

  /** 一個發光形狀（中心在原點、xy 平面）：形狀點陣＋中間一顆光點；光彈只有光點。 */
  // fine：小盾這種小形狀的光點跟著縮（飛行中的招式光點最小照 0.45 那麼大，縮下去會變暗）
  private shape(kind: SpellKind, stroke: Point[], size: number, closed = false, color = SPELLS[kind].color, fine = false) {
    const g = new THREE.Group();
    if (kind === 'water' || kind === 'triangle') {
      g.add(this.ball(kind, size), this.orb(color, size * (kind === 'water' ? 2.2 : 2.6)));
      return g;
    }
    if (kind === 'tap' || stroke.length < 2) {
      g.add(this.orb(color, size * 1.6), this.orb('#ffffff', size * 0.6));
      return g;
    }
    // 點距、點大小跟著形狀大小（畫大的不會變成稀疏的點）；外圈一層大光暈讓飛行中的形狀更亮
    const k = fine ? size / 0.45 : Math.max(1, size / 0.45);
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dotted(toLinePositions(stroke, size * 2), 0.018 * k, closed), 3));
    if (fine) g.add(new THREE.Points(geo, this.dots(color, 0.12 * k)), new THREE.Points(geo, this.dots('#ffffff', 0.04 * k))); // 小盾不加外圈大光暈：一排子彈疊在同一點會整片發白
    else g.add(new THREE.Points(geo, this.dots(color, 0.24 * k)), new THREE.Points(geo, this.dots(color, 0.1 * k)), new THREE.Points(geo, this.dots('#ffffff', 0.045 * k)), this.orb(color, size * 0.7));
    return g;
  }

  /** 發射：從 from 立起形狀、朝 to 飛，邊飛邊轉、拖光尾；飛到跑 onLand。color 換顏色（S229 魔法衛兵的藍白光彈）。 */
  // size：形狀半邊長（世界單位），照蓄力換算（wandSpell 的 spellSize ÷ 2）
  cast(kind: SpellKind, stroke: Point[], from: V3, to: V3, onLand: (() => void) | null = null, color = SPELLS[kind].color, size = SPELLS[kind].size, grow = 1, shotId?: number, speed = SPELLS[kind].speed) { // grow：飛到終點時變幾倍大
    const f = new THREE.Vector3(from.x, from.y, from.z);
    const t = new THREE.Vector3(to.x, to.y, to.z);
    const len = f.distanceTo(t);
    const dir = len > 1e-4 ? t.clone().sub(f).divideScalar(len) : new THREE.Vector3(0, 0, -1);
    const root = new THREE.Group();
    const spin = this.shape(kind, stroke, size, false, color);
    root.add(spin);
    root.position.copy(f);
    root.lookAt(f.clone().sub(dir)); // +z 朝施法的人：從後面看形狀跟畫的一樣（不左右顛倒）
    const hist = new Float32Array(TRAIL * 3);
    for (let i = 0; i < TRAIL; i++) f.toArray(hist, i * 3);
    const col = new Float32Array(TRAIL * 3);
    const c = new THREE.Color(color);
    const core = new THREE.Color(kind === 'triangle' ? '#fff186' : kind === 'water' ? '#86fffb' : '#ffffff');
    const tail = new THREE.Color(kind === 'triangle' ? '#d52250' : kind === 'water' ? '#4942dc' : color);
    const shade = new THREE.Color();
    for (let i = 0; i < TRAIL; i++) {
      const t = i / TRAIL;
      shade.copy(c).lerp(tail, t).lerp(core, Math.max(0, 1 - i / 9)).multiplyScalar((1 - t) ** 1.5).toArray(col, i * 3);
    }
    const tg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(hist, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3));
    const trail = new THREE.Points(tg, this.trailMat);
    trail.frustumCulled = false;
    this.scene.add(root, trail);
    this.flights.push({ shotId, speed, root, spin, trail, hist, from: f, dir, len, d: 0, age: 0, kind, color, onLand, grow });
  }

  stopBall(id: number) {
    const i = this.flights.findIndex(f => f.shotId === id);
    if (i < 0) return;
    const [f] = this.flights.splice(i, 1);
    this.dropFlight(f!);
  }

  private dropFlight(f: Flight) {
    this.drop(f.root);
    f.trail.removeFromParent();
    f.trail.geometry.dispose();
  }

  clash(state: Clash, follow?: (shot: Clash['a']) => THREE.Vector3) {
    const {a, b, phase} = state;
    const old = this.duels.get(a.id);
    if (phase === 'end' || phase === 'cancel') {
      if (old) {
        this.spark(old.joint.position, '#e1faff', 55, 3, { rise: 1.6 });
        this.dropDuel(old.root);
        this.duels.delete(a.id);
        return old.joint.position.clone();
      }
      return;
    }
    if (old) { old.state = state; return; }
    this.stopBall(a.id);
    this.stopBall(b.id);
    const root = new THREE.Group();
    const joint = this.orb('#fffce5', 2.1);
    const arms = [a,b].map(shot => {
      const arm = new THREE.Group();
      for (const [width, opacity] of [[0.055,1],[0.13,0.8],[0.24,0.24]] as const) {
        const mesh = new THREE.Mesh(this.pillarGeo, new THREE.MeshBasicMaterial({
          color: width < 0.1 ? '#fffce4' : SPELLS[shot.kind].color, transparent: true, opacity,
          depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide
        }));
        mesh.scale.set(width,1,width);
        arm.add(mesh);
      }
      // 兩條螺旋光絲沿光束向交會點流動。
      const strand = new THREE.Group();
      for (const phase of [0, Math.PI]) {
        const path = Array.from({length: 97}, (_, i) => {
          const t = i / 96, angle = phase + 15 * t;
          const r = 0.15 + 0.18 * Math.sin(Math.PI * t);
          return new THREE.Vector3(r * Math.cos(angle), t, r * Math.sin(angle));
        });
        strand.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path),
          new THREE.LineBasicMaterial({color: SPELLS[shot.kind].color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false})));
      }
      arm.add(strand);
      root.add(arm);
      return arm;
    });
    root.add(joint);
    this.scene.add(root);
    this.duels.set(a.id, { state, root, joint, arms, ratio: 0.5, follow });
  }

  private dropDuel(root: THREE.Group) {
    root.traverse(o => {
      if (o instanceof THREE.Line) o.geometry.dispose();
      if (o instanceof THREE.Mesh || o instanceof THREE.Line) o.material.dispose();
    });
    this.drop(root);
  }

  resetElements() {
    for (const {root} of this.duels.values()) this.dropDuel(root);
    this.duels.clear();
    for (const f of [...this.flights]) if (f.shotId !== undefined) this.stopBall(f.shotId);
  }

  /** 定身光環：躺平繞著打中點轉 life 秒；r 是半徑，follow 給了就跟著那個人（被定身的人身上一圈）。 */
  ring(at: V3, life: number, r = 0.55, follow: (() => V3 | null) | null = null) {
    const obj = this.shape('circle', RING_SHAPE, r, true);
    obj.rotation.x = -Math.PI / 2;
    const wrap = new THREE.Group();
    wrap.add(obj);
    wrap.position.set(at.x, at.y + 0.04, at.z);
    this.scene.add(wrap);
    this.rings.push({ obj: wrap, age: 0, life, follow });
  }

  /** 地上的擴散衝擊環：從打中點往外擴到半徑 r（範圍魔法的範圍就畫這麼大）。 */
  shock(at: V3, r: number, color: string, sphere = false) {
    const obj = sphere ? new THREE.Mesh(this.bubbleGeo, new THREE.ShaderMaterial({
      uniforms: { tint: { value: new THREE.Color(color) }, progress: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 n, eye, axis;
        void main() {
          vec4 p = modelViewMatrix * vec4(position, 1.);
          n = normalMatrix * normal;
          eye = -p.xyz;
          axis = position;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        varying vec3 n, eye, axis;
        uniform vec3 tint;
        uniform float progress;
        void main() {
          float rim = pow(max(0., 1. - abs(dot(normalize(n), normalize(eye)))), 2.);
          vec3 d = normalize(axis);
          float arc = sin(26. * d.y + 4. * sin(d.x * 5. + d.z * 3.) - progress * 12.);
          float glow = .075 + .85 * rim + .21 * smoothstep(.88, 1., arc);
          gl_FragColor = vec4(mix(tint, vec3(1.), rim), glow * (1. - smoothstep(.58, 1., progress)));
        }`
    })) : new THREE.Mesh(this.shockGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    // 加法混色不依賴前後面順序，雙面一次畫完。
    obj.material.forceSinglePass = true;
    obj.position.set(at.x, at.y + (sphere ? SHIELD_CENTER_Y : 0.05), at.z);
    obj.scale.setScalar(0.1);
    obj.renderOrder = 2;
    this.scene.add(obj);
    this.shocks.push({ obj, age: 0, r: Math.max(0.3, r), tint: new THREE.Color(color) });
  }

  /** 命中粒子：n 顆往四周噴、受重力、淡掉。 */
  /** `dark`：一般混色（疊加的深色看不見，煙霧用）；`grow`：粒子大小活到最後變幾倍；`alpha`：一開始多不透明。 */
  spark(at: V3, color: string, n = 40, speed = 3, opts: { origins?: V3[]; life?: number; gravity?: number; rise?: number; spread?: number; size?: number; dark?: boolean; grow?: number; alpha?: number } = {}) {
    const { life = SPARK_SECONDS, gravity = 5, rise = 0, spread = 0, size = 0.12, dark = false, grow = 1, alpha = 1 } = opts;
    let cloud = this.sparks.get(dark);
    if (!cloud) {
      cloud = new SparkCloud(this.glow, dark);
      this.sparks.set(dark, cloud);
      this.scene.add(cloud.points);
    }
    n = Math.min(n, MAX_SPARKS - cloud.count);
    if (n <= 0) return;
    cloud.count += n;
    const pos = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const sa = Math.random() * Math.PI * 2, sr = spread * Math.sqrt(Math.random());
      const origin = opts.origins?.[i % opts.origins.length] ?? at;
      pos[i * 3] = origin.x + Math.cos(sa) * sr;
      pos[i * 3 + 1] = origin.y;
      pos[i * 3 + 2] = origin.z + Math.sin(sa) * sr;
      const a = Math.random() * Math.PI * 2;
      const up = Math.random();
      const v = speed * (0.4 + Math.random() * 0.6);
      const horizontal = v * Math.sqrt(1 - up * up);
      vel[i * 3] = Math.cos(a) * horizontal;
      vel[i * 3 + 1] = up * v + 1 + rise * (0.5 + Math.random());
      vel[i * 3 + 2] = Math.sin(a) * horizontal;
    }
    cloud.bursts.push({ absorb: opts.origins ? at : undefined, pos, color: new THREE.Color(color), vel, age: 0, life, gravity, size, grow, alpha });
  }

  /** 治療光環（螺旋回血）：腳下綠色擴散環照範圍 r、綠光柱、上飄的綠光粒子。 */
  heal(at: V3, r: number) {
    const color = SPELLS.spiral.color;
    this.shock(at, r, color);
    this.ring(at, PILLAR_SECONDS, r);
    const obj = new THREE.Mesh(this.pillarGeo, new THREE.MeshBasicMaterial({ color, map: null, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    obj.position.set(at.x, at.y, at.z);
    obj.scale.set(0.45, 3, 0.45);
    obj.renderOrder = 2;
    this.scene.add(obj);
    this.pillars.push({ obj, age: 0 });
    this.spark(at, color, 60 + Math.round(r * 20), 0.4, { life: 1.8, gravity: -0.6, rise: 1.2, spread: r, size: 0.16 });
    this.spark({ x: at.x, y: at.y + 0.2, z: at.z }, '#e9ffe9', 30, 0.3, { life: 1.4, gravity: -1, rise: 1.6, spread: 0.4, size: 0.1 });
    this.flash({ x: at.x, y: at.y + 0.5, z: at.z }, 'spiral', color, 1.4);
  }

  /** 星星炸開：五顆小金星，有目標的追過去（到了跑 hit），沒有的往外散開淡掉。 */
  burstStars(at: V3, n: number, targets: { pos: () => V3 | null; hit: () => void }[], size = 0.09) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const obj = this.shape('star', STAR_SHAPE, size);
      obj.position.set(at.x, at.y, at.z);
      this.scene.add(obj);
      const t = targets[i];
      this.stars.push({ obj, pos: { ...at }, vel: { x: Math.cos(a) * 3, y: 2, z: Math.sin(a) * 3 }, age: 0, target: t?.pos ?? null, hit: t?.hit ?? null });
    }
  }

  /** 絕對防禦（S229）：FUNNELS 片浮游盾在身邊亂飄，跟著 follow（腳的位置）life 秒；泡泡只在開關時淡淡閃一下。擋下的那一發由 ward 叫最近的一片飛過去。 */
  aura(follow: () => V3 | null, life: number, r: number) {
    const color = SPELLS.shield.color;
    const bubble = new THREE.Mesh(this.bubbleGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    bubble.scale.setScalar(r);
    bubble.renderOrder = 2;
    const glyphs = new THREE.Group();
    const funnels: Funnel[] = [];
    const size = Math.round(Math.max(0.09, r * 0.16) * 100) / 100; // 取到 0.01：光點材質照大小快取，不取整每次開盾都多兩個材質
    for (let i = 0; i < FUNNELS; i++) {
      const g = this.shape('shield', SHIELD_SHAPE, size, true, undefined, true);
      const seed = i / FUNNELS;
      funnelDrift(seed, 0, r, g.position);
      glyphs.add(g);
      funnels.push({ g, seed, guard: null });
    }
    const obj = new THREE.Group();
    obj.add(bubble, glyphs);
    this.scene.add(obj);
    this.auras.push({ obj, bubble, glyphs, funnels, r, start: performance.now() / 1000, age: 0, life, follow });
    const at = follow();
    if (at) obj.position.set(at.x, at.y + SHIELD_CENTER_Y, at.z);
  }

  /** 收掉跟著某人的護盾（死掉、離開）：follow 是 aura 給的同一個函式。 */
  endAura(follow: () => V3 | null) {
    for (const a of this.auras) if (a.follow === follow) a.life = Math.min(a.life, a.age + AURA_FADE);
  }

  /** 擋下一發：at 旁有浮游盾的話，那人最近的一片飛到 at、盾面朝攻擊來的方向（dir 是子彈飛的方向）；沒有才在 at 彈出一面小盾。都噴一點火花。 */
  ward(at: V3, dir: V3, size = 0.09) {
    this.spark(at, SPELLS.shield.color, 8, 1.2, { life: 0.35, gravity: 2, size: 0.07 });
    if (this.guardAt(at, dir)) return;
    const obj = this.shape('shield', SHIELD_SHAPE, size, true, undefined, true);
    obj.position.set(at.x, at.y, at.z);
    obj.lookAt(at.x - dir.x, at.y - dir.y, at.z - dir.z);
    obj.scale.setScalar(0.01);
    this.scene.add(obj);
    this.wards.push({ obj, age: 0, size });
  }

  // 攔截點離哪個浮游盾的中心夠近（泡泡上、或差一點）：叫那人離 at 最近的一片過去擋；沒有回 false
  private guardAt(at: V3, dir: V3) {
    let best: Aura | undefined, bestD = Infinity;
    for (const a of this.auras) {
      if (a.age >= a.life) continue;
      const d = a.obj.position.distanceTo(at as THREE.Vector3Like);
      if (d < a.r * 1.5 + 0.3 && d < bestD) [best, bestD] = [a, d];
    }
    if (!best) return false;
    const local = new THREE.Vector3(at.x, at.y, at.z).sub(best.obj.position);
    let f = best.funnels[0]!, fd = Infinity;
    for (const q of best.funnels) {
      const d = q.g.position.distanceTo(local);
      if (d < fd) [f, fd] = [q, d];
    }
    const out = new THREE.Vector3(-dir.x, -dir.y, -dir.z);
    f.guard = { at: local, out: out.lengthSq() ? out.normalize() : local.clone().normalize(), until: best.age + FUNNEL_HOLD };
    return true;
  }

  /** 命中的像素特效：面向鏡頭播一輪，r 是招式範圍半徑；材質共用，每個只有自己的 UV。 */
  pixel(name: PixelName, at: V3, r: number, extra = false, step?: Pixel['step']) { // extra：大範圍時每棟各放一個，同時太多就省略
    if (extra && this.pixels.length >= MAX_EXTRA_PIXELS) return;
    const { w, h, pivot, radius } = pixelFx.sheets[name];
    const [l, t] = [-pivot[0]!, pivot[1]!];
    const obj = new THREE.Sprite(this.pixelMats.get(name)!);
    obj.geometry = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.Float32BufferAttribute([l, t - h, 0, l + w, t - h, 0, l + w, t, 0, l, t, 0], 3))
      .setAttribute('uv', new THREE.Float32BufferAttribute(pixelUv(name, 0), 2))
      .setIndex([0, 1, 2, 0, 2, 3]);
    obj.frustumCulled = false;
    obj.position.set(at.x, at.y, at.z);
    obj.scale.setScalar(r / radius);
    obj.renderOrder = 3;
    this.scene.add(obj);
    this.pixels.push({ obj, name, age: 0, step });
  }

  /** 斬擊掃過的面：從眼前到遠處一片淡光，外加一條亮的刀痕，很快淡掉（S250）。 */
  slash(eye: V3, d0: V3, d1: V3, range: number) {
    const p = (d: V3, k: number) => new THREE.Vector3(eye.x + d.x * k, eye.y + d.y * k, eye.z + d.z * k);
    const color = SPELLS.slash.color;
    const geo = new THREE.BufferGeometry().setFromPoints([p(d0, 1.2), p(d1, 1.2), p(d1, range), p(d0, range)]).setIndex([0, 1, 2, 0, 2, 3]);
    const obj = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    obj.frustumCulled = false;
    obj.renderOrder = 2;
    this.scene.add(obj);
    this.slashes.push({ obj, age: 0 });
  }

  /** 命中閃一下。 */
  flash(at: V3, kind: SpellKind, color = SPELLS[kind].color, scale = 0.5) {
    const obj = this.orb(color, scale);
    obj.position.set(at.x, at.y, at.z);
    this.scene.add(obj);
    this.flashes.push({ obj, age: 0, scale });
  }

  update(dt: number) {
    for (const duel of this.duels.values()) {
      const {a,b,clicks} = duel.state;
      const start = duel.follow?.(a) ?? new THREE.Vector3().copy(a.from);
      const end = duel.follow?.(b) ?? new THREE.Vector3().copy(b.from);
      duel.ratio = THREE.MathUtils.damp(duel.ratio, pressure(...clicks), 14, dt);
      const joint = duel.joint.position.lerpVectors(start, end, duel.ratio);
      const pulse = 1 + Math.sin(performance.now() * 0.026) * 0.14;
      duel.arms.forEach((arm, i) => {
        arm.position.copy(i ? end : start);
        const axis = joint.clone().sub(arm.position);
        arm.scale.set(pulse, axis.length(), pulse);
        arm.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, axis.normalize());
        arm.rotateY(performance.now() * 0.016);
        if (Math.random() < dt * 14) this.spark(arm.position.clone().lerp(joint, Math.random()),
          SPELLS[i ? b.kind : a.kind].color, 4, 1.4, { life: 0.24, size: 0.12 });
      });
      duel.joint.scale.setScalar(2.1 * pulse);
      if (Math.random() < dt * 18) this.spark(joint, '#f1faff', 6, 2.8, {life: 0.28, rise: 1.3});
    }
    if (this.barrages.size) {
      const now = performance.now() / 1000;
      const opacity = 0.84 + 0.16 * Math.sin(now * 14);
      for (const [owner, b] of this.barrages) {
        if (b.blast.visible) {
          const t = Math.min(1, (now - b.burstAt) / 0.34);
          // 先展開至傷害邊界，再停留淡出。
          b.blast.scale.setScalar(b.radius * (1 - 0.83 * Math.max(0, 1 - t * 1.7) ** 2));
          b.blast.material.opacity = (1 - t) ** 2;
          b.blast.visible = t < 1;
        }
        b.mat.opacity = opacity;
        if (now >= b.until) this.stopBarrage(owner);
        else if (now >= b.off) b.beam.visible = false;
      }
    }
    const now = performance.now() / 1000;
    for (const mat of this.balls.values()) mat.uniforms.time!.value = now;
    this.flights = this.flights.filter((f) => {
      f.age += dt;
      f.d = Math.min(f.len, f.d + f.speed * dt);
      f.root.position.copy(f.from).addScaledVector(f.dir, f.d);
      f.root.scale.setScalar(Math.min(1, 0.3 + f.age * 6) * (1 + ((f.grow - 1) * f.d) / (f.len || 1))); // 剛放出來時從小立起來
      f.spin.rotation.z += SPELLS[f.kind].spin * dt;
      // 光尾每 TRAIL_STEP 補一點（飛得快、畫面慢時也是一條連續的光，不是幾顆珠子）
      const hx = f.hist[0]!, hy = f.hist[1]!, hz = f.hist[2]!;
      const p = f.root.position;
      const k = Math.min(TRAIL - 1, Math.floor(Math.hypot(p.x - hx, p.y - hy, p.z - hz) / TRAIL_STEP));
      if (k > 0) {
        f.hist.copyWithin(k * 3, 0, (TRAIL - k) * 3);
        for (let j = 0; j < k; j++) {
          const t = j / k;
          f.hist[j * 3] = p.x + (hx - p.x) * t;
          f.hist[j * 3 + 1] = p.y + (hy - p.y) * t;
          f.hist[j * 3 + 2] = p.z + (hz - p.z) * t;
        }
        f.trail.geometry.attributes.position!.needsUpdate = true;
      }
      if (f.kind === 'triangle' && Math.random() < dt * 28) {
        this.spark(p, '#ffb347', 5, 0.8, { life: 0.4, rise: 1.2, size: 0.09 }); // 火星往上飄
        if (Math.random() < 0.3) this.spark(p.clone().addScaledVector(f.dir, -0.6), '#3a2a26', 2, 0.4, { dark: true, life: 0.7, rise: 1, size: 0.25, grow: 2.5, alpha: 0.5 }); // 黑煙
      }
      if (f.kind === 'water' && Math.random() < dt * 28) {
        this.spark(p, '#bff6ff', 4, 0.9, { life: 0.5, gravity: 6, rise: -0.2, size: 0.07 }); // 甩出去往下掉的水滴
      }
      if (f.d < f.len) return true;
      f.onLand?.();
      if (f.shotId === undefined) this.flash(f.root.position, f.kind, f.color, f.kind === 'tap' ? 0.5 : 1.2 * Math.min(6, f.grow));
      this.dropFlight(f);
      return false;
    });
    this.stars = this.stars.filter((s) => {
      s.age += dt;
      const t = s.age > 0.15 ? s.target?.() ?? null : null; // 先彈開一下再追
      if (t) {
        const r = starStep(s.pos, { x: t.x, y: t.y + 0.25, z: t.z }, dt);
        s.pos = r.pos;
        if (r.arrived) {
          s.hit?.();
          this.flash(s.pos, 'star');
        }
        if (r.arrived) return this.drop(s.obj), false;
      } else {
        s.vel.y -= 4 * dt;
        s.pos = { x: s.pos.x + s.vel.x * dt, y: s.pos.y + s.vel.y * dt, z: s.pos.z + s.vel.z * dt };
        if (s.target === null && s.age > STAR_LIFE / 2) return this.drop(s.obj), false;
      }
      s.obj.position.set(s.pos.x, s.pos.y, s.pos.z);
      s.obj.rotation.z += 10 * dt;
      if (s.age > STAR_LIFE) return this.drop(s.obj), false;
      return true;
    });
    this.rings = this.rings.filter((r) => {
      r.age += dt;
      r.obj.rotation.y += 4 * dt;
      r.obj.scale.setScalar(1 + 0.08 * Math.sin(r.age * 8));
      const at = r.follow?.();
      if (at) r.obj.position.set(at.x, at.y + 0.04, at.z);
      if (r.age < r.life) return true;
      this.drop(r.obj);
      return false;
    });
    this.slashes = this.slashes.filter((s) => {
      s.age += dt;
      (s.obj.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.max(0, 1 - s.age / SLASH_FADE);
      if (s.age < SLASH_FADE) return true;
      this.dropSlash(s);
      return false;
    });
    this.pixels = this.pixels.filter((p) => {
      const remaining = pixelFx.sheets[p.name].frames / pixelFx.fps - p.age;
      p.step?.(p.obj.position, Math.min(dt, remaining), remaining);
      p.age += dt;
      const frame = Math.floor(p.age * pixelFx.fps);
      if (frame < pixelFx.sheets[p.name].frames) {
        const uv = p.obj.geometry.attributes.uv as THREE.BufferAttribute;
        uv.copyArray(pixelUv(p.name, frame)).needsUpdate = true;
        return true;
      }
      p.obj.removeFromParent();
      p.obj.geometry.dispose();
      return false;
    });
    this.wards = this.wards.filter((w) => {
      w.age += dt;
      const t = w.age / WARD_SECONDS;
      w.obj.scale.setScalar(Math.max(0.01, t < 0.15 ? t / 0.15 * 1.3 : t < 0.6 ? 1 : (1 - t) / 0.4));
      if (t < 1) return true;
      this.drop(w.obj);
      return false;
    });
    this.auras = this.auras.filter((a) => {
      a.age = performance.now() / 1000 - a.start; // 照真實時間：畫面慢時泡泡也跟護盾真的結束同時消失
      const at = a.follow();
      if (at) a.obj.position.set(at.x, at.y + SHIELD_CENTER_Y, at.z);
      const fade = Math.min(1, a.age / AURA_FADE, Math.max(0, (a.life - a.age) / AURA_FADE));
      for (const f of a.funnels) { // 亂飄，或飛去擋：位置指數趨近目標、盾面朝外（擋的時候朝攻擊來的方向）
        if (f.guard && a.age >= f.guard.until) f.guard = null;
        const goal = f.guard ? f.guard.at : funnelDrift(f.seed, a.age, a.r, this.tmp);
        f.g.position.lerp(goal, 1 - Math.exp(-(f.guard ? FUNNEL_SNAP : FUNNEL_DRIFT) * dt));
        const out = f.guard ? f.guard.out : this.tmp2.copy(f.g.position).normalize();
        f.g.quaternion.slerp(this.tmpQ.setFromUnitVectors(Z_AXIS, out), 1 - Math.exp(-FUNNEL_SNAP * dt));
      }
      (a.bubble.material as THREE.MeshBasicMaterial).opacity = 0.12 * (1 - Math.min(1, a.age / AURA_FADE, (a.life - a.age) / AURA_FADE)); // 開關那一下閃一下，平常看不到泡泡
      a.glyphs.scale.setScalar(Math.max(0.01, fade));
      if (a.age < a.life) return true;
      this.dropAura(a);
      return false;
    });
    this.flashes = this.flashes.filter((f) => {
      f.age += dt;
      f.obj.scale.setScalar(f.scale * (1 + f.age * 8));
      (f.obj.material as THREE.SpriteMaterial).opacity = Math.max(0, 1 - f.age / 0.35);
      if (f.age < 0.35) return true;
      this.drop(f.obj);
      return false;
    });
    this.pillars = this.pillars.filter((p) => {
      p.age += dt;
      const t = p.age / PILLAR_SECONDS;
      p.obj.scale.set(0.45 * (1 - t * 0.5), 3 * Math.min(1, p.age * 6), 0.45 * (1 - t * 0.5));
      (p.obj.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t);
      if (t < 1) return true;
      p.obj.removeFromParent();
      (p.obj.material as THREE.Material).dispose();
      return false;
    });
    this.shocks = this.shocks.filter((s) => {
      s.age += dt;
      const t = s.age / Math.max(SHOCK_SECONDS, s.r / waveSpeed(s.r));
      if (s.obj.material instanceof THREE.ShaderMaterial) {
        s.obj.scale.setScalar(s.r * t);
        s.obj.material.uniforms.progress!.value = t;
      } else {
        s.obj.scale.setScalar(s.r * (1 - Math.pow(1 - Math.min(1, t), 3)));
        const mat = s.obj.material as THREE.MeshBasicMaterial;
        mat.color.setRGB(1, 0.94, 0.8).lerp(s.tint, Math.min(1, t * 6));
        mat.opacity = Math.max(0, 1 - t);
      }
      if (t < 1) return true;
      s.obj.removeFromParent();
      (s.obj.material as THREE.Material).dispose();
      return false;
    });
    for (const cloud of this.sparks.values()) cloud.update(dt);
  }

  // 形狀的點陣幾何各自一份、材質共用（光點 Sprite 的材質各自一份）
  private drop(obj: THREE.Object3D) {
    obj.removeFromParent();
    obj.traverse((o) => {
      if (o instanceof THREE.Points) {
        o.geometry.dispose();
        // 斬擊尺寸連續變化，只保留 64 份常用材質與還在使用的材質。
        const m = this.mats.get(o.material.name);
        if (m && --m.users === 0 && this.mats.size > 64) {
          this.mats.delete(m.mat.name);
          m.mat.dispose();
        }
      }
      if (o instanceof THREE.Sprite) o.material.dispose();
    });
  }

  private dropSlash(s: Pillar) {
    s.obj.removeFromParent();
    s.obj.geometry.dispose();
    (s.obj.material as THREE.Material).dispose();
  }

  private dropAura(a: Aura) {
    (a.bubble.material as THREE.Material).dispose();
    this.drop(a.obj);
  }

  dispose() {
    for (const id of this.barrages.keys()) this.stopBarrage(id);
    this.blastGeo?.dispose();
    this.barrageGeo?.dispose();
    this.pulseGeo.dispose();
    for (const w of this.wards) this.drop(w.obj);
    for (const p of this.pixels) (p.obj.removeFromParent(), p.obj.geometry.dispose());
    this.pixels = [];
    for (const s of this.slashes) this.dropSlash(s);
    this.slashes = [];
    for (const m of this.pixelMats.values()) (m.map?.dispose(), m.dispose());
    for (const a of this.auras) this.dropAura(a);
    this.wards = [];
    this.auras = [];
    this.bubbleGeo.dispose();
    this.resetElements();
    for (const mat of this.balls.values()) mat.dispose();
    for (const f of this.flights) this.dropFlight(f);
    for (const s of this.stars) this.drop(s.obj);
    for (const r of this.rings) this.drop(r.obj);
    for (const f of this.flashes) this.drop(f.obj);
    for (const s of this.shocks) (s.obj.removeFromParent(), (s.obj.material as THREE.Material).dispose());
    for (const { points } of this.sparks.values()) {
      points.removeFromParent();
      points.geometry.dispose();
      points.material.dispose();
    }
    this.sparks.clear();
    for (const p of this.pillars) (p.obj.removeFromParent(), (p.obj.material as THREE.Material).dispose());
    this.shocks = [];
    this.pillars = [];
    this.shockGeo.dispose();
    this.pillarGeo.dispose();
    this.flights = [];
    this.stars = [];
    this.rings = [];
    this.flashes = [];
    for (const { mat } of this.mats.values()) mat.dispose();
    this.mats.clear();
    this.trailMat.dispose();
  }
}
