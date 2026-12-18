// 魔法學院城的畫法（S229 第 3 項）：零件是 Kenney Castle Kit 與 Graveyard Kit（CC0，web/public/models/castle-kit、graveyard-kit）。
// 位置在 magic.ts 算；這裡載模型、每種零件一組 InstancedMesh、浮空燈籠每格上下飄，市政廣場的學院城堡也用同一包零件組起來。
// 場景照 S225 賽博龐克的做法掛在 scene（不在 city 群組）：buildCityBuildings 重建、loop 每格 update、dispose 釋放。
// 屋頂零件跟著原建築倒塌，裝飾不另建碰撞體。
import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { CityLayout } from './layout';
import type { Box } from './walk';
import { breaksLantern, ruinSeconds, type RuinMark } from './spells/ruin';
import { suctionMatrix } from './ruinModel';
import { candleBob, candlesAt, lanternBob, lanternsAt, magicDecor, owlAt, OWL_COUNT, type Lantern, type MagicItem, type MagicPiece, type RoofPiece } from './magic';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { academyPalette, starSeal } from './magicArt';
import { lampPosts } from './layout';

const BASE = `${import.meta.env.BASE_URL}models/`;
/** 城堡地標用到的零件（castle-kit），加上 magic.ts 的屋頂零件與燈籠 */
type CastlePart = 'towerRound' | 'towerRoundRoof' | 'hexBase' | 'hexMid' | 'squareBase' | 'squareMid' | 'squareWindows' | 'squareDoor' | 'squareTopRoof' | 'wall' | 'pillar' | 'gate' | 'pennant';
export type MagicPart = MagicPiece | CastlePart | 'candle';

export const MAGIC_FILES: Record<MagicPart, string> = {
  spire: 'castle-kit/tower-square-roof',
  turret: 'castle-kit/tower-hexagon-mid',
  turretRoof: 'castle-kit/tower-hexagon-roof',
  banner: 'castle-kit/flag-banner-long',
  flag: 'castle-kit/flag',
  pennant: 'castle-kit/flag-pennant',
  towerRound: 'castle-kit/tower-base',
  towerRoundRoof: 'castle-kit/tower-slant-roof',
  hexBase: 'castle-kit/tower-hexagon-base',
  hexMid: 'castle-kit/tower-hexagon-mid',
  squareBase: 'castle-kit/tower-square-base',
  squareMid: 'castle-kit/tower-square-mid',
  squareWindows: 'castle-kit/tower-square-mid-windows',
  squareDoor: 'castle-kit/tower-square-mid-door',
  squareTopRoof: 'castle-kit/tower-square-top-roof-high-windows',
  wall: 'castle-kit/wall',
  pillar: 'castle-kit/wall-pillar',
  gate: 'castle-kit/gate',
  lantern: 'graveyard-kit/lantern-glass',
  candle: 'graveyard-kit/candle' // 浮空蠟燭（外觀第二輪）
};

/** 飛過的貓頭鷹（外觀第二輪）：Poly Pizza「Flying Owl」by Google Data Arts Team（CC-BY 3.0），內建 owl_flyA 拍翅（變形目標動畫） */
const OWL_FILE = 'magic-town/owl-flying';
const OWL_SPAN = 0.9; // 翼展（世界單位，約 3.4 公尺，魔法城的大貓頭鷹；照實際大小在夜空裡從街上看不到）；原始翼展約 113
const CANDLE_SCALE = 1.3; // 蠟燭原始高 0.2

export interface MagicPartMesh { geo: THREE.BufferGeometry; map: THREE.Texture | null }
/** parts：Kenney 零件（每個 glb 一個網格）；owl：貓頭鷹原件與拍翅動畫（載入失敗是 null，只是沒有貓頭鷹） */
export interface MagicKit { glass?: THREE.Texture; parts: Map<MagicPart, MagicPartMesh>; owl: { scene: THREE.Object3D; clip: THREE.AnimationClip | null } | null }

/** 載整組零件：每個 glb 只有一個網格，節點位移烘進幾何；兩包模型共用學院色票 */
export async function loadMagicKit(loader: GLTFLoader): Promise<MagicKit> {
  const kit: MagicKit = { parts: new Map(), owl: null };
  const parts = Object.entries(MAGIC_FILES) as [MagicPart, string][];
  const owlLoad = loader.loadAsync(`${BASE}${OWL_FILE}.glb`).catch((err) => (console.error('貓頭鷹模型載入失敗', err), null));
  const loaded = await Promise.all(parts.map(([, file]) => loader.loadAsync(`${BASE}${file}.glb`)));
  const owl = await owlLoad;
  if (owl) {
    // 頂點色的羽毛在夜裡幾乎全黑：加一點暖色自發光，像被底下的燭光照亮
    owl.scene.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) o.material.emissive.set('#4a3a2c');
    });
    kit.owl = { scene: owl.scene, clip: owl.animations[0] ?? null };
  }
  const palette = academyPalette();
  kit.glass = palette.emissiveMap;
  loaded.forEach((gltf, i) => {
    const [part] = parts[i]!;
    gltf.scene.updateMatrixWorld(true);
    const geos: THREE.BufferGeometry[] = [];
    gltf.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const src = o.material as THREE.MeshStandardMaterial;
      geos.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
      o.geometry.dispose();
      src.map?.dispose();
      src.dispose();
    });
    const geo = geos[0];
    if (!geo) return;
    for (const g of geos.slice(1)) g.dispose(); // Kenney 這兩包每個檔都只有一個網格
    kit.parts.set(part, { geo, map: palette.map });
    if (part === 'lantern' || part === 'candle') return;
    // 原本窗戶的 U 固定在色格中心，改依窗面位置分配玻璃窗格。
    const uv = geo.getAttribute('uv'), pos = geo.getAttribute('position');
    for (let i = 0; i < uv.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      // 方尖塔的淺石牆範圍為 y=0.45～1.01，依各面法向對齊三聯窗。
      if (part === 'spire' && uv.getX(i) > 0.875) {
        const horizontal = Math.abs(geo.getAttribute('normal').getX(i)) > 0.5 ? z : x;
        uv.setXY(i, 0.5 + horizontal, 0.25 - (pos.getY(i) - 0.73) * 0.86);
        continue;
      }
      if (uv.getX(i) >= 0.125 || uv.getY(i) < 0.75) continue;
      const across = Math.abs(x) < Math.abs(z) ? x : z;
      uv.setX(i, 0.0625 + THREE.MathUtils.clamp(across * 0.68, -0.055, 0.055));
    }
  });
  return kit;
}

export function disposeMagicKit(kit: MagicKit) {
  kit.glass?.dispose();
  const maps = new Set<THREE.Texture>();
  for (const p of kit.parts.values()) {
    p.geo.dispose();
    if (p.map) maps.add(p.map);
  }
  for (const m of maps) m.dispose();
  kit.owl?.scene.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat()) m.dispose();
  });
}

export interface MagicCity {
  root: THREE.Group;
  /** 每格：燈籠上下飄（t 是秒） */
  update(t: number): void;
  collapse(shapes: ReadonlyMap<string, THREE.Matrix4 | null>): void;
  applyMarks(marks: RuinMark[]): void;
  dispose(): void;
}

const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const up = new THREE.Vector3(0, 1, 0);
const pos = new THREE.Vector3();
const scl = new THREE.Vector3();

/** 燈籠的光暈貼圖（中心亮、往外淡）；測試環境沒有 document 就不畫光暈 */
function haloTexture(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// 每本書、書上晶石與環繞的光點合成一個模型，全城只送出一批。
function floatingGrimoire() {
  const pieces: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, tint: string) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const color = new THREE.Color(tint);
    const normals = g.getAttribute('normal');
    const colors = new Float32Array(normals.count * 3);
    for (let i = 0; i < normals.count; i++) {
      const shade = 0.76 + 0.22 * normals.getY(i) + 0.18 * normals.getX(i);
      colors.set([color.r * shade, color.g * shade, color.b * shade], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(g);
  };
  for (const side of [-1, 1]) {
    const leaf = (y: number, w: number, d: number, tint: string) =>
      add(new THREE.BoxGeometry(w, 0.022, d).translate(side * 0.113, y, 0).rotateZ(side * 0.32), tint);
    leaf(-0.022, 0.24, 0.33, '#603695');
    leaf(0, 0.23, 0.32, '#ffa94c');
    leaf(0.022, 0.216, 0.3, '#fff0bb');
  }
  add(new THREE.OctahedronGeometry(0.075).scale(1, 1.9, 1).translate(0, 0.29, 0), '#81fff2');
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    add(new THREE.OctahedronGeometry(0.009 + (i % 3) * 0.004)
      .translate(0.36 * Math.cos(a), i * 0.067 - 0.16, 0.36 * Math.sin(a)), i % 2 ? '#fff398' : '#96faff');
  }
  return mergeGeometries(pieces);
}

/** 整座城的屋頂零件與浮空燈籠。plate 是街區面高度（PLATE_TOP）。 */
export function makeMagicCity(layout: CityLayout, kit: MagicKit, plate: number): MagicCity {
  const root = new THREE.Group();
  root.name = 'magic';
  const owned: { dispose(): void }[] = [];
  const instanced = (part: MagicPart, items: MagicItem[]) => {
    const src = kit.parts.get(part);
    if (!src || !items.length) return null;
    const mat = new THREE.MeshLambertMaterial({ map: src.map, emissiveMap: kit.glass ?? null, emissive: kit.glass ? 0xffffff : 0 });
    const mesh = new THREE.InstancedMesh(src.geo, mat, items.length);
    owned.push(mat, mesh);
    items.forEach((it, i) => mesh.setMatrixAt(i, m4.compose(pos.set(it.x, it.y + plate, it.z), q.setFromAxisAngle(up, it.ry), scl.set(it.sx, it.sy, it.sz))));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    root.add(mesh);
    return mesh;
  };
  const crossings = layout.intersections.filter(p => p.arms >= 3);
  const books: Lantern[] = crossings.slice(0, 24).map(({ x, z }, i) => ({ x: x + (i % 2 ? 0.82 : -0.82), z, y: 2.05, phase: i * 2.4 }));
  let volumes: THREE.InstancedMesh | undefined;
  if (books.length) {
    const geo = floatingGrimoire();
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    volumes = new THREE.InstancedMesh(geo, mat, books.length);
    volumes.frustumCulled = false;
    root.add(volumes);
    owned.push(geo, mat, volumes);
  }
  if (crossings.length && typeof document !== 'undefined') {
    const seal = starSeal(false);
    const geo = new THREE.PlaneGeometry(2.45, 2.45).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map: seal, transparent: true, opacity: 0.72, depthWrite: false, blending: THREE.AdditiveBlending });
    const runes = new THREE.InstancedMesh(geo, mat, crossings.length);
    crossings.forEach(({ x, z }, i) => runes.setMatrixAt(i, m4.makeTranslation(x, 0.008, z)));
    root.add(runes);
    owned.push(seal, geo, mat, runes);
  }
  const decor = magicDecor(layout);
  const roofs = new Map<string, { mesh: THREE.InstancedMesh; index: number; base: THREE.Matrix4 }[]>();
  for (const part of Object.keys(decor) as RoofPiece[]) {
    const items = decor[part];
    const mesh = instanced(part, items);
    if (!mesh) continue;
    items.forEach(({ key }, index) => {
      const base = new THREE.Matrix4();
      mesh.getMatrixAt(index, base);
      const pieces = roofs.get(key) ?? [];
      pieces.push({ mesh, index, base });
      roofs.set(key, pieces);
    });
  }

  // 浮空燈籠：燈籠本身照色票、自己發暖光（emissiveMap 用同一張色票，玻璃與燭火最亮），外面一圈疊加的光暈
  const lanterns: Lantern[] = lanternsAt(lampPosts(layout));
  const LANTERN_SCALE = 1.8;
  const items = lanterns.map((l) => ({ x: l.x, y: l.y, z: l.z, ry: l.phase, sx: LANTERN_SCALE, sy: LANTERN_SCALE, sz: LANTERN_SCALE }));
  const lanternMesh = instanced('lantern', items);
  if (lanternMesh) {
    lanternMesh.castShadow = false;
    lanternMesh.frustumCulled = false; // 每格改矩陣，包圍球只算第一次
  }
  const halo = haloTexture();
  let haloPos: THREE.BufferAttribute | null = null;
  if (halo && lanterns.length) {
    const geo = new THREE.BufferGeometry();
    haloPos = new THREE.BufferAttribute(new Float32Array(lanterns.length * 3), 3);
    geo.setAttribute('position', haloPos);
    const mat = new THREE.PointsMaterial({ map: halo, color: '#ffae55', size: 1.8, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    owned.push(geo, mat);
    root.add(points);
  }
  if (halo) owned.push(halo); // 燈籠與蠟燭共用
  const LANTERN_MID = 0.135 * LANTERN_SCALE; // 玻璃在模型 y=0.05～0.22

  // 浮空蠟燭（外觀第二輪）：城堡四周與街道上空，燭芯自行發光、頂上一團暖光暈，上下浮、光暈微微閃
  const candles = candlesAt(layout);
  const candleMesh = instanced('candle', candles.map((c) => ({ x: c.x, y: c.y, z: c.z, ry: c.phase, sx: CANDLE_SCALE, sy: CANDLE_SCALE, sz: CANDLE_SCALE })));
  if (candleMesh) {
    candleMesh.castShadow = false;
    candleMesh.frustumCulled = false;
  }
  let candleHalo: { pos: THREE.BufferAttribute; mat: THREE.PointsMaterial } | null = null;
  if (halo && candles.length) {
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(candles.length * 3), 3);
    geo.setAttribute('position', pos);
    const mat = new THREE.PointsMaterial({ map: halo, color: '#ffb866', size: 1.1, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    owned.push(geo, mat);
    root.add(points);
    candleHalo = { pos, mat };
  }
  const CANDLE_TOP = 0.2 * CANDLE_SCALE; // 光暈在燭芯

  // 飛過的貓頭鷹（外觀第二輪）：每隻複製一份（變形目標權重各自的）、各自一個 AnimationMixer 拍翅；軌跡照電腦時間（magic.ts 的 owlAt）
  const owls: { obj: THREE.Object3D; mixer: THREE.AnimationMixer | null }[] = [];
  if (kit.owl) {
    kit.owl.scene.updateMatrixWorld(true); // 節點本身有縮放，不先更新的話量到的是原始幾何大小
    const box = new THREE.Box3().setFromObject(kit.owl.scene);
    const span = Math.max(1e-6, box.max.x - box.min.x);
    for (let i = 0; i < OWL_COUNT; i++) {
      const body = kit.owl.scene.clone(true);
      body.scale.setScalar(OWL_SPAN / span);
      const obj = new THREE.Group();
      obj.add(body);
      obj.name = 'owl';
      let mixer: THREE.AnimationMixer | null = null;
      if (kit.owl.clip) {
        mixer = new THREE.AnimationMixer(body);
        mixer.clipAction(kit.owl.clip).play();
        mixer.setTime(i * 0.17); // 拍翅錯開
      }
      obj.traverse((o) => (o.frustumCulled = false));
      root.add(obj);
      owls.push({ obj, mixer });
    }
  }
  let lastT: number | null = null;
  const affected = new Map<Lantern, RuinMark>();
  const swallowed = new Map<number, { start: THREE.Vector3; hole: RuinMark }>();
  let holes: RuinMark[] = [];

  const update = (t: number) => {
    const wall = Date.now() / 1000;
    const float = (item: Lantern, y: number, scale: number) => {
      const hit = affected.get(item);
      pos.set(item.x, y, item.z);
      if (!hit) return scale;
      const age = wall - (hit.at ?? 0);
      if (hit.kind !== 'blackHole' || age >= ruinSeconds('implode')) return 0;
      const matrix = suctionMatrix(pos, hit, age);
      pos.applyMatrix4(matrix);
      return scale * matrix.elements[0];
    };
    if (volumes) {
      for (let i = 0; i < books.length; i++) {
        const book = books[i]!;
        const size = float(book, book.y + 0.11 * Math.sin(t + book.phase), 1);
        volumes.setMatrixAt(i, m4.compose(pos, q.setFromAxisAngle(up, book.phase + t * 0.42), scl.setScalar(size)));
      }
      volumes.instanceMatrix.needsUpdate = true;
    }
    lanterns.forEach((l, i) => {
      const size = float(l, lanternBob(l, t) + plate, LANTERN_SCALE);
      if (lanternMesh) lanternMesh.setMatrixAt(i, m4.compose(pos, q.setFromAxisAngle(up, l.phase + t * 0.15), scl.setScalar(size)));
      haloPos?.setXYZ(i, pos.x, size ? pos.y + LANTERN_MID : -999, pos.z);
    });
    if (lanternMesh) lanternMesh.instanceMatrix.needsUpdate = true;
    if (haloPos) haloPos.needsUpdate = true;
    candles.forEach((c, i) => {
      const size = float(c, candleBob(c, t) + plate, CANDLE_SCALE);
      if (candleMesh) candleMesh.setMatrixAt(i, m4.compose(pos, q.setFromAxisAngle(up, c.phase), scl.setScalar(size)));
      candleHalo?.pos.setXYZ(i, pos.x, size ? pos.y + CANDLE_TOP : -999, pos.z);
    });
    if (candleMesh) candleMesh.instanceMatrix.needsUpdate = true;
    if (candleHalo) {
      candleHalo.pos.needsUpdate = true;
      candleHalo.mat.opacity = 0.72 + Math.sin(t * 7.3) * 0.05 + Math.sin(t * 11.1) * 0.04; // 燭火微微閃
    }
    if (owls.length) {
      const now = Date.now() / 1000; // 貓頭鷹照電腦時間飛（不同步也可以，時間差不多位置就差不多）
      const dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
      owls.forEach((o, i) => {
        const p = owlAt(i, now, layout);
        o.obj.position.set(p.x, p.y + plate, p.z);
        let capture = swallowed.get(i);
        if (!capture) {
          const hole = holes.find(m => wall - m.at! < ruinSeconds('implode') && o.obj.position.distanceTo(m) <= m.r);
          if (hole) {
            capture = { start: o.obj.position.clone(), hole };
            swallowed.set(i, capture);
          }
        }
        o.obj.visible = !capture || wall - capture.hole.at! < ruinSeconds('implode');
        if (!o.obj.visible) return;
        if (capture) {
          const matrix = suctionMatrix(capture.start, capture.hole, wall - capture.hole.at!);
          o.obj.position.copy(capture.start).applyMatrix4(matrix);
          o.obj.scale.setScalar(matrix.elements[0]);
        } else o.obj.scale.setScalar(1);
        o.obj.rotation.set(0, p.yaw, p.bank, 'YXZ');
        o.mixer?.update(dt);
      });
    }
    lastT = t;
  };
  update(0);
  return {
    root,
    update,
    applyMarks(marks) {
      affected.clear();
      holes = marks.filter(m => m.kind === 'blackHole' && m.at !== undefined);
      if (!holes.length) swallowed.clear();
      for (const l of lanterns) {
        const hit = marks.find(m => breaksLantern(m, l.x, l.z));
        if (hit) affected.set(l, hit);
      }
      for (const c of [...candles, ...books]) {
        const hole = holes.find(m => breaksLantern(m, c.x, c.z));
        if (hole) affected.set(c, hole);
      }
    },
    collapse(shapes) {
      const changed = new Set<THREE.InstancedMesh>();
      for (const [key, shape] of shapes) {
        for (const { mesh, index, base } of roofs.get(key) ?? []) {
          mesh.setMatrixAt(index, shape ? m4.multiplyMatrices(shape, base) : base);
          changed.add(mesh);
        }
      }
      for (const mesh of changed) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    },
    dispose() {
      root.removeFromParent();
      for (const o of owned) o.dispose();
      for (const o of owls) o.mixer?.stopAllAction(); // 複製的貓頭鷹共用原件的幾何材質，由 disposeMagicKit 放
    }
  };
}

// ── 石板路（S229 外觀第二輪，主題 paving）：路面、人行道鋪 ambientCG 的石板貼圖，UV 照世界座標（相鄰的面接得起來） ──

const pavingTextures = new Map<string, THREE.Texture>();
/** 石板貼圖（相對 web/public/）：整個頁面共用一張、不釋放（兩張 512 小圖）；可重複鋪 */
export function pavingTexture(file: string): THREE.Texture {
  let tex = pavingTextures.get(file);
  if (!tex) {
    tex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}${file}`);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    pavingTextures.set(file, tex);
  }
  return tex;
}

/** 幾何（已在世界座標）的 UV 改成世界 x、z ÷ tile：一張貼圖鋪 tile 那麼大，不同塊接在一起花紋連續 */
export function worldUv(geo: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  const p = geo.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = p.getX(i) / tile;
    uv[i * 2 + 1] = -p.getZ(i) / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** 一片水平的石板地面（世界座標、朝上、y 0），給整片道路底用 */
export function pavedPlane(minX: number, maxX: number, minZ: number, maxZ: number, tile: number): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
  return worldUv(geo, tile);
}

/** 一串方塊（人行道緣）合成一塊、頂面鋪石板：位置大小同 addDecor 的 Decor（沒有旋轉） */
export function pavedBoxes(items: { x: number; y: number; z: number; sx?: number; sy?: number; sz?: number }[], tile: number): THREE.BufferGeometry | null {
  if (!items.length) return null;
  const geos = items.map((it) => new THREE.BoxGeometry(it.sx ?? 1, it.sy ?? 1, it.sz ?? 1).translate(it.x, it.y, it.z));
  const merged = mergeGeometries(geos);
  for (const g of geos) g.dispose();
  return merged ? worldUv(merged, tile) : null;
}

/**
 * 市政廣場的學院城堡（原點在廣場中心、y 0 是街區面、正面朝 +z），占地照 cityHallBodies：
 * [0] 主樓那塊放主塔（方塔加高窗尖頂、上面再疊一座六角尖塔）、四角圓塔加巫師帽尖頂、兩翼六角塔、四周城牆；
 * [1] 柱廊與大台階那塊放兩座門樓夾著城門；[2] 後方（原本夜店那塊）放一座藏書塔。
 * 每件都是 Castle Kit 零件拉伸後擺上去（同材質）。一座塔一個子群組（name 是破壞用的 key、userData 是中心與邊長），城牆跟最近的塔一組：S250 每座塔各自打得壞。
 */
export function makeMagicCastle(kit: MagicKit, bodies: Box[]): THREE.Group {
  const g = new THREE.Group();
  g.name = 'magic-castle';
  const any = kit.parts.values().next().value as MagicPartMesh | undefined;
  const mat = new THREE.MeshLambertMaterial({ map: any?.map ?? null, emissiveMap: kit.glass ?? null, emissive: kit.glass ? 0xffffff : 0 });
  let into = g;
  const tower = (key: string, x: number, z: number, size: number) => {
    into = new THREE.Group();
    into.name = `civic:${key}`;
    into.userData = { x, z, size };
    g.add(into);
  };
  const nearest = (x: number, z: number) => (into = [...g.children].sort((a, b) => Math.hypot(a.userData.x - x, a.userData.z - z) - Math.hypot(b.userData.x - x, b.userData.z - z))[0] as THREE.Group);
  const put = (part: MagicPart, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => {
    const src = kit.parts.get(part);
    if (!src) return 0;
    const mesh = new THREE.Mesh(src.geo.clone(), mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.y = ry;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    into.add(mesh);
    src.geo.computeBoundingBox();
    return src.geo.boundingBox!.max.y * sy; // 這件的高度，往上疊用
  };
  // 往上疊一座塔：段落依序擺，回塔頂高度
  const stack = (x: number, z: number, parts: [MagicPart, number, number, number][], ry = 0) => {
    let y = 0;
    for (const [part, sx, sy, sz] of parts) y += put(part, x, y, z, sx, sy, sz, ry);
    return y;
  };
  const [main, front, back] = bodies;
  if (main) {
    const cx = (main.minX + main.maxX) / 2;
    const cz = (main.minZ + main.maxZ) / 2;
    const w = main.maxX - main.minX;
    const d = main.maxZ - main.minZ;
    // 主塔：方塔三節加高窗尖頂，頂上再疊一座細高的六角尖塔
    const kw = Math.min(4.2, w * 0.32);
    const kd = Math.min(3.4, d * 0.72);
    tower('keep', cx, cz, kw);
    const top = stack(cx, cz, [['squareBase', kw, 1.4, kd], ['squareWindows', kw, 1.3, kd], ['squareWindows', kw, 1.3, kd], ['squareTopRoof', kw * 1.04, 1.5, kd * 1.04]]);
    const sw = kw * 0.42;
    let y = top - 0.6;
    for (let k = 0; k < 3; k++) y += put('hexMid', cx, y, cz, sw, 1.6, sw);
    y += put('turretRoof', cx, y, cz, sw * 1.1, 2.2, sw * 1.1);
    put('flag', cx, y - 0.1, cz, 1.1, 1.1, 1.1);
    // 四角圓塔：塔身兩節、巫師帽尖頂、頂上小三角旗
    const tr = Math.min(1.7, d * 0.36);
    const corners: [number, number][] = [[main.minX + tr / 2, main.minZ + tr / 2], [main.maxX - tr / 2, main.minZ + tr / 2], [main.minX + tr / 2, main.maxZ - tr / 2], [main.maxX - tr / 2, main.maxZ - tr / 2]];
    for (const [i, [x, z]] of corners.entries()) {
      tower(`corner${i}`, x, z, tr);
      const h = stack(x, z, [['towerRound', tr, 1.6, tr], ['towerRound', tr * 0.92, 1.4, tr * 0.92], ['towerRoundRoof', tr * 0.95, 1.35, tr * 0.95]]);
      put('pennant', x, h - 0.15, z, 0.8, 0.8, 0.8);
    }
    // 兩翼：主塔與角塔中間各一座六角塔
    const wingX = (kw / 2 + (w / 2 - tr)) / 2;
    for (const side of [-1, 1]) {
      const hw = Math.min(1.5, d * 0.32);
      tower(`wing${side}`, cx + side * wingX, cz - d * 0.15, hw);
      stack(cx + side * wingX, cz - d * 0.15, [['hexBase', hw, 1.2, hw], ['hexMid', hw, 2, hw], ['hexMid', hw, 2, hw], ['turretRoof', hw * 1.05, 1.8, hw * 1.05]]);
    }
    // 城牆：主樓那塊四邊，角塔之間每段約 1.6 一節（牆原始 1 × 1.31 × 1，厚度壓成 0.45）
    const wallH = 1.25;
    const runs: [number, number, number, number][] = [
      [main.minX + tr, main.maxX - tr, main.maxZ - 0.25, 0], // 南
      [main.minX + tr, main.maxX - tr, main.minZ + 0.25, 0], // 北
      [main.minZ + tr, main.maxZ - tr, main.minX + 0.25, 1], // 西
      [main.minZ + tr, main.maxZ - tr, main.maxX - 0.25, 1] // 東
    ];
    for (const [a, b, at, vertical] of runs) {
      const n = Math.max(1, Math.round((b - a) / 1.6));
      const seg = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const mid = a + seg * (i + 0.5);
        nearest(vertical ? at : mid, vertical ? mid : at);
        if (vertical) put('wall', at, 0, mid, 0.45, wallH, seg);
        else put('wall', mid, 0, at, seg, wallH, 0.45);
      }
    }
  }
  if (front) {
    // 城門：兩座方門樓夾著城門，門樓頂是尖塔屋頂
    const cx = (front.minX + front.maxX) / 2;
    const cz = (front.minZ + front.maxZ) / 2;
    const gw = Math.min(1.6, (front.maxZ - front.minZ) * 0.7);
    const spread = (front.maxX - front.minX) / 2 - gw / 2 - 0.2;
    for (const side of [-1, 1]) {
      tower(`gatehouse${side}`, cx + side * spread, cz, gw);
      stack(cx + side * spread, cz, [['squareBase', gw, 1.3, gw], ['squareWindows', gw * 0.95, 1.2, gw * 0.95], ['spire', gw, gw * 1.1, gw]]);
      put('banner', cx + side * (spread - gw / 2 - 0.02), 0.4, cz + gw / 2 + 0.02, 0.7, 0.75, 0.7, -Math.PI / 2);
    }
    tower('gate', cx, cz, spread * 1.4);
    put('gate', cx, 0, cz + 0.2, 3, 2.2, spread * 1.4, Math.PI / 2);
    // 門楣上的牆把兩座門樓連起來
    put('wall', cx, 2, cz, spread * 2 - gw, 0.55, 0.5);
  }
  if (back) {
    // 藏書塔：後方一座方塔，門朝北
    const cx = (back.minX + back.maxX) / 2;
    const cz = (back.minZ + back.maxZ) / 2;
    const bw = Math.min(back.maxX - back.minX, back.maxZ - back.minZ) * 0.8;
    tower('library', cx, cz, bw);
    stack(cx, cz, [['squareDoor', bw, 1.5, bw], ['squareWindows', bw, 1.4, bw], ['squareMid', bw, 1.2, bw], ['spire', bw * 1.02, bw * 1.1, bw * 1.02]], Math.PI);
  }
  return g;
}

// ── 魔法樹的光球（S229 外觀第二輪，主題 decor 的 glow）：Quaternius「Tree Light」只有一張色票，光球是裡面的亮黃色塊 ──

const glowMasks = new WeakMap<THREE.Texture, THREE.Texture | null>();
/**
 * 從色票做發光貼圖：只留偏黃的亮色（光球），其他塗黑，當 emissiveMap 用，樹幹就不會跟著亮。
 * 色票還沒解碼好、或沒有 2D canvas（測試環境）回 null，呼叫端照沒發光畫。照色票快取。
 */
export function glowMask(map: THREE.Texture | null): THREE.Texture | null {
  if (!map) return null;
  if (glowMasks.has(map)) return glowMasks.get(map)!;
  const img = map.image as CanvasImageSource & { width?: number; height?: number } | undefined;
  if (typeof document === 'undefined' || !img || !img.width || !img.height) return null;
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i]!, g = d[i + 1]!, b = d[i + 2]!;
    const yellow = r > 150 && g > 110 && b < r * 0.7;
    if (!yellow) d[i] = d[i + 1] = d[i + 2] = 0;
  }
  ctx.putImageData(data, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = map.flipY;
  tex.colorSpace = THREE.SRGBColorSpace;
  glowMasks.set(map, tex);
  return tex;
}

/** 城市入口的紫色光門。放進城市群組，跟著佈局重建與釋放。 */
export function makeMagicPortal(): THREE.Group {
  const portal = new THREE.Group();
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(2, 2.2, 0.26, 12),
    new THREE.MeshStandardMaterial({ color: '#48405d', roughness: 0.86 })
  );
  pedestal.position.y = 0.13;
  portal.add(pedestal);

  const frame = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.19, 12, 48),
    new THREE.MeshStandardMaterial({ color: '#716091', emissive: '#663dc0', emissiveIntensity: 0.8 })
  );
  const light = new THREE.Mesh(
    new THREE.TorusGeometry(1.36, 0.045, 8, 48),
    new THREE.MeshBasicMaterial({ color: '#dfb8ff' })
  );
  const veil = new THREE.Mesh(
    new THREE.CircleGeometry(1.37, 48),
    new THREE.MeshBasicMaterial({ color: '#9955ef', transparent: true, opacity: 0.56, depthWrite: false, side: THREE.DoubleSide })
  );
  for (const part of [frame, light, veil]) part.position.y = 1.9;
  portal.add(frame, light, veil);
  return portal;
}

/** 原創競速飛天掃把。北向為柄尖，束枝和黃銅箍在尾端。 */
export function makeFlyingBroom() {
  const obj = new THREE.Group();
  const frame = new THREE.Group();
  frame.scale.setScalar(0.48);
  obj.add(frame);
  const seat = new THREE.Object3D();
  seat.name = 'broom-seat';
  seat.position.set(0, 0.32, -0.15);
  frame.add(seat);
  const wood = new THREE.MeshStandardMaterial({ color: '#412341', roughness: 0.48 });
  const brass = new THREE.MeshStandardMaterial({ color: '#ffca70', emissive: '#713608', metalness: 0.65, roughness: 0.3 });
  const twigs = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const handle = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.24, -0.74), new THREE.Vector3(0, 0.28, -0.15),
    new THREE.Vector3(0, 0.33, 0.62), new THREE.Vector3(0, 0.47, 1.05)
  ]), 20, 0.045, 8), wood);
  frame.add(handle);
  const branches: THREE.BufferGeometry[] = [];
  const base = new THREE.Color('#562c21'), tip = new THREE.Color('#ffd27e');
  for (let i = 0; i < 19; i++) {
    const angle = i * 2.39996;
    const radius = 0.045 * Math.sqrt(i);
    const from = new THREE.Vector3(Math.cos(angle) * radius * 0.46, 0.24 + Math.sin(angle) * radius * 0.27, -0.52);
    const to = new THREE.Vector3(Math.cos(angle) * radius, 0.21 + Math.sin(angle) * radius * 0.6, -1.19 + (i % 4) * 0.05);
    const branch = new THREE.CylinderGeometry(0.009, 0.023, from.distanceTo(to), 5);
    const vertices = branch.getAttribute('position');
    const colors = new Float32Array(vertices.count * 3);
    for (let v = 0; v < vertices.count; v++) {
      (vertices.getY(v) > 0 ? tip : base).toArray(colors, v * 3);
    }
    branch.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mid = from.clone().lerp(to, 0.5);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    branches.push(branch.applyQuaternion(rotation).translate(mid.x, mid.y, mid.z));
  }
  frame.add(new THREE.Mesh(mergeGeometries(branches), twigs));
  const collars = [-0.57, -0.68].map(z => new THREE.TorusGeometry(0.09, 0.018, 8, 18).translate(0, 0.24, z));
  frame.add(new THREE.Mesh(mergeGeometries(collars), brass));
  obj.traverse((part) => {
    if (part instanceof THREE.Mesh) {
      part.castShadow = true;
      part.userData.own = true;
    }
  });
  return { obj, rotor: new THREE.Object3D(), tail: new THREE.Object3D() };
}
