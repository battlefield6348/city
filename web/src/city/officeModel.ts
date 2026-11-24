// OFFICE 的樣子（S162）：地圖底下的房間（深紫牆、木地板、牆上霓虹燈條、中央圓形舞台與聚光）、家具（Kenney／Quaternius CC0，
// web/public/models/office/），以及城裡那棟大樓側面的門與 OFFICE 招牌（canvas 畫的原創 LOGO：辦公椅＋霓虹光環）。
// 房間在地圖底下照不到光：家具與牆用呼叫的人給的材質（場景給 matcap，同軍艦砲塔室），霓虹用不受光的材質。
import * as THREE from 'three';
import { mergeStatic, partsObject, type ModelPart } from './kitModel';
import { CLUB, CLUB_LOTS, CLUB_SLOTS } from './cityHall';
import { makeClubDisco } from './clubDisco';
import { BAR, CLUB_SCREEN, CLUB_SWITCH, FURNISH_SIZE, OFFICE, OFFICE_H, type Furnish, type OfficeSite } from './office';
import { ROOM_SCALE, ROOM_Y } from './warshipRooms';

export const OFFICE_URL = `${import.meta.env.BASE_URL}models/office/`;
export const OFFICE_FILES: Record<Furnish, string> = { sofa: 'sofa', armchair: 'armchair', stool: 'stool', table: 'table', plant: 'plant', lamp: 'lamp', fridge: 'fridge', rug: 'rug' };
export type OfficeKit = Record<Furnish, ModelPart[]>;
// 模型正面要轉多少才朝 +z（原檔沒標前後，截圖確認）
const FURNISH_YAW: Record<Furnish, number> = { sofa: 0, armchair: 0, stool: 0, table: 0, plant: 0, lamp: 0, fridge: 0, rug: 0 };

const NEON_PINK = '#ff5fd2';
const NEON_CYAN = '#4ff0ff';
const NEON_VIOLET = '#9b7bff';
const CLUB_TINT = new THREE.Color('#9a86c8'); // 夜店外牆染色（乘在模型色票上）

/** 載好的原件轉正：正面朝 +z、水平置中、底在 0，照 FURNISH_SIZE 縮到設計尺寸（len 是水平最長邊、height 是高）。 */
export function fitOfficeKit(kit: OfficeKit): OfficeKit {
  for (const kind of Object.keys(kit) as Furnish[]) {
    const parts = kit[kind];
    const rot = new THREE.Matrix4().makeRotationY(FURNISH_YAW[kind]);
    const box = new THREE.Box3();
    for (const p of parts) {
      p.geo.applyMatrix4(rot);
      p.geo.computeBoundingBox();
      box.union(p.geo.boundingBox!);
    }
    const size = box.getSize(new THREE.Vector3());
    const want = FURNISH_SIZE[kind];
    const k = want.height ? want.height / Math.max(1e-9, size.y) : want.len! / Math.max(1e-9, size.x, size.z);
    const c = box.getCenter(new THREE.Vector3());
    const fix = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
    for (const p of parts) p.geo.applyMatrix4(fix);
  }
  return kit;
}

type Mat = (color: THREE.Color | string, map?: THREE.Texture | null) => THREE.Material;

/** 房間：一個群組放在 OFFICE.center、ROOM_Y，乘 ROOM_SCALE，裡面照設計尺寸擺。kit 是 null 時只有房間與舞台（家具載好再重建）。 */
export function buildOfficeRoom(kit: OfficeKit | null, mat: Mat): THREE.Group {
  const world = new THREE.Group();
  world.position.set(OFFICE.center.x, ROOM_Y, OFFICE.center.z);
  world.scale.setScalar(ROOM_SCALE);
  const W = OFFICE.half.x * 2;
  const D = OFFICE.half.z * 2;
  const H = OFFICE_H;
  const solid = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat(color));
    m.position.set(x, y, z);
    world.add(m);
    return m;
  };
  const neon = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, opacity = 1) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, blending: opacity < 1 ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));
    m.position.set(x, y, z);
    world.add(m);
    return m;
  };
  // 房間殼：一個從裡面看的方盒（牆與天花板），地板另外鋪木頭色
  // 方盒底面往下多 0.1，不然跟木地板頂面同在 y 0、兩層搶著畫（2026-11-24 使用者：地板怪怪的像疊了兩層）
  const shell = new THREE.Mesh(new THREE.BoxGeometry(W, H + 0.1, D), mat('#2b2140'));
  (shell.material as THREE.Material).side = THREE.BackSide;
  shell.position.y = H / 2 - 0.05;
  world.add(shell);
  solid(new THREE.BoxGeometry(W, 0.04, D), '#6b4a3a', 0, -0.02, 0); // 木地板
  // 牆腳一圈深色踢腳板、牆上兩條霓虹燈條（粉紅在上、青色在下，像俱樂部的間接照明）
  for (const [w, d, x, z] of [[W, 0.04, 0, -D / 2 + 0.02], [W, 0.04, 0, D / 2 - 0.02], [0.04, D, -W / 2 + 0.02, 0], [0.04, D, W / 2 - 0.02, 0]] as const) {
    solid(new THREE.BoxGeometry(w, 0.12, d), '#1a1326', x, 0.06, z);
    neon(new THREE.BoxGeometry(w, 0.035, d), NEON_PINK, x, H - 0.35, z);
    neon(new THREE.BoxGeometry(w, 0.025, d), NEON_CYAN, x, 0.5, z);
  }
  // 中央圓形舞台：深色台面、台邊一圈霓虹、台中一個紫色圓、天花板三道聚光（疊加的半透明圓錐）
  const st = OFFICE.stage;
  solid(new THREE.CylinderGeometry(st.r, st.r * 1.04, 0.3, 48), '#3a2a52', st.at.x, 0.15, st.at.z);
  const ring = neon(new THREE.TorusGeometry(st.r, 0.035, 8, 64), NEON_PINK, st.at.x, 0.3, st.at.z);
  ring.rotation.x = Math.PI / 2;
  const inner = neon(new THREE.CircleGeometry(st.r * 0.45, 40), NEON_VIOLET, st.at.x, 0.305, st.at.z, 0.35);
  inner.rotation.x = -Math.PI / 2;
  for (const a of [0, 2.1, 4.2]) {
    const top = { x: st.at.x + Math.sin(a) * st.r * 1.4, z: st.at.z + Math.cos(a) * st.r * 1.4 };
    const len = Math.hypot(top.x - st.at.x, H - 0.3, top.z - st.at.z);
    const cone = neon(new THREE.ConeGeometry(st.r * 0.55, len, 24, 1, true), a === 0 ? NEON_PINK : a > 4 ? NEON_CYAN : NEON_VIOLET, (top.x + st.at.x) / 2, (H + 0.3) / 2, (top.z + st.at.z) / 2, 0.08);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(st.at.x - top.x, 0.3 - H, st.at.z - top.z).normalize());
  }
  // 門（南牆）：深色玻璃門加青色霓虹門框、門上 EXIT 小燈
  const dz = D / 2 - 0.03;
  solid(new THREE.BoxGeometry(1.0, 1.25, 0.02), '#151022', OFFICE.door.x, 0.625, dz);
  for (const [w, h, x, y] of [[1.08, 0.04, 0, 1.27], [0.04, 1.27, -0.52, 0.635], [0.04, 1.27, 0.52, 0.635]] as const) neon(new THREE.BoxGeometry(w, h, 0.03), NEON_CYAN, OFFICE.door.x + x, y, dz - 0.01);
  const exit = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), new THREE.MeshBasicMaterial({ map: textTexture('EXIT', '#62ff9a', 256, 92), transparent: true, fog: false }));
  exit.userData.disposeMap = true;
  exit.position.set(OFFICE.door.x, 1.48, dz - 0.02);
  exit.rotation.y = Math.PI;
  world.add(exit);
  // 超大銀幕（S185）：舞台背面北牆，深色邊框加黑色螢幕面；播放時場景在螢幕面前挖洞露出 YouTube（同客廳電視），關掉就是這塊黑幕
  const sc = CLUB_SCREEN;
  solid(new THREE.BoxGeometry(sc.w + 0.3, sc.h + 0.3, 0.08), '#0b0912', 0, sc.y, -D / 2 + 0.04);
  neon(new THREE.BoxGeometry(sc.w + 0.34, 0.03, 0.02), NEON_VIOLET, 0, sc.y - sc.h / 2 - 0.17, -D / 2 + 0.085);
  neon(new THREE.PlaneGeometry(sc.w, sc.h), '#05040a', 0, sc.y, sc.z - 0.01);
  // 開關：北牆、銀幕右邊，牆上一塊面板加按鍵（站的位置在 office.ts 的 CLUB_SWITCH）
  solid(new THREE.BoxGeometry(0.28, 0.4, 0.04), '#d8d4e4', CLUB_SWITCH.x, 1.25, -D / 2 + 0.02);
  neon(new THREE.BoxGeometry(0.1, 0.16, 0.03), NEON_CYAN, CLUB_SWITCH.x, 1.25, -D / 2 + 0.05);
  // 吧檯（S185）：深色木檯身、亮面檯面、檯前一條霓虹；檯後東牆三層酒架擺各色酒瓶（瓶子發光一點，地圖底下照不到光）
  {
    const w = BAR.x1 - BAR.x0;
    const d = BAR.z1 - BAR.z0;
    const cz = (BAR.z0 + BAR.z1) / 2;
    solid(new THREE.BoxGeometry(w, BAR.h - 0.05, d), '#3b2418', (BAR.x0 + BAR.x1) / 2, (BAR.h - 0.05) / 2, cz);
    solid(new THREE.BoxGeometry(w + 0.12, 0.05, d + 0.12), '#1b1b22', (BAR.x0 + BAR.x1) / 2, BAR.h - 0.025, cz);
    neon(new THREE.BoxGeometry(0.02, 0.03, d), NEON_PINK, BAR.x0 - 0.01, BAR.h - 0.08, cz);
    neon(new THREE.BoxGeometry(0.02, 0.02, d), NEON_CYAN, BAR.x0 - 0.01, 0.06, cz);
    const shelfX = W / 2 - 0.12;
    const colors = ['#c0392b', '#e5b33b', '#3fbf6f', '#5dade2', '#f5f5f5', '#a569bd', '#e67e22'];
    for (const [k, y] of [0.75, 1.1, 1.45].entries()) {
      solid(new THREE.BoxGeometry(0.22, 0.03, d), '#2a1a12', shelfX, y, cz);
      neon(new THREE.BoxGeometry(0.02, 0.015, d), NEON_VIOLET, shelfX - 0.11, y - 0.02, cz);
      for (let i = 0; i < 10; i++) {
        const bottle = neon(new THREE.CylinderGeometry(0.035, 0.04, 0.22, 8), colors[(i + k * 3) % colors.length]!, shelfX, y + 0.125, BAR.z0 + 0.15 + (i * (d - 0.3)) / 9, 0.85);
        bottle.material.depthWrite = true;
      }
    }
    // 檯上幾個杯子
    for (const z of [-1.1, -0.2, 0.9]) neon(new THREE.CylinderGeometry(0.04, 0.03, 0.09, 8), '#d6f4ff', (BAR.x0 + BAR.x1) / 2, BAR.h + 0.045, z, 0.6);
  }
  // 家具
  if (kit)
    for (const f of OFFICE.furniture)
      for (const p of kit[f.kind]) {
        const m = new THREE.Mesh(p.geo.clone(), mat(p.color, p.map));
        m.position.set(f.at.x, f.kind === 'rug' ? 0.012 : 0, f.at.z); // 地毯墊高一點，不然跟地板搶著畫
        m.rotation.y = f.heading;
        world.add(m);
      }
  mergeStatic(world);
  // 舞廳燈（S185）：常駐開著，場景每格照真實時間呼叫 updateOfficeRoom；合併靜態件之後才加（彩球會轉）
  const disco = makeClubDisco();
  world.add(disco.group);
  world.userData.disco = disco.update;
  return world;
}

/** 每格讓房間裡的舞廳燈動起來（now：秒，真實時間）。 */
export function updateOfficeRoom(room: THREE.Object3D, now: number) {
  (room.userData.disco as ((t: number) => void) | undefined)?.(now);
}

/**
 * 夜店本體與兩旁停車場（S185；同日使用者：方塊融不進市景，改用現成模型）：Kenney Commercial `CLUB.model`，
 * 照 cityHall.ts 的 CLUB 縮放（模型正面 −z 朝北、原點在底面中心）；`parts` 是場景載好的模型（貼圖已換成點綴色白色的色票），
 * 還沒載好或載入失敗時畫同大小的灰色方塊。原點放廣場中心的街區面；門與招牌另外由 makeOfficeSign 畫。
 */
export function makeClubBuilding(parts: ModelPart[] | null, model: { halfX: number; height: number }): THREE.Group {
  const g = new THREE.Group();
  let body: THREE.Object3D;
  if (parts) {
    body = partsObject(parts, (c) => c.clone().multiply(CLUB_TINT)); // 整棟染深紫（夜店；點綴格本來是白的，也跟著變紫）
    const s = CLUB.w / (2 * model.halfX);
    body.scale.set(s, CLUB.h / model.height, s);
  } else body = new THREE.Mesh(new THREE.BoxGeometry(CLUB.w, CLUB.h, CLUB.d).translate(0, CLUB.h / 2, 0), new THREE.MeshLambertMaterial({ color: '#c8c4bc' }));
  body.position.z = CLUB.z;
  body.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
  });
  g.add(body);
  // 華麗外觀（同日使用者：弄得華麗點）：屋頂四邊與四個轉角的霓虹框、正面腰帶、門口燈泡跑馬燈雨棚、紅地毯加紅龍柱（同日使用者：外面不要探照燈）
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  const bar = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  // 霓虹要貼在模型真正的牆面上（外框含一樓遮雨棚，照外框畫的話浮在牆外）：從外面往模型打水平射線量牆面
  g.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const wallAt = (from: THREE.Vector3, dir: THREE.Vector3, fallback: number) => {
    ray.set(from, dir);
    const hit = ray.intersectObject(body, true)[0];
    return hit ? hit.distance : fallback;
  };
  const far = CLUB.z - CLUB.d / 2 - 2;
  const frontZ = (y: number) => far + wallAt(new THREE.Vector3(0.3, y, far), new THREE.Vector3(0, 0, 1), 2) - 0.02; // 北牆面（避開正中的門）
  const sideX = (y: number, z: number) => CLUB.w / 2 + 2 - wallAt(new THREE.Vector3(CLUB.w / 2 + 2, y, z), new THREE.Vector3(-1, 0, 0), 2) + 0.02; // 東牆面
  const n = CLUB.z - CLUB.d / 2 - 0.03; // 一樓門口（外框正面，招牌與門也照這裡）
  const fz = frontZ(CLUB.h * 0.6);
  const fx = sideX(CLUB.h * 0.6, CLUB.z);
  // 屋簷高度：模型總高含屋頂機房，從上往下打在正面右角量女兒牆頂
  const roofY = CLUB.h + 1 - wallAt(new THREE.Vector3(fx - 0.15, CLUB.h + 1, fz + 0.05), new THREE.Vector3(0, -1, 0), 1 + CLUB.h * 0.07);
  const pink = glow(NEON_PINK);
  const cyan = glow(NEON_CYAN);
  // 女兒牆頂一圈粉紅（壓在牆頂上，正面與兩側到後牆）
  const backZ = CLUB.z + CLUB.d / 2 - 0.05;
  bar(fx * 2, 0.035, 0.035, pink, 0, roofY + 0.02, fz + 0.03);
  for (const x of [-fx, fx]) bar(0.035, 0.035, backZ - fz, pink, x - Math.sign(x) * 0.03, roofY + 0.02, (fz + backZ) / 2);
  // 一樓店面招牌帶（正面最凸的那條）底下一條青色
  const bandY = CLUB.h * 0.3;
  bar(CLUB.w * 0.96, 0.025, 0.02, cyan, 0, bandY, frontZ(bandY) - 0.01);
  // 門口雨棚：深色板子，前緣與兩側一圈燈泡（每顆輪流亮，update 裡跑馬燈）
  const CAN = { w: 1.4, d: 0.3, y: 0.56 }; // 淺一點、低一點，不擋門上的 OFFICE 招牌
  bar(CAN.w, 0.05, CAN.d, new THREE.MeshLambertMaterial({ color: '#2a1838' }), 0, CAN.y, n - CAN.d / 2);
  bar(CAN.w + 0.02, 0.02, 0.02, glow('#ffd56b'), 0, CAN.y - 0.035, n - CAN.d);
  const bulbAt: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) bulbAt.push(new THREE.Vector3(-CAN.w / 2 + (CAN.w * i) / 14, CAN.y - 0.05, n - CAN.d));
  for (const sx of [-1, 1]) for (let i = 1; i <= 4; i++) bulbAt.push(new THREE.Vector3((sx * CAN.w) / 2, CAN.y - 0.05, n - (CAN.d * i) / 5));
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbAt.length);
  const tmp = new THREE.Object3D();
  bulbAt.forEach((p, i) => {
    tmp.position.copy(p);
    tmp.updateMatrix();
    bulbs.setMatrixAt(i, tmp.matrix);
    bulbs.setColorAt(i, new THREE.Color('#ffd56b'));
  });
  g.add(bulbs);
  // 紅地毯從門口鋪到廣場邊，兩旁金色柱子拉紅絨繩
  const carpetEnd = -7.3; // 廣場北緣往內一點（廣場半深 7.5）
  const cl = n - carpetEnd;
  bar(0.7, 0.012, cl, new THREE.MeshLambertMaterial({ color: '#b3122e' }), 0, 0.006, n - cl / 2);
  const gold = new THREE.MeshLambertMaterial({ color: '#d9a62e', emissive: '#3a2a08' });
  const rope = new THREE.MeshLambertMaterial({ color: '#7a0f24' });
  for (const sx of [-1, 1]) {
    const x = sx * 0.45;
    const posts = [n - 0.15, n - cl / 2, carpetEnd + 0.1];
    for (const z of posts) {
      bar(0.035, 0.25, 0.035, gold, x, 0.125, z);
      bar(0.06, 0.03, 0.06, gold, x, 0.26, z);
    }
    for (let i = 0; i < posts.length - 1; i++) bar(0.02, 0.02, posts[i]! - posts[i + 1]!, rope, x, 0.2, (posts[i]! + posts[i + 1]!) / 2);
  }
  const bulbCol = new THREE.Color();
  g.userData.update = (now: number) => {
    const step = Math.floor(now * 8);
    for (let i = 0; i < bulbAt.length; i++) bulbs.setColorAt(i, bulbCol.set((i + step) % 3 === 0 ? '#fff4c2' : '#7a5418'));
    if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  };
  // 停車場：柏油加白色格線（同郊區停車場的畫法）
  const asphalt = new THREE.MeshLambertMaterial({ color: '#666b80' });
  const line = new THREE.MeshLambertMaterial({ color: '#e8e4da' });
  for (const l of CLUB_LOTS) {
    const w = l.maxX - l.minX;
    const d = l.maxZ - l.minZ;
    const lot = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), asphalt);
    lot.position.set((l.minX + l.maxX) / 2, 0.01, (l.minZ + l.maxZ) / 2);
    lot.receiveShadow = true;
    g.add(lot);
    const slots = CLUB_SLOTS.filter((p) => p.x > l.minX && p.x < l.maxX);
    const sw = w / slots.length;
    for (let i = 0; i <= slots.length; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, d * 0.8), line);
      m.position.set(l.minX + i * sw, 0.025, lot.position.z + d * 0.1); // 北邊（進出那頭）留開
      g.add(m);
    }
  }
  return g;
}

/** 門與 OFFICE 招牌（世界座標）：門貼在夜店北牆上，招牌在門上方。 */
export function makeOfficeSign(site: OfficeSite, floorY: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(site.at.x + site.out.x * 0.012, floorY, site.at.z + site.out.z * 0.012);
  g.rotation.y = Math.atan2(site.out.x, site.out.z); // 平面正面 +z 朝外
  const plane = (w: number, h: number, tex: THREE.Texture, y: number, z = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
    m.userData.disposeMap = true;
    m.position.set(0, y, z);
    g.add(m);
    return m;
  };
  plane(0.3, 0.5, doorTexture(), 0.25);
  const top = Math.min(0.78, site.height - 0.12);
  plane(0.62, 0.26, signTexture(), Math.max(0.65, top - 0.13), 0.004);
  return g;
}

// 一行霓虹字（EXIT 用）
function textTexture(text: string, color: string, w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0d0a14';
  x.fillRect(0, 0, w, h);
  x.font = `bold ${Math.round(h * 0.62)}px sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.shadowColor = color;
  x.shadowBlur = 14;
  x.fillStyle = color;
  x.fillText(text, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 側門：深色玻璃門、青色霓虹門框、門把
function doorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 214;
  const x = c.getContext('2d')!;
  x.fillStyle = '#120e1e';
  x.fillRect(0, 0, 128, 214);
  const grad = x.createLinearGradient(0, 0, 128, 214);
  grad.addColorStop(0, 'rgba(155,123,255,0.35)');
  grad.addColorStop(1, 'rgba(255,95,210,0.15)');
  x.fillStyle = grad;
  x.fillRect(14, 14, 100, 186);
  x.strokeStyle = NEON_CYAN;
  x.shadowColor = NEON_CYAN;
  x.shadowBlur = 12;
  x.lineWidth = 7;
  x.strokeRect(6, 6, 116, 202);
  x.fillStyle = '#d8d8e8';
  x.shadowBlur = 0;
  x.fillRect(96, 104, 8, 26);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// OFFICE 招牌：左邊原創 LOGO（青色霓虹光環裡一張粉紅辦公椅：椅背、椅面、氣壓桿、五爪腳），右邊粉紅霓虹 OFFICE 字
function signTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 214;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  x.fillStyle = '#0d0a14';
  x.beginPath();
  x.roundRect(4, 4, w - 8, h - 8, 26);
  x.fill();
  x.strokeStyle = NEON_VIOLET;
  x.lineWidth = 5;
  x.shadowColor = NEON_VIOLET;
  x.shadowBlur = 12;
  x.stroke();
  // 光環
  const cx = 104;
  const cy = h / 2;
  x.strokeStyle = NEON_CYAN;
  x.shadowColor = NEON_CYAN;
  x.shadowBlur = 18;
  x.lineWidth = 9;
  x.beginPath();
  x.ellipse(cx, cy - 58, 46, 13, 0, 0, Math.PI * 2);
  x.stroke();
  // 辦公椅
  x.strokeStyle = NEON_PINK;
  x.shadowColor = NEON_PINK;
  x.lineWidth = 10;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(cx - 22, cy - 38); // 椅背
  x.quadraticCurveTo(cx - 34, cy - 5, cx - 26, cy + 8);
  x.lineTo(cx + 26, cy + 8); // 椅面
  x.moveTo(cx, cy + 10); // 氣壓桿
  x.lineTo(cx, cy + 46);
  x.moveTo(cx - 36, cy + 58); // 五爪腳
  x.lineTo(cx, cy + 46);
  x.lineTo(cx + 36, cy + 58);
  x.moveTo(cx - 14, cy + 62);
  x.lineTo(cx, cy + 46);
  x.lineTo(cx + 14, cy + 62);
  x.stroke();
  // 字
  x.font = 'bold 96px sans-serif';
  x.textAlign = 'left';
  x.textBaseline = 'middle';
  x.shadowColor = NEON_PINK;
  x.shadowBlur = 22;
  x.fillStyle = '#ffd6f4';
  x.fillText('OFFICE', 178, cy + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
