// S229 巨人城的城牆、城門、驛馬車站（方塊拼，沒有模型檔）。牆段、塔、門楣、站房是實體（子彈、鉤索打得到），
// 牆垛、門扇、屋頂、馬車標 userData.decor（只畫）。
import * as THREE from 'three';
import { GATE_H, GATE_W, TOWER, TOWER_H, WALL_H, WALL_T, type TitanWall } from './titanWall';

const PLINTH_H = 1.1; // 牆腳的粗石帶

export type GateState = 'open' | 'shut' | 'broken';
const GATE_SWING = 1.2; // 開關門幾秒（S234）
interface GateLeaf {
  mesh: THREE.Mesh;
  hinge: { x: number; z: number };
  open: number; // 門扇從門軸伸出去的方向（角度，同 rotation.y；門扇對稱，轉 π 一樣）
  shut: number;
}
interface GateView {
  leaves: GateLeaf[];
  rubble: THREE.Group;
  state: GateState;
  amount: number; // 0 關、1 開（動畫中間值）
}
const gateViews = new WeakMap<THREE.Group, GateView[]>();

function placeLeaves(v: GateView) {
  for (const l of v.leaves) {
    let d = l.open - l.shut;
    d = Math.atan2(Math.sin(d), Math.cos(d)); // 走短的那邊
    const a = l.shut + d * v.amount;
    l.mesh.position.x = l.hinge.x + Math.sin(a) * (GATE_W / 4);
    l.mesh.position.z = l.hinge.z + Math.cos(a) * (GATE_W / 4);
    l.mesh.rotation.y = a;
  }
}

/** 換一座城門的樣子：open 開著、shut 關著（S234 起平常關著）、broken 被打破；開關照 stepGates 慢慢轉 */
export function setGateState(wall: THREE.Group, i: number, state: GateState) {
  const v = gateViews.get(wall)?.[i];
  if (!v || v.state === state) return;
  v.state = state;
  v.rubble.visible = state === 'broken';
  for (const l of v.leaves) l.mesh.visible = state !== 'broken';
}

/** 每格把門扇往目前的狀態轉一點（S234） */
export function stepGates(wall: THREE.Group, dt: number) {
  for (const v of gateViews.get(wall) ?? []) {
    const target = v.state === 'open' ? 1 : 0;
    if (v.amount === target) continue;
    v.amount = target > v.amount ? Math.min(1, v.amount + dt / GATE_SWING) : Math.max(0, v.amount - dt / GATE_SWING);
    placeLeaves(v);
  }
}

export function makeTitanWall(w: TitanWall, night: boolean): THREE.Group {
  const g = new THREE.Group();
  g.name = 'titan-wall';
  const gates: GateView[] = [];
  gateViews.set(g, gates);
  const mat = (color: string) => new THREE.MeshLambertMaterial({ color: night ? new THREE.Color(color).multiplyScalar(0.6) : color });
  const stone = mat('#a69d8c');
  const dark = mat('#8a8173');
  const roof = mat('#4b5160');
  const wood = mat('#6e4a2e');
  const tile = mat('#9c3b2e');
  const plaster = mat('#ddd0b4');
  const box = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, y0: number, y1: number, m: THREE.Material, decor = false) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(b.maxX - b.minX, y1 - y0, b.maxZ - b.minZ), m);
    mesh.position.set((b.minX + b.maxX) / 2, (y0 + y1) / 2, (b.minZ + b.maxZ) / 2);
    mesh.castShadow = mesh.receiveShadow = true;
    if (decor) mesh.userData.decor = true;
    g.add(mesh);
    return mesh;
  };
  const merlons: THREE.Matrix4[] = [];
  const m = new THREE.Matrix4();
  for (const p of w.pieces) {
    box(p.box, p.bottom, p.top, p.kind === 'tower' ? dark : stone);
    if (p.kind === 'wall') {
      // 牆腳往外凸一點的粗石帶
      const e = 0.12;
      box({ minX: p.box.minX - e, maxX: p.box.maxX + e, minZ: p.box.minZ - e, maxZ: p.box.maxZ + e }, 0, PLINTH_H, dark, true);
    }
    if (p.kind === 'tower') {
      // 塔頂四角錐屋頂
      const cone = new THREE.Mesh(new THREE.ConeGeometry(TOWER * 0.78, 2.6, 4), roof);
      cone.rotation.y = Math.PI / 4;
      cone.position.set((p.box.minX + p.box.maxX) / 2, TOWER_H + 1.3, (p.box.minZ + p.box.maxZ) / 2);
      cone.userData.decor = true;
      cone.castShadow = true;
      g.add(cone);
      continue;
    }
    // 牆垛：沿長邊兩側每 1.1 一個
    const alongX = p.box.maxX - p.box.minX > p.box.maxZ - p.box.minZ;
    const [lo, hi] = alongX ? [p.box.minX, p.box.maxX] : [p.box.minZ, p.box.maxZ];
    for (let a = lo + 0.4; a < hi - 0.3; a += 1.1) {
      for (const side of [-1, 1]) {
        const c = side * (WALL_T / 2 - 0.15);
        const x = alongX ? a : (p.box.minX + p.box.maxX) / 2 + c;
        const z = alongX ? (p.box.minZ + p.box.maxZ) / 2 + c : a;
        merlons.push(m.clone().compose(new THREE.Vector3(x, WALL_H + 0.3, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), alongX ? 0 : Math.PI / 2), new THREE.Vector3(1, 1, 1)));
      }
    }
  }
  const crenel = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.6, 0.3), stone, merlons.length);
  merlons.forEach((mx, i) => crenel.setMatrixAt(i, mx));
  crenel.castShadow = true;
  crenel.userData.decor = true;
  g.add(crenel);
  // 城門：兩扇木門，平常關著（S234），開著往城裡貼著門洞兩側；被打破換成一堆碎石（S232，setGateState）
  w.gates.forEach((gate, i) => {
    const inward = { x: -gate.out.x, z: -gate.out.z };
    const side = { x: -gate.out.z, z: gate.out.x };
    const leaves: GateLeaf[] = [];
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, GATE_H - 0.1, GATE_W / 2 - 0.05), wood);
      const hinge = { x: gate.at.x + side.x * s * (GATE_W / 2) + inward.x * (WALL_T / 2), z: gate.at.z + side.z * s * (GATE_W / 2) + inward.z * (WALL_T / 2) };
      // 門扇的長邊是本地 z：開著順著 inward（跟牆垂直），關著順著 −side × s（擋住門洞）
      leaf.position.y = (GATE_H - 0.1) / 2;
      leaf.userData.decor = true;
      leaf.castShadow = true;
      g.add(leaf);
      leaves.push({ mesh: leaf, hinge, open: Math.atan2(inward.x, inward.z), shut: Math.atan2(-side.x * s, -side.z * s) });
    }
    // 碎石：門洞裡一堆歪掉的石塊加兩片倒在地上的門板，破了才顯示
    const rubble = new THREE.Group();
    rubble.userData.decor = true;
    const rock = new THREE.BoxGeometry(1, 1, 1);
    for (let k = 0; k < 9; k++) {
      const a = (k * 2.4) % (Math.PI * 2);
      const r = 0.4 + ((k * 0.37) % 1) * 1.4;
      const s = 0.4 + ((k * 0.53) % 1) * 0.6;
      const piece = new THREE.Mesh(rock, k % 3 ? stone : dark);
      piece.scale.set(s, s * 0.7, s);
      piece.position.set(gate.at.x + Math.cos(a) * r, s * 0.3, gate.at.z + Math.sin(a) * r);
      piece.rotation.set(a, a * 1.7, 0);
      rubble.add(piece);
    }
    for (const s of [-1, 1]) {
      const board = new THREE.Mesh(new THREE.BoxGeometry(GATE_W / 2 - 0.05, 0.18, GATE_H - 0.6), wood);
      board.position.set(gate.at.x + side.x * s * 0.9 + inward.x * 1.6, 0.12, gate.at.z + side.z * s * 0.9 + inward.z * 1.6);
      board.rotation.y = Math.atan2(inward.x, inward.z) + s * 0.4;
      rubble.add(board);
    }
    rubble.traverse((o) => { o.userData.decor = true; o.castShadow = true; });
    rubble.visible = false;
    g.add(rubble);
    gates[i] = { leaves, rubble, state: 'shut', amount: 0 };
    placeLeaves(gates[i]!);
  });
  // 驛馬車站：灰泥站房、紅瓦雙坡屋頂、門口一台馬車
  const { hut, at } = w.coach;
  box(hut, 0, 2.2, plaster);
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, hut.maxZ - hut.minZ + 0.3, 3), tile);
  ridge.rotation.x = Math.PI / 2;
  ridge.rotation.z = Math.PI; // 三角柱尖端朝上
  ridge.scale.set(1, 1, 0.6);
  ridge.position.set((hut.minX + hut.maxX) / 2, 2.2 + 0.35, (hut.minZ + hut.maxZ) / 2);
  ridge.userData.decor = true;
  ridge.castShadow = true;
  g.add(ridge);
  const door = box({ minX: hut.minX - 0.03, maxX: hut.minX + 0.02, minZ: at.z - 0.35, maxZ: at.z + 0.35 }, 0, 1.4, wood, true);
  door.castShadow = false;
  const sign = box({ minX: hut.minX - 0.08, maxX: hut.minX - 0.03, minZ: at.z - 0.7, maxZ: at.z + 0.7 }, 1.7, 2.05, wood, true);
  sign.castShadow = false;
  const cart = new THREE.Group();
  cart.userData.decor = true;
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 1.5), tile);
  body.position.y = 0.75;
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.6), wood);
  top.position.y = 1.14;
  cart.add(body, top);
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.08, 12), wood);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, 0.35, z);
    cart.add(wheel);
  }
  cart.traverse((o) => { o.userData.decor = true; o.castShadow = true; });
  cart.position.set(at.x, 0, at.z - 2.2);
  g.add(cart);
  return g;
}
