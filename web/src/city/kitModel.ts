// 外部飛機模型（S41，Poly Pizza CC-BY）的共用處理：載入後先轉正、縮放、擺原點（一次），每台再各自複製幾何與材質
// （殘骸要把顏色換成燒黑、dropModel 會釋放，不能共用）。
import * as THREE from 'three';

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
