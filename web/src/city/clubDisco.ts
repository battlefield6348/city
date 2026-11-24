// 夜店舞廳燈（S184，2026-11-24 使用者：夜店也要住家客廳那種燈光，不用開關、常駐）：照 costcoModel.ts 住家 setDisco 的 EDM 做法
// ——舞台上方彩球射出的光點、四道細光束、天花板搖頭燈的光錐與地上光圈，128 BPM 每拍換霓虹色、三分之一光點輪流頻閃。
// 座標是 OFFICE 房間的設計尺寸（原點地板中心，x 往東、z 往南），由 buildOfficeRoom 掛進房間群組。
// shortcut: 跟住家那份是兩份程式（住家綁捲簾、窗戶、夾層與開關），之後再有第三處要用時抽成共用。
import * as THREE from 'three';
import { OFFICE, OFFICE_H } from './office';

const BPM = 128;
const DOTS = 120;
const LASERS = 4;
const NEON = ['#ff2bd6', '#00e5ff', '#39ff14', '#ffe600', '#ff5a1f', '#7c4dff'];
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const X_AXIS = new THREE.Vector3(1, 0, 0);

// 疊加發光、不動畫布透明度（北牆銀幕播放時畫布是挖空的，光掃過去不能把洞補起來）；同住家的 glowMat
const glowMat = (vertexColors = false) =>
  new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide, vertexColors
  });

/** 頂點色照 shade(頂點) 漸層（疊加混色時黑就是透明）。 */
function shaded(geo: THREE.BufferGeometry, shade: (p: THREE.BufferAttribute, i: number) => number) {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) c.fill(shade(pos, i), i * 3, i * 3 + 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

export function makeClubDisco(): { group: THREE.Group; update: (now: number) => void } {
  const group = new THREE.Group();
  // y0 高過地毯（0.012）：光點、光圈貼地板時才不會跟地毯搶著畫
  const ROOM = { x0: -OFFICE.half.x, x1: OFFICE.half.x, y0: 0.03, y1: OFFICE_H - 0.05, z0: -OFFICE.half.z, z1: OFFICE.half.z };
  const BALL = new THREE.Vector3(OFFICE.stage.at.x, OFFICE_H - 0.9, OFFICE.stage.at.z);
  const ballMat = new THREE.MeshLambertMaterial({ color: '#c9ced6', flatShading: true, emissive: 0x000000 });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), ballMat);
  ball.position.copy(BALL);
  const rope = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.6, 0.02), new THREE.MeshBasicMaterial({ color: '#3f3f46' }));
  rope.position.set(BALL.x, OFFICE_H - 0.3, BALL.z);
  group.add(ball, rope);

  const HEADS = [-5, 0, 5].flatMap((x) => [-3.5, 3].map((z) => new THREE.Vector3(x, OFFICE_H - 0.1, z)));
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 14), glowMat(), DOTS);
  const lasers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 0.025, 1).translate(0, 0, 0.5), glowMat(), LASERS);
  const coneGeo = shaded(new THREE.ConeGeometry(0.26, 1, 28, 6, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2), (p, i) => 0.9 * (1 - p.getZ(i)) ** 1.6 + 0.05);
  const cones = new THREE.InstancedMesh(coneGeo, glowMat(true), HEADS.length);
  const poolGeo = shaded(new THREE.CircleGeometry(1, 28), (p, i) => 1 - Math.hypot(p.getX(i), p.getY(i)) ** 2);
  const pools = new THREE.InstancedMesh(poolGeo, glowMat(true), HEADS.length);
  for (const m of [dots, lasers, cones, pools]) {
    m.frustumCulled = false;
    for (let i = 0; i < m.count; i++) m.setColorAt(i, new THREE.Color(0, 0, 0));
    group.add(m);
  }
  for (const h of HEADS) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.18, 0.25), new THREE.MeshBasicMaterial({ color: '#1c1c22' }));
    head.position.set(h.x, h.y - 0.05, h.z);
    group.add(head);
  }

  // 光點方向固定（費氏球面），彩球轉時整組跟著轉；落點是從彩球射出去碰到房間盒子的哪一面
  const dirs = Array.from({ length: DOTS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / DOTS;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
  /** 從 o 沿 d 射出去碰到房間盒子的距離與哪一面（0/1 是 x 的低高、2/3 是 y、4/5 是 z）。 */
  const hitRoom = (d: THREE.Vector3, o: THREE.Vector3) => {
    let t = Infinity;
    let face = -1;
    const axes = [[d.x, o.x, ROOM.x0, ROOM.x1, 0], [d.y, o.y, ROOM.y0, ROOM.y1, 1], [d.z, o.z, ROOM.z0, ROOM.z1, 2]] as const;
    for (const [v, oo, lo, hi, k] of axes) {
      if (Math.abs(v) < 1e-6) continue;
      const tt = ((v > 0 ? hi : lo) - oo) / v;
      if (tt < t) {
        t = tt;
        face = k * 2 + (v > 0 ? 1 : 0);
      }
    }
    return { t, face };
  };
  const faceRot = (face: number) => tmp.rotation.set(face === 2 || face === 3 ? -Math.PI / 2 : 0, face === 0 || face === 1 ? Math.PI / 2 : 0, 0);

  const tmp = new THREE.Object3D();
  const col = new THREE.Color();
  const dir = new THREE.Vector3();
  let lastNow = 0;
  let spin = 0;
  let beatNo = -1;
  const update = (now: number) => {
    const dt = Math.min(0.5, Math.max(0, now - lastNow));
    lastNow = now;
    const beat = Math.floor((now * BPM) / 60);
    const hit = beat !== beatNo;
    beatNo = beat;
    const pulse = 0.3 + 0.7 * (1 - (((now * BPM) / 60) % 1)) ** 3;
    spin += dt * 2.4 + (hit ? 0.5 : 0);
    const wobble = Math.sin(now * 1.7) * 0.35;
    ball.rotation.set(wobble, spin, 0);
    const main = NEON[beatNo % NEON.length]!;
    ballMat.emissive.set(main).multiplyScalar(0.35 + 0.65 * pulse);
    for (let i = 0; i < DOTS; i++) {
      dir.copy(dirs[i]!).applyAxisAngle(X_AXIS, wobble).applyAxisAngle(Y_AXIS, spin);
      const { t, face } = hitRoom(dir, BALL);
      tmp.position.copy(BALL).addScaledVector(dir, t - 0.01);
      faceRot(face);
      tmp.scale.setScalar((0.7 + t * 0.1) * (0.8 + 0.5 * pulse));
      tmp.updateMatrix();
      dots.setMatrixAt(i, tmp.matrix);
      const on = (i + beatNo) % 3 === 0 ? 1.8 : (i + beatNo) % 3 === 1 ? 0.9 : 0.05; // 三分之一輪流全亮全滅
      dots.setColorAt(i, col.set(NEON[(i + beatNo) % NEON.length]!).multiplyScalar(pulse * on));
    }
    for (let i = 0; i < LASERS; i++) {
      const a = (i / LASERS) * Math.PI * 2 + now * 1.9;
      dir.set(Math.cos(a), -(0.25 + 0.35 * Math.sin(now * 2.3 + i)), Math.sin(a)).normalize();
      const { t } = hitRoom(dir, BALL);
      tmp.position.copy(BALL);
      tmp.lookAt(BALL.x + dir.x, BALL.y + dir.y, BALL.z + dir.z);
      tmp.scale.set(1, 1, t);
      tmp.updateMatrix();
      lasers.setMatrixAt(i, tmp.matrix);
      lasers.setColorAt(i, col.set(NEON[(i + beatNo * 2) % NEON.length]!).multiplyScalar(0.6 + 0.8 * pulse));
    }
    HEADS.forEach((h, i) => {
      const sway = now * 2.1 + i * 1.3;
      const tilt = 0.35 + 0.3 * Math.sin(now * 1.3 + i);
      dir.set(Math.sin(sway) * tilt, -1, Math.cos(sway) * tilt * (i % 2 ? -1 : 1)).normalize();
      const { t, face } = hitRoom(dir, h);
      tmp.position.copy(h);
      tmp.lookAt(h.x + dir.x, h.y + dir.y, h.z + dir.z);
      tmp.scale.set(t * 0.7, t * 0.7, t);
      tmp.updateMatrix();
      cones.setMatrixAt(i, tmp.matrix);
      tmp.position.copy(h).addScaledVector(dir, t - 0.02);
      faceRot(face);
      tmp.scale.setScalar(0.26 * t * 0.7 * 1.15);
      tmp.updateMatrix();
      pools.setMatrixAt(i, tmp.matrix);
      // 每隔 4 拍有 4 拍紅藍分兩邊（同住家），其他時候每拍換色
      const split = Math.floor(beatNo / 4) % 2 === 1;
      col.set(split ? (h.x < 0 ? '#ff1a3c' : '#1a5cff') : NEON[(i + beatNo) % NEON.length]!);
      const k = 0.08 + 0.18 * pulse; // 光錐要看得穿
      cones.setColorAt(i, col.clone().multiplyScalar(k));
      pools.setColorAt(i, col.multiplyScalar(k * 2.2));
    });
    for (const m of [dots, lasers, cones, pools]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
  update(0);
  return { group, update };
}
