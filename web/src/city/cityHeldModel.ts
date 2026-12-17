import * as THREE from 'three';
import { splitTriangles } from './kitModel';
import { type HeldKind } from './combat';
import { dropModel, type KitMesh } from './cityModelAssets';
import { makeFutureKatana } from './futureKatana';

// 手上的槍：第三人稱放在角色右手附近（角色座標：右 −x、上 y、前 +z；模型正面是 +z），第一人稱放在鏡頭右下角
export const HELD_OFFSET = new THREE.Vector3(-0.075, 0.2, 0.08);

export const VIEW_OFFSET = new THREE.Vector3(0.06, -0.05, -0.15);

export const VIEW_SCALE = 0.55; // 第一人稱的槍縮小：貼在鏡頭前，原大小擋住右下四分之一畫面（截圖看到）

export const VIEW_SHRINK: Partial<Record<HeldKind, number>> = { minigun: 0.6 }; // 火神機砲模型又粗又高，第一人稱再縮（截圖看到占掉右下角）

export const UP = new THREE.Vector3(0, 1, 0);

export const BARREL_FORWARD = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI / 2); // 槍管（+x）轉到鏡頭前方（−z）

// 槍的樣子（S35）：用方塊拼，沿 +x 是槍管；真實大小放大 1.5 倍（手槍 20 公分在城裡只有 0.05 單位，藏在建築後面幾乎看不到）
const GUN_PARTS: Record<HeldKind, [w: number, h: number, d: number, x: number, y: number, color?: string][]> = {
  pistol: [[0.08, 0.026, 0.02, 0, 0], [0.022, 0.045, 0.018, -0.025, -0.03], [0.018, 0.012, 0.016, -0.026, -0.058]],
  rifle: [[0.3, 0.035, 0.024, 0, 0], [0.025, 0.05, 0.02, -0.04, -0.035], [0.035, 0.06, 0.02, 0.03, -0.035], [0.09, 0.045, 0.022, -0.17, -0.005]],
  sniper: [[0.42, 0.03, 0.022, 0, 0], [0.025, 0.05, 0.02, -0.08, -0.035], [0.11, 0.05, 0.024, -0.24, -0.01], [0.12, 0.026, 0.026, -0.02, 0.035], [0.03, 0.035, 0.018, 0.0, -0.03]],
  // 火箭筒：長管扛在肩上、握把、前面露出的彈頭（換彈時是彈頭掉出去再裝回來）
  rocket: [[0.5, 0.055, 0.055, -0.05, 0], [0.025, 0.05, 0.02, -0.04, -0.05], [0.07, 0.04, 0.04, 0.23, 0]],
  // 小刀（S35）：銀色刀身、護手、木柄
  knife: [[0.11, 0.016, 0.004, 0.05, 0, '#c9ccd0'], [0.008, 0.032, 0.014, -0.006, 0, '#2f3237'], [0.05, 0.018, 0.013, -0.035, 0, '#5a3d28']],
  // 手榴彈（S35）：橄欖綠彈體、灰色握片（換彈時整顆掉下去、下一顆拿上來）
  grenade: [[0.035, 0.045, 0.035, 0, 0, '#4a5a3a'], [0.008, 0.03, 0.012, 0.014, 0.022, '#8a8d90']],
  // 火神機砲（S74）：模型載好前的方塊版，也是模型縮放的外框：粗槍管組、前面的箍、機匣、上面的提把、下面的彈箱
  minigun: [[0.3, 0.05, 0.05, 0.1, 0, '#2b2d30'], [0.02, 0.065, 0.065, 0.24, 0, '#55585c'], [0.16, 0.07, 0.07, -0.06, 0, '#3a3d33'], [0.1, 0.012, 0.012, -0.05, 0.055, '#2b2d30'], [0.07, 0.05, 0.06, -0.05, -0.06, '#4a5a3a']]
};

// 哪一塊是彈匣（換彈匣時掉出去再推回來）：手槍是握把底下那塊、步槍是前面那支、狙擊槍是槍身下那塊、手榴彈是整顆
const MAG_PART: Partial<Record<HeldKind, number>> = { pistol: 2, rifle: 2, sniper: 4, rocket: 2, grenade: 0 };

export const STAB_SECONDS = 0.3; // 小刀刺出去再收回要多久

export const STAB_REACH = 0.07; // 刺出去多遠（第一人稱；第三人稱兩倍）

export const STAB_TILT = 0.5; // 刀尖往下壓多少（弧度）

export const RELOAD_TILT = 0.7; // 換彈匣時槍沿槍管往側邊翻多少（弧度），彈匣那面朝鏡頭

export const RELOAD_RAISE = 0.35; // 槍口抬起多少（弧度）

export const RELOAD_SHIFT = new THREE.Vector3(-0.035, 0.015, 0); // 第一人稱往畫面中間、往上靠（鏡頭座標）；原本往下沉，槍跑出畫面、看不到彈匣

export const MAG_DROP = 0.08; // 彈匣掉多遠（槍自己的座標，放大前）

// 武器模型（使用者挑的 Poly Pizza 模型，作者見 License.txt）：檔名、繞 y／z 轉多少讓槍管（刀尖）朝 +x、哪個節點是彈匣（換彈時掉出去）；
// 手槍、狙擊槍的模型彈匣沒分開，換彈只翻槍；手榴彈整顆就是彈匣
// drop：不要的節點（名字開頭比對；火神機砲是砲塔模型，拿掉底座、支架、彈箱只留槍）
// tip：模型只有一塊、彈頭沒分開時，槍口那端多長（占全長幾成）切出來當彈匣
export const GUN_MODELS: Record<HeldKind, { file: string; yaw?: number; roll?: number; mag?: string; drop?: string[]; tip?: number }> = {
  pistol: { file: 'pistol', yaw: -Math.PI / 2 },
  rifle: { file: 'm4', mag: 'Mag' },
  sniper: { file: 'sniper' },
  rocket: { file: 'bazooka', yaw: -Math.PI / 2, mag: 'tip', tip: 0.2 },
  knife: { file: 'knife', roll: -Math.PI / 2 },
  grenade: { file: 'grenade', mag: 'Hand_grenade' },
  minigun: { file: 'minigun', yaw: Math.PI / 2, drop: ['Base1', 'Middle', 'AmmoBox'] }
};

export type GunKit = Partial<Record<HeldKind, KitMesh[]>>; // 載好的模型已轉正、縮到跟方塊版一樣長、中心對齊，還沒載好的照舊用方塊

// 轉正並縮到方塊版的外框：長度照 x、中心對齊，握把、槍口位置跟原本差不多（HELD_OFFSET、VIEW_OFFSET 不用改）
export function fitGun(gun: HeldKind, all: KitMesh[]): KitMesh[] {
  const { yaw = 0, roll = 0, drop = [], tip } = GUN_MODELS[gun];
  const unwanted = (m: KitMesh) => drop.some((d) => m.name?.startsWith(d));
  for (const m of all) if (unwanted(m)) m.geo.dispose();
  let meshes = all.filter((m) => !unwanted(m));
  const rot = new THREE.Matrix4().makeRotationZ(roll).multiply(new THREE.Matrix4().makeRotationY(yaw));
  const box = new THREE.Box3();
  for (const m of meshes) {
    m.geo.applyMatrix4(rot).computeBoundingBox();
    box.union(m.geo.boundingBox!);
  }
  if (tip) {
    const cut = box.max.x - tip * (box.max.x - box.min.x);
    meshes = meshes.flatMap((m) => {
      const [rest, front] = splitTriangles(m.geo, (a, b, c) => Math.min(a.x, b.x, c.x) > cut);
      m.geo.dispose();
      return [{ ...m, geo: rest }, { ...m, name: 'tip', geo: front }];
    });
  }
  const target = new THREE.Box3();
  for (const [w, h, d, x, y] of GUN_PARTS[gun]) target.union(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, 0), new THREE.Vector3(w, h, d)));
  const s = (target.max.x - target.min.x) / (box.max.x - box.min.x);
  const from = box.getCenter(new THREE.Vector3());
  const to = target.getCenter(new THREE.Vector3()).setZ(0);
  const fit = new THREE.Matrix4().makeTranslation(to.x, to.y, to.z).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(new THREE.Matrix4().makeTranslation(-from.x, -from.y, -from.z));
  for (const m of meshes) m.geo.applyMatrix4(fit);
  return meshes;
}

// AI 城的槍（2026-12-03 使用者：換成賽博龐克風格）：同 GUN_PARTS 的外框，近黑消光機身加發光燈條與槍口能量環，
// 顏色照武器（CYBER_GLOW）；小刀的刀身、手榴彈的彈體整塊發光。彈匣照樣命名 mag，換彈（散熱）動畫不變
const CYBER_GLOW: Record<HeldKind, string> = { pistol: '#ff2bd6', rifle: '#00f0ff', sniper: '#9d7bff', rocket: '#ff2bd6', knife: '#00f0ff', grenade: '#fcee0a', minigun: '#ff003c' };

function cyberGun(gun: HeldKind, g: THREE.Group) {
  const glow = new THREE.MeshBasicMaterial({ color: CYBER_GLOW[gun] });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.userData.y0 = y;
    g.add(m);
    return m;
  };
  GUN_PARTS[gun].forEach(([w, h, d, x, y], i) => {
    const lit = (gun === 'knife' || gun === 'grenade') && i === 0;
    const m = add(new THREE.BoxGeometry(w, h, d), lit ? glow : new THREE.MeshLambertMaterial({ color: i === 0 ? '#1b1e26' : '#2a2e38' }), x, y);
    m.castShadow = !lit;
    if (i === MAG_PART[gun]) m.name = 'mag';
  });
  const [w, h, d, x, y] = GUN_PARTS[gun][0]!;
  if (gun === 'knife' || gun === 'grenade') return;
  // 機身兩側一條燈條、上緣一條細的，槍口一圈能量環
  for (const side of [-1, 1]) add(new THREE.BoxGeometry(w * 0.7, h * 0.18, 0.002), glow, x, y, side * (d / 2 + 0.001));
  add(new THREE.BoxGeometry(w * 0.5, 0.003, d * 0.3), glow, x - w * 0.1, y + h / 2 + 0.0015);
  add(new THREE.TorusGeometry(Math.max(h, d) * 0.45, Math.max(h, d) * 0.08, 6, 16).rotateY(Math.PI / 2), glow, x + w / 2, y);
}

// S229 魔杖（魔法城 `CityTheme.wand` 的手槍格）：Quaternius「Staff」（Poly Pizza，CC0）縮成單手魔杖，杖頭朝 +x（同槍管），握把在 x≈−0.03
const WAND_LEN = 0.16; // 全長（放大前，跟手槍方塊版外框同一套比例）
/** 魔法城才傳：kit 是載好的魔杖模型（還沒載好是 null，手上先空著、不拼方塊） */
export type WandOpt = { kit: KitMesh[] | null };
export function fitWand(all: KitMesh[]): KitMesh[] {
  const box = new THREE.Box3();
  for (const m of all) box.union(m.geo.computeBoundingBox() ?? m.geo.boundingBox!);
  const size = box.getSize(new THREE.Vector3());
  // 最長的軸轉到 x；比較粗的那頭（杖頭）朝 +x
  const rot = new THREE.Matrix4();
  if (size.y >= size.x && size.y >= size.z) rot.makeRotationZ(-Math.PI / 2);
  else if (size.z >= size.x) rot.makeRotationY(Math.PI / 2);
  const out = new THREE.Box3();
  for (const m of all) out.union(m.geo.applyMatrix4(rot).computeBoundingBox() ?? m.geo.boundingBox!);
  let near = 0, far = 0; // 兩頭各 15% 的頂點離軸多遠（粗的是杖頭）
  for (const m of all) {
    const pos = m.geo.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), r = Math.hypot(pos.getY(i) - (out.min.y + out.max.y) / 2, pos.getZ(i) - (out.min.z + out.max.z) / 2);
      if (x < out.min.x + (out.max.x - out.min.x) * 0.15) near = Math.max(near, r);
      if (x > out.max.x - (out.max.x - out.min.x) * 0.15) far = Math.max(far, r);
    }
  }
  const flip = near > far ? -1 : 1;
  const k = WAND_LEN / (out.max.x - out.min.x);
  const c = out.getCenter(new THREE.Vector3());
  const fit = new THREE.Matrix4().makeTranslation(0.05, 0, 0).multiply(new THREE.Matrix4().makeScale(k * flip, k, k * flip)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  for (const m of all) m.geo.applyMatrix4(fit);
  return all;
}
function wandModel(g: THREE.Group, kit: KitMesh[] | null) {
  const book = new THREE.Group();
  for (const side of [-1, 1]) {
    const leaf = new THREE.Group();
    for (const cover of [true, false]) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(cover ? 0.11 : 0.1, cover ? 0.006 : 0.012, cover ? 0.072 : 0.066),
        new THREE.MeshLambertMaterial({ color: cover ? 0x492462 : 0xffe1a5 }),
      );
      mesh.position.set(0, cover ? -0.009 : 0, side * 0.036);
      leaf.add(mesh);
    }
    leaf.rotation.x = -side * 0.18;
    book.add(leaf);
  }
  book.rotation.z = 0.55;
  g.userData.book = book;
  g.add(book);
  for (const p of kit ?? []) {
    const m = new THREE.Mesh(p.geo.clone(), new THREE.MeshLambertMaterial({ map: p.map, color: p.color }));
    m.castShadow = true;
    g.add(m);
  }
  g.userData.kit = !!kit;
}

export function gunModel(gun: HeldKind, scale: number, neon: boolean, gunKit: GunKit, wand?: WandOpt): THREE.Group {
  const g = new THREE.Group();
  const kit = gunKit[gun];
  if (wand && gun === 'pistol') wandModel(g, wand.kit); // S229：模型載好前手上是空的
  else if (neon && gun === 'knife') g.add(makeFutureKatana());
  else if (neon) cyberGun(gun, g);
  else if (kit) {
    // 每把自己 clone 幾何、建材質（dropModel 會釋放）；貼圖共用 gunKit 的原件
    for (const p of kit) {
      const m = new THREE.Mesh(p.geo.clone(), new THREE.MeshLambertMaterial({ map: p.map, color: p.color }));
      if (p.name && p.name === GUN_MODELS[gun]?.mag) m.name = 'mag';
      m.userData.y0 = 0;
      m.castShadow = true;
      g.add(m);
    }
    g.userData.kit = true;
  } else {
    GUN_PARTS[gun].forEach(([w, h, d, x, y, color], i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: color ?? (gun === 'pistol' ? '#2f3237' : gun === 'rocket' ? '#4a5a3a' : '#3a3d33') }));
      m.position.set(x, y, 0);
      if (i === MAG_PART[gun]) m.name = 'mag';
      m.userData.y0 = y;
      m.castShadow = true;
      g.add(m);
    });
  }
  g.scale.setScalar(scale);
  return g;
}

// 把槍放在角色右手附近、槍管朝角色前方（角色正面是 +z，槍管是 +x）
// 鉤索的刀（S188，使用者：雙刀、像美工刀）：深色握把加一片長刀片，刀片上斜斜的分段刻痕；沿 +x（同槍管）
export function makeBlade(): THREE.Group {
  const g = new THREE.Group();
  const box = (w: number, h: number, d: number, x: number, color: string, y = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, 0);
    g.add(m);
    return m;
  };
  box(0.06, 0.022, 0.018, 0, '#2c2f33'); // 握把
  box(0.012, 0.03, 0.022, 0.033, '#55595e'); // 護手
  box(0.2, 0.024, 0.003, 0.14, '#d7dbe0'); // 刀片
  for (let i = 0; i < 6; i++) box(0.002, 0.026, 0.0035, 0.06 + i * 0.03, '#7d838a').rotation.set(0, 0, 0.5); // 分段刻痕
  return g;
}

export function placeHeld(obj: THREE.Object3D, root: THREE.Object3D) {
  obj.position.copy(HELD_OFFSET);
  if (obj.userData.book) {
    obj.position.x *= -1;
    obj.userData.book.position.z = -2 * HELD_OFFSET.x;
  }
  obj.position.applyAxisAngle(UP, root.rotation.y).add(root.position);
  obj.rotation.set(0, root.rotation.y - Math.PI / 2, 0);
}

// 手上的槍（自己與別人共用）：換了才換模型，沒拿槍回 null
export type Held = { gun: HeldKind; obj: THREE.Object3D };

export function swapHeld(scene: THREE.Scene, held: Held | null | undefined, gun: HeldKind | null, neon: boolean, gunKit: GunKit, wand?: WandOpt): Held | null {
  // 模型載好前拿的方塊槍，載好後換成模型（S229 魔杖照 wand.kit）
  const kitNow = wand && gun === 'pistol' ? !!wand.kit : !neon && !!gun && !!gunKit[gun];
  if (held?.gun === gun && !!held.obj.userData.kit === kitNow) return held;
  if (held) dropModel(scene, held.obj);
  if (!gun) return null;
  const obj = gunModel(gun, 1, neon, gunKit, wand);
  scene.add(obj);
  return { gun, obj };
}
