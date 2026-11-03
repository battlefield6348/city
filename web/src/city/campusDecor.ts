// 進園道路的裝飾（S50，Three.js）：照聖地分派，資料是 road<聖地>.ts 回傳的 decor。每座各寫自己的函式（S50-2～5 填），
// 畫在 group 裡（placeSuburbs 的郊區群組，dropSuburbs 一起釋放）
import * as THREE from 'three';

import type { ShrineDecor, ShrineSpot } from './roadShrine';
import type { Plaza, SiteKind } from './suburbs';

type Draw = (group: THREE.Group, plaza: Plaza, night: boolean) => void;

// 同色的方塊合成一個 InstancedMesh；一整排鳥居及石燈籠總共只用四個 draw call。
function drawShrine(group: THREE.Group, plaza: Plaza, night: boolean) {
  const decor = plaza.decor.shrine as ShrineDecor | undefined;
  if (!decor) return;
  type Piece = { at: ShrineSpot; x: number; y: number; z: number; w: number; h: number; d: number };
  const red: Piece[] = [], black: Piece[] = [], stone: Piece[] = [], light: Piece[] = [];
  const add = (list: Piece[], at: ShrineSpot, x: number, y: number, z: number, w: number, h: number, d: number) => list.push({ at, x, y, z, w, h, d });
  for (const at of decor.torii) {
    for (const side of [-1, 1]) {
      add(red, at, side, 1.13, 0, 0.16, 2.12, 0.16); // 柱
      add(black, at, side, 0.11, 0, 0.24, 0.22, 0.24); // 黑柱礎
    }
    add(red, at, 0, 2.27, 0, 2.45, 0.22, 0.28); // 笠木
    add(red, at, 0, 1.66, 0, 2.12, 0.13, 0.14); // 貫
  }
  for (const at of decor.lanterns) {
    add(stone, at, 0, 0.35, 0, 0.13, 0.7, 0.13); // 燈柱
    add(stone, at, 0, 0.93, 0, 0.43, 0.14, 0.43); // 笠
    add(light, at, 0, 0.76, 0, 0.25, 0.25, 0.25); // 火袋
  }
  const draw = (pieces: Piece[], color: string, glow = false) => {
    if (!pieces.length) return;
    const mesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color }),
      pieces.length
    );
    const matrix = new THREE.Matrix4(), q = new THREE.Quaternion(), scale = new THREE.Vector3(), pos = new THREE.Vector3();
    pieces.forEach((part, i) => {
      const { at } = part;
      const cos = Math.cos(at.heading), sin = Math.sin(at.heading);
      pos.set(at.x + part.x * cos + part.z * sin, part.y, at.z - part.x * sin + part.z * cos);
      q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, at.heading);
      scale.set(part.w, part.h, part.d);
      mesh.setMatrixAt(i, matrix.compose(pos, q, scale));
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = !glow;
    group.add(mesh);
  };
  draw(red, night ? '#a92319' : '#df321e');
  draw(black, '#202023');
  draw(stone, night ? '#70716d' : '#a7a9a2');
  draw(light, night ? '#ffcb74' : '#e6dec4', night);
}

const DRAW: Partial<Record<SiteKind, Draw>> = { shrine: drawShrine };

export function drawCampus(group: THREE.Group, plaza: Plaza, night: boolean) {
  DRAW[plaza.kind]?.(group, plaza, night);
}
