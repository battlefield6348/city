import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { VehiclePart } from './mountainVehicles';

/**
 * 拖吊車（S191，使用者要求：用現有的皮卡加拖架）：複製皮卡的幾何與色票，車斗上加黃色吊臂、
 * 往後伸出的吊桿與吊鉤，車尾下方加托架。拖架是使用者指定加的少量方塊，車本體仍是現成模型。
 * 輸入已經 `fitVehicle` 過（車頭 +z、最低點 y 0）。
 */
export function towTruck(source: VehiclePart[]): VehiclePart[] {
  const b = new THREE.Box3();
  for (const p of source) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox!); }
  const W = b.max.x - b.min.x, L = b.max.z - b.min.z, H = b.max.y - b.min.y;
  const yellow = new THREE.Color('#e8b11c'), dark = new THREE.Color('#2b2f33'), amber = new THREE.Color('#ff9a1f');
  const box = (w: number, h: number, d: number, at: THREE.Vector3, color: THREE.Color, pitch = 0): VehiclePart => {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (pitch) geo.rotateX(pitch);
    geo.translate(at.x, at.y, at.z);
    return { geo, map: null, color: color.clone(), opacity: 1 };
  };
  const bed = b.min.y + H * 0.5, postZ = b.min.z + L * 0.28, top = b.max.y + H * 0.18, t = L * 0.045;
  const tipZ = b.min.z - L * 0.14, tipY = b.min.y + H * 0.62;
  const armLen = Math.hypot(postZ - tipZ, top - tipY), armPitch = Math.atan2(top - tipY, postZ - tipZ);
  const parts: VehiclePart[] = [
    box(W * 0.55, H * 0.08, L * 0.12, new THREE.Vector3(0, bed, postZ), dark), // 吊臂底座
    ...[-1, 1].map((s) => box(t, top - bed, t, new THREE.Vector3(s * W * 0.2, (top + bed) / 2, postZ), yellow)), // 兩根立柱
    box(W * 0.46, t, t, new THREE.Vector3(0, top, postZ), yellow), // 立柱頂橫樑
    box(t * 1.2, t * 1.2, armLen, new THREE.Vector3(0, (top + tipY) / 2, (postZ + tipZ) / 2), yellow, armPitch), // 往後下伸的吊桿
    box(t * 0.35, tipY - (b.min.y + H * 0.3), t * 0.35, new THREE.Vector3(0, (tipY + b.min.y + H * 0.3) / 2, tipZ), dark), // 吊索
    box(t * 1.4, t * 0.9, t * 0.6, new THREE.Vector3(0, b.min.y + H * 0.28, tipZ), dark), // 吊鉤
    box(t * 1.4, t, L * 0.2, new THREE.Vector3(0, b.min.y + H * 0.16, b.min.z - L * 0.06), dark), // 托架伸出桿
    box(W * 0.7, t, t * 1.6, new THREE.Vector3(0, b.min.y + H * 0.16, b.min.z - L * 0.15), yellow), // 托架橫桿
    box(W * 0.5, t * 0.8, t * 1.2, new THREE.Vector3(0, b.max.y + t * 0.4, b.min.z + L * 0.62), amber) // 車頂黃燈條
  ];
  // 同色的方塊合成一塊（效能：拖架 9 塊只剩 3 次繪製）
  const merged = [yellow, dark, amber].flatMap((c) => {
    const same = parts.filter((p) => p.color.equals(c));
    const geo = same.length ? mergeGeometries(same.map((p) => p.geo)) : null;
    same.forEach((p) => p.geo.dispose());
    return geo ? [{ geo, map: null, color: c.clone(), opacity: 1 }] : [];
  });
  return [...source.map((p) => ({ ...p, geo: p.geo.clone(), map: p.map, color: p.color.clone() })), ...merged];
}
