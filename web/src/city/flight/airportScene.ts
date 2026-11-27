// 出發／降落機場（S205）：跑道沿 -z（x = 0），右側（+x）是滑行道、停機坪、航廈與塔台——起飛、降落時從右窗看得到。
// 貼圖都用 canvas 畫（柏油、水泥、玻璃帷幕、機身塗裝），不帶外部素材；dispose 由場景統一走 disposeTree。
import * as THREE from 'three';
import { AIRPORT_Z } from './route';

const RUNWAY = { len: 3400, w: 60, z0: AIRPORT_Z + 200 }; // z0：南端跑道頭（飛機在這附近起飛、接地）
const TAXI_X = 180;
const TERMINAL_X = 470;
const STANDS = 6;

function canvasTex(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

let seed = 3;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const asphalt = () => canvasTex(256, 256, (g) => {
  g.fillStyle = '#3f4247';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { // 碎石顆粒
    const v = 50 + rnd() * 40;
    g.fillStyle = `rgba(${v},${v + 2},${v + 6},0.5)`;
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 2, 1 + rnd() * 2);
  }
}, [4, 120]);

const concrete = () => canvasTex(256, 256, (g) => {
  g.fillStyle = '#9a9c9f';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1500; i++) {
    const v = 140 + rnd() * 30;
    g.fillStyle = `rgba(${v},${v},${v + 3},0.35)`;
    g.fillRect(rnd() * 256, rnd() * 256, 2, 2);
  }
  g.strokeStyle = 'rgba(70,72,76,0.55)'; // 水泥分格接縫
  g.lineWidth = 2;
  for (let k = 0; k <= 256; k += 64) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.stroke();
    g.beginPath(); g.moveTo(0, k); g.lineTo(256, k); g.stroke();
  }
}, [16, 40]);

const grass = () => canvasTex(128, 128, (g) => {
  for (let y = 0; y < 128; y += 32) { // 割草機割出來的深淺條紋
    g.fillStyle = (y / 32) % 2 ? '#6f8f4e' : '#7b9b57';
    g.fillRect(0, y, 128, 32);
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(${60 + rnd() * 40},${100 + rnd() * 40},${40 + rnd() * 20},0.4)`;
    g.fillRect(rnd() * 128, rnd() * 128, 1, 2);
  }
}, [30, 160]);

/** 玻璃帷幕：深藍反射天空（上亮下暗）、直橫窗框。 */
const curtainWall = () => canvasTex(512, 256, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#9cc3e8');
  sky.addColorStop(0.55, '#4b7aa8');
  sky.addColorStop(1, '#22415f');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 18; i++) { // 雲的倒影
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.beginPath();
    g.ellipse(rnd() * 512, 30 + rnd() * 80, 30 + rnd() * 50, 8 + rnd() * 10, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#d9dde2';
  for (let x = 0; x <= 512; x += 32) g.fillRect(x - 1.5, 0, 3, 256);
  for (let y = 0; y <= 256; y += 64) g.fillRect(0, y - 2, 512, 4);
}, [24, 1]);

/** 客機機身塗裝（Lathe 的 u 繞一圈、v 從機鼻到機尾）：白身、深藍腹部、腰線、客艙窗、駕駛艙窗、IINI 字樣。 */
const liveryTex = () => canvasTex(1024, 1024, (g) => {
  g.fillStyle = '#f5f6f8';
  g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = '#1f3f73'; // 腹部（u 0 和 1 是正下方）
  g.fillRect(0, 0, 110, 1024);
  g.fillRect(914, 0, 110, 1024);
  for (const x of [222, 776]) { // 兩側：u 0.25／0.75，往上（往 0.5）一點是窗
    g.fillStyle = '#c8102e';
    g.fillRect(x - (x < 512 ? 22 : -14), 110, 8, 800); // 腰線
    g.fillStyle = '#2a3442';
    for (let v = 130; v < 860; v += 13) g.fillRect(x + (x < 512 ? 20 : -26), v, 6, 8); // 客艙窗
    g.fillRect(x + (x < 512 ? 14 : -38), 34, 24, 18); // 駕駛艙窗
    g.fillStyle = '#1f3f73';
    g.save();
    g.translate(x + (x < 512 ? 46 : -46), 300);
    g.rotate(x < 512 ? Math.PI / 2 : -Math.PI / 2);
    g.font = 'bold 70px sans-serif';
    g.fillText('IINI Air', -130, 24);
    g.restore();
  }
});

/** 客機：長約 58 公尺、翼展 56 公尺；機鼻朝 -z、原點在輪子底下的機身中心。 */
function airliner(liv: THREE.Texture) {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: '#f1f3f6' });
  const navy = new THREE.MeshLambertMaterial({ color: '#1f3f73' });
  const R = 2.8, L = 58;
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 40; i++) {
    const v = i / 40, y = -L / 2 + v * L;
    const nose = Math.sqrt(Math.min(1, v / 0.09)), tail = 1 - Math.pow(Math.max(0, (v - 0.78) / 0.22), 1.6) * 0.82;
    prof.push(new THREE.Vector2(Math.max(0.05, R * nose * tail), y));
  }
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 32).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ map: liv }));
  body.position.y = 4.6;
  g.add(body);
  // 機翼（兩邊）與發動機
  const wing = new THREE.Shape([new THREE.Vector2(0, 3), new THREE.Vector2(27, -9), new THREE.Vector2(27.5, -11.5), new THREE.Vector2(0, -6)]);
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(new THREE.ExtrudeGeometry(wing, { depth: 0.5, bevelEnabled: false }).rotateX(Math.PI / 2), white);
    w.scale.x = s;
    w.position.set(0, 3.2, 1);
    w.rotation.z = s * 0.08;
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.15, 5.5, 18).rotateX(Math.PI / 2), navy);
    eng.position.set(s * 9.5, 1.9, -3);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.14, 8, 18), new THREE.MeshLambertMaterial({ color: '#c8102e' }));
    lip.position.set(s * 9.5, 1.9, -5.75);
    const stab = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 2), new THREE.Vector2(10, -3), new THREE.Vector2(10, -4.5), new THREE.Vector2(0, -3)]), { depth: 0.3, bevelEnabled: false }).rotateX(Math.PI / 2), white);
    stab.scale.x = s;
    stab.position.set(0, 5.6, 26.5);
    g.add(w, eng, lip, stab);
  }
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(8, 0), new THREE.Vector2(10.5, 10), new THREE.Vector2(7.5, 10)]), { depth: 0.4, bevelEnabled: false }).rotateY(-Math.PI / 2), navy);
  fin.position.set(0.2, 6.5, 21);
  const gear = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.2, 12).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#222' }));
  for (const [x, z] of [[0, -22], [2.8, 2], [-2.8, 2]] as const) { const w = gear.clone(); w.position.set(x, 0.55, z); g.add(w); }
  g.add(fin);
  return g;
}

/** name 是航廈屋頂招牌的字。 */
export function makeAirport(name: string) {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  const flat = (w: number, d: number) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const midZ = RUNWAY.z0 - RUNWAY.len / 2;

  add(flat(2200, 6000), new THREE.MeshLambertMaterial({ map: grass() }), 300, 0.02, midZ + 400);
  // 跑道與標線
  add(flat(RUNWAY.w, RUNWAY.len), new THREE.MeshLambertMaterial({ map: asphalt() }), 0, 0.06, midZ);
  const paint = new THREE.MeshBasicMaterial({ color: '#f1f1ee' });
  const marks: [number, number, number, number][] = []; // x, z, 寬, 長
  for (let i = 0; i < 56; i++) marks.push([0, RUNWAY.z0 - 120 - i * 60, 1, 30]); // 中線
  for (const x of [-RUNWAY.w / 2 + 1.5, RUNWAY.w / 2 - 1.5]) marks.push([x, midZ, 1, RUNWAY.len]); // 邊線
  for (const end of [1, -1]) {
    const z = end > 0 ? RUNWAY.z0 - 30 : RUNWAY.z0 - RUNWAY.len + 30;
    for (let i = 0; i < 8; i++) for (const s of [1, -1]) marks.push([s * (3.5 + i * 3.3), z, 1.8, 30]); // 跑道頭斑馬紋
    const aim = z - end * 330;
    for (const s of [1, -1]) marks.push([s * 9, aim, 9, 45]); // 瞄準點
    for (let k = 1; k <= 3; k++) for (const s of [1, -1]) for (let b = 0; b < 4 - k; b++) marks.push([s * (6 + b * 3), z - end * (150 + k * 150), 1.8, 22]); // 接地區
  }
  const markMesh = new THREE.InstancedMesh(flat(1, 1), paint, marks.length);
  marks.forEach(([x, z, w, l], i) => markMesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, 0.1, z), new THREE.Quaternion(), new THREE.Vector3(w, 1, l))));
  g.add(markMesh);
  const numbers = (text: string, z: number, rot: number) => {
    const t = canvasTex(256, 256, (c) => { c.fillStyle = '#f1f1ee'; c.font = 'bold 230px sans-serif'; c.textAlign = 'center'; c.fillText(text, 128, 220); });
    const m = add(flat(14, 28), new THREE.MeshBasicMaterial({ map: t, transparent: true }), 0, 0.11, z);
    m.rotation.y = rot;
  };
  numbers('36', RUNWAY.z0 - 90, 0);
  numbers('18', RUNWAY.z0 - RUNWAY.len + 90, Math.PI);
  // 跑道邊燈、進場燈（白天也看得到一顆顆燈座）
  const lights: [number, number, string][] = [];
  for (let z = RUNWAY.z0; z >= RUNWAY.z0 - RUNWAY.len; z -= 60) for (const x of [-RUNWAY.w / 2 - 2, RUNWAY.w / 2 + 2]) lights.push([x, z, '#fff6d8']);
  for (let k = 1; k <= 12; k++) for (let i = -3; i <= 3; i++) lights.push([i * 2.5, RUNWAY.z0 + k * 30, k % 4 ? '#fff6d8' : '#ff4b3e']);
  for (let z = RUNWAY.z0; z >= RUNWAY.z0 - RUNWAY.len; z -= 50) for (const x of [TAXI_X - 13, TAXI_X + 13]) lights.push([x, z, '#4f7bff']);
  const lamp = new THREE.InstancedMesh(new THREE.SphereGeometry(0.35, 6, 4), new THREE.MeshBasicMaterial(), lights.length);
  lights.forEach(([x, z, c], i) => { lamp.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0.45, z)); lamp.setColorAt(i, new THREE.Color(c)); });
  g.add(lamp);
  // 滑行道（黃中線）與連接道、停機坪
  const tarmac = new THREE.MeshLambertMaterial({ map: asphalt() });
  add(flat(24, RUNWAY.len), tarmac, TAXI_X, 0.05, midZ);
  for (const z of [RUNWAY.z0 - 60, midZ, RUNWAY.z0 - RUNWAY.len + 60, RUNWAY.z0 - 900]) add(flat(TAXI_X, 24), tarmac, TAXI_X / 2, 0.055, z);
  const yellow = new THREE.MeshBasicMaterial({ color: '#f2c230' });
  add(flat(0.5, RUNWAY.len), yellow, TAXI_X, 0.1, midZ);
  const apronZ = RUNWAY.z0 - 700, apronLen = STANDS * 90 + 120;
  add(flat(TERMINAL_X - TAXI_X - 20, apronLen), new THREE.MeshLambertMaterial({ map: concrete() }), (TAXI_X + TERMINAL_X) / 2, 0.07, apronZ);
  // 航廈：玻璃帷幕、弧形挑高屋頂、招牌
  const termLen = apronLen - 40;
  // BoxGeometry 的材質順序 +x, -x, +y, -y, +z, -z：玻璃帷幕在面向跑道的 -x
  const side = new THREE.MeshLambertMaterial({ color: '#cfd4da' }), top = new THREE.MeshLambertMaterial({ color: '#dde1e5' });
  add(new THREE.BoxGeometry(50, 18, termLen), [side, new THREE.MeshLambertMaterial({ map: curtainWall() }), top, top, side, side], TERMINAL_X + 25, 9, apronZ);
  // 弧形屋頂：圓柱的上面一段（θ 在 π 附近轉完是正上方），兩邊挑出牆外
  add(new THREE.CylinderGeometry(40, 40, termLen + 20, 32, 1, true, Math.PI - 0.75, 1.5).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#e9ecef', side: THREE.DoubleSide }), TERMINAL_X + 25, -14, apronZ);
  const sign = canvasTex(1024, 128, (c) => { c.fillStyle = '#1f3f73'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#fff'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.fillText(name, 512, 88); });
  const board = add(new THREE.PlaneGeometry(160, 20), new THREE.MeshBasicMaterial({ map: sign }), TERMINAL_X - 1, 22, apronZ);
  board.rotation.y = -Math.PI / 2;
  // 停機位：黃色引導線、登機橋、客機、地勤車
  const liv = liveryTex();
  const bridgeMat = new THREE.MeshLambertMaterial({ color: '#c3c8ce' });
  const vehicles: [number, number, number, number, number, string][] = []; // x, z, 寬, 高, 長, 顏色
  for (let i = 0; i < STANDS; i++) {
    const z = apronZ - apronLen / 2 + 90 + i * 90;
    add(flat(TERMINAL_X - TAXI_X - 30, 0.5), yellow, (TAXI_X + TERMINAL_X) / 2 - 10, 0.1, z); // 停機位引導線
    const plane = airliner(liv);
    plane.rotation.y = -Math.PI / 2; // 機鼻朝航廈（+x）
    plane.position.set(TERMINAL_X - 42, 0, z);
    g.add(plane);
    add(new THREE.BoxGeometry(22, 3, 3.2), bridgeMat, TERMINAL_X - 13, 5.4, z - 5.5); // 登機橋
    add(new THREE.CylinderGeometry(2.4, 2.4, 3.6, 12), bridgeMat, TERMINAL_X - 2, 5.4, z - 5.5);
    add(new THREE.CylinderGeometry(0.4, 0.5, 5, 8), bridgeMat, TERMINAL_X - 18, 2.5, z - 5.5);
    vehicles.push([TERMINAL_X - 50, z + 9, 2.4, 2.6, 9, '#f0f0f0'], [TERMINAL_X - 58, z - 8, 2.2, 1.6, 3.2, '#f2c230'], [TERMINAL_X - 63, z - 8, 2, 1.2, 3.5, '#8a8f96'], [TERMINAL_X - 30, z + 7, 2.5, 3.2, 8, i % 2 ? '#d84a3a' : '#e8e8e8']);
  }
  const veh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), vehicles.length);
  vehicles.forEach(([x, z, w, h, l, c], i) => { veh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, l))); veh.setColorAt(i, new THREE.Color(c)); });
  g.add(veh);
  // 塔台：細身、外擴玻璃塔頂、天線
  const towerZ = RUNWAY.z0 - 200, towerX = TERMINAL_X - 60;
  const white = new THREE.MeshLambertMaterial({ color: '#e6e8eb' });
  add(new THREE.CylinderGeometry(4, 6, 62, 16), white, towerX, 31, towerZ);
  add(new THREE.CylinderGeometry(9, 6, 4, 16), white, towerX, 63, towerZ);
  add(new THREE.CylinderGeometry(10, 9, 7, 16), new THREE.MeshLambertMaterial({ map: curtainWall() }), towerX, 68.5, towerZ);
  add(new THREE.CylinderGeometry(11, 10.5, 1.5, 16), white, towerX, 72.7, towerZ);
  add(new THREE.CylinderGeometry(0.3, 0.3, 12, 6), new THREE.MeshLambertMaterial({ color: '#c8102e' }), towerX, 79, towerZ);
  // 機庫（拱頂）與風向袋
  add(new THREE.CylinderGeometry(30, 30, 80, 24, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#b7bcc3', side: THREE.DoubleSide }), TERMINAL_X + 30, 0, apronZ - apronLen / 2 - 160).rotation.y = Math.PI / 2;
  add(new THREE.CylinderGeometry(0.2, 0.2, 8, 6), white, 70, 4, RUNWAY.z0 - 250);
  add(new THREE.ConeGeometry(1, 5, 10, 1, true).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#ff7a1a', side: THREE.DoubleSide }), 72.5, 7.6, RUNWAY.z0 - 250); // 風向袋
  return g;
}
