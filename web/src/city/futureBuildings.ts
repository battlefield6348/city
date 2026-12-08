// AI 城八種建築系列（S227）：原創程序化幾何，正面朝本地 +z、原點在地面中心，所有零件都在 w × d 占地內。
// 每種系列各有基座、標準層、特殊層、屋頂與外掛設備，靠輪廓分辨，不靠換色。
// 零件只分三種材質：solid（牆、金屬、植栽，頂點色）、glass（窗格著色器，頂點色是玻璃底色）、glow（燈具與招牌），
// 工單建築一棟一組，遠景天際線整圈合成三塊。
import * as THREE from 'three';
import { lookScale } from './futureLook';
import { neonStripHook } from './futureShaders';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { SERIES, seriesRng, type Series } from './futureCity';

/** holo：半透明疊加發光（植栽照同事的全息樹呈現：樹冠是發光的多面體，不是真的樹） */
export const FINISHES = ['solid', 'glass', 'glow', 'holo'] as const;
export type Finish = (typeof FINISHES)[number];
export type SeriesGeometry = Record<Finish, THREE.BufferGeometry | null>;

export interface SeriesOpts {
  w: number;
  d: number;
  h: number;
  seed: number;
  /** 一層多高：工單建築照 FLOOR_HEIGHT，每層一道可數的樓板；遠景放大減少零件 */
  floor: number;
  /** 遠景：省略小零件（冷氣、扶手、單棵樹），保留輪廓 */
  far?: boolean;
  /** 工單負責人顏色（屋頂與入口識別帶），沒給用系列點綴色 */
  owner?: THREE.Color;
  /** 負責人色留給實例上色（同形狀的工單建築共用幾何）：那些零件畫白色、ownerMask 1，著色器再乘實例的負責人色 */
  ownerSlot?: boolean;
}

// 色系照使用者 2026-12-03 指定：現代科技、生活商圈、住宅休閒、工業研究
const PALETTES = {
  tech: { panel: ['#dfe5e8', '#a9b8c3'], metal: ['#61788c', '#354653'], glass: '#4d6b7f', accent: '#64cbd3' },
  shop: { panel: ['#e4d3b8', '#d9965b'], metal: ['#438e8a', '#5c4a42'], glass: '#5b6f78', accent: '#f2c46d' },
  home: { panel: ['#c6c4b8', '#edf0e4'], metal: ['#526d62', '#849b91'], glass: '#566e70', accent: '#e8c58e' },
  works: { panel: ['#87939b', '#c4cbcd'], metal: ['#414d59', '#5a6670'], glass: '#4a5c66', accent: '#d7a449' }
} as const;

type Palette = (typeof PALETTES)[keyof typeof PALETTES];
const FAMILY: Record<Series, Palette> = {
  streamline: PALETTES.tech, faceted: PALETTES.tech, twin: PALETTES.tech,
  cantilever: PALETTES.shop, mall: PALETTES.shop,
  modular: PALETTES.home, forest: PALETTES.home,
  works: PALETTES.works
};
const GREEN = ['#4f7a4c', '#628f57', '#3f6a4f'];
const HOLO_PLANT = '#4cbbaa'; // 全息植栽：工業青綠，跟同事街上的全息樹同一種呈現
const HOLO_CORE = '#c9f2ea';
const HOLO_TECH = '#64cbd3'; // 科技系全息（資料幕、環）
const HOLO_SHOP = '#f2c46d'; // 商圈全息看板
/** 全息材質的時間（所有全息樹共用一個 uniform；cyberpunkModel 的 update 每幀寫） */
export const HOLO_TIME = { value: 0 };
// 全息：邊緣亮、正面透（菲涅耳），細掃描線往上流，每隔一段一道較亮的光帶；霧照常
const HOLO_VERT = /* glsl */ `
#include <project_vertex>
{
  vec3 hn = normal;
  vec4 hw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  hn = mat3(instanceMatrix) * hn;
  hw = instanceMatrix * hw;
  #endif
  vHoloN = normalize(normalMatrix * hn);
  vHoloV = -mvPosition.xyz;
  vHoloY = (modelMatrix * hw).y;
}`;
const HOLO_FRAG = /* glsl */ `
{
  float fres = pow(1.0 - abs(dot(normalize(vHoloN), normalize(vHoloV))), 2.2);
  float scan = 0.55 + 0.45 * step(0.45, fract(vHoloY * 22.0 - uHoloT * 0.9));
  float band = smoothstep(0.92, 1.0, fract(vHoloY * 1.4 - uHoloT * 0.25));
  diffuseColor.rgb *= 0.6 + fres * 0.9 + band * 0.8;
  diffuseColor.a *= (0.1 + fres * 0.75 + band * 0.35) * scan;
}
#include <opaque_fragment>`;
/** 全息材質：半透明、疊加、不寫深度（場景街樹、建築植栽共用一種呈現） */
export function holoMaterial(opacity = 0.9) {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHoloT = HOLO_TIME;
    const v = 'varying vec3 vHoloN;\nvarying vec3 vHoloV;\nvarying float vHoloY;\n';
    sh.vertexShader = v + sh.vertexShader.replace('#include <project_vertex>', HOLO_VERT);
    sh.fragmentShader = v + 'uniform float uHoloT;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', HOLO_FRAG);
  };
  mat.customProgramCacheKey = () => 'future-holo';
  return mat;
}
const TEAL = '#4cbbaa';

type P2 = [number, number];
type Ring = { pts: P2[]; y: number | number[] };

/** 平面輪廓：圓角長方形、切角長方形（逆時針看 +y 往下） */
export function roundedRect(w: number, d: number, r: number, seg = 3): P2[] {
  const out: P2[] = [];
  const rr = Math.min(r, w / 2 - 1e-3, d / 2 - 1e-3);
  const corners: [number, number, number][] = [[w / 2 - rr, d / 2 - rr, 0], [-(w / 2 - rr), d / 2 - rr, Math.PI / 2], [-(w / 2 - rr), -(d / 2 - rr), Math.PI], [w / 2 - rr, -(d / 2 - rr), Math.PI * 1.5]];
  for (const [cx, cz, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      out.push([cx + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
    }
  }
  return out;
}
export function chamfer(w: number, d: number, c: number): P2[] {
  const x = w / 2;
  const z = d / 2;
  return [[x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c], [-x + c, -z], [x - c, -z], [x, -z + c]];
}
const rect = (w: number, d: number): P2[] => [[w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2], [w / 2, -d / 2]];
const shift = (pts: P2[], dx: number, dz: number, s = 1, sz = s): P2[] => pts.map(([x, z]) => [x * s + dx, z * sz + dz]);

export class Builder {
  private parts: Record<Finish, THREE.BufferGeometry[]> = { solid: [], glass: [], glow: [], holo: [] };
  private color = new THREE.Color();
  /** 照物件身分比對：用這個顏色畫的零件標 ownerMask 1 */
  ownerRef: THREE.Color | null = null;

  private push(finish: Finish, geo: THREE.BufferGeometry, hex: string | THREE.Color) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const c = typeof hex === 'string' ? this.color.set(hex) : this.color.copy(hex);
    const n = g.getAttribute('position').count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('ownerMask', new THREE.BufferAttribute(new Float32Array(n).fill(hex === this.ownerRef ? 1 : 0), 1));
    this.parts[finish].push(g);
  }

  box(finish: Finish, hex: string | THREE.Color, w: number, h: number, d: number, x: number, y: number, z: number, rot?: { x?: number; y?: number; z?: number }) {
    if (w <= 0 || h <= 0 || d <= 0) return;
    const g = new THREE.BoxGeometry(w, h, d);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot.x ?? 0, rot.y ?? 0, rot.z ?? 0, 'YXZ')));
    this.push(finish, g.translate(x, y + h / 2, z), hex);
  }

  cyl(finish: Finish, hex: string | THREE.Color, rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 10, rot?: { x?: number; z?: number }) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
    if (rot) {
      g.translate(0, h / 2, 0);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot.x ?? 0, 0, rot.z ?? 0)));
      this.push(finish, g.translate(x, y, z), hex);
    } else this.push(finish, g.translate(x, y + h / 2, z), hex);
  }

  /** 植栽：全息樹冠（半透明發光二十面體）加一顆小亮核，顏色不用 hex 的綠、統一用植栽青綠 */
  blob(_hex: string, r: number, x: number, y: number, z: number, squash = 0.85) {
    const g = new THREE.IcosahedronGeometry(r, 0);
    g.scale(1, squash, 1);
    this.push('holo', g.translate(x, y + r * squash, z), HOLO_PLANT);
    this.push('glow', new THREE.OctahedronGeometry(r * 0.16, 0).translate(x, y + r * squash, z), HOLO_CORE);
  }

  /** 自然樹（不是全息）：樹幹加兩團低面數樹冠，s 是大小倍率 */
  tree(x: number, y: number, z: number, s = 1, tone = 0) {
    this.cyl('solid', '#5c4a42', 0.03 * s, 0.045 * s, 0.38 * s, x, y, z, 6);
    const g1 = new THREE.IcosahedronGeometry(0.24 * s, 0).scale(1, 0.85, 1);
    this.push('solid', g1.translate(x, y + 0.5 * s, z), GREEN[tone % 3]!);
    const g2 = new THREE.IcosahedronGeometry(0.16 * s, 0);
    this.push('solid', g2.translate(x + 0.09 * s, y + 0.68 * s, z - 0.05 * s), GREEN[(tone + 1) % 3]!);
  }

  dome(finish: Finish, hex: string, r: number, x: number, y: number, z: number) {
    this.push(finish, new THREE.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z), hex);
  }

  /** 兩個同點數的平面輪廓之間做成實心體（側面＋上下蓋）；y 可以逐點給（斜屋頂） */
  loft(finish: Finish, hex: string, lower: Ring, upper: Ring, caps = true) {
    const n = lower.pts.length;
    const ya = (r: Ring, i: number) => (Array.isArray(r.y) ? r.y[i]! : r.y);
    const pos: number[] = [];
    const cx = lower.pts.reduce((s, p) => s + p[0], 0) / n;
    const cz = lower.pts.reduce((s, p) => s + p[1], 0) / n;
    // 每個三角形照想要的朝向（側面往外、上蓋往上、下蓋往下）排頂點順序，輪廓順逆時針、三角化的繞向都不影響
    const tri = (a: number[], b: number[], c: number[], want: [number, number, number]) => {
      const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
      const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * want[0] + ny * want[1] + nz * want[2] < 0) pos.push(...a, ...c, ...b);
      else pos.push(...a, ...b, ...c);
    };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const l0 = [lower.pts[i]![0], ya(lower, i), lower.pts[i]![1]];
      const l1 = [lower.pts[j]![0], ya(lower, j), lower.pts[j]![1]];
      const u0 = [upper.pts[i]![0], ya(upper, i), upper.pts[i]![1]];
      const u1 = [upper.pts[j]![0], ya(upper, j), upper.pts[j]![1]];
      const out: [number, number, number] = [(l0[0]! + l1[0]!) / 2 - cx, 0, (l0[2]! + l1[2]!) / 2 - cz];
      tri(l0, l1, u1, out);
      tri(l0, u1, u0, out);
    }
    if (caps) {
      const tris = THREE.ShapeUtils.triangulateShape(upper.pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
      for (const [a, b, c] of tris) {
        const at = (r: Ring, k: number) => [r.pts[k]![0], ya(r, k), r.pts[k]![1]];
        tri(at(upper, a!), at(upper, b!), at(upper, c!), [0, 1, 0]);
        tri(at(lower, a!), at(lower, b!), at(lower, c!), [0, -1, 0]);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    this.push(finish, g, hex);
  }

  prism(finish: Finish, hex: string, pts: P2[], y0: number, y1: number) {
    if (y1 - y0 <= 1e-4) return;
    this.loft(finish, hex, { pts, y: y0 }, { pts, y: y1 });
  }

  done(): SeriesGeometry {
    const out = {} as SeriesGeometry;
    for (const k of FINISHES) {
      const list = this.parts[k];
      out[k] = list.length ? mergeGeometries(list) : null;
      list.forEach((g) => g.dispose());
    }
    return out;
  }
}

/** 一棟建築的幾何（三種材質各一塊，沒有的是 null） */
export function seriesGeometry(series: Series, o: SeriesOpts): SeriesGeometry {
  const b = new Builder();
  const r = seriesRng(o.seed * 7 + SERIES.indexOf(series) + 1);
  const pal = FAMILY[series];
  const owner = o.ownerSlot ? new THREE.Color(1, 1, 1) : o.owner ?? new THREE.Color(pal.accent);
  if (o.ownerSlot) b.ownerRef = owner;
  BUILD[series](b, o, r, pal, owner);
  return b.done();
}

type Make = (b: Builder, o: SeriesOpts, r: () => number, pal: Palette, owner: THREE.Color) => void;

// 每層一道樓板：環繞輪廓、外凸一點；遠景每幾層一道
function floorBands(b: Builder, hex: string, pts: P2[], y0: number, y1: number, floor: number, grow: number, every = 1) {
  const ring = shift(pts, 0, 0, 1 + grow);
  for (let y = y0 + floor * every; y < y1 - floor * 0.4; y += floor * every) b.prism('solid', hex, ring, y - 0.03, y + 0.02);
}
// 入口：挑簷、兩側柱、門楣燈與負責人識別帶（街道上辨認是誰的工單）
function entrance(b: Builder, o: SeriesOpts, pal: Palette, owner: THREE.Color, zFront: number, width: number, y = 0) {
  if (o.far) return;
  const top = Math.min(0.62, o.h * 0.7);
  // 挑簷只伸到地塊邊（占地是地塊的九成）
  const dep = Math.max(0.12, Math.min(0.3, o.d / 2 / 0.9 - zFront - 0.04));
  b.box('solid', pal.panel[0], width, 0.05, dep, 0, y + top, zFront + dep / 2 - 0.03);
  b.box('solid', owner, width * 0.98, 0.035, 0.022, 0, y + top - 0.035, zFront + dep - 0.03);
  for (const s of [-1, 1]) b.box('solid', pal.metal[1], 0.045, top, 0.045, s * width * 0.42, y, zFront + dep - 0.06);
  b.box('glow', '#f6dfb0', width * 0.6, 0.012, dep * 0.6, 0, y + top - 0.012, zFront + dep / 2 - 0.03);
  b.box('glass', '#3e5864', width * 0.7, top * 0.85, 0.02, 0, y, zFront + 0.005);
}
// 光條：沿輪廓一圈的細燈帶（塔冠、裙樓頂、段落交界），用途色、每棟一兩條，不包滿整棟
export function lightRing(b: Builder, hex: string, pts: P2[], y: number, grow = 1.03) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const cz = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  b.prism('glow', hex, pts.map(([x, z]): P2 => [cx + (x - cx) * grow, cz + (z - cz) * grow]), y - 0.012, y + 0.012);
}
function lightLine(b: Builder, hex: string, w: number, x: number, y: number, z: number, along: 'x' | 'y' | 'z' = 'x') {
  b.box('glow', hex, along === 'x' ? w : 0.018, along === 'y' ? w : 0.018, along === 'z' ? w : 0.018, x, y, z);
}
// 屋頂設備：機房、冷卻塔、太陽能板；遠景只留機房
function roofKit(b: Builder, o: SeriesOpts, r: () => number, pal: Palette, owner: THREE.Color, w: number, d: number, y: number) {
  b.box('solid', owner, Math.min(w, d) * 0.3, 0.05, Math.min(w, d) * 0.3, (r() - 0.5) * w * 0.2, y, (r() - 0.5) * d * 0.2);
  b.box('solid', pal.metal[1], w * 0.32, 0.22, d * 0.28, -w * 0.18, y, -d * 0.2);
  if (o.far) return;
  b.cyl('solid', pal.panel[1], 0.12, 0.14, 0.18, w * 0.25, y, -d * 0.22, 10);
  for (let i = 0; i < 3; i++) b.box('solid', '#2d3d4f', w * 0.16, 0.02, d * 0.12, w * (0.22 - 0 * i), y + 0.06, d * (0.05 + i * 0.13), { x: -0.35 });
}

const BUILD: Record<Series, Make> = {
  // 1 流線玻璃科技大樓：圓角平面、每層白色遮陽環，往上收窄偏移，斜切塔冠與天線
  streamline(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    const base = Math.min(h * 0.18, floor * 1.5);
    const podium = chamfer(w * 0.98, d * 0.94, Math.min(w, d) * 0.12);
    b.prism('solid', pal.panel[1], podium, 0, base);
    b.prism('glass', pal.glass, shift(podium, 0, 0.01, 0.97), 0.02, base - 0.05);
    const plan = roundedRect(w * 0.84, d * 0.74, Math.min(w, d) * 0.3);
    const top = shift(plan, (r() - 0.5) * w * 0.08, -d * 0.04, 0.82);
    b.loft('glass', pal.glass, { pts: plan, y: base }, { pts: top, y: h });
    // 遮陽環照實際收窄的輪廓內插
    const every = o.far ? Math.max(1, Math.round(2.4 / floor)) : 1;
    for (let y = base + floor * every; y < h - floor * 0.3; y += floor * every) {
      const k = (y - base) / (h - base);
      const ring = plan.map(([x, z], i): P2 => [(x + (top[i]![0] - x) * k) * 1.05, (z + (top[i]![1] - z) * k) * 1.05]);
      b.prism('solid', pal.panel[0], ring, y - 0.025, y + 0.02);
    }
    // 斜切塔冠：前低後高的金屬帽
    const cap = shift(top, 0, 0, 1.04);
    b.loft('solid', pal.metal[0], { pts: cap, y: h }, { pts: shift(top, 0, -d * 0.05, 0.7), y: cap.map(([, z]) => h + 0.25 + Math.max(0, -z) * 0.6) });
    b.cyl('solid', pal.panel[0], 0.015, 0.03, Math.min(2.5, h * 0.15), top[0]![0] * 0.2, h + 0.3, -d * 0.12, 6);
    b.box('glow', pal.accent, 0.05, 0.05, 0.05, top[0]![0] * 0.2, h + 0.3 + Math.min(2.5, h * 0.15), -d * 0.12);
    lightRing(b, pal.accent, top, h - 0.04, 1.06);
    if (!o.far) {
      lightRing(b, pal.accent, podium, base, 1.01);
      // 全息環：塔身上段浮一圈
      const hy = base + (h - base) * 0.72;
      b.cyl('holo', HOLO_TECH, Math.max(w, d) * 0.5, Math.max(w, d) * 0.52, 0.22, 0, hy, 0, 24);
    }
    entrance(b, o, pal, owner, d * 0.47, w * 0.5);
  },

  // 2 非對稱懸挑：下段玻璃量體退到後側，上段整塊外推懸在入口上方，底下露出斜撐鋼構
  cantilever(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    const split = Math.max(floor * 2, Math.round((h * (0.45 + r() * 0.15)) / floor) * floor);
    const lowW = w * 0.62;
    const lowD = d * 0.66;
    const side = r() < 0.5 ? -1 : 1;
    const lx = -side * (w - lowW) / 2;
    const lz = -(d - lowD) / 2;
    b.box('solid', pal.panel[0], lowW, floor * 0.9, lowD, lx, 0, lz);
    b.box('glass', pal.glass, lowW * 0.96, split - floor * 0.9, lowD * 0.96, lx, floor * 0.9, lz);
    floorBands(b, pal.metal[0], rect(lowW * 0.96, lowD * 0.96).map(([x, z]): P2 => [x + lx, z + lz]), floor * 0.9, split, floor, 0.03, o.far ? 3 : 1);
    // 上段：整片外殼加凹窗帶
    b.box('solid', pal.panel[1], w * 0.98, 0.12, d * 0.96, 0, split, 0);
    b.box('solid', pal.panel[0], w * 0.98, h - split - 0.12, d * 0.96, 0, split + 0.12, 0);
    for (let y = split + 0.12 + floor * 0.25; y < h - floor * 0.3; y += floor * (o.far ? 2 : 1)) {
      b.box('glass', pal.glass, w * 0.86, floor * 0.48, 0.02, 0, y, d * 0.48 + 0.005);
      b.box('glass', pal.glass, 0.02, floor * 0.48, d * 0.8, side * (w * 0.49 + 0.005), y, 0);
    }
    // 懸挑下的斜撐
    if (!o.far) {
      const span = w - lowW;
      const ox = side * lowW / 2 + lx;
      for (const z of [-d * 0.4, 0, d * 0.4]) {
        const len = Math.hypot(span, split * 0.55);
        const ang = Math.atan2(split * 0.55, span) * side;
        b.box('solid', pal.metal[1], len, 0.05, 0.05, ox + side * span / 2, split - split * 0.55 / 2 - 0.025, z, { z: ang });
      }
      b.box('solid', pal.metal[1], 0.06, split, 0.06, side * (w * 0.47), 0, d * 0.44);
    }
    // 屋頂露台：退縮一圈、欄杆與小樹
    b.box('solid', pal.metal[0], w * 0.5, 0.35, d * 0.4, -side * w * 0.2, h, -d * 0.2);
    if (!o.far) {
      b.box('glass', '#7fa7b2', w * 0.9, 0.12, 0.015, 0, h, d * 0.47);
      b.blob(GREEN[1]!, 0.16, side * w * 0.3, h, d * 0.2);
    }
    b.box('solid', owner, w * 0.6, 0.03, 0.02, 0, split - 0.02, d * 0.48 + 0.012);
    // 懸挑底板外緣一條暖光，勾出懸空的那一刀
    lightLine(b, pal.accent, w * 0.96, 0, split - 0.02, d * 0.48 + 0.02);
    // 懸空處下方垂一塊全息招牌
    if (!o.far && split > floor * 2.5) b.box('holo', HOLO_SHOP, w * 0.32, 0.42, 0.012, side * w * 0.25, split - 0.62, d * 0.45);
    if (!o.far) lightLine(b, pal.accent, d * 0.94, side * (w * 0.49 + 0.01), split - 0.02, 0, 'z');
    entrance(b, o, pal, owner, lz + lowD / 2, lowW * 0.7);
  },

  // 3 巨型模組化住宅：兩層一組的住宅盒子錯位堆疊，每盒有陽台、窗、冷氣，中間是樓梯核
  modular(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    b.box('solid', pal.metal[0], w * 0.3, h + 0.2, d * 0.3, 0, 0, 0);
    b.box('solid', pal.panel[0], w * 0.96, floor * 0.95, d * 0.92, 0, 0, 0);
    b.box('glass', pal.glass, w * 0.8, floor * 0.6, 0.02, 0, 0.05, d * 0.46 + 0.005);
    const stack = o.far ? 3 : 2;
    const cols = w > 4 ? 3 : 2;
    const cw = w / cols;
    for (let y = floor * 0.95; y < h - 0.05; y += floor * stack) {
      const mh = Math.min(floor * stack, h - y) - 0.04;
      for (let c = 0; c < cols; c++) {
        for (const zs of [1, -1]) {
          const tone = r();
          const mw = cw * (0.82 + r() * 0.16);
          const md = d * (0.36 + r() * 0.1);
          const x = (c - (cols - 1) / 2) * cw + (r() - 0.5) * cw * 0.1;
          const z = zs * (d / 2 - md / 2 - (o.far ? 0 : 0.17)) - zs * r() * d * 0.03; // 陽台留在占地內
          b.box('solid', tone < 0.6 ? pal.panel[0] : tone < 0.85 ? pal.panel[1] : pal.metal[1], mw, mh, md, x, y, z);
          if (o.far) {
            b.box('glass', pal.glass, mw * 0.7, mh * 0.5, 0.02, x, y + mh * 0.25, z + zs * (md / 2 + 0.005));
            continue;
          }
          for (let k = 0; k < stack && y + k * floor < h - 0.1; k++) {
            const fy = y + k * floor;
            b.box('glass', pal.glass, mw * 0.62, floor * 0.5, 0.02, x - mw * 0.08, fy + floor * 0.2, z + zs * (md / 2 + 0.005));
            b.box('solid', pal.panel[1], mw * 0.86, 0.035, 0.16, x, fy + 0.02, z + zs * (md / 2 + 0.08));
            b.box('solid', pal.metal[1], mw * 0.86, 0.12, 0.012, x, fy + 0.055, z + zs * (md / 2 + 0.16));
            if (r() < 0.35) b.box('solid', '#d7d9d2', 0.12, 0.09, 0.07, x + mw * 0.32, fy + floor * 0.25, z + zs * (md / 2 + 0.04));
            if (r() < 0.2) b.blob(GREEN[k % 3]!, 0.06, x + mw * 0.3, fy + 0.055, z + zs * (md / 2 + 0.1));
          }
        }
      }
    }
    b.box('solid', owner, w * 0.32, 0.04, d * 0.32, 0, h + 0.2, 0);
    // 樓梯核屋頂一圈暖白，住宅不用彩色
    lightRing(b, pal.accent, rect(w * 0.3, d * 0.3), h + 0.16, 1.02);
    roofKit(b, o, r, pal, owner, w * 0.6, d * 0.6, h);
    entrance(b, o, pal, owner, d * 0.46, w * 0.4);
  },

  // 4 垂直森林：三段退縮的塔身，每層外挑花台種樹，屋頂花園
  forest(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    const tiers = h > floor * 6 ? 3 : 2;
    let y = 0;
    for (let t = 0; t < tiers; t++) {
      const k = 1 - t * 0.14;
      const top = t === tiers - 1 ? h : Math.round((h * (t + 1)) / tiers / floor) * floor;
      const plan = chamfer(w * 0.78 * k, d * 0.74 * k, Math.min(w, d) * 0.1);
      b.prism(t === 0 ? 'solid' : 'glass', t === 0 ? pal.panel[0] : pal.glass, plan, y, top);
      if (t === 0) b.prism('glass', pal.glass, shift(plan, 0, 0, 1.01), floor * 0.15, Math.min(top, floor * 0.8));
      const slab = chamfer(w * 0.94 * k, d * 0.9 * k, Math.min(w, d) * 0.12);
      const every = o.far ? Math.max(2, Math.round(2.4 / floor)) : 1;
      for (let fy = Math.max(floor, y + floor); fy <= top - 0.01; fy += floor * every) {
        b.prism('solid', pal.panel[1], slab, fy - 0.035, fy + 0.01);
        // 花台：四邊各一條，樹交錯在角落
        b.prism('solid', GREEN[2]!, shift(slab, 0, 0, 0.98), fy + 0.01, fy + 0.05);
        const n = o.far ? 2 : 4;
        for (let i = 0; i < n; i++) {
          const [px, pz] = slab[(i * 2 + Math.floor(fy / floor)) % slab.length]!;
          b.blob(GREEN[(i + t) % 3]!, (o.far ? 0.3 : 0.13) + r() * 0.06, px * 0.88, fy + 0.04, pz * 0.88);
        }
      }
      // 退縮處的露台扶手
      if (!o.far && t > 0) b.prism('glass', '#86aeb3', shift(chamfer(w * 0.78 * (k + 0.14), d * 0.74 * (k + 0.14), 0.2), 0, 0, 1), y, y + 0.1);
      // 退縮露台的花台下緣暖光
      if (t < tiers - 1) lightRing(b, pal.accent, slab, top - 0.04, 1.0);
      y = top;
    }
    b.prism('solid', GREEN[0]!, chamfer(w * 0.5, d * 0.46, 0.1), h, h + 0.06);
    b.blob(GREEN[1]!, o.far ? 0.5 : 0.22, -w * 0.1, h + 0.06, 0);
    b.blob(GREEN[2]!, o.far ? 0.4 : 0.17, w * 0.14, h + 0.06, -d * 0.1);
    b.box('solid', owner, w * 0.22, 0.04, d * 0.22, w * 0.12, h, d * 0.18);
    entrance(b, o, pal, owner, d * 0.37, w * 0.45);
  },

  // 5 雙塔共構：共同基座上兩座細塔，中段空橋、一座塔頂觀景環
  twin(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    const base = Math.min(h * 0.2, floor * 2);
    b.prism('solid', pal.panel[1], chamfer(w * 0.98, d * 0.96, Math.min(w, d) * 0.1), 0, base);
    b.box('glass', pal.glass, w * 0.9, base * 0.62, 0.02, 0, base * 0.08, d * 0.48 + 0.005);
    const tw = w * 0.38;
    const td = d * 0.7;
    const bridgeY = Math.round((h * (0.58 + r() * 0.08)) / floor) * floor;
    for (const s of [-1, 1]) {
      const plan = shift(roundedRect(tw, td, tw * 0.3), s * w * 0.29, 0);
      const narrowed = shift(roundedRect(tw * 0.86, td * 0.9, tw * 0.28), s * w * 0.28, -d * 0.02);
      b.loft('glass', pal.glass, { pts: plan, y: base }, { pts: narrowed, y: h });
      // 豎向金屬鰭
      for (const fx of [-0.5, 0, 0.5]) b.box('solid', pal.panel[0], 0.035, h - base, 0.06, s * w * 0.29 + fx * tw * 0.7, base, td / 2 - 0.02);
      floorBands(b, pal.metal[0], plan, base, h, floor, 0.02, o.far ? Math.max(3, Math.round(3 / floor)) : 3);
      b.prism('solid', pal.metal[0], shift(narrowed, 0, 0, 1.06), h, h + 0.12);
      lightRing(b, pal.accent, narrowed, h + 0.1, 1.08);
      // 兩塔相對的內側各一條豎向光條
      if (!o.far) lightLine(b, pal.accent, h - base - 0.1, s * (w * 0.29 - tw / 2) - s * 0.005, base + 0.05, td * 0.3, 'y');
    }
    // 空橋：玻璃走廊加上下金屬框，兩層高
    const span = w * 0.58 - tw * 0.9;
    b.box('solid', pal.panel[0], span + 0.1, 0.08, td * 0.5, 0, bridgeY - 0.08, 0);
    b.box('glass', '#6fa7b8', span, floor * 1.6, td * 0.46, 0, bridgeY, 0);
    b.box('solid', pal.panel[0], span + 0.1, 0.08, td * 0.5, 0, bridgeY + floor * 1.6, 0);
    if (!o.far) {
      b.box('glow', pal.accent, span * 0.9, 0.015, 0.015, 0, bridgeY + 0.02, td * 0.25 + 0.01);
      // 空橋下的全息資料幕
      if (bridgeY - base > 1.2) b.box('holo', HOLO_TECH, span * 0.8, bridgeY - base - 0.5, 0.012, 0, base + 0.3, 0);
    }
    // 觀景環與天線（右塔）
    const ox = w * 0.28;
    b.cyl('solid', pal.panel[0], tw * 0.62, tw * 0.5, 0.18, ox, h + 0.12, 0, 16);
    b.cyl('glass', '#7fb0c0', tw * 0.58, tw * 0.6, 0.22, ox, h + 0.3, 0, 16);
    b.cyl('solid', pal.metal[1], tw * 0.4, tw * 0.6, 0.06, ox, h + 0.52, 0, 16);
    b.cyl('solid', pal.panel[0], 0.012, 0.025, Math.min(2, h * 0.12), ox, h + 0.58, 0, 6);
    b.box('solid', owner, tw * 0.6, 0.04, td * 0.4, -ox, h + 0.12, 0);
    entrance(b, o, pal, owner, d * 0.48, w * 0.35);
  },

  // 6 複合式商業：玻璃店面裙樓、立體招牌、手扶梯玻璃管、退縮辦公塔與屋頂廣告框
  mall(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    const podium = Math.min(h, floor * (h > floor * 4 ? 3 : Math.max(1, Math.round(h / floor))));
    for (let f = 0; f * floor < podium - 0.01; f++) {
      const y = f * floor;
      const fh = Math.min(floor, podium - y);
      b.box('solid', f % 2 ? pal.panel[1] : pal.panel[0], w * 0.98, fh * 0.28, d * 0.96, 0, y + fh * 0.72, 0);
      b.box('glass', pal.glass, w * 0.95, fh * 0.72, d * 0.93, 0, y, 0);
      if (!o.far) for (let bay = -2; bay <= 2; bay++) b.box('solid', pal.metal[1], 0.03, fh * 0.72, 0.03, bay * w * 0.19, y, d * 0.465 + 0.01);
    }
    // 立體招牌：前面伸出的燈箱，用生活商圈色
    if (!o.far) {
      const sx = (r() < 0.5 ? -1 : 1) * w * 0.3;
      b.box('solid', pal.metal[0], 0.05, Math.min(1.2, podium * 0.8), 0.14, sx, podium * 0.15, d * 0.48 + 0.06);
      b.box('glow', ['#f2c46d', '#bc5367', '#64cbd3'][Math.floor(r() * 3)]!, 0.06, Math.min(1.0, podium * 0.65), 0.11, sx, podium * 0.22, d * 0.48 + 0.06);
      // 雨棚
      b.box('solid', '#bc5367', w * 0.6, 0.03, 0.14, -sx * 0.5, floor * 0.55, d * 0.48 + 0.05, { x: 0.18 });
      // 側面手扶梯玻璃管
      if (podium > floor * 1.5) {
        const len = Math.hypot(d * 0.7, podium * 0.6);
        b.box('glass', '#89b8c2', 0.16, 0.16, len, w * 0.49 + 0.03, podium * 0.3 + 0.1, 0, { x: Math.atan2(podium * 0.6, d * 0.7) });
      }
    }
    if (h > podium + 0.1) {
      const tw = w * 0.66;
      const td = d * 0.58;
      const tz = -d * 0.12;
      b.box('solid', pal.metal[1], w * 0.9, 0.08, d * 0.86, 0, podium, 0);
      // 階梯狀退縮：每段縮一點、側面立柱
      const steps = h - podium > floor * 6 ? 2 : 1;
      let y = podium + 0.08;
      for (let s = 0; s < steps; s++) {
        const k = 1 - s * 0.18;
        const top = s === steps - 1 ? h : podium + (h - podium) * 0.6;
        b.box('glass', pal.glass, tw * k, top - y, td * k, -s * w * 0.06, y, tz - s * d * 0.04);
        floorBands(b, pal.panel[0], rect(tw * k, td * k).map(([x, z]): P2 => [x - s * w * 0.06, z + tz - s * d * 0.04]), y, top, floor, 0.025, o.far ? 3 : 1);
        for (const e of [-1, 1]) b.box('solid', pal.panel[1], 0.08, top - y, 0.08, e * tw * k / 2 - s * w * 0.06, y, tz - s * d * 0.04 + td * k / 2);
        y = top;
      }
      // 屋頂廣告框
      b.box('solid', pal.metal[0], tw * 0.8, 0.05, 0.05, 0, h + 0.7, tz);
      for (const e of [-1, 1]) b.box('solid', pal.metal[0], 0.05, 0.7, 0.05, e * tw * 0.38, h, tz);
      if (!o.far) b.box('glow', '#e4d3b8', tw * 0.72, 0.5, 0.02, 0, h + 0.18, tz + 0.03);
    } else {
      roofKit(b, o, r, pal, owner, w, d, podium);
    }
    b.box('solid', owner, w * 0.98, 0.04, 0.02, 0, podium - 0.04, d * 0.48 + 0.01);
    // 裙樓頂緣一圈商圈暖黃
    lightRing(b, pal.accent, rect(w * 0.98, d * 0.96), podium + 0.01, 1.0);
    // 裙樓頂前緣一塊全息看板
    if (!o.far && h > podium + 0.5) b.box('holo', HOLO_SHOP, w * 0.5, 0.5, 0.012, w * 0.18, podium + 0.12, d * 0.4);
    entrance(b, o, pal, owner, d * 0.48, w * 0.36);
  },

  // 7 斜面切角：八角平面每段旋轉錯位，斜切屋頂，外牆斜格框架
  faceted(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    const segs = h > floor * 8 ? 3 : 2;
    let y = 0;
    let prev = chamfer(w * 0.9, d * 0.86, Math.min(w, d) * 0.28);
    for (let s = 0; s < segs; s++) {
      const top = s === segs - 1 ? h : Math.round((h * (s + 1)) / segs / floor) * floor;
      const twist = (s % 2 ? -1 : 1) * 0.12;
      const next = chamfer(w * (0.86 - s * 0.06), d * (0.82 - s * 0.06), Math.min(w, d) * (0.24 + s * 0.04)).map(([x, z]): P2 => [x * Math.cos(twist) - z * Math.sin(twist), x * Math.sin(twist) + z * Math.cos(twist)]);
      b.loft('glass', pal.glass, { pts: prev, y }, { pts: next, y: top });
      // 段落交界的厚金屬板（特殊樓層）
      b.prism('solid', pal.panel[0], shift(next, 0, 0, 1.05), top - 0.06, top + (s === segs - 1 ? 0 : 0.06));
      // 段落交界的金屬板下緣一圈青光
      if (!o.far || s === segs - 1) lightRing(b, pal.accent, next, top - 0.07, 1.055);
      prev = next;
      y = top;
    }
    // 斜屋頂：前低後高
    b.loft('solid', pal.metal[0], { pts: shift(prev, 0, 0, 1.05), y: h }, { pts: shift(prev, 0, 0, 0.95), y: prev.map(([x, z]) => h + 0.1 + Math.max(0, -z - x * 0.4) * 0.7) });
    // 斜格框架：正面交叉斜條
    const rows = Math.max(1, Math.floor(h / (floor * (o.far ? 4 : 2))));
    const step = h / rows;
    for (let i = 0; i < rows; i++) {
      for (const sg of [-1, 1]) {
        const len = Math.hypot(w * 0.5, step);
        b.box('solid', pal.panel[1], 0.03, len, 0.03, 0, i * step + step / 2 - len / 2, d * 0.42, { z: sg * Math.atan2(w * 0.5, step) });
      }
    }
    // 角柱燈帶：只在一個轉角，低亮度
    if (!o.far) {
      b.box('glow', pal.accent, 0.018, h * 0.7, 0.018, w * 0.42, h * 0.15, d * 0.27);
      // 轉角豎向全息鰭片
      b.box('holo', HOLO_TECH, 0.012, h * 0.5, 0.3, w * 0.44, h * 0.3, d * 0.14);
    }
    b.box('solid', owner, w * 0.3, 0.04, d * 0.2, 0, h + 0.05, d * 0.2);
    entrance(b, o, pal, owner, d * 0.42, w * 0.42);
  },

  // 8 復古工業研究所：低寬磚灰廠房、鋸齒屋頂、儲槽與管線、煙囪、研究圓頂與黃色警示燈
  works(b, o, r, pal, owner) {
    const { w, d, h, floor } = o;
    const body = Math.min(h, Math.max(floor, h * 0.75));
    b.box('solid', pal.panel[0], w * 0.94, body, d * 0.7, -w * 0.02, 0, -d * 0.1);
    for (let y = floor * 0.3; y < body - 0.2; y += floor * (o.far ? 2 : 1)) {
      b.box('glass', pal.glass, w * 0.8, floor * 0.4, 0.02, -w * 0.02, y, d * 0.25 + 0.005);
      b.box('solid', pal.metal[0], w * 0.94, 0.05, 0.03, -w * 0.02, y - 0.06, d * 0.25 + 0.01);
    }
    // 鋸齒屋頂
    const teeth = Math.max(2, Math.round(w / 0.5));
    for (let i = 0; i < teeth; i++) {
      const x0 = -w * 0.49 + (i * w * 0.94) / teeth;
      const tw = (w * 0.94) / teeth;
      const tooth: P2[] = [[0, -d * 0.45], [0, d * 0.25], [tw, d * 0.25], [tw, -d * 0.45]];
      b.loft('solid', pal.metal[0], { pts: shift(tooth, x0, 0), y: body }, { pts: shift(tooth, x0, 0), y: [body + 0.28, body + 0.28, body, body] });
      b.box('glass', '#a8c4c8', 0.02, 0.24, d * 0.66, x0 + 0.01, body + 0.01, -d * 0.1);
    }
    // 儲槽與管線（前院）
    const tanks = o.far ? 1 : 2;
    for (let i = 0; i < tanks; i++) {
      const tx = -w * 0.3 + i * w * 0.3;
      const tr = Math.min(w, d) * 0.1;
      b.cyl('solid', pal.panel[1], tr, tr, Math.min(body, 1.4), tx, 0, d * 0.36, 12);
      b.cyl('solid', pal.accent, tr * 1.02, tr * 1.02, 0.05, tx, Math.min(body, 1.4) * 0.6, d * 0.36, 12);
    }
    if (!o.far) {
      b.cyl('solid', pal.metal[1], 0.03, 0.03, w * 0.8, w * 0.45, 0.5, d * 0.27, 6, { z: Math.PI / 2 });
      b.cyl('solid', pal.metal[1], 0.03, 0.03, body, w * 0.4, 0, d * 0.27, 6);
      b.box('glow', '#d7a449', 0.05, 0.05, 0.05, w * 0.44, body - 0.1, d * 0.26);
      b.box('glow', '#d7a449', 0.05, 0.05, 0.05, -w * 0.47, body - 0.1, d * 0.26);
    }
    // 煙囪與研究圓頂
    b.cyl('solid', '#7c5f4f', 0.08, 0.12, Math.min(2.4, h * 0.6 + 0.6), w * 0.36, body, -d * 0.32, 10);
    b.cyl('solid', '#c4cbcd', 0.125, 0.125, 0.05, w * 0.36, body + Math.min(2.4, h * 0.6 + 0.6) * 0.8, -d * 0.32, 10);
    const domeR = Math.min(w, d) * 0.18;
    b.cyl('solid', pal.panel[1], domeR * 1.05, domeR * 1.05, 0.18, -w * 0.25, body, -d * 0.2, 14);
    b.dome('solid', '#dfe5e8', domeR, -w * 0.25, body + 0.18, -d * 0.2);
    if (!o.far) {
      b.box('glow', TEAL, domeR * 0.15, domeR * 0.9, 0.01, -w * 0.25, body + 0.2, -d * 0.2 + domeR * 0.95);
      // 研究圓頂外罩一層全息殼
      b.dome('holo', HOLO_PLANT, domeR * 1.3, -w * 0.25, body + 0.18, -d * 0.2);
    }
    b.box('solid', owner, w * 0.94, 0.04, 0.02, -w * 0.02, body - 0.05, d * 0.25 + 0.02);
    // 屋簷一條工業青綠
    lightLine(b, TEAL, w * 0.94, -w * 0.02, body + 0.01, d * 0.25 + 0.03);
    entrance(b, o, pal, owner, d * 0.25, w * 0.32);
  }
};

type Area = { minX: number; maxX: number; minZ: number; maxZ: number };
const CIVIC = { stone: '#c6c4b8', panel: '#dfe5e8', metal: '#61788c', dark: '#354653', glass: '#4d6b7f', warm: '#e8c58e', cyan: '#64cbd3', plant: '#849b91' };

/**
 * AI 城市政中心（S227）：公共大廳裙樓上一高一低兩座塔、中段空橋、裙樓屋頂花園，前面大台階與挑簷，
 * 廣場上資訊看板、花台樹、長椅、燈柱。不用黑柱紅邊、不放大型標誌。main／steps 是 cityHallBodies 的占地（本地、正面 +z），plazaEnd 是廣場前緣。
 */
export function civicHallGeometry(main: Area, steps: Area, plazaEnd: number): SeriesGeometry {
  const b = new Builder();
  const W = main.maxX - main.minX;
  const D = main.maxZ - main.minZ;
  const cz = (main.minZ + main.maxZ) / 2;
  const front = main.maxZ;
  const F = 0.8;
  // 公共大廳：石材基座、整片玻璃、細豎框、白色厚屋頂板，屋頂板前緣一條暖光
  const hallTop = 1.7;
  b.box('solid', CIVIC.stone, W, 0.25, D, 0, 0, cz);
  b.box('glass', CIVIC.glass, W - 0.5, hallTop - 0.37, D - 0.5, 0, 0.25, cz - 0.05);
  for (let x = -W / 2 + 0.6; x <= W / 2 - 0.5; x += 0.8) b.box('solid', CIVIC.panel, 0.05, hallTop - 0.37, 0.06, x, 0.25, front - 0.29);
  b.box('solid', CIVIC.panel, W + 0.1, 0.16, D + 0.15, 0, hallTop - 0.12, cz + 0.05);
  b.box('glow', CIVIC.warm, W - 0.3, 0.02, 0.02, 0, hallTop - 0.135, front + 0.13);
  // 西塔（高）：圓角平面往上收、往西偏，每層白色樓板，斜切塔冠
  const tallH = 10.4;
  const tx = main.minX + W * 0.24;
  const tz = cz - D * 0.05;
  const tallBase = shift(roundedRect(W * 0.3, D * 0.66, 0.5), tx, tz);
  const tallTop = shift(roundedRect(W * 0.25, D * 0.56, 0.42), tx - 0.25, tz - 0.1);
  b.loft('glass', CIVIC.glass, { pts: tallBase, y: hallTop + 0.04 }, { pts: tallTop, y: tallH });
  for (let y = hallTop + F; y < tallH - 0.3; y += F) {
    const k = (y - hallTop) / (tallH - hallTop);
    b.prism('solid', CIVIC.panel, tallBase.map(([x, z], i): P2 => [x + (tallTop[i]![0] - x) * k, z + (tallTop[i]![1] - z) * k]).map(([x, z]): P2 => [tx + (x - tx) * 1.04, tz + (z - tz) * 1.04]), y - 0.025, y + 0.02);
  }
  b.loft('solid', CIVIC.metal, { pts: tallTop, y: tallH }, { pts: shift(roundedRect(W * 0.2, D * 0.4, 0.3), tx - 0.3, tz - 0.25), y: tallTop.map(([, z]) => tallH + 0.3 + Math.max(0, tz - z) * 0.5) });
  lightRing(b, CIVIC.cyan, tallTop, tallH - 0.05, 1.05);
  // 東塔（低）：切角平面、兩段錯位，段落交界有外挑露台
  const lowH = 7.2;
  const ex = main.maxX - W * 0.22;
  const ez = cz + D * 0.04;
  const mid = hallTop + Math.round((lowH - hallTop) * 0.55 / F) * F;
  const lowA = shift(chamfer(W * 0.26, D * 0.6, 0.45), ex, ez);
  const lowB = shift(chamfer(W * 0.23, D * 0.52, 0.4), ex + 0.25, ez - 0.15);
  b.prism('glass', CIVIC.glass, lowA, hallTop + 0.04, mid);
  b.prism('glass', CIVIC.glass, lowB, mid + 0.12, lowH);
  b.prism('solid', CIVIC.panel, shift(chamfer(W * 0.28, D * 0.66, 0.5), ex, ez + 0.05), mid, mid + 0.12);
  b.prism('glass', '#86aeb3', shift(chamfer(W * 0.28, D * 0.66, 0.5), ex, ez + 0.05), mid + 0.12, mid + 0.22);
  for (const [pts, y0, y1] of [[lowA, hallTop, mid], [lowB, mid + 0.12, lowH]] as const) {
    for (let y = y0 + F; y < y1 - 0.3; y += F) b.prism('solid', CIVIC.panel, pts.map(([x, z]): P2 => [ex + (x - ex) * 1.04, ez + (z - ez) * 1.04]), y - 0.025, y + 0.02);
  }
  b.prism('solid', CIVIC.metal, lowB, lowH, lowH + 0.14);
  lightRing(b, CIVIC.warm, shift(chamfer(W * 0.28, D * 0.66, 0.5), ex, ez + 0.05), mid - 0.01, 1.0);
  lightRing(b, CIVIC.cyan, lowB, lowH + 0.12, 1.03);
  // 空橋：兩塔之間兩層高的玻璃走廊，底下一條青光
  const bridgeY = hallTop + 4 * F;
  const bx0 = tx + W * 0.12;
  const bx1 = ex - W * 0.08;
  const bz = cz - D * 0.08;
  b.box('solid', CIVIC.panel, bx1 - bx0, 0.1, 1.3, (bx0 + bx1) / 2, bridgeY - 0.1, bz);
  b.box('glass', '#6fa7b8', bx1 - bx0, F * 1.4, 1.2, (bx0 + bx1) / 2, bridgeY, bz);
  b.box('solid', CIVIC.panel, bx1 - bx0, 0.1, 1.3, (bx0 + bx1) / 2, bridgeY + F * 1.4, bz);
  b.box('glow', CIVIC.cyan, bx1 - bx0 - 0.2, 0.02, 0.02, (bx0 + bx1) / 2, bridgeY - 0.12, bz + 0.64);
  // 裙樓屋頂花園：兩塔之間的草坪、步道與樹
  const gx0 = tx + W * 0.16;
  const gx1 = ex - W * 0.14;
  b.box('solid', '#526d62', gx1 - gx0, 0.06, D * 0.7, (gx0 + gx1) / 2, hallTop + 0.04, cz + 0.1);
  b.box('solid', CIVIC.stone, 0.35, 0.065, D * 0.7, (gx0 + gx1) / 2, hallTop + 0.04, cz + 0.1);
  for (let i = 0; i < 6; i++) {
    const x = gx0 + ((i + 0.5) * (gx1 - gx0)) / 6;
    const z = cz + (i % 2 ? -0.8 : 0.9);
    b.cyl('solid', '#5c4a42', 0.03, 0.04, 0.3, x, hallTop + 0.1, z, 6);
    b.blob(GREEN[i % 3]!, 0.32, x, hallTop + 0.3, z);
  }
  b.box('glass', '#86aeb3', W - 0.3, 0.14, 0.015, 0, hallTop + 0.04, front + 0.1);
  // 大台階（跟原本互動點同一個占地）與挑簷
  const sw = steps.maxX - steps.minX;
  const sd = steps.maxZ - steps.minZ;
  for (let i = 0; i < 4; i++) {
    const depth = (sd * (4 - i)) / 4;
    b.box('solid', CIVIC.stone, (sw * (12 - i)) / 12, 0.11, depth, 0, i * 0.11, steps.maxZ - depth / 2);
  }
  const canopyD = sd * 0.75;
  const canopyZ = steps.minZ + canopyD / 2 - 0.05;
  b.box('solid', CIVIC.panel, sw * 0.95, 0.09, canopyD, 0, 1.5, canopyZ);
  b.box('solid', CIVIC.metal, sw * 0.95, 0.04, canopyD - 0.1, 0, 1.46, canopyZ);
  b.box('glow', CIVIC.warm, sw * 0.85, 0.015, 0.03, 0, 1.45, steps.minZ + canopyD - 0.12);
  for (const s of [-1, 1]) b.cyl('solid', CIVIC.metal, 0.05, 0.05, 1.12, s * sw * 0.4, 0.34, steps.minZ + canopyD - 0.2, 10);
  // 挑簷上方的全息城市投影：投影盤、一圈環、幾棟小塔剪影
  b.cyl('glow', CIVIC.cyan, 0.5, 0.55, 0.03, 0, 1.59, canopyZ, 24);
  b.cyl('holo', CIVIC.cyan, 1.0, 0.55, 0.9, 0, 1.62, canopyZ, 24);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const hh = 0.25 + ((i * 37) % 5) * 0.08;
    b.box('holo', CIVIC.cyan, 0.12, hh, 0.12, Math.cos(a) * 0.32, 1.66, canopyZ + Math.sin(a) * 0.32);
  }
  // 廣場：資訊看板、花台與樹、長椅、燈柱（擺在台階兩側與步道外，不擋大門口）
  const plaza = Math.max(steps.maxZ + 1, plazaEnd);
  for (const s of [-1, 1]) {
    const px = s * (sw / 2 + 0.9);
    b.box('solid', CIVIC.dark, 0.5, 1.15, 0.12, px, 0, steps.maxZ - 0.6);
    b.box('holo', CIVIC.cyan, 0.46, 0.7, 0.012, px, 0.4, steps.maxZ - 0.53);
    b.box('glow', CIVIC.cyan, 0.4, 0.012, 0.03, px, 1.15, steps.maxZ - 0.6);
    b.box('glow', CIVIC.warm, 0.4, 0.06, 0.012, px, 0.32, steps.maxZ - 0.535);
    for (const [x, z] of [[s * (W / 2 - 0.9), front + 1.2], [s * (W / 2 - 0.9), Math.min(plaza - 1, front + 3.6)]] as const) {
      b.prism('solid', '#3f6a4f', shift(roundedRect(1.25, 0.75, 0.25), x, z), 0.32, 0.36);
      b.prism('solid', CIVIC.plant, shift(roundedRect(1.4, 0.9, 0.3), x, z), 0, 0.32);
      b.cyl('solid', '#5c4a42', 0.035, 0.05, 0.45, x, 0.36, z, 6);
      b.blob(GREEN[(x > 0 ? 1 : 0) + (z > front + 2 ? 1 : 0)]!, 0.42, x, 0.6, z);
      b.box('glow', CIVIC.warm, 1.3, 0.012, 0.012, x, 0.3, z + 0.455);
      b.box('solid', CIVIC.panel, 1.0, 0.05, 0.3, x, 0.22, z + 0.75);
      b.box('solid', CIVIC.metal, 0.9, 0.2, 0.2, x, 0, z + 0.75);
    }
    for (let z = steps.maxZ + 0.8; z < plaza - 0.3; z += 2.2) {
      const lx = s * (sw / 2 + 0.25);
      b.cyl('solid', CIVIC.dark, 0.025, 0.035, 1.1, lx, 0, z, 8);
      b.box('solid', CIVIC.dark, 0.16, 0.04, 0.1, lx, 1.1, z);
      b.box('glow', CIVIC.warm, 0.13, 0.015, 0.07, lx, 1.085, z);
    }
  }
  return b.done();
}

// 玻璃窗格：照世界座標每層一列、0.42 一格，同一層三格一組亮燈（辦公室整片亮，不是滿天亂點），暖白為主、少數青色。
// 亮暗靠頂點色的玻璃底色與窗框，霧照常
const GLASS_VERT = /* glsl */ `
#include <project_vertex>
{
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
  #endif
  vFbW = (modelMatrix * wp).xyz;
  vec3 wn = objectNormal;
  #ifdef USE_INSTANCING
  wn = mat3(instanceMatrix) * wn;
  #endif
  vFbN = mat3(modelMatrix) * wn;
}`;
const GLASS_COLOR = /* glsl */ `
#include <color_fragment>
vec3 fbN = normalize(vFbN);
float fbSide = 1.0 - step(0.6, abs(fbN.y));
float fbU = abs(fbN.x) > abs(fbN.z) ? vFbW.z : vFbW.x;
vec2 fbG = vec2(fbU / FB_COL, vFbW.y / FB_FLOOR);
vec2 fbCell = floor(fbG);
vec2 fbQ = fract(fbG);
float fbPane = step(0.08, fbQ.x) * step(fbQ.x, 0.92) * step(0.2, fbQ.y) * step(fbQ.y, 0.9);
fbPane = mix(1.0, fbPane, fbSide);
diffuseColor.rgb *= mix(1.45, 0.92, fbPane);`;
const GLASS_EMIT = /* glsl */ `
#include <emissivemap_fragment>
{
  vec2 fbFace = floor(fbN.xz + 0.5);
  float fbH = fract(sin(dot(vec2(floor(fbCell.x / 3.0), fbCell.y) + fbFace * 17.0, vec2(127.1, 311.7))) * 43758.5453);
  float fbLit = step(fbH, FB_LIT) * fbPane * fbSide;
  float fbTone = fract(fbH * 29.0);
  vec3 fbLamp = fbTone < 0.14 ? vec3(0.39, 0.8, 0.83) : mix(vec3(0.98, 0.86, 0.62), vec3(0.93, 0.94, 0.88), step(0.6, fbTone));
  float fbDim = 0.55 + 0.45 * fract(sin(dot(fbCell, vec2(12.9898, 78.233))) * 43758.5453);
  totalEmissiveRadiance += fbLamp * fbLit * fbDim * FB_GAIN * FB_ON;
}`;

/**
 * 窗格著色器的掛勾：floor 是窗格一列多高，lit 是亮燈比例，gain 是窗光強度；
 * dim 為 true 時接在 CityScene 的 dimInShader 後面（篩選變淡的那棟窗光也熄掉）
 */
export function glassHook(floor: number, lit: number, gain: number, dim = false, col = 0.42) {
  const defs = `#define FB_FLOOR ${floor.toFixed(3)}\n#define FB_COL ${col.toFixed(3)}\n#define FB_LIT ${lit.toFixed(3)}\n#define FB_GAIN ${gain.toFixed(3)}\n#define FB_ON ${dim ? '(1.0 - vDim)' : '1.0'}\n`;
  const hook = (sh: { vertexShader: string; fragmentShader: string }) => {
    sh.vertexShader = 'varying vec3 vFbW;\nvarying vec3 vFbN;\n' + sh.vertexShader.replace('#include <project_vertex>', GLASS_VERT);
    sh.fragmentShader = defs + 'varying vec3 vFbW;\nvarying vec3 vFbN;\n' + sh.fragmentShader.replace('#include <color_fragment>', GLASS_COLOR).replace('#include <emissivemap_fragment>', GLASS_EMIT);
  };
  return { hook, key: `future-glass-${defs}` };
}

/**
 * 工單建築的掛勾（CityScene 用）：頂點色之後乘實例的負責人色（ownerMask 的零件），再往 dimColor 淡掉（篩選）；
 * 一般模型的 dimInShader 在 map_fragment 淡掉，頂點色後乘會變成暗色，系列模組要放在 color_fragment 後面
 */
export function ownerDimHook(dimColor: THREE.Color, dimMix: number) {
  const hook = (sh: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => {
    sh.uniforms.dimColor = { value: dimColor };
    sh.vertexShader = 'attribute float instanceDim;\nattribute vec3 instanceOwner;\nattribute float ownerMask;\nvarying float vDim;\nvarying vec3 vOwner;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvDim = instanceDim; vOwner = mix(vec3(1.0), instanceOwner, ownerMask);');
    sh.fragmentShader = 'uniform vec3 dimColor;\nvarying float vDim;\nvarying vec3 vOwner;\n' +
      sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n\tdiffuseColor.rgb *= vOwner;\n\tdiffuseColor.rgb = mix(diffuseColor.rgb, dimColor, vDim * ${dimMix.toFixed(2)});`);
  };
  return { hook, key: `future-owner-dim-${dimMix.toFixed(2)}` };
}

export interface SeriesMaterials {
  solid: THREE.MeshLambertMaterial;
  glass: THREE.MeshLambertMaterial;
  glow: THREE.MeshBasicMaterial;
  holo: THREE.MeshBasicMaterial;
  dispose(): void;
}

/** 四種材質（遠景、展示用；工單建築在 CityScene 另外接篩選變淡） */
export function seriesMaterials(floor: number, lit = 0.42, gain = 0.62, col = 0.42): SeriesMaterials {
  const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
  const glass = new THREE.MeshLambertMaterial({ vertexColors: true });
  const { hook, key } = glassHook(floor, lit, gain * lookScale('buildingGlow'), false, col);
  glass.onBeforeCompile = hook;
  glass.customProgramCacheKey = () => key;
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  glow.color.setScalar(lookScale('buildingGlow'));
  neonStripHook(glow);
  const holo = holoMaterial();
  return { solid, glass, glow, holo, dispose: () => [solid, glass, glow, holo].forEach((m) => m.dispose()) };
}

export function disposeSeries(g: SeriesGeometry) {
  for (const k of FINISHES) g[k]?.dispose();
}

/** 多棟（世界座標）合成一組：遠景天際線、展示列用 */
export function mergeSeries(list: { geo: SeriesGeometry; x: number; z: number; ry: number }[]): SeriesGeometry {
  const out = {} as SeriesGeometry;
  const m = new THREE.Matrix4();
  for (const k of FINISHES) {
    const geos = list.flatMap(({ geo, x, z, ry }) => (geo[k] ? [geo[k]!.applyMatrix4(m.makeRotationY(ry).setPosition(x, 0, z))] : []));
    out[k] = geos.length ? mergeGeometries(geos) : null;
    geos.forEach((g) => g.dispose());
  }
  return out;
}
