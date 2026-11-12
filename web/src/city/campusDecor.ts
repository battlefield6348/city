import { markShrine } from './pixel/ShrinePixel';
import { gardenCrown, gardenTrunk } from './vegetation';
import { markPixelTree } from './pixel/treesPixel';
// 進園道路的裝飾（S50，Three.js）：照聖地分派，資料是 road<聖地>.ts 回傳的 decor。每座各寫自己的函式（S50-2～5 填），
// 畫在 group 裡（placeSuburbs 的郊區群組，dropSuburbs 一起釋放）
import * as THREE from 'three';

import type { ColorKind } from './season';
import type { ShrineDecor, ShrineSpot } from './roadShrine';
import type { PyramidDecor } from './roadPyramid';
import type { Plaza, RoadPt, SiteKind } from './suburbs';
import type { MazuRoadDecor } from './roadMazu';




/** 季節顏色（S85）：`CityScene.tone`，沒有季節時不改。 */
export type Tone = (hex: string, kind: ColorKind, variant?: number) => string;
type Draw = (group: THREE.Group, plaza: Plaza, night: boolean, tone: Tone) => void;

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
    group.add(markShrine(mesh));
  };
  draw(red, night ? '#a92319' : '#df321e');
  draw(black, '#202023');
  draw(stone, night ? '#70716d' : '#a7a9a2');
  draw(light, night ? '#ffcb74' : '#e6dec4', night);
}

function drawChurch(group: THREE.Group, plaza: Plaza, night: boolean, tone: Tone) {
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
    group.add(markPixelTree(mesh)); // 2D 改畫像素樹（pixel/treesPixel.ts），這份藏起來
  };
  const sizes = trees.map((_, i) => 0.9 + (i % 4) * 0.07);
  treePart(gardenTrunk(), night ? '#514333' : '#765536', 0, sizes.map((a) => [a, 1, a]));
  treePart(gardenCrown(), tone(night ? '#254a32' : '#4d8749', 'leaf', 0), 1.9, sizes.map((a) => [a, 0.78 * a, a]));
  treePart(gardenCrown().scale(0.65, 0.65, 0.65), tone(night ? '#326340' : '#66a95a', 'leaf', 1), 2.45, sizes.map((a) => [a, 0.72 * a, a]));

  const grass = new THREE.Mesh(
    new THREE.CircleGeometry(grassRadius - 0.05, 48),
    new THREE.MeshLambertMaterial({ color: tone(night ? '#345d35' : '#65a851', 'grass'), side: THREE.DoubleSide })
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

function drawPyramid(group: THREE.Group, plaza: Plaza, night: boolean) {
  const { path, sand, w } = plaza.decor as unknown as PyramidDecor;
  const duneMat = new THREE.MeshLambertMaterial({ color: night ? '#826b43' : '#d7b371' });
  const buriedMat = new THREE.MeshLambertMaterial({ color: night ? '#a08353' : '#ecd198', transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
  const rockMat = new THREE.MeshLambertMaterial({ color: night ? '#625849' : '#9f8b6d' });
  const normal = (points: RoadPt[], i: number) => {
    const a = points[Math.max(0, i - 1)]!;
    const b = points[Math.min(points.length - 1, i + 1)]!;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    return { x: -(b.z - a.z) / d, z: (b.x - a.x) / d };
  };
  // 路旁的沙丘從地面堆到道路高度，讓升高的路有連續地形。
  const moundGeo = new THREE.SphereGeometry(1, 10, 6);
  for (let i = 8; i < path.length - 8; i += 9) {
    const p = path[i]!;
    const n = normal(path, i);
    for (const side of [-1, 1]) {
      const h = p.y / 2 + 0.35;
      const mound = new THREE.Mesh(moundGeo, duneMat);
      mound.position.set(p.x + n.x * side * (w / 2 + 1.1), p.y / 2 - 0.04, p.z + n.z * side * (w / 2 + 1.1));
      mound.scale.set(1.45, h, 1.55);
      mound.receiveShadow = true;
      group.add(mound);
    }
  }
  // 沙覆片跟著道路每個取樣點的高度，蓋過柏油與標線。
  for (const strip of sand) {
    const vertices: number[] = [];
    for (let i = 0; i + 1 < strip.length; i++) {
      const a = strip[i]!;
      const b = strip[i + 1]!;
      const na = normal(strip, i);
      const nb = normal(strip, i + 1);
      const edge = (p: RoadPt, n: { x: number; z: number }, side: number) => [p.x + n.x * side * w * 0.52, p.y + 0.055, p.z + n.z * side * w * 0.52];
      const [al, ar, bl, br] = [edge(a, na, 1), edge(a, na, -1), edge(b, nb, 1), edge(b, nb, -1)];
      vertices.push(...al, ...ar, ...br, ...al, ...br, ...bl);
    }
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.computeVertexNormals();
    const cover = new THREE.Mesh(geo, buriedMat);
    cover.receiveShadow = true;
    group.add(cover);
  }
  for (const i of [18, 57, 92]) {
    const p = path[i];
    if (!p) continue;
    const n = normal(path, i);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), rockMat);
    rock.position.set(p.x + n.x * (w / 2 + 3.3), 0.2, p.z + n.z * (w / 2 + 3.3));
    rock.scale.set(1.3, 0.6, 0.9);
    group.add(rock);
  }
}

function drawMazu(group: THREE.Group, plaza: Plaza, night: boolean) {
  const d = plaza.decor.mazu as MazuRoadDecor | undefined;
  if (!d) return;
  const at = (u: number, s: number, y = 0) => new THREE.Vector3(d.origin.x + d.side.x * u + d.out.x * s, y, d.origin.z + d.side.z * u + d.out.z * s);
  const red = new THREE.MeshLambertMaterial({ color: '#ad2020' });
  const roof = new THREE.MeshLambertMaterial({ color: '#761b20' });
  const gold = new THREE.MeshLambertMaterial({ color: '#e6b54e' });
  const stone = new THREE.MeshLambertMaterial({ color: '#d3c8ae' });
  const water = new THREE.MeshPhongMaterial({ color: night ? '#163d52' : '#3285a0', shininess: 90, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
  const glow = new THREE.MeshStandardMaterial({ color: '#ca231c', emissive: night ? '#ff471a' : '#5a0d08', emissiveIntensity: night ? 1.4 : 0.2 });
  const box = (u: number, s: number, y: number, width: number, height: number, depth: number, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    mesh.position.copy(at(u, s, y));
    mesh.rotation.y = Math.atan2(d.out.x, d.out.z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const span = (u0: number, s0: number, y0: number, u1: number, s1: number, y1: number, thick: number, mat: THREE.Material) => {
    const a = at(u0, s0, y0);
    const b = at(u1, s1, y1);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(thick, a.distanceTo(b), thick), mat);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize());
    mesh.castShadow = true;
    group.add(mesh);
  };

  // 門口牌樓：兩根柱子的占地與 roadMazu.props 一致，車從中間穿過。
  const column = d.width / 2 + 0.675;
  for (const sign of [-1, 1]) {
    box(sign * column, d.gateS, 1.13, 0.45, 2.26, 0.56, red);
    box(sign * column, d.gateS, 0.12, 0.7, 0.24, 0.8, stone);
    box(sign * column, d.gateS, 2.32, 0.78, 0.18, 0.75, gold);
  }
  box(0, d.gateS, 2.34, column * 2 + 0.8, 0.24, 0.63, red);
  box(0, d.gateS, 2.66, column * 2 + 1.4, 0.18, 1.05, roof);
  box(0, d.gateS, 2.77, column * 2 + 1.7, 0.08, 1.2, gold);
  box(0, d.gateS, 2.1, 1.36, 0.44, 0.1, gold);
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 160;
  const ink = signCanvas.getContext('2d');
  if (ink) {
    ink.fillStyle = '#671719';
    ink.fillRect(0, 0, 512, 160);
    ink.strokeStyle = '#e6b54e';
    ink.lineWidth = 12;
    ink.strokeRect(8, 8, 496, 144);
    ink.fillStyle = '#f6d576';
    ink.font = 'bold 92px serif';
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    ink.fillText('進香大道', 256, 84);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.36), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(signCanvas), side: THREE.DoubleSide }));
    plaque.position.copy(at(0, d.gateS, 2.1)).add(new THREE.Vector3(d.out.x * 0.063, 0, d.out.z * 0.063));
    plaque.rotation.y = Math.atan2(d.out.x, d.out.z);
    group.add(plaque);
  }

  // 水面在拱橋兩側；水池占地也放進 props，車不能從橋旁抄過去。
  for (const sign of [-1, 1]) {
    const u0 = sign < 0 ? -d.pondSide : d.width / 2 + 0.2;
    const u1 = sign < 0 ? -d.width / 2 - 0.2 : d.pondSide;
    const width = Math.abs(u1 - u0);
    box((u0 + u1) / 2, d.bridgeS, 0.014, width, 0.016, d.pondHalf * 2, water);
    const railU = sign * (d.width / 2 + 0.12);
    for (let k = -10; k <= 10; k++) {
      const s = d.bridgeS + (d.bridgeHalf * k) / 10;
      const h = d.bridgeHeight * (1 - Math.abs(k) / 10);
      if (k % 2 === 0) box(railU, s, h + 0.24, 0.13, 0.48, 0.13, stone);
      if (k < 10) {
        const s2 = d.bridgeS + (d.bridgeHalf * (k + 1)) / 10;
        const h2 = d.bridgeHeight * (1 - Math.abs(k + 1) / 10);
        span(railU, s, h + 0.48, railU, s2, h2 + 0.48, 0.11, red);
      }
    }
  }

  // 紅燈籠沿路兩旁成列，橋邊留空，夜晚材質自發光。
  for (const s of d.lanterns) for (const sign of [-1, 1]) {
    const u = sign * (d.width / 2 + 1.5);
    box(u, s, 0.78, 0.16, 1.56, 0.16, red);
    span(u, s, 1.55, u - sign * 0.32, s, 1.55, 0.09, gold);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow);
    lantern.scale.y = 1.25;
    lantern.position.copy(at(u - sign * 0.32, s, 1.26));
    group.add(lantern);
    box(u - sign * 0.32, s, 1.05, 0.1, 0.13, 0.1, gold);
  }
}

const DRAW: Partial<Record<SiteKind, Draw>> = { shrine: drawShrine, church: drawChurch, pyramid: drawPyramid, mazu: drawMazu };

export function drawCampus(group: THREE.Group, plaza: Plaza, night: boolean, tone: Tone = (hex) => hex) {
  DRAW[plaza.kind]?.(group, plaza, night, tone);
}
