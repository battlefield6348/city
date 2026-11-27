import * as THREE from 'three';

// 鉤索從巨人上方往下砍時的旋轉斬（2026-11-27 使用者：比巨人高一段時攻擊改成像兵長那樣轉著砍下去）：
// 整個身體繞飛行方向（角色前方）的軸、以身體中段為中心快速翻轉；只動骨架的 root 骨頭，不動角色物件的朝向（狀態的 h 照它送）
export const LEVI_RATE = Math.PI * 2 * 10; // 每秒轉幾度（10 圈）；按住左鍵一路轉到落地或放開（2026-11-27 使用者：不要只轉幾圈就停）
export const LEVI_FADE = 0.12; // 刀光淡入幾秒
export const LEVI_ABOVE = 1.5; // 腳比巨人後頸高這麼多（約 5.6 公尺）才轉
const CENTER = 0.23; // 轉軸離腳底多高（世界單位，角色約 0.47 高）

const saved = new WeakMap<THREE.Object3D, { bone: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }>();

/** AnimationMixer 寫下一格之前先放回原本的 root 骨頭。 */
export function clearLeviSpin(root: THREE.Object3D) {
  const s = saved.get(root);
  if (!s) return;
  s.bone.quaternion.copy(s.q);
  s.bone.position.copy(s.p);
  saved.delete(root);
}

/** 在動畫更新之後呼叫：root 骨頭繞角色前方的軸、以腳底上 CENTER 那點轉 angle。 */
export function applyLeviSpin(root: THREE.Object3D, angle: number) {
  const bone = root.getObjectByName('root');
  const parent = bone?.parent;
  if (!bone || !parent) return;
  saved.set(root, { bone, q: bone.quaternion.clone(), p: bone.position.clone() });
  root.updateMatrixWorld(true);
  const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
  const qp = parent.getWorldQuaternion(new THREE.Quaternion());
  const spin = qp.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(fwd, angle)).multiply(qp); // 換到父骨頭自己的座標
  const c = parent.worldToLocal(root.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, CENTER, 0)));
  bone.position.sub(c).applyQuaternion(spin).add(c);
  bone.quaternion.premultiply(spin);
}

// 刀光：兩道跟著刀尖的弧（各 ARC 長，刀尖那頭最亮、尾巴淡掉），平面跟轉軸垂直；幾何整頁共用，材質每人一份（透明度各自）
const ARC = Math.PI * 0.95;
let flashGeo: THREE.BufferGeometry | null = null;
function arcGeometry() {
  if (flashGeo) return flashGeo;
  const seg = 24;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  for (const off of [0, Math.PI]) {
    const base = pos.length / 3;
    for (let i = 0; i <= seg; i++) {
      const k = i / seg; // 0 尾巴 → 1 刀尖
      const th = off - ARC * (1 - k);
      for (const r of [0.15, 0.62]) {
        pos.push(Math.cos(th) * r, Math.sin(th) * r, 0);
        // 照使用者給的參考圖：外緣（刀尖畫過的地方）近白、往內是水藍，尾巴淡掉
        if (r > 0.3) col.push(0.92, 0.99, 1, k * k);
        else col.push(0.3, 0.72, 1, k * k * 0.25);
      }
      if (i) idx.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2);
    }
  }
  flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  flashGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  flashGeo.setIndex(idx);
  return flashGeo;
}

export function makeLeviFlash() {
  // 不用疊加：白天天空亮，疊加的看不到（同爆炸火球）
  const m = new THREE.Mesh(arcGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

/** 擺刀光：t 是轉了幾秒（null 就藏起來）；跟 applyLeviSpin 同一個中心與轉軸，刀尖那頭對著兩把刀。 */
export function placeLeviFlash(flash: THREE.Mesh, root: THREE.Object3D, t: number | null) {
  flash.visible = t !== null;
  if (t === null) return;
  const angle = t * LEVI_RATE;
  (flash.material as THREE.MeshBasicMaterial).opacity = Math.min(1, t / LEVI_FADE);
  flash.position.copy(root.getWorldPosition(new THREE.Vector3())).y += CENTER;
  flash.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), root.rotation.y).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle));
}

export function disposeLeviFlash(flash: THREE.Mesh) {
  flash.removeFromParent();
  (flash.material as THREE.Material).dispose();
}
