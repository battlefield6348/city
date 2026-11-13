// 八卦山纜車的樣子（S122）：車廂是 Poly Pizza「Cable Car」by Bruno Oliveira、支柱與吊桿吊輪是「Ski lift pole」by Poly by Google
// （都是 CC-BY 3.0，作者寫在 public/models/poly-pizza/License.txt）。載入後 gondolaKit 切好、改色、縮放一次，每台車廂各自 clone。
// 模型還沒載好（或載入失敗）時只畫站房、纜繩，不畫車廂與支柱。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CABIN, cableAt, cabinAt, GONDOLA_CABINS, GONDOLA_LANE, type Gondola } from './gondola';
import { partsObject, sliceY, splitTriangles, type ModelPart } from './kitModel';

export interface GondolaKit {
  /** 車廂（不含車門），車廂局部座標：地板 y = 0、+x 是車門那面、+z 往山頂 */
  body: ModelPart[];
  /** 兩片車門（關著的位置）；開門時沿 −z 滑開、疊在旁邊的牆外 */
  leaves: [ModelPart[], ModelPart[]];
  /** 支柱上半（橫擔與吊輪）：纜繩中心在原點、y = 0 是纜繩高度 */
  poleTop: ModelPart[];
  /** 支柱柱身：y 從 −1 到 0（每根照高度拉長） */
  poleShaft: ModelPart[];
  /** 吊桿：y 從 0 到 1（照長度拉長）；吊輪：中心在原點 */
  rod: ModelPart[];
  grip: ModelPart[];
}

// ---- 車廂模型（原始座標：長邊在 x、高 y、寬 z；單位約 1.27 × 0.92 × 0.72） ----
// 輪子與黑色立柱（純黑）在 y < −0.39、灰色底板在 −0.39～−0.34、地板 −0.342～−0.302、車身從 −0.34 往上。
const CUT_Y = -0.345; // 留著地板底面（從下面看才不會透空），底板、輪子整個丟掉
const FLOOR_Y = -0.302; // 地板面：對到車廂局部 y = 0
/** 原始模型 → 車廂局部的縮放（長、高、寬），gondola.ts 的 CABIN 尺寸照這個算 */
const CABIN_SCALE = { len: 1.35, up: 1.2, wide: 1.6 };
// 車門：原始模型 +z 那面原本是開放的上車口（x −0.47～−0.195），加寬到 −0.05、上到窗頂，兩片門從同一面的牆切一段複製過來
const DOOR = { x: [-0.47, -0.05], y: [-Infinity, 0.24], z: [0.2, Infinity] } as const;
const LEAF_SRC = { x: [0.14, 0.35], y: [-Infinity, 0.24], z: [0.2, Infinity] } as const; // 下半是整片車身、上半是窗（避開長椅、名牌）
const LEAF_SHIFT = [-0.4, -0.61]; // 兩片門關著時從 LEAF_SRC 平移多少（各蓋車門的一半）
// −z 那面另一頭的開放上車口（x 0.145～0.42）補成牆：從同一面旁邊切一段複製過來
const GAP_B = { x: [0.145, 0.42], y: [-Infinity, 0.24], z: [-Infinity, -0.2] } as const;
const FILL_B = { x: [-0.13, 0.145], y: [-Infinity, 0.24], z: [-Infinity, -0.2] } as const;
/** 開門時每片沿 −z（局部）滑多遠、往外推多少（疊在牆外不打架） */
export const LEAF_OPEN = [0.21 * CABIN_SCALE.len, 0.42 * CABIN_SCALE.len];
const LEAF_OUT = [0.012 * CABIN_SCALE.wide, 0.024 * CABIN_SCALE.wide];

/** 配色（使用者要求改色，S122 選米白＋墨綠，山區纜車常見、跟城市的淡色系搭） */
export const CABIN_COLORS = { cream: '#ece4d0', green: '#36574a', roof: '#3f5f51', wood: '#a88b62', plate: '#c9a95c' };
const BELT_Y = -0.02; // 車身這高度以下（腰板）塗墨綠、以上米白

type Kind = 'paint' | 'black' | 'chassis' | 'floor' | 'wood' | 'roof' | 'plate' | 'lamp' | 'glass';
// 原始模型照材質顏色分（glTF 的 baseColorFactor，線性空間）
const KINDS: [Kind, [number, number, number]][] = [
  ['paint', [0.91, 0.05, 0.03]], ['paint', [1, 0.09, 0.01]], ['black', [0.01, 0.01, 0.01]], ['chassis', [0.19, 0.28, 0.34]],
  ['floor', [0.06, 0.1, 0.13]], ['wood', [0.74, 0.33, 0.06]], ['roof', [1, 0.61, 0.25]], ['plate', [1, 0.83, 0.04]], ['lamp', [1, 1, 1]]
];
function kindOf(p: ModelPart & { opacity?: number }): Kind {
  if ((p.opacity ?? 1) < 1) return 'glass';
  let best: Kind = 'paint', d = Infinity;
  for (const [k, c] of KINDS) {
    const e = (p.color.r - c[0]) ** 2 + (p.color.g - c[1]) ** 2 + (p.color.b - c[2]) ** 2;
    if (e < d) [best, d] = [k, e];
  }
  return best;
}

type Range = readonly [number, number];
type Box = { x: Range; y: Range; z: Range };
/** 沿某一軸只留 [lo, hi]（借 sliceY：先把那一軸轉到 y，切完轉回來；法線一起轉） */
function slice(geo: THREE.BufferGeometry, axis: 'x' | 'y' | 'z', lo: number, hi: number) {
  if (axis === 'y') return sliceY(geo, lo, hi);
  const g = geo.clone();
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else g.rotateX(-Math.PI / 2);
  const out = sliceY(g, lo, hi);
  g.dispose();
  if (axis === 'x') out.rotateZ(-Math.PI / 2);
  else out.rotateX(Math.PI / 2);
  return out;
}
function inBox(geo: THREE.BufferGeometry, b: Box) {
  const x = slice(geo, 'x', ...b.x), y = slice(x, 'y', ...b.y), z = slice(y, 'z', ...b.z);
  x.dispose(); y.dispose();
  return z;
}
function merge(parts: THREE.BufferGeometry[]) {
  const live = parts.filter((g) => g.getAttribute('position').count > 0);
  const out = live.length ? mergeGeometries(live) : parts[0]!.clone();
  parts.forEach((g) => g.dispose());
  return out;
}
/** 方盒外面的部分（切成六塊再合起來） */
function outBox(geo: THREE.BufferGeometry, b: Box) {
  const mid = slice(geo, 'x', ...b.x), midY = slice(mid, 'y', ...b.y);
  const out = merge([
    slice(geo, 'x', -Infinity, b.x[0]), slice(geo, 'x', b.x[1], Infinity),
    slice(mid, 'y', -Infinity, b.y[0]), slice(mid, 'y', b.y[1], Infinity),
    slice(midY, 'z', -Infinity, b.z[0]), slice(midY, 'z', b.z[1], Infinity)
  ]);
  mid.dispose(); midY.dispose();
  return out;
}
const empty = (g: THREE.BufferGeometry) => g.getAttribute('position').count === 0;

/** 原始模型 → 車廂局部：地板面放到 y = 0、照 CABIN_SCALE 縮放、轉 90 度讓長邊順著纜繩（原始 +z 那面變成 +x 的車門那面） */
function cabinMatrix() {
  return new THREE.Matrix4().makeRotationY(Math.PI / 2)
    .multiply(new THREE.Matrix4().makeScale(CABIN_SCALE.len, CABIN_SCALE.up, CABIN_SCALE.wide))
    .multiply(new THREE.Matrix4().makeTranslation(0, -FLOOR_Y, 0));
}

function cabinParts(raw: (ModelPart & { opacity?: number })[]) {
  const body: ModelPart[] = [];
  const leaves: [ModelPart[], ModelPart[]] = [[], []];
  const m = cabinMatrix();
  const color = (hex: string) => new THREE.Color(hex);
  for (const p of raw) {
    const kind = kindOf(p);
    // 使用者要求拿掉底下的輪子底盤：純黑（輪子、車身旁的黑色立柱）、灰色底板、半透明燈罩都不要，其他切掉 CUT_Y 以下
    if (kind === 'black' || kind === 'chassis' || kind === 'glass') continue;
    let geo = sliceY(p.geo, CUT_Y, Infinity);
    if (kind === 'wood') {
      // 中間背靠背的長椅拿掉，車廂裡才走得動（車尾那排長椅留著）
      const [rest, bench] = splitTriangles(geo, (...v) => v.every((q) => Math.abs(q.z) < 0.2 && Math.abs(q.x) < 0.33 && q.y < 0.05));
      bench.dispose(); geo.dispose(); geo = rest;
    }
    if (kind !== 'floor') {
      // 挖車門、補另一頭的開口；門片與補牆從同一面的牆複製（名牌不複製）
      const wall = kind === 'plate' ? null : inBox(geo, { x: LEAF_SRC.x, y: LEAF_SRC.y, z: LEAF_SRC.z });
      const fill = kind === 'plate' ? null : inBox(geo, { x: FILL_B.x, y: FILL_B.y, z: FILL_B.z });
      const cut1 = outBox(geo, DOOR);
      const cut2 = outBox(cut1, GAP_B);
      cut1.dispose(); geo.dispose();
      geo = fill && !empty(fill) ? merge([cut2, fill.translate(GAP_B.x[0] - FILL_B.x[0], 0, 0)]) : cut2;
      if (wall && !empty(wall)) {
        LEAF_SHIFT.forEach((dx, i) => leaves[i as 0 | 1].push(...recolor(kind, wall.clone().translate(dx, 0, 0).applyMatrix4(m), p)));
      }
      wall?.dispose();
    }
    body.push(...recolor(kind, geo.applyMatrix4(m), p));
  }
  return { body, leaves };

  // 改色：紅色車身腰線以下墨綠、以上米白；窗框木頭調淡、車頂換深綠、名牌換暗金；地板、車燈不動
  function recolor(kind: Kind, geo: THREE.BufferGeometry, p: ModelPart): ModelPart[] {
    if (kind === 'paint') {
      const belt = (BELT_Y - FLOOR_Y) * CABIN_SCALE.up; // 已經換到局部座標
      const lo = sliceY(geo, -Infinity, belt), hi = sliceY(geo, belt, Infinity);
      geo.dispose();
      return [{ geo: lo, map: null, color: color(CABIN_COLORS.green) }, { geo: hi, map: null, color: color(CABIN_COLORS.cream) }].filter((q) => !empty(q.geo));
    }
    const c = kind === 'wood' ? color(CABIN_COLORS.wood) : kind === 'roof' ? color(CABIN_COLORS.roof) : kind === 'plate' ? color(CABIN_COLORS.plate) : p.color.clone();
    return [{ geo, map: p.map, color: c }];
  }
}

// ---- 支柱模型（原始單位：高約 872、吊輪在 x ±155、纜繩高約 302） ----
const POLE_CABLE_X = 155;
const POLE_CABLE_Y = 302;
const POLE_NECK = 250; // 這高度以上是橫擔與吊輪（照比例縮），以下是柱身（照高度拉長）
const SHAFT_FAT = 1.3; // 柱身拉很長，加粗一點才不會像竹竿

function poleParts(raw: (ModelPart & { name?: string })[]) {
  const s = GONDOLA_LANE / POLE_CABLE_X;
  const pillar = raw.find((p) => p.name?.startsWith('Pillar'));
  const rollers = raw.filter((p) => p.name?.startsWith('Roller'));
  if (!pillar) throw new Error('支柱模型少了 Pillar');
  const top = new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(0, -POLE_CABLE_Y, 0));
  const span = POLE_NECK + 431.6; // 柱身原始高度（底在 −431.6）
  const shaft = new THREE.Matrix4().makeScale(s * SHAFT_FAT, 1 / span, s * SHAFT_FAT).multiply(new THREE.Matrix4().makeTranslation(0, -POLE_NECK, 0));
  const poleTop: ModelPart[] = [{ geo: sliceY(pillar.geo, POLE_NECK, Infinity).applyMatrix4(top), map: pillar.map, color: pillar.color.clone() }];
  for (const r of rollers) poleTop.push({ geo: r.geo.clone().applyMatrix4(top), map: r.map, color: r.color.clone() });
  const poleShaft: ModelPart[] = [{ geo: sliceY(pillar.geo, -Infinity, POLE_NECK).applyMatrix4(shaft), map: pillar.map, color: pillar.color.clone() }];
  // 吊桿：柱身中段（一根管子）縮細、y 0～1；吊輪：一顆吊輪縮小、中心在原點
  const rodSrc = sliceY(pillar.geo, -300, 200);
  const rodK = 0.05 / 60;
  const rod: ModelPart[] = [{ geo: rodSrc.applyMatrix4(new THREE.Matrix4().makeScale(rodK, 1 / 500, rodK).multiply(new THREE.Matrix4().makeTranslation(0, 300, 13.5))), map: pillar.map, color: pillar.color.clone() }];
  const grip: ModelPart[] = [];
  const r0 = rollers[0];
  if (r0) {
    const g = r0.geo.clone();
    g.computeBoundingBox();
    const c = g.boundingBox!.getCenter(new THREE.Vector3());
    grip.push({ geo: g.translate(-c.x, -c.y, -c.z).scale(s * 1.2, s * 1.2, s * 1.2), map: r0.map, color: r0.color.clone() });
  }
  return { poleTop, poleShaft, rod, grip };
}

/** 載入的兩個模型 → 切好的纜車零件（載入時做一次） */
export function gondolaKit(cabin: (ModelPart & { opacity?: number })[], pole: (ModelPart & { name?: string })[]): GondolaKit {
  return { ...cabinParts(cabin), ...poleParts(pole) };
}
export function disposeGondolaKit(kit: GondolaKit) {
  for (const p of [...kit.body, ...kit.leaves.flat(), ...kit.poleTop, ...kit.poleShaft, ...kit.rod, ...kit.grip]) p.geo.dispose();
  // 貼圖只有支柱那張，幾份共用同一個
  new Set([...kit.poleTop, ...kit.poleShaft, ...kit.rod, ...kit.grip].map((p) => p.map)).forEach((m) => m?.dispose());
}

type Cabin = { root: THREE.Group; leaves: THREE.Object3D[] };

export class GondolaModel {
  readonly root = new THREE.Group();
  private cabins: Cabin[] = [];
  constructor(readonly route: Gondola, kit: GondolaKit | null) {
    // 站房：沿用原本的月台地板、四根柱子與頂棚（最小化，沒有合適的模型）
    for (const stop of route.stops) {
      const g = new THREE.Group(); g.position.set(stop.x, stop.y, stop.z); g.rotation.y = route.heading; this.root.add(g);
      this.box(g, '#b3a78c', 6, 0.12, 5, 0, 0.06, 0);
      for (const x of [-2.5, 2.5]) for (const z of [-2, 2]) this.box(g, '#776b58', 0.18, 2.9, 0.18, x, 1.5, z);
      const roof = this.box(g, '#53756d', 6.6, 0.18, 5.6, 0, 3, 0);
      roof.userData.walkSurface = true;
      roof.userData.landingTarget = stop.exit;
    }
    const L = GONDOLA_LANE;
    if (kit) {
      // 中間的支柱：橫擔照比例、柱身從地面拉到橫擔底下
      for (let i = 1; i < route.poles.length - 1; i++) {
        const p = route.poles[i]!;
        const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = route.heading; this.root.add(g);
        g.add(partsObject(kit.poleTop));
        const shaft = partsObject(kit.poleShaft);
        const neck = (POLE_CABLE_Y - POLE_NECK) * (L / POLE_CABLE_X);
        shaft.position.y = -neck;
        shaft.scale.y = Math.max(0.5, p.y - neck - p.ground + 0.2);
        g.add(shaft);
      }
    }
    // 纜繩：上下行兩條，兩站各用半圈接起來（迴轉輪）
    const mat = new THREE.LineBasicMaterial({ color: '#4a5b56' });
    const h = route.heading, sx = Math.cos(h), sz = -Math.sin(h), ax = Math.sin(h), az = Math.cos(h);
    const pts: THREE.Vector3[] = [];
    const at = (u: number, lane: number, along = 0) => {
      const p = cableAt(route, u);
      return new THREE.Vector3(p.x + sx * lane + ax * along, p.y, p.z + sz * lane + az * along);
    };
    for (let i = 0; i <= 160; i++) pts.push(at(i / 160, L));
    for (let i = 1; i < 16; i++) pts.push(at(1, L * Math.cos((i / 16) * Math.PI), L * Math.sin((i / 16) * Math.PI)));
    for (let i = 160; i >= 0; i--) pts.push(at(i / 160, -L));
    for (let i = 1; i <= 16; i++) pts.push(at(0, -L * Math.cos((i / 16) * Math.PI), -L * Math.sin((i / 16) * Math.PI)));
    this.root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    if (!kit) return;
    for (let i = 0; i < GONDOLA_CABINS; i++) {
      const g = new THREE.Group(); this.root.add(g);
      g.add(partsObject(kit.body));
      const leaves = kit.leaves.map((l) => partsObject(l));
      leaves.forEach((l) => g.add(l));
      // 吊桿：車頂中央往上接到纜繩，頂上一顆吊輪
      const rod = partsObject(kit.rod);
      rod.position.y = CABIN.roof - 0.02;
      rod.scale.y = CABIN.hang - CABIN.roof + 0.02;
      g.add(rod);
      const grip = partsObject(kit.grip);
      grip.position.y = CABIN.hang + 0.02;
      g.add(grip);
      g.userData.mover = true; // 會動：不進靜態陰影圖（S135）
      this.cabins.push({ root: g, leaves });
    }
  }
  private box(g: THREE.Group, color: string, w: number, h: number, d: number, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color })); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m;
  }
  /** 車廂 id 的群組（車廂局部座標換世界用；模型還沒載好是 undefined） */
  cabin(id: number) {
    return this.cabins[id]?.root;
  }
  update(now: number) {
    this.cabins.forEach((c, i) => {
      const p = cabinAt(this.route, now, i);
      c.root.position.set(p.x, p.y, p.z);
      c.root.rotation.y = p.heading;
      // 車門：兩片沿 −z 滑開（第二片滑比較遠，疊在第一片外面），開門時往外推一點才不會跟牆打架
      c.leaves.forEach((l, k) => {
        const e = p.doors * p.doors * (3 - 2 * p.doors);
        l.position.set(e > 0 ? LEAF_OUT[k]! : 0, 0, -LEAF_OPEN[k]! * e);
      });
      c.root.updateMatrixWorld();
    });
  }
}
