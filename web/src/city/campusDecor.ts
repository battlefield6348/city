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

function drawChurch(group: THREE.Group, plaza: Plaza, night: boolean) {
  const trees = plaza.decor.churchTrees as { x: number; z: number }[] | undefined;
  const fountain = plaza.decor.churchFountain as { x: number; z: number } | undefined;
  const grassRadius = plaza.decor.churchGrassRadius as number | undefined;
  if (!trees || !fountain || grassRadius === undefined) return;

  // 同一種幾何集中畫兩列樹；樹幹尺寸和 roadChurch 的碰撞方框對齊。
  const treePart = (geo: THREE.BufferGeometry, color: string, y: number, scales: [number, number, number][]) => {
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), trees.length);
    const dummy = new THREE.Object3D();
    trees.forEach((p, i) => {
      dummy.position.set(p.x, y, p.z);
      dummy.scale.set(...scales[i]!);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  const sizes = trees.map((_, i) => 0.9 + (i % 4) * 0.07);
  treePart(new THREE.CylinderGeometry(0.13, 0.19, 1.25, 7), night ? '#514333' : '#765536', 0.625, sizes.map((a) => [a, 1, a]));
  treePart(new THREE.SphereGeometry(0.95, 9, 7), night ? '#254a32' : '#4d8749', 1.9, sizes.map((a) => [a, 0.78 * a, a]));
  treePart(new THREE.SphereGeometry(0.64, 8, 6), night ? '#326340' : '#66a95a', 2.45, sizes.map((a) => [a, 0.72 * a, a]));

  const grass = new THREE.Mesh(
    new THREE.CircleGeometry(grassRadius - 0.05, 48),
    new THREE.MeshLambertMaterial({ color: night ? '#345d35' : '#65a851', side: THREE.DoubleSide })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(fountain.x, 0.035, fountain.z);
  grass.receiveShadow = true;
  group.add(grass);

  const stone = new THREE.MeshLambertMaterial({ color: night ? '#aeb5b6' : '#d8d7ce' });
  const water = new THREE.MeshPhongMaterial({ color: '#67b9cc', transparent: true, opacity: 0.72, shininess: 90, depthWrite: false, side: THREE.DoubleSide });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, y: number) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(fountain.x, y, fountain.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(1.45, 1.45, 0.3, 32), stone, 0.18);
  add(new THREE.CylinderGeometry(1.28, 1.28, 0.01, 32), water, 0.34);
  const rim = add(new THREE.TorusGeometry(1.34, 0.13, 8, 32), stone, 0.37);
  rim.rotation.x = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.25, 0.36, 0.72, 12), stone, 0.69);
  add(new THREE.CylinderGeometry(0.07, 0.1, 0.5, 10), water, 1.29);
}

const DRAW: Partial<Record<SiteKind, Draw>> = { shrine: drawShrine, church: drawChurch };

export function drawCampus(group: THREE.Group, plaza: Plaza, night: boolean) {
  DRAW[plaza.kind]?.(group, plaza, night);
}
