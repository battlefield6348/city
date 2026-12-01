// 外部飛機模型（S41，Poly Pizza CC-BY）的共用處理：載入後先轉正、縮放、擺原點（一次），每台再各自複製幾何與材質
// （殘骸要把顏色換成燒黑、dropModel 會釋放，不能共用）。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** 載入的一塊模型（CityScene 的 KitMesh 也符合）。 */
export interface ModelPart {
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null;
  color: THREE.Color;
}

/**
 * 轉正與縮放的矩陣：先繞 y 轉 yaw（把機頭轉到 +z），再縮放到 z 方向長 length；
 * 原點放在 center（轉完、縮放前的 x、z；沒給是外框中心），最低點在 y = 0。
 */
export function fitMatrix(parts: ModelPart[], yaw: number, length: number, center?: { x: number; z: number }): THREE.Matrix4 {
  const rot = new THREE.Matrix4().makeRotationY(yaw);
  const box = new THREE.Box3();
  for (const p of parts) {
    p.geo.computeBoundingBox();
    box.union(p.geo.boundingBox!.clone().applyMatrix4(rot));
  }
  const s = length / (box.max.z - box.min.z);
  const cx = center?.x ?? (box.min.x + box.max.x) / 2;
  const cz = center?.z ?? (box.min.z + box.max.z) / 2;
  return new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(-cx, -box.min.y, -cz)).multiply(rot);
}

/** 把三個頂點都符合 pick 的三角形切出來：回 [剩下的, 切出來的]（非索引幾何）。 */
export function splitTriangles(geo: THREE.BufferGeometry, pick: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => boolean) {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  const pos = flat.getAttribute('position');
  const names = Object.keys(flat.attributes);
  const out = [names.map(() => [] as number[]), names.map(() => [] as number[])];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  for (let t = 0; t < pos.count; t += 3) {
    v.forEach((p, k) => p.fromBufferAttribute(pos, t + k));
    const dst = out[pick(...v) ? 1 : 0]!;
    names.forEach((n, i) => {
      const a = flat.getAttribute(n);
      for (let k = t; k < t + 3; k++) for (let c = 0; c < a.itemSize; c++) dst[i]!.push(a.getComponent(k, c));
    });
  }
  if (flat !== geo) flat.dispose();
  return out.map((arrs) => {
    const g = new THREE.BufferGeometry();
    names.forEach((n, i) => g.setAttribute(n, new THREE.Float32BufferAttribute(arrs[i]!, geo.getAttribute(n).itemSize)));
    return g;
  }) as [THREE.BufferGeometry, THREE.BufferGeometry];
}

/**
 * 只留 y 在 [lo, hi] 之間的部分（非索引幾何）：跨過邊界的三角形照平面裁開，所有屬性線性內插。
 * 疊樓用：轉角柱、核心這種長的垂直面一路跨過好幾層，只挑整個三角形的話會缺一塊。
 */
export function sliceY(geo: THREE.BufferGeometry, lo: number, hi: number): THREE.BufferGeometry {
  const flat = geo.index ? geo.toNonIndexed() : geo;
  const names = Object.keys(flat.attributes);
  const attrs = names.map((n) => flat.getAttribute(n));
  const pos = flat.getAttribute('position');
  const out = names.map(() => [] as number[]);
  type V = { y: number; d: number[][] }; // d：每個屬性的分量
  const vert = (k: number): V => ({ y: pos.getY(k), d: attrs.map((a) => Array.from({ length: a.itemSize }, (_, c) => a.getComponent(k, c))) });
  const lerp = (a: V, b: V, t: number): V => ({ y: a.y + (b.y - a.y) * t, d: a.d.map((arr, i) => arr.map((v, c) => v + (b.d[i]![c]! - v) * t)) });
  // Sutherland–Hodgman：對一個水平面裁（keep 留哪一邊），交點的 y 直接設成 y0，不留浮點誤差
  const clip = (poly: V[], y0: number, keep: (y: number) => boolean) => {
    const res: V[] = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length]!;
      if (keep(a.y)) res.push(a);
      if (keep(a.y) !== keep(b.y)) {
        const v = lerp(a, b, (y0 - a.y) / (b.y - a.y));
        v.d[names.indexOf('position')]![1] = y0;
        res.push({ ...v, y: y0 });
      }
    });
    return res;
  };
  for (let t = 0; t < pos.count; t += 3) {
    let poly = [vert(t), vert(t + 1), vert(t + 2)];
    poly = clip(clip(poly, lo, (y) => y >= lo), hi, (y) => y <= hi);
    for (let k = 1; k + 1 < poly.length; k++) {
      for (const v of [poly[0]!, poly[k]!, poly[k + 1]!]) v.d.forEach((arr, i) => out[i]!.push(...arr));
    }
  }
  if (flat !== geo) flat.dispose();
  const g = new THREE.BufferGeometry();
  names.forEach((n, i) => g.setAttribute(n, new THREE.Float32BufferAttribute(out[i]!, attrs[i]!.itemSize)));
  return g;
}

/** 一台的模型：每塊複製幾何、建自己的 Lambert 材質；recolor 可以換顏色（客機的航空公司色）。 */
export function partsObject(parts: ModelPart[], recolor?: (c: THREE.Color) => THREE.Color | null): THREE.Group {
  const g = new THREE.Group();
  for (const p of parts) {
    const m = new THREE.Mesh(p.geo.clone(), new THREE.MeshLambertMaterial({ map: p.map, color: recolor?.(p.color) ?? p.color }));
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

export function disposeParts(parts: ModelPart[]) {
  for (const p of parts) {
    p.geo.dispose();
    p.map?.dispose();
  }
}

/**
 * 把 root 底下不會動的零件照材質合併成一塊（2026-11-12 效能：變身時軍隊 27 台、274 塊零件，每塊一次繪製呼叫，陰影再一次）。
 * keep 裡的子樹（會轉、會收的旋翼、起落架、砲塔）與骨架網格不動；材質（種類、顏色、貼圖、透明、雙面）與頂點屬性都一樣的才併在一起，
 * 合併後用第一塊的材質、其他的材質放掉。外觀與位置不變（各塊照它相對 root 的矩陣烘進頂點）。回傳合併後少了幾塊。
 */
export function mergeStatic(root: THREE.Object3D, keep: (THREE.Object3D | undefined)[] = []): number {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const kept = new Set(keep.filter((k): k is THREE.Object3D => !!k));
  const groups = new Map<string, THREE.Mesh[]>();
  const walk = (o: THREE.Object3D) => {
    if (kept.has(o)) return;
    if (o instanceof THREE.Mesh && !(o instanceof THREE.SkinnedMesh) && !(o instanceof THREE.InstancedMesh) && !Array.isArray(o.material)) {
      const m = o.material as THREE.MeshLambertMaterial;
      const g = o.geometry;
      const key = [m.type, m.color?.getHexString(), m.map?.uuid, m.transparent, m.opacity, m.side, m.vertexColors, !!g.index, Object.keys(g.attributes).sort().join()].join('|');
      groups.set(key, [...(groups.get(key) ?? []), o]);
    }
    for (const c of o.children) walk(c);
  };
  walk(root);
  let saved = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => o.geometry.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)));
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!merged) continue; // 屬性對不上就照舊分開
    const first = list[0]!;
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    root.add(mesh);
    for (const o of list) {
      o.removeFromParent();
      o.geometry.dispose();
      if (o !== first && o.material !== first.material) (o.material as THREE.Material).dispose(); // 同色共用一份材質的（市政大樓）不能放，合併後的還在用
    }
    saved += list.length - 1;
  }
  return saved;
}

// 夜間窗戶燈（2026-12-01）：玻璃在 City Kit 兩包色票都是 (5, 1) 淺藍格；整片帷幕玻璃（摩天樓）每 GLASS_BAND（模型原始單位，約一層窗高）算一層
export const GLASS_CELL: [number, number] = [5, 1];
export const GLASS_BAND = 0.25;

// 每個頂點的 glassId：玻璃色格的三角形照相連（同位置算同一點）分成一扇一扇，整數部分是第幾扇，高過 2 倍 GLASS_BAND 的帷幕加 .5；
// 非玻璃的頂點是 0（shader 只在玻璃色格用它）。算在原始幾何上，clone 會帶著走
export function ensureGlassIds(geo: THREE.BufferGeometry) {
  if (geo.getAttribute('glassId')) return;
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const ids = new Float32Array(pos.count);
  geo.setAttribute('glassId', new THREE.BufferAttribute(ids, 1));
  if (!uv) return;
  const idx = geo.index;
  const tri = idx ? idx.count : pos.count;
  const at = (i: number) => (idx ? idx.getX(i) : i);
  const parent = Array.from({ length: pos.count }, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
  const join = (a: number, b: number) => (parent[find(a)] = find(b));
  const byPos = new Map<string, number>();
  const glass = new Set<number>();
  for (let t = 0; t + 2 < tri; t += 3) {
    const v = [at(t), at(t + 1), at(t + 2)];
    const u = (uv.getX(v[0]!) + uv.getX(v[1]!) + uv.getX(v[2]!)) / 3;
    const w = (uv.getY(v[0]!) + uv.getY(v[1]!) + uv.getY(v[2]!)) / 3;
    if (Math.floor(u * 8) !== GLASS_CELL[0] || Math.floor(w * 4) !== GLASS_CELL[1]) continue;
    for (const x of v) {
      glass.add(x);
      const k = `${pos.getX(x).toFixed(4)},${pos.getY(x).toFixed(4)},${pos.getZ(x).toFixed(4)}`;
      const same = byPos.get(k);
      if (same === undefined) byPos.set(k, x);
      else join(x, same);
    }
    join(v[0]!, v[1]!);
    join(v[2]!, v[1]!);
  }
  const span = new Map<number, [number, number]>();
  for (const x of glass) {
    const r = find(x);
    const s = span.get(r) ?? [Infinity, -Infinity];
    s[0] = Math.min(s[0], pos.getY(x));
    s[1] = Math.max(s[1], pos.getY(x));
    span.set(r, s);
  }
  const order = new Map([...span.keys()].map((r, i) => [r, i + 1]));
  for (const x of glass) {
    const r = find(x);
    const [lo, hi] = span.get(r)!;
    ids[x] = order.get(r)! + (hi - lo > GLASS_BAND * 2 ? 0.5 : 0);
  }
}
