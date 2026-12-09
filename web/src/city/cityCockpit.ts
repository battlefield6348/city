import * as THREE from 'three';

// 開車第一人稱的頭（離路面高 up、往車頭 fwd、往左 left；汽車駕駛座在左邊）
// 汽車 up 原本 0.3，跟儀表板頂（0.26）幾乎一樣高、前方路面被擋住（2026-11-09 使用者截圖），抬到 0.33：儀表與方向盤落在畫面下三分之一
export const CAR_SEAT = { up: 0.33, fwd: -0.02, left: 0.06 };

// 開車第一人稱的車內（車模型沒有內裝）：本地座標 +x 往左、+z 往車頭、y 離路面，跟著車擺；頭在 CAR_SEAT／MOTO_SEAT
export function makeCockpit(scene: THREE.Scene) {
  // 車內零件塞在車模型裡面（會被車身蓋住）：不做深度測試、照加入順序畫在最上面（後加的蓋先加的）
  const mat = (color: string) => new THREE.MeshLambertMaterial({ color, depthTest: false, depthWrite: false });
  let order = 1000;
  const trim = mat('#6b707a'); // 比方向盤亮，黑色方向盤才看得出來
  const black = mat('#15171c');
  const add = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, rz = 0) => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, 0, rz);
    mesh.renderOrder = order++;
    to.add(mesh);
  };
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false }); // 儀表自己發亮，晚上也看得到
  const chrome = mat('#b9bec6');
  // 斜的圓柱（從 a 到 b）：龍頭、前叉、後照鏡桿
  const rod = (to: THREE.Object3D, r: number, m: THREE.Material, a: THREE.Vector3, b: THREE.Vector3) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 8), m);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    mesh.renderOrder = order++;
    to.add(mesh);
  };
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // 錶：深色錶面、發亮的外圈、紅色指針；tilt 是錶面往後仰多少（0 是直立朝駕駛）
  const dial = (to: THREE.Object3D, r: number, ring: string, x: number, y: number, z: number, tilt: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.x = -tilt;
    const part = (geo: THREE.BufferGeometry, m: THREE.Material, dz: number, rz = 0) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.z = dz;
      mesh.rotation.z = rz;
      mesh.renderOrder = order++;
      g.add(mesh);
    };
    part(new THREE.CircleGeometry(r, 20).rotateY(Math.PI), glow('#16202b'), 0); // 錶面朝 −z（朝駕駛）
    part(new THREE.RingGeometry(r * 0.82, r, 20).rotateY(Math.PI), glow(ring), -0.001);
    part(new THREE.PlaneGeometry(r * 0.1, r * 0.75).translate(0, r * 0.3, 0).rotateY(Math.PI), glow('#ff4a3a'), -0.002); // 指針（driverView 照車速轉）
    to.add(g);
    needles.push(g.children[g.children.length - 1]!);
  };
  const needles: THREE.Object3D[] = []; // 汽車時速、轉速，機車時速、轉速
  // 照「後加的蓋先加的」：遠的先加、近的後加
  const car = new THREE.Group();
  // 位置照寬螢幕的垂直視角 45 度（walkFov）擺：上下各 22.5 度內才看得到
  add(car, new THREE.BoxGeometry(0.5, 0.04, 0.12), trim, 0, 0.24, 0.2); // 儀表板
  add(car, new THREE.BoxGeometry(0.11, 0.035, 0.05), mat('#3a3e46'), CAR_SEAT.left, 0.27, 0.19, -0.3); // 方向盤後面的儀表罩
  for (const dx of [-0.024, 0.024]) dial(car, 0.015, dx < 0 ? '#8fd3ff' : '#ffc97a', CAR_SEAT.left + dx, 0.275, 0.165, 0.3); // 時速、轉速兩個錶
  add(car, new THREE.BoxGeometry(0.065, 0.038, 0.005), glow('#142230'), -0.045, 0.265, 0.17, -0.35); // 中控螢幕（暗的）
  for (const x of [-0.2, 0.22]) add(car, new THREE.BoxGeometry(0.03, 0.2, 0.03), trim, x, 0.33, 0.3, -0.6); // A 柱，往後斜
  add(car, new THREE.BoxGeometry(0.46, 0.03, 0.05), trim, 0, 0.4, 0.3); // 擋風玻璃上緣
  add(car, new THREE.BoxGeometry(0.045, 0.015, 0.008), black, 0, 0.38, 0.29); // 後照鏡
  add(car, new THREE.TorusGeometry(0.04, 0.006, 6, 20), black, CAR_SEAT.left, 0.235, 0.12, -0.5); // 方向盤：露上半圈
  add(car, new THREE.BoxGeometry(0.08, 0.007, 0.007), black, CAR_SEAT.left, 0.235, 0.12, -0.5);
  const moto = new THREE.Group();
  const body = mat('#2b2f36');
  for (const x of [-0.045, 0.045]) rod(moto, 0.009, chrome, v(x, 0.12, 0.5), v(x, 0.34, 0.37)); // 前叉
  const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), body); // 大燈罩（半球，圓的那面朝前）
  cowl.position.set(0, 0.33, 0.4);
  cowl.rotation.x = Math.PI / 2;
  cowl.scale.set(1, 0.6, 0.7);
  cowl.renderOrder = order++;
  moto.add(cowl);
  add(moto, new THREE.BoxGeometry(0.13, 0.05, 0.035), body, 0, 0.365, 0.36, -0.6); // 儀表座
  dial(moto, 0.019, '#8fd3ff', -0.028, 0.385, 0.35, 0.7); // 時速錶
  dial(moto, 0.014, '#ffc97a', 0.03, 0.383, 0.352, 0.7); // 轉速錶
  for (const sx of [-1, 1]) {
    rod(moto, 0.006, chrome, v(0, 0.35, 0.34), v(sx * 0.12, 0.36, 0.31)); // 龍頭往兩邊、往後掠
    rod(moto, 0.003, chrome, v(sx * 0.11, 0.36, 0.32), v(sx * 0.17, 0.43, 0.35)); // 後照鏡桿（往外斜，鏡子在視野邊邊）
    const mirror = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.005, 16), black);
    mirror.position.set(sx * 0.18, 0.44, 0.355);
    mirror.rotation.set(Math.PI / 2, 0, 0);
    mirror.scale.set(1, 1, 0.6);
    mirror.renderOrder = order++;
    moto.add(mirror);
    rod(moto, 0.003, chrome, v(sx * 0.1, 0.362, 0.32), v(sx * 0.15, 0.36, 0.33)); // 煞車拉桿
    rod(moto, 0.011, black, v(sx * 0.12, 0.36, 0.31), v(sx * 0.165, 0.362, 0.3)); // 握把
  }
  const root = new THREE.Group();
  root.add(car, moto);
  root.visible = false;
  scene.add(root);
  return { root, car, moto, needles };
} // 騎士、後座的腳底離路面多高（坐姿動作的原點在腳底）
