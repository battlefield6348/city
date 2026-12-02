// 賽博龐克城市的樣子（S225 第 6、7 項）：照 cyberpunk.ts 算好的位置畫霓虹燈條、直立招牌、全息看板、
// Quaternius Cyberpunk Game Kit（CC0，public/models/cyberpunk-kit/）的招牌冷氣天線，與沿街飛的飛行車。
// 主題 neon 開著才建；CityScene 在 buildCity 重建、loop 每格 update、clearCity／dispose 釋放。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { BLADE_TEXTS, KIT_GROUND, KIT_ROOF, cyberDecor, flyerPose, skyLanes, type KitName, type Tower } from './cyberpunk';
import type { ModelPart } from './kitModel';
import { cityHallBodies } from './cityHall';
import { decorSpots } from './decor';
import { lampPosts, type CityLayout } from './layout';

export const CYBER_KIT_URL = '/models/cyberpunk-kit/cyberpunk-kit.glb';
// 2077 的招牌黃、青、警示紅（2026-12-02 使用者：照電馭叛客 2077 的美術；cyberpunk.ts 的 NEON_COLORS）
const NEON = ['#fcee0a', '#00f0ff', '#ff003c'];
const FLYERS_PER_LANE = 3;
// 路燈（Light_Street_1 高 2.86、燈臂伸 0.58）縮到燈臂伸 0.5，跟 CityScene 的路燈光暈同一點
const LAMP_SCALE = 0.5 / 0.58;
const LAMP_LIGHT = 'Light'; // 套件路燈的燈罩材質（白色、沒貼圖），畫成青色發光

type KitPart = ModelPart & { name?: string; node?: string; mat?: string; glow?: THREE.Texture };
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
  const ground = new Set<string>(KIT_GROUND);
  for (const [k, parts] of kit) {
    if (ground.has(k)) continue;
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
  /** 遠景巨型大樓（郊區算好之後才知道放哪，所以另外加；跟著 dispose 一起釋放） */
  addSkyline(towers: Tower[]): void;
  dispose(): void;
}

// 巨塔外牆：深色水泥，一格格窗照世界座標雜湊亮黃或青，每隔幾層一圈霓虹帶；畫在 Lambert 上，霧、光照照常
const TOWER_VERT = /* glsl */ `
#include <project_vertex>
vec4 twp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
twp = instanceMatrix * twp;
#endif
vTowerW = (modelMatrix * twp).xyz;
vTowerN = objectNormal;`;
const TOWER_FRAG = /* glsl */ `
#include <emissivemap_fragment>
{
  float side = step(abs(vTowerN.y), 0.5);
  vec2 f = abs(vTowerN.x) > 0.5 ? vec2(vTowerW.z, vTowerW.y) : vec2(vTowerW.x, vTowerW.y);
  vec2 g = f / vec2(1.2, 0.8);
  vec2 cell = floor(g);
  vec2 q = fract(g);
  float win = step(0.18, q.x) * step(q.x, 0.82) * step(0.22, q.y) * step(q.y, 0.78);
  // 法線內插有微小誤差，乘進雜湊會變逐像素的顆粒：先取整
  float h = fract(sin(dot(cell + floor(vTowerN.xz + 0.5) * 17.0, vec2(127.1, 311.7))) * 43758.5453);
  float lit = step(h, 0.2) * win;
  vec3 lamp = mix(vec3(1.0, 0.86, 0.35), vec3(0.2, 0.85, 1.0), step(0.7, fract(h * 13.0)));
  float band = step(fract(vTowerW.y / 9.0), 0.04) * step(0.5, fract(floor(vTowerW.y / 9.0) * 0.618 + floor(vTowerW.x * 0.07 + vTowerW.z * 0.05) * 0.37));
  vec3 bandCol = mix(vec3(0.99, 0.93, 0.04), vec3(1.0, 0.0, 0.24), step(0.5, fract(floor(vTowerW.y / 9.0) * 0.43)));
  totalEmissiveRadiance += side * (lamp * lit * 0.9 + bandCol * band * 1.4);
}`;

/** 巨塔外牆材質（遠景巨塔、企業總部共用）：窗格照世界座標，跟幾何怎麼縮放無關 */
function towerMaterial() {
  const mat = new THREE.MeshLambertMaterial({ color: '#16181f' });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vTowerW;\nvarying vec3 vTowerN;\n' + sh.vertexShader.replace('#include <project_vertex>', TOWER_VERT);
    sh.fragmentShader = 'varying vec3 vTowerW;\nvarying vec3 vTowerN;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', TOWER_FRAG);
  };
  mat.customProgramCacheKey = () => 'cyber-tower';
  return mat;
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
#include <fog_pars_vertex>
attribute float seed;
varying vec2 vUv;
varying float vSeed;
void main() {
  vUv = uv;
  vSeed = seed;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
// 全息看板：一格格往上捲的方塊字、掃描線、偶爾閃一下；看板顏色照 seed 在青、黃、紅之間
const HOLO_FRAG = /* glsl */ `
#include <fog_pars_fragment>
uniform float time;
varying vec2 vUv;
varying float vSeed;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float pick = fract(vSeed * 0.37);
  vec3 col = pick < 0.45 ? vec3(0.0, 0.94, 1.0) : pick < 0.75 ? vec3(0.99, 0.93, 0.04) : vec3(1.0, 0.0, 0.24);
  vec2 g = vec2(vUv.x * 6.0, vUv.y * 4.0 - time * 0.6 - vSeed);
  vec2 cell = floor(g);
  vec2 f = fract(g);
  float glyph = step(0.45, hash(cell + floor(time * 0.5 + vSeed))) * step(0.15, f.x) * step(f.x, 0.85) * step(0.15, f.y) * step(f.y, 0.85);
  glyph *= step(0.3, hash(floor(f * 3.0) + cell * 7.0));
  float scan = 0.6 + 0.4 * sin(vUv.y * 160.0 - time * 8.0);
  float edge = step(vUv.x, 0.03) + step(0.97, vUv.x) + step(vUv.y, 0.04) + step(0.96, vUv.y);
  float flicker = 0.75 + 0.25 * step(0.08, fract(sin(floor(time * 12.0) + vSeed) * 91.7));
  float a = clamp((0.18 + glyph * 0.6 + edge * 0.7) * scan * flicker, 0.0, 1.0);
  // 疊加混色：霧裡照霧的濃淡變透明（不往霧色混，不然遠處的看板浮在天上，2026-12-02 截圖）
  #ifdef USE_FOG
  #ifdef FOG_EXP2
  a *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  #else
  a *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
  #endif
  #endif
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
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { time: { value: 0 } }]),
    fog: true,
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

  // 路燈：套件的霓虹路燈換掉 Kenney 的（CityScene 在 neon 時不畫自己的燈桿燈泡）
  if (kit?.has('Light_Street_1')) {
    const lamps = lampPosts(layout);
    for (const part of kit.get('Light_Street_1')!) {
      const mat = part.mat === LAMP_LIGHT ? new THREE.MeshBasicMaterial({ color: NEON[1], toneMapped: false }) : new THREE.MeshLambertMaterial({ color: part.color.clone().multiplyScalar(0.45), map: part.map });
      owned.push(mat);
      const im = add(new THREE.InstancedMesh(part.geo, mat, lamps.length));
      lamps.forEach((l, i) => im.setMatrixAt(i, m4.compose(pos.set(l.x, 0, l.z), q.setFromAxisAngle(up, Math.atan2(l.dx, l.dz)), scl.setScalar(LAMP_SCALE))));
    }
  }

  // 全息樹：街樹與花台的位置換成深色燈桿頂著半透明會發光的樹冠、花台是深色盒子上一圈霓虹（CityScene 在 neon 時不畫樹）
  const spots = decorSpots(layout);
  const trees = spots.filter((s) => s.kind !== 'planter');
  const planters = spots.filter((s) => s.kind === 'planter');
  if (trees.length) {
    const stem = new THREE.CylinderGeometry(0.035, 0.05, 1, 6).translate(0, 0.5, 0);
    const crown = new THREE.IcosahedronGeometry(0.4, 0);
    const edges = new THREE.EdgesGeometry(crown);
    const stemMat = new THREE.MeshLambertMaterial({ color: '#22242c' });
    const crownMat = new THREE.MeshBasicMaterial({ color: NEON[1], transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const edgeMat = new THREE.LineBasicMaterial({ color: NEON[1], toneMapped: false });
    owned.push(stem, crown, edges, stemMat, crownMat, edgeMat);
    const stems = add(new THREE.InstancedMesh(stem, stemMat, trees.length));
    const crowns = add(new THREE.InstancedMesh(crown, crownMat, trees.length));
    crowns.renderOrder = 2;
    const lines: THREE.BufferGeometry[] = [];
    trees.forEach((t, i) => {
      const big = t.kind === 'tree-large';
      const h = big ? 1.3 : 0.75;
      const r = big ? 1.3 : 0.8;
      stems.setMatrixAt(i, m4.compose(pos.set(t.x, plate, t.z), q.identity(), scl.set(1, h, 1)));
      const at = m4.compose(pos.set(t.x, plate + h + 0.25 * r, t.z), q.setFromAxisAngle(up, t.rotY), scl.setScalar(r));
      crowns.setMatrixAt(i, at);
      lines.push(edges.clone().applyMatrix4(at));
    });
    const outline = mergeGeometries(lines)!;
    lines.forEach((g) => g.dispose());
    owned.push(outline);
    add(new THREE.LineSegments(outline, edgeMat));
  }
  if (planters.length) {
    const body = new THREE.BoxGeometry(0.6, 0.18, 0.45).translate(0, 0.09, 0);
    const rim = new THREE.BoxGeometry(0.62, 0.02, 0.47).translate(0, 0.19, 0);
    const bodyMat = new THREE.MeshLambertMaterial({ color: '#1c1e26' });
    const rimMat = new THREE.MeshBasicMaterial({ color: NEON[0], toneMapped: false });
    owned.push(body, rim, bodyMat, rimMat);
    for (const [geo, mat] of [[body, bodyMat], [rim, rimMat]] as const) {
      const im = add(new THREE.InstancedMesh(geo, mat, planters.length));
      planters.forEach((p, i) => im.setMatrixAt(i, m4.compose(pos.set(p.x, plate, p.z), q.setFromAxisAngle(up, p.rotY), scl.set(1, 1, 1))));
    }
  }

  // 飛行車：深色車身、青色座艙、黃色底盤光、紅色尾燈，沿航道來回
  const lanes = skyLanes(layout.roads);
  const flyers = lanes.flatMap((lane, li) => Array.from({ length: FLYERS_PER_LANE }, (_, k) => ({ lane, dir: (k % 2 ? -1 : 1) as 1 | -1, phase: (k + li * 0.37) / FLYERS_PER_LANE })));
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material; at: THREE.Matrix4 }[] = [
    { geo: new THREE.BoxGeometry(0.42, 0.12, 0.9), mat: new THREE.MeshLambertMaterial({ color: '#1b1830' }), at: new THREE.Matrix4() },
    { geo: new THREE.BoxGeometry(0.3, 0.1, 0.38), mat: new THREE.MeshBasicMaterial({ color: '#00f0ff', toneMapped: false }), at: new THREE.Matrix4().makeTranslation(0, 0.1, 0.02) },
    { geo: new THREE.BoxGeometry(0.46, 0.02, 0.8), mat: new THREE.MeshBasicMaterial({ color: '#fcee0a', toneMapped: false }), at: new THREE.Matrix4().makeTranslation(0, -0.07, 0) },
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

  const addSkyline = (towers: Tower[]) => {
    if (!towers.length) return;
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const mat = towerMaterial();
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff003c', toneMapped: false });
    owned.push(box, mat, beaconMat);
    const im = add(new THREE.InstancedMesh(box, mat, towers.length));
    const beacons = add(new THREE.InstancedMesh(box, beaconMat, towers.length));
    towers.forEach((t, i) => {
      im.setMatrixAt(i, m4.compose(pos.set(t.x, -1, t.z), q.identity(), scl.set(t.w, t.h + 1, t.d)));
      beacons.setMatrixAt(i, m4.compose(pos.set(t.x, t.h - 1, t.z), q.identity(), scl.set(0.6, 3, 0.6)));
    });
    // 一半的塔面向城市那面掛一塊巨大的全息廣告（2077 夜城大樓側面的大廣告）
    const ads = towers.filter((_, i) => i % 2 === 0).map((t, i) => {
      const nx = Math.abs(t.x) > Math.abs(t.z) ? -Math.sign(t.x) : 0;
      const nz = nx ? 0 : -Math.sign(t.z);
      const half = nx ? t.w / 2 : t.d / 2;
      const w = (nx ? t.d : t.w) * 0.75;
      return { x: t.x + nx * (half + 0.3), y: t.h * (0.45 + (i % 3) * 0.1) - plate, z: t.z + nz * (half + 0.3), ry: Math.atan2(nx, nz), w, h: w * 1.5, seed: i * 1.7 + 0.3 };
    });
    if (ads.length) {
      const geo = planes(ads, (g, h) => g.setAttribute('seed', new THREE.Float32BufferAttribute(new Array(g.getAttribute('position').count).fill(h.seed), 1)));
      add(new THREE.Mesh(geo, holoMat)).renderOrder = 2;
    }
  };

  return {
    root,
    update,
    addSkyline,
    dispose() {
      root.traverse((o) => o instanceof THREE.InstancedMesh && o.dispose());
      root.removeFromParent();
      for (const o of owned) o.dispose();
    }
  };
}

/**
 * 賽博龐克城市的市政大樓換成企業總部（2077 荒坂塔那種）：同一塊占地（cityHall.ts 的 cityHallBodies，擋人照舊）上一座深色台座、
 * 往上收的黑色高塔、四角紅色霓虹直條、每隔幾層一圈紅帶、正面上方發光的 IINI 招牌、塔頂紅燈。原點在廣場中心、街區面上，正面 +z。
 * 在 city 群組裡，clearCity 照常釋放幾何材質；招牌貼圖記在 userData.disposeMap。
 */
export function makeCorpTower(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'corp-tower';
  const [main, steps] = cityHallBodies();
  const dark = new THREE.MeshLambertMaterial({ color: '#14151b' });
  const red = new THREE.MeshBasicMaterial({ color: NEON[2], toneMapped: false });
  const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    g.add(m);
    return m;
  };
  const w = main!.maxX - main!.minX;
  const d = main!.maxZ - main!.minZ;
  const cz = (main!.maxZ + main!.minZ) / 2;
  // 台座與前面的低階廣場
  box(dark, w, 1.2, d, 0, 0, cz);
  const rim = (y: number, ww: number, dd: number) => {
    for (const sz of [-1, 1]) box(red, ww + 0.06, 0.06, 0.06, 0, y, cz + (sz * dd) / 2);
    for (const sx of [-1, 1]) box(red, 0.06, 0.06, dd + 0.06, (sx * ww) / 2, y, cz);
  };
  rim(1.14, w, d);
  box(dark, steps!.maxX - steps!.minX, 0.12, steps!.maxZ - steps!.minZ, 0, 0, (steps!.maxZ + steps!.minZ) / 2);
  // 兩段塔身往上收
  const tiers = [{ w: w * 0.5, d: d * 0.75, h: 11 }, { w: w * 0.36, d: d * 0.55, h: 6 }];
  const wall = towerMaterial();
  let y = 1.2;
  for (const t of tiers) {
    box(wall, t.w, t.h, t.d, 0, y, cz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(red, 0.08, t.h, 0.08, (sx * t.w) / 2, y, cz + (sz * t.d) / 2);
    for (let k = 3; k < t.h; k += 3.5) rim(y + k, t.w, t.d);
    y += t.h;
  }
  box(dark, 0.12, 2.4, 0.12, 0, y, cz);
  box(red, 0.3, 0.3, 0.3, 0, y + 2.4, cz);
  // 招牌：正面第一段塔身上方
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.fillStyle = NEON[2]!;
    ctx.font = 'bold 120px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('IINI', c.width / 2, c.height / 2 + 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const signW = tiers[0]!.w * 0.8;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW * (c.height / c.width)), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  sign.position.set(0, 1.2 + tiers[0]!.h - 1.6, cz + tiers[0]!.d / 2 + 0.03);
  sign.userData.disposeMap = true;
  g.add(sign);
  return g;
}
