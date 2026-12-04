import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 自製幾何：共用到 InstancedMesh，不依賴外部模型或貼圖。
function merge(parts: THREE.BufferGeometry[]) {
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}
export function bambooGeometry(leaves: boolean): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let stem = 0; stem < 5; stem++) {
    const angle = stem * 2.4, x = Math.cos(angle) * 0.19, z = Math.sin(angle) * 0.19;
    const height = 1.8 + stem * 0.15;
    if (!leaves) {
      // 細桿五邊、不封口（2026-12-04 效能：兩座竹林各 90 叢，原本七邊加封口佔一般城市主畫面約八成三角形）
      parts.push(new THREE.CylinderGeometry(0.018, 0.032, height, 5, 1, true).translate(x, height / 2, z));
      for (let y = 0.3; y < height; y += 0.3) parts.push(new THREE.CylinderGeometry(0.037, 0.037, 0.035, 5, 1, true).translate(x, y, z));
    } else {
      for (let tier = 0; tier < 3; tier++) for (let leaf = 0; leaf < 5; leaf++) {
        const a = angle + tier * 1.8 + leaf * 0.32;
        const blade = new THREE.SphereGeometry(1, 4, 2).scale(0.035, 0.23, 0.012);
        blade.rotateZ(0.7 + leaf * 0.2).rotateY(a);
        blade.translate(x + Math.cos(a) * (0.16 + leaf * 0.035), height - 0.12 - tier * 0.3, z + Math.sin(a) * (0.16 + leaf * 0.035));
        parts.push(blade);
      }
    }
  }
  return merge(parts);
}
export function gardenCrown(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4, r = i === 0 ? 0 : 0.43;
    parts.push(new THREE.IcosahedronGeometry(0.48 + (i % 3) * 0.06, 1).scale(1, 0.85, 1).translate(Math.cos(a) * r, (i % 3) * 0.22, Math.sin(a) * r));
  }
  return merge(parts);
}
export function gardenTrunk(): THREE.BufferGeometry {
  const parts = [new THREE.CylinderGeometry(0.1, 0.19, 1.5, 8).translate(0, 0.75, 0)];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    parts.push(new THREE.CylinderGeometry(0.035, 0.075, 0.8, 6).rotateZ(0.6).rotateY(a).translate(-Math.cos(a) * 0.18, 1.35, Math.sin(a) * 0.18));
  }
  return merge(parts);
}
