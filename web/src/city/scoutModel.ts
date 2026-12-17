import * as THREE from 'three';

// 鉤索兵（S197）的披風：綠色鐘形斗篷掛在背上，背後貼使用者給的徽章圖（2026-11-26：先試過自己畫，使用者要直接用他給的圖）。座標是 Kenney 角色 torso 骨頭的局部單位（+z 是正面，胸口約 z 0.17，同 npcModel 的 box）
const CLOAK = '#2f5537';
let cloudTex: THREE.Texture | null = null;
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

// 斗篷尺寸（torso 骨頭局部單位）：上緣半徑、下襬半徑、高；包住背後 π ± WRAP（前面開著）
const [TOP, BOTTOM, HEIGHT] = [0.2, 0.34, 0.44];
const WRAP = 1.8;
const LINING = '#22412a'; // 內裡深一點
const FOLDS = 7; // 往下的褶子數（照角度算）
const FLAT = 0.42; // 背後中間這麼寬（弧度）不起褶，徽章貼在上面才平

// 斗篷表面在角度 θ、從上往下 t（0～1）的半徑：上緣貼身、越往下褶子越深；背後中間平
const flatness = (th: number) => THREE.MathUtils.smoothstep(Math.abs(th - Math.PI), FLAT, FLAT + 0.35);
const fold = (th: number, t: number) => 1 + 0.08 * t * flatness(th) * Math.sin(th * FOLDS * 2);
const radiusAt = (t: number) => TOP + (BOTTOM - TOP) * t;

/** 鐘形斗篷的幾何：圓錐照 fold 推出褶子，頂點顏色在褶子凹處暗一點（看起來有布的起伏）。 */
function capeGeometry(r: number) {
  const geo = new THREE.CylinderGeometry(TOP + r, BOTTOM + r, HEIGHT, 48, 8, true, Math.PI - WRAP, WRAP * 2);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const th = Math.atan2(x, z) < 0 ? Math.atan2(x, z) + Math.PI * 2 : Math.atan2(x, z);
    const t = 0.5 - y / HEIGHT;
    const k = fold(th, t);
    pos.setXYZ(i, x * k, y, z * k);
    const shade = 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(th * FOLDS * 2)) * flatness(th) + 0.18 * (1 - flatness(th)) - 0.08 * t;
    colors.set([shade, shade, shade], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/** 斗篷上的一圈帶子（領口、下襬的縫線）：t0～t1 那一段，比表面多 out。 */
function band(t0: number, t1: number, out: number, color: string, flat = false) {
  const h = HEIGHT * (t1 - t0);
  const geo = new THREE.CylinderGeometry(radiusAt(t0) + out, radiusAt(t1) + out, h, 48, 1, true, Math.PI - WRAP, WRAP * 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    let th = Math.atan2(x, z);
    if (th < 0) th += Math.PI * 2;
    const k = flat ? 1 : fold(th, t0 + (t1 - t0) * (0.5 - y / h));
    pos.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  m.position.y = HEIGHT / 2 - HEIGHT * (t0 + t1) / 2;
  return m;
}

/**
 * 照片那種斗篷（2026-11-26 使用者：細節陽春）：torso 底下一圈往下張開的鐘形披風（包住背與兩側、前面開著），
 * 下襬有往下變深的褶子、外綠內深綠、領口一圈翻領、下襬一道縫線、前面兩顆銅扣；徽章是貼著斗篷曲面的一片（側看不會翹出來）。
 * 不戴帽兜（使用者：所有人不要戴頭套）。
 */
export function scoutCloak(torso: THREE.Object3D, cloud = false) {
  const cape = new THREE.Group();
  const geo = capeGeometry(0);
  const outer = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: cloud ? '#181823' : CLOAK, vertexColors: true, side: THREE.FrontSide }));
  const inner = new THREE.Mesh(geo.clone(), new THREE.MeshLambertMaterial({ color: cloud ? '#781527' : LINING, side: THREE.BackSide }));
  cape.add(outer, inner);
  cape.add(band(0, 0.13, 0.012, cloud ? '#a72136' : '#26482f', true)); // 翻領
  cape.add(band(0.9, 0.93, 0.004, cloud ? '#ce3648' : '#1d3824')); // 下襬縫線
  // 前面兩顆銅扣：領口兩邊開口處
  const brass = new THREE.MeshLambertMaterial({ color: '#b08a3e' });
  for (const s of [-1, 1]) {
    const th = Math.PI + s * (WRAP - 0.12);
    const r = TOP + 0.016;
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.008, 10), brass);
    knob.position.set(Math.sin(th) * r, HEIGHT / 2 - 0.035, Math.cos(th) * r);
    knob.lookAt(knob.position.clone().multiplyScalar(2).setY(knob.position.y));
    knob.rotateX(Math.PI / 2);
    cape.add(knob);
  }
  // 徽章：同一個圓錐上中間一小塊（背後平的那段），貼圖照弧長與高度的比例；自己微微發光（夜裡看得出圖案）
  if (cloud && !cloudTex) {
    cloudTex = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/storm.svg`);
    cloudTex.colorSpace = THREE.SRGBColorSpace;
  }
  const tex = cloud ? cloudTex : emblem();
  const bh = 0.25, t0 = 0.17, t1 = t0 + bh / HEIGHT;
  const rMid = radiusAt((t0 + t1) / 2) + 0.004;
  const arc = (bh * EMBLEM_ASPECT) / rMid;
  const badgeGeo = new THREE.CylinderGeometry(radiusAt(t0) + 0.004, radiusAt(t1) + 0.004, bh, 12, 1, true, Math.PI - arc / 2, arc);
  const badge = new THREE.Mesh(badgeGeo, new THREE.MeshLambertMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.3, transparent: true, alphaTest: 0.5 }));
  badge.position.y = HEIGHT / 2 - HEIGHT * (t0 + t1) / 2;
  badge.userData.sharedMap = true; // 貼圖整頁共用：收掉時只放材質（CityScene 的 dropScoutView）
  cape.add(badge);
  cape.position.set(0, -0.03, -0.02);
  cape.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  torso.add(cape);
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
