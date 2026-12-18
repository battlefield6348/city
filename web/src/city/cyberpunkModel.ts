// 賽博龐克城市的樣子（S225 第 6、7 項）：照 cyberpunk.ts 算好的位置畫霓虹燈條、直立招牌、全息看板、
// Quaternius Cyberpunk Game Kit（CC0，public/models/cyberpunk-kit/）的招牌冷氣天線，與沿街飛的飛行車。
// 主題 neon 開著才建；CityScene 在 buildCity 重建、loop 每格 update、clearCity／dispose 釋放。
import * as THREE from 'three';
import { lookScale } from './futureLook';
import { FX, NEON_HEAD, neonSwap } from './futureShaders';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { BLADE_TEXTS, FACADE_COLORS, KIT_GROUND, KIT_ROOF, cyberDecor, cyberWires, type CyberWires, type WireFoot, FLYER_GAP, FLYER_RESPAWN, flyerFall, flyerPose, pickSwarm, skyLanes, SWARM_IN, SWARM_OUT, swarmSlot, type KitName, type Tower } from './cyberpunk';
import type { ModelPart } from './kitModel';
import { cityHallBodies } from './cityHall';
import { FLOOR_HEIGHT } from './model';
import { civicHallGeometry, FINISHES, HOLO_TIME, holoMaterial, seriesMaterials } from './futureBuildings';
import { flyerModels } from './futureVehicles';
import { CITY_THEMES } from './cityThemes';
import { decorSpots } from './decor';
import { lampPosts, type CityLayout } from './layout';

export const CYBER_KIT_URL = import.meta.env.BASE_URL + 'models/cyberpunk-kit/cyberpunk-kit.glb';
// 2077 的招牌黃、青、警示紅（2026-12-02 使用者：照電馭叛客 2077 的美術；cyberpunk.ts 的 NEON_COLORS）
const NEON = ['#fcee0a', '#00f0ff', '#ff003c'];
// 路燈（Light_Street_1 高 2.86、燈臂伸 0.58）縮到燈臂伸 0.5，跟 CityScene 的路燈光暈同一點
const LAMP_SCALE = 0.5 / 0.58;
const LAMP_LIGHT = 'Light'; // 套件路燈的燈罩材質（白色、沒貼圖），畫成青色發光
const HOLO_TREE = '#4cbbaa'; // 全息樹與花台邊（色票工業青綠，建築植栽同色）

const POOL_R = 1.3; // 招牌在地上的光斑半徑
const POOL_ALPHA = 0.55;
/** 中間亮、往外淡到 0 的圓（疊加光暈用） */
function softDisc() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  if (g) {
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.4, 'rgba(255,255,255,0.4)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  return new THREE.CanvasTexture(cv);
}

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
  /** t 是電腦時間（秒）；chase 是被通緝的玩家（附近的無人機圍過去、閃紅藍燈），沒通緝給 null；回傳這格落地的被打下來的飛行車（場景照它爆炸） */
  update(t: number, chase?: { x: number; y: number; z: number } | null, seen?: (x: number, y: number, z: number) => boolean): { x: number; y: number; z: number }[];
  /** 正在閃紅藍燈的無人機（給地面映光） */
  sirens(): { x: number; y: number; z: number; red: boolean }[];
  /** 還在飛的飛行車（射擊、爆炸用）；i 是 downFlyer 的編號 */
  flyerTargets(t: number): { i: number; x: number; y: number; z: number }[];
  /** 打下第 i 台（已經在掉的不理）。shortcut：只在打的那台電腦掉，別人那邊照常飛，要同步再送編號 */
  downFlyer(i: number, t: number): boolean;
  /** 遠景巨型大樓（郊區算好之後才知道放哪，所以另外加；跟著 dispose 一起釋放） */
  addSkyline(towers: Tower[]): void;
  /** 全息樹亮度（樹冠、投影頭與地面環）與外框線條強度的倍率，1 是原樣（S228 走路模式調暗、線條加強） */
  setTreeLook(glow: number, lines: number): void;
  /** 大樓之間的纜線管線與外牆直管（碰撞用，cyberpunk.ts 的 spanHit／wallPipeBoxes） */
  wires: CyberWires;
  dispose(): void;
}

// 巨塔外牆：深色水泥，一格格窗照世界座標雜湊亮黃或青，每隔幾層一圈霓虹帶；畫在 Lambert 上，霧、光照照常
// 遠景窗光跟市區窗戶同色（使用者 2026-12-03：背景的光比照市區）：暖白為主、少數科技青
const SKY_LAMPS = CITY_THEMES.cyberpunk.lamps.map((c) => c.map((v) => v.toFixed(2)).join(', '));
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
  vec3 lamp = mix(vec3(${SKY_LAMPS[0]}), vec3(${SKY_LAMPS[1]}), step(0.75, fract(h * 13.0)));
  float band = step(fract(vTowerW.y / 9.0), 0.04) * step(0.5, fract(floor(vTowerW.y / 9.0) * 0.618 + floor(vTowerW.x * 0.07 + vTowerW.z * 0.05) * 0.37));
  vec3 bandCol = mix(vec3(0.99, 0.93, 0.04), vec3(1.0, 0.0, 0.24), step(0.5, fract(floor(vTowerW.y / 9.0) * 0.43)));
  ${neonSwap('bandCol', 'vec2(floor(vTowerW.y / 9.0), floor(vTowerW.x * 0.07 + vTowerW.z * 0.05))')}
  totalEmissiveRadiance += side * (lamp * lit * 0.9 + bandCol * band * 1.4) * TOWER_GLOW;
}`;

/** 巨塔外牆材質（遠景天際線；S227 使用者偏好同事原本的霧中巨塔，照原樣保留）：窗格照世界座標，跟幾何怎麼縮放無關 */
function towerMaterial() {
  const mat = new THREE.MeshLambertMaterial({ color: '#16181f' });
  const glow = lookScale('skylineGlow').toFixed(3); // AI 城光影（S228）：遠景窗光燈條不能比街區刺眼
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'varying vec3 vTowerW;\nvarying vec3 vTowerN;\n' + sh.vertexShader.replace('#include <project_vertex>', TOWER_VERT);
    Object.assign(sh.uniforms, FX);
    sh.fragmentShader = NEON_HEAD + 'varying vec3 vTowerW;\nvarying vec3 vTowerN;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', TOWER_FRAG.replace('TOWER_GLOW', glow));
  };
  mat.customProgramCacheKey = () => `cyber-tower-${glow}-neon`;
  return mat;
}

/** 直立招牌的字：一張圖集，每格一個字串直排，三種顏色各一列 */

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

const ADVERTS = [
  { title: 'IINI TECH', line: '城市連線', background: '#112039', ink: '#7cf0ff' },
  { title: '微光食堂', line: '今日營業', background: '#341646', ink: '#ff81c6' },
  { title: 'PEACH', line: '城市生活', background: '#40201c', ink: '#ffc46c' },
  { title: 'IINI METRO', line: '環狀線', background: '#123336', ink: '#88ffe2' }
];

function advertAtlas() {
  const tile = 256;
  const canvas = document.createElement('canvas');
  canvas.width = tile * ADVERTS.length;
  canvas.height = tile;
  const ctx = canvas.getContext('2d')!;
  ADVERTS.forEach(({ title, line, background, ink }, index) => {
    ctx.save();
    ctx.translate(index * tile, 0);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, tile, tile);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4;
    ctx.strokeRect(10, 10, 236, 236);
    ctx.globalAlpha = 0.45;
    for (let mark = 0; mark < 3; mark++) {
      ctx.beginPath();
      ctx.ellipse(128, 92, 34 + mark * 11, 17 + mark * 6, (index - 1.5) * 0.44, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = 'bold 33px sans-serif';
    ctx.fillText(title, 128, 170, 216);
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(line, 128, 211);
    ctx.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** y 從街區面（plate）算；纜線照 wireLayout（含 S227 系列大樓，外框由 foot 給） */
export function makeCyberCity(layout: CityLayout, kit: CyberKit | null, plate: number, wireLayout = layout, foot?: WireFoot): CyberCity {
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

  // 大樓之間的纜線、管線、霓虹管與外牆直管（2026-12-03 使用者）：每種材質合併成一塊
  const wires = cyberWires(wireLayout, plate, foot);
  const tubeMesh = (geos: THREE.BufferGeometry[], material: () => THREE.Material) => {
    if (!geos.length) return;
    const mat = material();
    const geo = mergeGeometries(geos)!;
    geos.forEach((g) => g.dispose());
    owned.push(geo, mat);
    add(new THREE.Mesh(geo, mat));
  };
  const tube = (s: (typeof wires.spans)[number], radial: number) =>
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s.pts.map((p) => new THREE.Vector3(p.x, p.y, p.z))), s.pts.length, s.r, radial, false);
  tubeMesh(wires.spans.filter((s) => s.kind === 'cable').map((s) => tube(s, 3)), () => new THREE.MeshLambertMaterial({ color: '#0b0c10' }));
  tubeMesh(
    [
      ...wires.spans.filter((s) => s.kind === 'pipe').map((s) => tube(s, 6)),
      ...wires.pipes.map((p) => new THREE.CylinderGeometry(p.r, p.r, p.top, 6).translate(p.x, p.top / 2, p.z))
    ],
    () => new THREE.MeshLambertMaterial({ color: '#3a3f4a' })
  );
  NEON.forEach((col, ci) => tubeMesh(wires.spans.filter((s) => s.kind === 'neon' && s.color === ci).map((s) => tube(s, 4)), () => new THREE.MeshBasicMaterial({ color: col, toneMapped: false })));

  const unit = new THREE.BoxGeometry(1, 1, 1);
  owned.push(unit);
  // 共用立面幾何與材質，使用逐實例顏色。
  if (decor.facades.length) {
    const mat = new THREE.MeshLambertMaterial();
    owned.push(mat);
    const mesh = add(new THREE.InstancedMesh(unit, mat, decor.facades.length));
    const color = new THREE.Color();
    decor.facades.forEach((part, index) => {
      mesh.setMatrixAt(index, m4.compose(pos.set(part.x, part.y + plate, part.z), q.identity(), scl.set(part.w, part.h, part.d)));
      mesh.setColorAt(index, color.setHex(FACADE_COLORS[part.color]!));
    });
  }

  NEON.forEach((col, ci) => {
    const list = decor.neons.filter((n) => n.color === ci);
    if (!list.length) return;
    const mat = new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
    owned.push(mat);
    const im = add(new THREE.InstancedMesh(unit, mat, list.length));
    list.forEach((n, i) => im.setMatrixAt(i, m4.compose(pos.set(n.x, n.y + plate, n.z), q.identity(), scl.set(n.w, n.h, n.d))));
  });

  // 地上的彩色光斑（2077 的霓虹打在地上）：直立招牌、牆角直立燈條底下各一片疊加的柔邊圓；每種顏色一組
  const pool = softDisc();
  owned.push(pool);
  const disc = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  owned.push(disc);
  NEON.forEach((col, ci) => {
    const spots = [
      ...decor.blades.filter((b) => b.color === ci).map((b) => ({ x: b.x, z: b.z, r: POOL_R })),
      ...decor.neons.filter((n) => n.color === ci && n.h > 1).map((n) => ({ x: n.x, z: n.z, r: POOL_R * 0.7 }))
    ];
    if (!spots.length) return;
    const mat = new THREE.MeshBasicMaterial({ color: col, map: pool, transparent: true, opacity: POOL_ALPHA, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    owned.push(mat);
    const im = add(new THREE.InstancedMesh(disc, mat, spots.length));
    im.userData.noWeather = true;
    spots.forEach((p, i) => im.setMatrixAt(i, m4.compose(pos.set(p.x, plate + 0.012, p.z), q.identity(), scl.set(p.r * 2, 1, p.r * 2))));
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

  const adverts = advertAtlas();
  const advertMaterial = new THREE.MeshBasicMaterial({ map: adverts, toneMapped: false });
  owned.push(adverts, advertMaterial);
  const addAdverts = (list: typeof decor.holos) => {
    if (!list.length) return;
    const geo = planes(list, (g, sign) => {
      const tile = Math.floor(sign.seed) % ADVERTS.length;
      const uv = g.getAttribute('uv');
      for (let i = 0; i < uv.count; i++) uv.setX(i, (tile + 0.012 + uv.getX(i) * 0.976) / ADVERTS.length);
    });
    add(new THREE.Mesh(geo, advertMaterial));
  };
  addAdverts(decor.holos.filter((_, index) => index % 3 !== 2));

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
  const holograms = decor.holos.filter((_, index) => index % 3 === 2);
  if (holograms.length) {
    const geo = planes(holograms, (g, h) => g.setAttribute('seed', new THREE.Float32BufferAttribute(new Array(g.getAttribute('position').count).fill(h.seed), 1)));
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

  let treeMats: { crown: THREE.MeshBasicMaterial; glow: THREE.MeshBasicMaterial; edge: THREE.LineBasicMaterial } | null = null;
  // 全息樹（S225 同事的呈現，S227 使用者要求保留）：深色燈桿頂著半透明發光的二十面體樹冠加外框線；CityScene 在 neon 時不畫實體樹
  const spots = decorSpots(layout);
  const trees = spots.filter((s) => s.kind !== 'planter');
  // 一棵：深色投影柱、柱腳一圈地面投影環、柱頂發光投影頭；樹冠上下兩層（下大上小、錯開轉角），掃描線往上流、邊緣亮，外框線淡淡一層
  if (trees.length) {
    const stem = new THREE.CylinderGeometry(0.03, 0.045, 1, 8).translate(0, 0.5, 0);
    const head = new THREE.CylinderGeometry(0.07, 0.04, 0.06, 10).translate(0, 0.03, 0);
    const ring = new THREE.RingGeometry(0.16, 0.2, 24).rotateX(-Math.PI / 2).translate(0, 0.004, 0);
    const lower = new THREE.IcosahedronGeometry(0.42, 1).scale(1, 0.72, 1);
    const upper = new THREE.IcosahedronGeometry(0.28, 1).scale(1, 0.8, 1).translate(0.04, 0.3, -0.03);
    const crown = mergeGeometries([lower.toNonIndexed(), upper.toNonIndexed()])!;
    const edges = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.44, 0).scale(1, 0.72, 1), 1);
    const stemMat = new THREE.MeshLambertMaterial({ color: '#23344a' });
    const glowMat = new THREE.MeshBasicMaterial({ color: HOLO_TREE, toneMapped: false });
    const crownMat = holoMaterial();
    crownMat.vertexColors = false;
    crownMat.color.set(HOLO_TREE);
    const edgeMat = new THREE.LineBasicMaterial({ color: '#9fe3d8', transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false });
    owned.push(stem, head, ring, lower, upper, crown, edges, stemMat, glowMat, crownMat, edgeMat);
    treeMats = { crown: crownMat, glow: glowMat, edge: edgeMat };
    const stems = add(new THREE.InstancedMesh(stem, stemMat, trees.length));
    const heads = add(new THREE.InstancedMesh(head, glowMat, trees.length));
    const rings = add(new THREE.InstancedMesh(ring, glowMat, trees.length));
    const crowns = add(new THREE.InstancedMesh(crown, crownMat, trees.length));
    crowns.renderOrder = 2;
    const lines: THREE.BufferGeometry[] = [];
    trees.forEach((t, i) => {
      const big = t.kind === 'tree-large';
      const h = big ? 1.1 : 0.62;
      const r = big ? 0.95 : 0.62; // 兩層樹冠比同事的單顆大，縮小免得擋住街景
      stems.setMatrixAt(i, m4.compose(pos.set(t.x, plate, t.z), q.identity(), scl.set(1, h, 1)));
      heads.setMatrixAt(i, m4.compose(pos.set(t.x, plate + h, t.z), q.identity(), scl.setScalar(1)));
      rings.setMatrixAt(i, m4.compose(pos.set(t.x, plate, t.z), q.identity(), scl.setScalar(r)));
      const at = m4.compose(pos.set(t.x, plate + h + 0.36 * r, t.z), q.setFromAxisAngle(up, t.rotY), scl.setScalar(r));
      crowns.setMatrixAt(i, at);
      lines.push(edges.clone().applyMatrix4(at));
    });
    const outline = mergeGeometries(lines)!;
    lines.forEach((g) => g.dispose());
    owned.push(outline);
    add(new THREE.LineSegments(outline, edgeMat)).renderOrder = 2;
  }
  const planters = spots.filter((spot) => spot.kind === 'planter');
  if (planters.length) {
    const body = new THREE.BoxGeometry(0.6, 0.18, 0.45).translate(0, 0.09, 0);
    const rim = new THREE.BoxGeometry(0.62, 0.02, 0.47).translate(0, 0.19, 0);
    const bodyMat = new THREE.MeshLambertMaterial({ color: '#23344a' });
    const rimMat = new THREE.MeshBasicMaterial({ color: HOLO_TREE, toneMapped: false });
    owned.push(body, rim, bodyMat, rimMat);
    for (const [geo, mat] of [[body, bodyMat], [rim, rimMat]] as const) {
      const im = add(new THREE.InstancedMesh(geo, mat, planters.length));
      planters.forEach((p, i) => im.setMatrixAt(i, m4.compose(pos.set(p.x, plate, p.z), q.setFromAxisAngle(up, p.rotY), scl.set(1, 1, 1))));
    }
  }

  // 飛天車（S227 重做）：膠囊無人計程車、四旋翼載客機、貨運無人機照編號輪流，沿航道來回；只是背景，不能駕駛、不擋人車
  const lanes = skyLanes(layout.roads);
  // 航道伸到霧外（S225），台數照長度算，城裡的密度照 FLYER_GAP
  const flyers = lanes.flatMap((lane, li) => {
    const n = Math.max(2, Math.round(Math.hypot(lane.x2 - lane.x1, lane.z2 - lane.z1) / FLYER_GAP));
    return Array.from({ length: n }, (_, k) => ({ lane, dir: (k % 2 ? -1 : 1) as 1 | -1, phase: (k + li * 0.37) / n }));
  });
  const models = flyerModels();
  const flyerMats = { solid: new THREE.MeshLambertMaterial({ vertexColors: true }), glass: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#10303a' }), glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), holo: holoMaterial(0.8) };
  owned.push(...Object.values(flyerMats));
  // 第 i 台用 models[i % 3]，在該種類裡是第 slot 個
  const white = new THREE.Color(1, 1, 1);
  const kinds = models.map((model, mi) => {
    const count = flyers.filter((_, i) => i % models.length === mi).length;
    const meshes = (Object.keys(model.parts) as (keyof typeof model.parts)[]).flatMap((k) => {
      const geo = model.parts[k];
      if (!geo) return [];
      owned.push(geo);
      const im = add(new THREE.InstancedMesh(geo, flyerMats[k], Math.max(1, count)));
      im.count = count;
      im.frustumCulled = false; // 會動，包圍球只在第一次算
      if (k === 'holo') im.renderOrder = 2;
      if (k === 'glow') for (let j = 0; j < count; j++) im.setColorAt(j, white); // 追人的時候原本的燈調暗
      return [{ k, im }];
    });
    return meshes;
  });

  // 通緝時的紅藍警示燈：每台頂上一紅一藍，平常縮成 0
  const sirenGeo = new THREE.BoxGeometry(0.22, 0.08, 0.12);
  const sirenMat = new THREE.MeshBasicMaterial({ toneMapped: false });
  owned.push(sirenGeo, sirenMat);
  const RED = new THREE.Color('#ff2238');
  const BLUE = new THREE.Color('#2250ff');
  const sirenBars = [RED, BLUE].map((c) => {
    const im = add(new THREE.InstancedMesh(sirenGeo, sirenMat, Math.max(1, flyers.length)));
    im.frustumCulled = false;
    for (let i = 0; i < flyers.length; i++) im.setColorAt(i, c);
    return { im, c };
  });
  const pull = new Float32Array(flyers.length); // 0 在航道、1 圍在玩家頭上
  const cur: { x: number; y: number; z: number; heading: number; center?: { x: number; y: number; z: number } }[] = flyers.map(() => ({ x: 0, y: 0, z: 0, heading: 0 }));
  let swarm = new Set<number>();
  let lastT = 0;
  const tmpC = new THREE.Color();
  const off = new THREE.Vector3();
  const flash = (i: number, t: number) => Math.floor(t * 5 + i * 0.5) % 2 === 0; // true 紅亮、false 藍亮
  const ease = (v: number) => v * v * (3 - 2 * v);
  const turn = (a: number, b: number, k: number) => a + (((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k;

  const tilt = new THREE.Euler();
  // 被打下來的：編號 → 打中的時間與那一刻的姿態
  const downed = new Map<number, { t0: number; from: ReturnType<typeof flyerPose>; landed: boolean }>();
  // seen：看得到的才寫進實例（2026-12-03 效能：80 多台每台約 4.7k 三角形，原本全部每格都畫，佔全場四成）；模擬、射擊照全部
  const shown = kinds.map(() => 0);
  const update = (t: number, chase: { x: number; y: number; z: number } | null = null, seen?: (x: number, y: number, z: number) => boolean) => {
    shown.fill(0);
    holoMat.uniforms.time!.value = t % 1000; // 著色器裡乘 160 倍，時間太大 float 精度不夠、掃描線會跳
    HOLO_TIME.value = t % 1000;
    const dt = Math.min(0.5, Math.max(0, t - lastT)); // 切回分頁那種大跳躍才擋
    lastT = t;
    const crashes: { x: number; y: number; z: number }[] = [];
    for (const [i, d] of downed) if (t - d.t0 > FLYER_RESPAWN || t < d.t0) downed.delete(i); // t < t0：電腦時間繞回去了
    swarm = chase ? pickSwarm(flyers.flatMap((f, i) => (downed.has(i) ? [] : [{ i, ...flyerPose(f.lane, f.dir, f.phase, t) }])), chase, swarm) : new Set();
    const order = [...swarm].sort((a, b) => a - b);
    flyers.forEach((f, i) => {
      const d = downed.get(i);
      const k = order.indexOf(i);
      pull[i] = d ? 0 : Math.min(1, Math.max(0, pull[i]! + (k >= 0 ? dt / SWARM_IN : -dt / SWARM_OUT)));
      const w = ease(pull[i]!);
      let p: { x: number; y: number; z: number; heading: number; landed?: boolean } = d ? flyerFall(d.from, t - d.t0, 0) : flyerPose(f.lane, f.dir, f.phase, t);
      if (w > 0) {
        // 飛回去時圍繞的中心停在最後看到玩家的地方
        const s = swarmSlot(Math.max(0, k), Math.max(1, order.length), t, chase ?? cur[i]!.center ?? p);
        p = { x: p.x + (s.x - p.x) * w, y: p.y + (s.y - p.y) * w, z: p.z + (s.z - p.z) * w, heading: turn(p.heading, s.heading, w) };
      }
      if (d && !d.landed && p.landed) {
        d.landed = true;
        crashes.push({ x: p.x, y: 0.2, z: p.z });
      }
      Object.assign(cur[i]!, { x: p.x, y: p.y, z: p.z, heading: p.heading });
      if (chase && k >= 0) cur[i]!.center = { ...chase };
      // 落地炸掉就藏起來，等 FLYER_RESPAWN 回航道；掉的時候車身歪著打轉
      q.setFromEuler(tilt.set(d ? 0.5 : w * 0.12, p.heading, d ? 0.35 : 0, 'YXZ'));
      m4.compose(pos.set(p.x, p.y, p.z), q, scl.setScalar(d?.landed ? 0 : 1));
      if (!seen || seen(p.x, p.y, p.z)) {
        const slot = shown[i % kinds.length]!++;
        for (const { k: part, im } of kinds[i % kinds.length]!) {
          im.setMatrixAt(slot, m4);
          if (part === 'glow') im.setColorAt(slot, tmpC.setScalar(1 - w * 0.8));
        }
      }
      // 警示燈：紅藍交替閃，亮的那顆放大加亮、暗的那顆留一點
      const red = flash(i, t);
      for (const [b, bar] of sirenBars.entries()) {
        const on = (b === 0) === red;
        off.set(b === 0 ? -0.12 : 0.12, 0.27, 0).applyQuaternion(q);
        m4.compose(pos.set(p.x + off.x, p.y + off.y, p.z + off.z), q, scl.setScalar(w > 0.05 && !d ? 1 : 0));
        bar.im.setMatrixAt(i, m4);
        bar.im.setColorAt(i, tmpC.copy(bar.c).multiplyScalar(on ? 3 : 0.25));
      }
    });
    for (const [mi, list] of kinds.entries()) for (const { im } of list) {
      im.count = shown[mi]!;
      im.visible = shown[mi]! > 0;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    for (const { im } of sirenBars) {
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor!.needsUpdate = true;
    }
    return crashes;
  };
  update(0);
  // 圍過來的無人機不在航道上，打的時候照實際位置（cur 是上一格 update 算的）
  const flyerTargets = (t: number) => flyers.flatMap((f, i) => (downed.has(i) ? [] : [{ i, ...(pull[i]! > 0 ? cur[i]! : flyerPose(f.lane, f.dir, f.phase, t)) }]));
  const downFlyer = (i: number, t: number) => {
    const f = flyers[i];
    if (!f || downed.has(i)) return false;
    const c = cur[i]!;
    downed.set(i, { t0: t, from: pull[i]! > 0 ? { x: c.x, y: c.y, z: c.z, heading: c.heading } : flyerPose(f.lane, f.dir, f.phase, t), landed: false });
    return true;
  };
  const sirens = () => flyers.flatMap((_, i) => (pull[i]! > 0.3 && !downed.has(i) ? [{ x: cur[i]!.x, y: cur[i]!.y + 0.26, z: cur[i]!.z, red: flash(i, lastT) }] : []));

  // 遠景天際線（S227）：八系列的遠景版本，正面朝城市中心，整圈照材質合成三塊
  // 遠景天際線：同事原本的深色巨塔牆（窗光密、每隔幾層一圈霓虹帶、頂上紅色警示燈），在青綠霧裡一層層淡掉
  const addSkyline = (towers: Tower[]) => {
    if (!towers.length) return;
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const mat = towerMaterial();
    const beaconMat = new THREE.MeshBasicMaterial({ color: '#ff003c', toneMapped: false });
    owned.push(box, mat, beaconMat);
    // 先在北側一小段測試三種塔冠。保留其餘霧中巨塔及既有廣告的立面位置。
    const north = Math.min(...towers.map((tower) => tower.z));
    const samples = towers
      .filter((tower) => tower.z < north + 4)
      .sort((a, b) => Math.abs(a.x) - Math.abs(b.x))
      .slice(0, 3);
    const crowns = [
      { width: 0.57, depth: 0.68, height: 4.8, offset: -0.12 },
      { width: 0.30, depth: 0.48, height: 7.0, offset: 0.18 },
      { width: 0.72, depth: 0.32, height: 3.4, offset: 0.07 },
    ];
    const beaconOrigins = new Map<Tower, { x: number; y: number }>();
    const im = add(new THREE.InstancedMesh(box, mat, towers.length + samples.length));
    const beacons = add(new THREE.InstancedMesh(box, beaconMat, towers.length));
    samples.forEach((tower, index) => {
      const crown = crowns[index]!;
      const x = tower.x + tower.w * crown.offset;
      im.setMatrixAt(towers.length + index, m4.compose(
        pos.set(x, tower.h - 0.15, tower.z), q.identity(),
        scl.set(tower.w * crown.width, crown.height, tower.d * crown.depth),
      ));
      beaconOrigins.set(tower, { x, y: tower.h + crown.height - 0.15 });
    });
    towers.forEach((t, i) => {
      im.setMatrixAt(i, m4.compose(pos.set(t.x, -1, t.z), q.identity(), scl.set(t.w, t.h + 1, t.d)));
      const beacon = beaconOrigins.get(t);
      beacons.setMatrixAt(i, m4.compose(pos.set(beacon?.x ?? t.x, (beacon?.y ?? t.h) - 1, t.z), q.identity(), scl.set(0.6, 3, 0.6)));
    });
    // 廣告用 S227 的呈現：只有高塔、每三棟一塊（使用者 2026-12-03 偏好），其餘巨塔靠窗光與霓虹帶
    const ads = towers.filter((t) => t.h >= 46).filter((_, i) => i % 3 === 0).map((t, i) => {
      const nx = Math.abs(t.x) > Math.abs(t.z) ? -Math.sign(t.x) : 0;
      const nz = nx ? 0 : -Math.sign(t.z);
      const half = nx ? t.w / 2 : t.d / 2;
      const w = (nx ? t.d : t.w) * 0.75;
      return { x: t.x + nx * (half + 0.3), y: t.h * (0.45 + (i % 3) * 0.1) - plate, z: t.z + nz * (half + 0.3), ry: Math.atan2(nx, nz), w, h: w * 1.5, seed: i * 1.7 + 0.3 };
    });
    addAdverts(ads);
  };

  const base = new THREE.Color(HOLO_TREE);
  let treeKey = '';
  const setTreeLook = (glow: number, lines: number) => {
    const key = `${glow}|${lines}`;
    if (!treeMats || key === treeKey) return;
    treeKey = key;
    treeMats.crown.color.copy(base).multiplyScalar(glow);
    treeMats.glow.color.copy(base).multiplyScalar(glow);
    treeMats.edge.opacity = Math.min(1, 0.35 * lines);
  };

  return {
    root,
    update,
    flyerTargets,
    downFlyer,
    sirens,
    addSkyline,
    setTreeLook,
    wires,
    dispose() {
      root.traverse((o) => o instanceof THREE.InstancedMesh && o.dispose());
      root.removeFromParent();
      for (const o of owned) o.dispose();
    }
  };
}

/** AI 城市政中心（S227）：幾何在 futureBuildings 的 civicHallGeometry，占地與大門口同 cityHallBodies；plazaEnd 是廣場前緣（本地 z） */
export function makeFutureCityHall(plazaEnd: number): THREE.Group {
  const group = new THREE.Group();
  group.name = 'future-city-hall';
  const [main, steps] = cityHallBodies();
  const geo = civicHallGeometry(main!, steps!, plazaEnd);
  const mats = seriesMaterials(FLOOR_HEIGHT, 0.5, 0.7);
  for (const k of FINISHES) {
    const g = geo[k];
    if (!g) {
      mats[k].dispose();
      continue;
    }
    const mesh = new THREE.Mesh(g, mats[k]);
    if (k === 'holo') mesh.renderOrder = 2;
    group.add(mesh);
  }
  return group;
}

/** 商店樣本外殼，以世界單位製作，正面朝本地 +z。 */
export function futureShopFacade(width: number, height: number, depth: number) {
  const batches = new Map<string, THREE.BufferGeometry[]>();
  const box = (color: string, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const items = batches.get(color) ?? [];
    items.push(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z));
    batches.set(color, items);
  };
  const front = depth / 2;
  const frame = '#d2dad8';
  const trim = '#345461';
  const glass = '#4f91a5';
  const shadowGlass = '#2e667d';
  // 正立面橫跨上兩段，分割不同寬度的玻璃帷幕與金屬豎框。
  const faceWidth = width * 0.83;
  const bayWidth = faceWidth / 4;
  for (let bay = 0; bay < 4; bay++) {
    const x = (bay - 1.5) * bayWidth;
    box(bay === 1 ? shadowGlass : glass, bayWidth * 0.92, height * 0.61, 0.035, x, height * 0.29, front + 0.017);
    box(frame, bayWidth * 0.1, height * 0.66, 0.06, x - bayWidth / 2, height * 0.27, front + 0.03);
  }
  box(frame, 0.048, height * 0.66, 0.06, faceWidth / 2, height * 0.27, front + 0.03);
  box(frame, faceWidth + 0.06, 0.07, 0.085, 0, height * 0.9, front + 0.038);
  box(trim, faceWidth, 0.055, 0.07, 0, height * 0.58, front + 0.032);

  // 有深度的入口挑簷及兩側落地窗，中央讓出既有入口。
  box(frame, width * 0.93, height * 0.06, 0.115, 0, height * 0.235, front + 0.035);
  box(trim, width * 0.89, 0.035, 0.11, 0, height * 0.235 - 0.035, front + 0.036);
  for (const side of [-1, 1]) {
    box(trim, width * 0.275, height * 0.195, 0.042, side * width * 0.31, height * 0.02, front + 0.016);
    box(glass, width * 0.231, height * 0.158, 0.032, side * width * 0.31, height * 0.04, front + 0.036);
  }

  // 轉角用一組淺金屬豎向遮陽片，延續正面輪廓。
  for (let fin = 0; fin < 5; fin++) {
    box(frame, 0.075, height * (0.61 - fin * 0.045), 0.033, width / 2 + 0.02,
      height * 0.28, depth * (0.36 - fin * 0.14));
  }
  return [...batches].map(([color, pieces]) => {
    const geometry = mergeGeometries(pieces)!;
    pieces.forEach((piece) => piece.dispose());
    return { color, geometry };
  });
}

/**
 * 警方浮空運兵艇（2026-12-02 使用者：直升機變成浮空載具、改送高級武裝警察下來）：S227 起用同事的四旋翼載客機（flyerModels 第 2 款）放大到全長 DROPSHIP_LEN、
 * 實體部分往警用深藍染，底下四個青色噴口；沒有旋翼——rotor 是車頂那組紅藍警示燈（場景照轉旋翼的方式轉，像旋轉警燈），tail 空的。
 * 原點在機身底、機頭 +z（同直升機）；材質、幾何都是自己的（dropModel 放）。
 */
const DROPSHIP_LEN = 2.3;
export function makeDropship(): { obj: THREE.Group; rotor: THREE.Object3D; tail: THREE.Object3D } {
  return hoverCraft(1, '#5a74c4', '#0c1430', true);
}

/**
 * 玩家開的飛天車（2026-12-03 使用者：AI 城的私人載具不要有直升機，換成飛天車）：取代停機坪那台直升機與 C 輪盤的直升機格，
 * 開法、碰撞照直升機。用飛天計程車那款（flyerModels 第 1 款）、招牌黃車身、底下青色噴口，沒有警示燈（rotor 空的）。
 */
export function makeSkyCar(): { obj: THREE.Group; rotor: THREE.Object3D; tail: THREE.Object3D } {
  return hoverCraft(0, '#e8d23a', '#2a2408', false);
}

function hoverCraft(variant: number, paint: string, emissive: string, police: boolean): { obj: THREE.Group; rotor: THREE.Object3D; tail: THREE.Object3D } {
  const model = flyerModels()[variant]!;
  const body = new THREE.Group();
  const mats: Record<keyof typeof model.parts, () => THREE.Material> = {
    solid: () => new THREE.MeshLambertMaterial({ vertexColors: true, color: paint, emissive }),
    glass: () => new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#10303a' }),
    glow: () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    holo: () => holoMaterial(0.8)
  };
  for (const k of Object.keys(model.parts) as (keyof typeof model.parts)[]) {
    const geo = model.parts[k];
    if (geo) body.add(new THREE.Mesh(geo, mats[k]()));
  }
  const bb = new THREE.Box3().setFromObject(body);
  body.scale.setScalar(DROPSHIP_LEN / Math.max(0.01, bb.max.z - bb.min.z));
  body.position.y = -bb.min.y * body.scale.y;
  const obj = new THREE.Group();
  obj.add(body);
  const glow = (c: string) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  for (const [x, z] of [[-0.45, 0.7], [0.45, 0.7], [-0.45, -0.7], [0.45, -0.7]] as const) {
    const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.06, 12), glow('#00f0ff'));
    jet.position.set(x, 0.1, z);
    obj.add(jet);
  }
  const rotor = new THREE.Group();
  rotor.position.set(0, 0.75, 0.2);
  if (police) for (const [x, c] of [[-0.14, '#ff1e3c'], [0.14, '#1e5bff']] as const) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.1), glow(c));
    lamp.position.x = x;
    rotor.add(lamp);
  }
  obj.add(rotor);
  return { obj, rotor, tail: new THREE.Group() };
}
