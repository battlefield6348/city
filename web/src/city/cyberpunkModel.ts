// 賽博龐克城市的樣子（S225 第 6、7 項）：照 cyberpunk.ts 算好的位置畫霓虹燈條、直立招牌、全息看板、
// Quaternius Cyberpunk Game Kit（CC0，public/models/cyberpunk-kit/）的招牌冷氣天線，與沿街飛的飛行車。
// 主題 neon 開著才建；CityScene 在 buildCity 重建、loop 每格 update、clearCity／dispose 釋放。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { BLADE_TEXTS, KIT_ROOF, cyberDecor, flyerPose, skyLanes, type KitName } from './cyberpunk';
import type { ModelPart } from './kitModel';
import type { CityLayout } from './layout';

export const CYBER_KIT_URL = '/models/cyberpunk-kit/cyberpunk-kit.glb';
const NEON = ['#ff2bd6', '#22e6ff', '#9b5cff']; // 洋紅、青、紫（cyberpunk.ts 的 NEON_COLORS）
const FLYERS_PER_LANE = 3;

type KitPart = ModelPart & { name?: string; node?: string; glow?: THREE.Texture };
/** 套件照節點名稱分組，幾何搬到原點：牆上的東西中心在原點、背面貼 z = 0（正面 +z，招牌、冷氣、轉角招牌、電視都截圖確認過），屋頂的底在 y = 0 */
export type CyberKit = Map<KitName, KitPart[]>;

export function cyberKit(meshes: KitPart[]): CyberKit {
  const kit: CyberKit = new Map();
  for (const m of meshes) {
    m.map ??= m.glow ?? null; // 招牌的字只在發光貼圖裡（Quaternius 的 Texture_Signs）
    const k = (m.node ?? m.name) as KitName;
    kit.set(k, [...(kit.get(k) ?? []), m]);
  }
  const roof = new Set<string>(KIT_ROOF);
  for (const [k, parts] of kit) {
    const box = new THREE.Box3();
    for (const p of parts) {
      p.geo.computeBoundingBox();
      box.union(p.geo.boundingBox!);
    }
    const c = box.getCenter(new THREE.Vector3());
    const dy = roof.has(k) ? -box.min.y : -c.y;
    for (const p of parts) p.geo.translate(-c.x, dy, -box.min.z);
  }
  return kit;
}

export function disposeCyberKit(kit: CyberKit) {
  for (const parts of kit.values()) for (const p of parts) p.geo.dispose();
  for (const t of new Set([...kit.values()].flat().map((p) => p.map))) t?.dispose();
}

export interface CyberCity {
  root: THREE.Group;
  update(t: number): void;
  dispose(): void;
}

/** 直立招牌的字：一張圖集，每格一個字串直排，三種顏色各一列 */
function bladeAtlas() {
  const cw = 64;
  const ch = 256;
  const cv = document.createElement('canvas');
  cv.width = cw * BLADE_TEXTS.length;
  cv.height = ch * NEON.length;
  const g = cv.getContext('2d');
  if (g) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    NEON.forEach((col, row) => {
      BLADE_TEXTS.forEach((text, i) => {
        const x = i * cw;
        const y = row * ch;
        g.fillStyle = '#0b0614';
        g.fillRect(x, y, cw, ch);
        g.strokeStyle = col;
        g.lineWidth = 4;
        g.strokeRect(x + 4, y + 4, cw - 8, ch - 8);
        const chars = [...text.replace('OK', 'Ｋ')];
        const size = Math.min(44, (ch - 30) / chars.length);
        g.font = `bold ${size}px "Microsoft JhengHei", "Noto Sans TC", sans-serif`;
        g.shadowColor = col;
        g.shadowBlur = 10;
        g.fillStyle = '#ffffff';
        chars.forEach((c, k) => g.fillText(c, x + cw / 2, y + ch / 2 + (k - (chars.length - 1) / 2) * size * 1.05));
        g.shadowBlur = 0;
      });
    });
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const HOLO_VERT = /* glsl */ `
attribute float seed;
varying vec2 vUv;
varying float vSeed;
void main() {
  vUv = uv;
  vSeed = seed;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
// 全息看板：一格格往上捲的方塊字、掃描線、偶爾閃一下；看板顏色照 seed 在青與洋紅之間
const HOLO_FRAG = /* glsl */ `
uniform float time;
varying vec2 vUv;
varying float vSeed;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec3 col = mix(vec3(0.13, 0.9, 1.0), vec3(1.0, 0.17, 0.84), step(0.5, fract(vSeed * 0.37)));
  vec2 g = vec2(vUv.x * 6.0, vUv.y * 4.0 - time * 0.6 - vSeed);
  vec2 cell = floor(g);
  vec2 f = fract(g);
  float glyph = step(0.45, hash(cell + floor(time * 0.5 + vSeed))) * step(0.15, f.x) * step(f.x, 0.85) * step(0.15, f.y) * step(f.y, 0.85);
  glyph *= step(0.3, hash(floor(f * 3.0) + cell * 7.0));
  float scan = 0.6 + 0.4 * sin(vUv.y * 160.0 - time * 8.0);
  float edge = step(vUv.x, 0.03) + step(0.97, vUv.x) + step(vUv.y, 0.04) + step(0.96, vUv.y);
  float flicker = 0.75 + 0.25 * step(0.08, fract(sin(floor(time * 12.0) + vSeed) * 91.7));
  float a = clamp((0.18 + glyph * 0.6 + edge * 0.7) * scan * flicker, 0.0, 1.0);
  gl_FragColor = vec4(col * (0.6 + glyph), a);
}`;

/** y 從街區面（plate）算 */
export function makeCyberCity(layout: CityLayout, kit: CyberKit | null, plate: number): CyberCity {
  const root = new THREE.Group();
  root.name = 'cyberpunk';
  const decor = cyberDecor(layout);
  const owned: { dispose(): void }[] = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const scl = new THREE.Vector3();
  const add = <T extends THREE.Object3D>(o: T) => (root.add(o), o);
  // 貼牆的平面（招牌、看板）各自擺好位置後合併成一塊
  const planes = <T extends { x: number; y: number; z: number; ry: number; w: number; h: number }>(list: T[], each: (g: THREE.PlaneGeometry, it: T) => void) => {
    const geos = list.map((it) => {
      const g = new THREE.PlaneGeometry(it.w, it.h);
      each(g, it);
      return g.applyMatrix4(m4.compose(pos.set(it.x, it.y + plate, it.z), q.setFromAxisAngle(up, it.ry), scl.set(1, 1, 1)));
    });
    const geo = mergeGeometries(geos)!;
    geos.forEach((g) => g.dispose());
    owned.push(geo);
    return geo;
  };

  // 霓虹燈條：每種顏色一組
  const unit = new THREE.BoxGeometry(1, 1, 1);
  owned.push(unit);
  NEON.forEach((col, ci) => {
    const list = decor.neons.filter((n) => n.color === ci);
    if (!list.length) return;
    const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
    owned.push(mat);
    const im = add(new THREE.InstancedMesh(unit, mat, list.length));
    list.forEach((n, i) => im.setMatrixAt(i, m4.compose(pos.set(n.x, n.y + plate, n.z), q.identity(), scl.set(n.w, n.h, n.d))));
  });

  // 直立招牌：合併成一塊，UV 對到圖集那一格
  if (decor.blades.length) {
    const atlas = bladeAtlas();
    const mat = new THREE.MeshBasicMaterial({ map: atlas, side: THREE.DoubleSide, toneMapped: false });
    owned.push(atlas, mat);
    const geo = planes(decor.blades, (g, b) => {
      const uv = g.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (b.text + uv.getX(i)) / BLADE_TEXTS.length, (NEON.length - 1 - b.color + uv.getY(i)) / NEON.length);
    });
    add(new THREE.Mesh(geo, mat));
  }

  // 全息看板
  const holoMat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    vertexShader: HOLO_VERT,
    fragmentShader: HOLO_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending
  });
  owned.push(holoMat);
  if (decor.holos.length) {
    const geo = planes(decor.holos, (g, h) => g.setAttribute('seed', new THREE.Float32BufferAttribute(new Array(g.getAttribute('position').count).fill(h.seed), 1)));
    add(new THREE.Mesh(geo, holoMat)).renderOrder = 2;
  }

  // 套件模型：每種、每塊材質一組 InstancedMesh（幾何、貼圖是套件共用的，不在這裡釋放）
  if (kit) {
    const byKind = new Map<KitName, typeof decor.props>();
    for (const p of decor.props) byKind.set(p.kind, [...(byKind.get(p.kind) ?? []), p]);
    for (const [kind, list] of byKind) {
      for (const part of kit.get(kind) ?? []) {
        const mat = part.map ? new THREE.MeshBasicMaterial({ map: part.map, toneMapped: false }) : new THREE.MeshLambertMaterial({ color: part.color });
        owned.push(mat);
        const im = add(new THREE.InstancedMesh(part.geo, mat, list.length));
        list.forEach((p, i) => im.setMatrixAt(i, m4.compose(pos.set(p.x, p.y + plate, p.z), q.setFromAxisAngle(up, p.ry), scl.setScalar(p.s))));
      }
    }
  }

  // 飛行車：深色車身、青色座艙、洋紅底盤光、紅色尾燈，沿航道來回
  const lanes = skyLanes(layout.roads);
  const flyers = lanes.flatMap((lane, li) => Array.from({ length: FLYERS_PER_LANE }, (_, k) => ({ lane, dir: (k % 2 ? -1 : 1) as 1 | -1, phase: (k + li * 0.37) / FLYERS_PER_LANE })));
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material; at: THREE.Matrix4 }[] = [
    { geo: new THREE.BoxGeometry(0.42, 0.12, 0.9), mat: new THREE.MeshLambertMaterial({ color: '#1b1830' }), at: new THREE.Matrix4() },
    { geo: new THREE.BoxGeometry(0.3, 0.1, 0.38), mat: new THREE.MeshBasicMaterial({ color: '#22e6ff', toneMapped: false }), at: new THREE.Matrix4().makeTranslation(0, 0.1, 0.02) },
    { geo: new THREE.BoxGeometry(0.46, 0.02, 0.8), mat: new THREE.MeshBasicMaterial({ color: '#ff2bd6', toneMapped: false }), at: new THREE.Matrix4().makeTranslation(0, -0.07, 0) },
    { geo: new THREE.BoxGeometry(0.38, 0.04, 0.02), mat: new THREE.MeshBasicMaterial({ color: '#ff3040', toneMapped: false }), at: new THREE.Matrix4().makeTranslation(0, 0.01, -0.46) }
  ];
  const cars = parts.map((p) => {
    owned.push(p.geo, p.mat);
    const im = add(new THREE.InstancedMesh(p.geo, p.mat, Math.max(1, flyers.length)));
    im.count = flyers.length;
    im.frustumCulled = false; // 會動，包圍球只在第一次算
    return im;
  });

  const tmp = new THREE.Matrix4();
  const update = (t: number) => {
    holoMat.uniforms.time!.value = t % 1000; // 著色器裡乘 160 倍，時間太大 float 精度不夠、掃描線會跳
    flyers.forEach((f, i) => {
      const p = flyerPose(f.lane, f.dir, f.phase, t);
      m4.compose(pos.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.heading), scl.set(1, 1, 1));
      cars.forEach((im, k) => im.setMatrixAt(i, tmp.multiplyMatrices(m4, parts[k]!.at)));
    });
    for (const im of cars) im.instanceMatrix.needsUpdate = true;
  };
  update(0);

  return {
    root,
    update,
    dispose() {
      root.traverse((o) => o instanceof THREE.InstancedMesh && o.dispose());
      root.removeFromParent();
      for (const o of owned) o.dispose();
    }
  };
}
