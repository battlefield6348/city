import * as THREE from 'three';

// 鉤索兵（S197）的披風：綠色鐘形斗篷掛在背上，背後貼使用者給的徽章圖（2026-11-26：先試過自己畫，使用者要直接用他給的圖）。座標是 Kenney 角色 torso 骨頭的局部單位（+z 是正面，胸口約 z 0.17，同 npcModel 的 box）
const CLOAK = '#2f5537';
let emblemTex: THREE.Texture | null = null;

// 背上的徽章：使用者 2026-11-26 給的圖（「不要畫，直接貼在披風上」），去掉白底存成 public/textures/scout/emblem.png（456×512，來源見同層 License.txt）；整頁共用一張、不釋放
const EMBLEM_URL = `${import.meta.env.BASE_URL}textures/scout/emblem.png`;
const EMBLEM_ASPECT = 456 / 512;
function emblem() {
  if (!emblemTex) {
    emblemTex = new THREE.TextureLoader().load(EMBLEM_URL);
    emblemTex.colorSpace = THREE.SRGBColorSpace;
  }
  return emblemTex;
}

/** 照片那種斗篷：torso 底下一圈往下張開的鐘形披風（包住背與兩側、前面開著）、背上的徽章。不戴帽兜（2026-11-26 使用者：所有人不要戴頭套）。 */
export function scoutCloak(torso: THREE.Object3D) {
  const cloth = new THREE.MeshLambertMaterial({ color: CLOAK, side: THREE.DoubleSide });
  const [top, bottom, height] = [0.2, 0.34, 0.44];
  // CylinderGeometry 的角度：z = r·cos θ，背後（−z）在 θ = π；包住 π ± 1.8
  const cape = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, 18, 1, true, Math.PI - 1.8, 3.6), cloth);
  cape.position.set(0, -0.03, -0.02);
  // 自己微微發光（emissiveMap 同一張）：夜裡不會暗到看不出圖案
  const tex = emblem();
  const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.25 * EMBLEM_ASPECT, 0.25), new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.3, transparent: true, alphaTest: 0.5 }));
  const mid = (top + bottom) / 2 + 0.006;
  badge.position.set(0, 0.03, -mid);
  badge.rotation.set(Math.atan2(bottom - top, height), Math.PI, 0); // 朝背後、順著披風往外斜
  badge.userData.sharedMap = true; // 貼圖整頁共用：收掉時只放材質（CityScene 的 dropScoutView）
  cape.add(badge);
  torso.add(cape);
  cape.castShadow = true;
}

// 鉤索兵的繩子：深灰細圓柱（同玩家的鉤索），幾何材質整頁共用、不釋放；aimRope 從腰拉到釘點
const ropeMat = new THREE.MeshLambertMaterial({ color: '#3d4147' });
let ropeGeo: THREE.BufferGeometry | null = null;
export function scoutRope() {
  if (!ropeGeo) {
    ropeGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true);
    ropeGeo.translate(0, 0.5, 0);
    ropeGeo.rotateX(Math.PI / 2); // 沿 +z 長，lookAt 對準釘點
  }
  return new THREE.Mesh(ropeGeo, ropeMat);
}
export function aimRope(rope: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, width = 0.022) {
  rope.position.copy(from);
  rope.lookAt(to);
  rope.scale.set(width, width, from.distanceTo(to));
}
