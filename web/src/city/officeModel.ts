// OFFICE 的樣子（S162）：地圖底下的房間（深紫牆、木地板、牆上霓虹燈條、中央圓形舞台與聚光）、家具（Kenney／Quaternius CC0，
// web/public/models/office/），以及城裡那棟大樓側面的門與 OFFICE 招牌（canvas 畫的原創 LOGO：辦公椅＋霓虹光環）。
// 房間在地圖底下照不到光：家具與牆用呼叫的人給的材質（場景給 matcap，同軍艦砲塔室），霓虹用不受光的材質。
import * as THREE from 'three';
import { mergeStatic, type ModelPart } from './kitModel';
import { CLUB } from './cityHall';
import { CLUB_SCREEN, CLUB_SWITCH, FURNISH_SIZE, OFFICE, OFFICE_H, type Furnish, type OfficeSite } from './office';
import { ROOM_SCALE, ROOM_Y } from './warshipRooms';

export const OFFICE_URL = `${import.meta.env.BASE_URL}models/office/`;
export const OFFICE_FILES: Record<Furnish, string> = { sofa: 'sofa', armchair: 'armchair', stool: 'stool', table: 'table', plant: 'plant', lamp: 'lamp', fridge: 'fridge', rug: 'rug' };
export type OfficeKit = Record<Furnish, ModelPart[]>;
// 模型正面要轉多少才朝 +z（原檔沒標前後，截圖確認）
const FURNISH_YAW: Record<Furnish, number> = { sofa: 0, armchair: 0, stool: 0, table: 0, plant: 0, lamp: 0, fridge: 0, rug: 0 };

const NEON_PINK = '#ff5fd2';
const NEON_CYAN = '#4ff0ff';
const NEON_VIOLET = '#9b7bff';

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
  const shell = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), mat('#2b2140'));
  (shell.material as THREE.Material).side = THREE.BackSide;
  shell.position.y = H / 2;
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
  // 超大銀幕（S184）：舞台背面北牆，深色邊框加黑色螢幕面；播放時場景在螢幕面前挖洞露出 YouTube（同客廳電視），關掉就是這塊黑幕
  const sc = CLUB_SCREEN;
  solid(new THREE.BoxGeometry(sc.w + 0.3, sc.h + 0.3, 0.08), '#0b0912', 0, sc.y, -D / 2 + 0.04);
  neon(new THREE.BoxGeometry(sc.w + 0.34, 0.03, 0.02), NEON_VIOLET, 0, sc.y - sc.h / 2 - 0.17, -D / 2 + 0.085);
  neon(new THREE.PlaneGeometry(sc.w, sc.h), '#05040a', 0, sc.y, sc.z - 0.01);
  // 開關：北牆、銀幕右邊，牆上一塊面板加按鍵（站的位置在 office.ts 的 CLUB_SWITCH）
  solid(new THREE.BoxGeometry(0.28, 0.4, 0.04), '#d8d4e4', CLUB_SWITCH.x, 1.25, -D / 2 + 0.02);
  neon(new THREE.BoxGeometry(0.1, 0.16, 0.03), NEON_CYAN, CLUB_SWITCH.x, 1.25, -D / 2 + 0.05);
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
  return world;
}

/** 夜店本體（S184）：市政廣場北側一棟矮的黑色方樓，屋簷與牆角一圈霓虹；原點放廣場中心的地面（街區面）。門與招牌另外由 makeOfficeSign 畫。 */
export function makeClubBuilding(): THREE.Group {
  const g = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const wall = new THREE.MeshLambertMaterial({ color: '#1d1828' });
  const body = add(new THREE.BoxGeometry(CLUB.w, CLUB.h, CLUB.d), wall, 0, CLUB.h / 2, CLUB.z);
  body.castShadow = body.receiveShadow = true;
  add(new THREE.BoxGeometry(CLUB.w + 0.12, 0.08, CLUB.d + 0.12), new THREE.MeshLambertMaterial({ color: '#0e0b15' }), 0, CLUB.h + 0.04, CLUB.z);
  const glow = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  // 屋簷下一圈粉紅、牆腳一圈青色（同室內的霓虹燈條）
  for (const [y, color] of [[CLUB.h - 0.06, NEON_PINK], [0.08, NEON_CYAN]] as const) {
    const m = glow(color);
    add(new THREE.BoxGeometry(CLUB.w + 0.02, 0.03, 0.02), m, 0, y, CLUB.z - CLUB.d / 2 - 0.01);
    add(new THREE.BoxGeometry(CLUB.w + 0.02, 0.03, 0.02), m, 0, y, CLUB.z + CLUB.d / 2 + 0.01);
    add(new THREE.BoxGeometry(0.02, 0.03, CLUB.d + 0.02), m, -CLUB.w / 2 - 0.01, y, CLUB.z);
    add(new THREE.BoxGeometry(0.02, 0.03, CLUB.d + 0.02), m, CLUB.w / 2 + 0.01, y, CLUB.z);
  }
  // 牆角四根紫色霓虹柱
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(new THREE.BoxGeometry(0.03, CLUB.h, 0.03), glow(NEON_VIOLET), x * (CLUB.w / 2 + 0.01), CLUB.h / 2, CLUB.z + z * (CLUB.d / 2 + 0.01));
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
