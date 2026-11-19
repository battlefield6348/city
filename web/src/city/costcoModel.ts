// 好市多（Costco）超大型旗艦倉儲賣場（52×36）與城市邊陲我的住家（電玩小屋）的 3D 模型（S160，Three.js）
// 比例基準：場景 1 單位 ≈ 3.75 公尺，人物高 AVATAR_HEIGHT = 0.48（約 180cm）、人眼高 EYE_HEIGHT = 0.43：
// - 收銀櫃台高度：0.22（約 82cm，剛好在人物腰部，收銀員上半身完整露出）
// - 熟食部飲料機高度：0.48（與人物 0.48 等高，同場景販賣機 VEND_HEIGHT = 0.48）
// - 客廳沙發坐墊高度：0.11（約 42cm，坐下時自然舒適）
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import {
  COSTCO_DOOR_W,
  COSTCO_LIFT,
  COSTCO_RAMP,
  COSTCO_RAMP_LAND,
  COSTCO_WALL_H,
  HOME_D,
  HOME_DOOR_W,
  HOME_H,
  HOME_STORY,
  HOME_W,
  MAX_STOCK,
  WAREHOUSE_D,
  WAREHOUSE_HW,
  type Costco,
  type CostcoRackTheme,
  type CostcoState,
  type Home,
  type LootBag,
  type LootKind,
  type OwnedLoot
} from './costco';

function makeSignTexture(
  title: string,
  subtitle: string,
  bg: string,
  titleColor: string,
  subColor: string,
  w = 512,
  h = 160
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = titleColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, w - 12, h - 12);
  ctx.fillStyle = titleColor;
  ctx.font = '900 60px "Segoe UI", "Microsoft JhengHei", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (subtitle) {
    ctx.fillText(title, w / 2, h * 0.42);
    ctx.fillStyle = subColor;
    ctx.font = 'bold 28px "Segoe UI", "Microsoft JhengHei", sans-serif';
    ctx.fillText(subtitle, w / 2, h * 0.78);
  } else {
    ctx.fillText(title, w / 2, h / 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 紅底白字 COSTCO、底下藍條 WHOLESALE，接近賣場門口那塊招牌。 */
function makeCostcoLogo(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 1024;
  const h = 280;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#e31837';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#005daa';
  ctx.fillRect(0, Math.round(h * 0.74), w, Math.round(h * 0.26));
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 900 168px Impact, "Arial Black", Arial, sans-serif';
  ctx.fillText('COSTCO', w / 2, h * 0.38);
  ctx.font = '700 40px Arial, "Segoe UI", sans-serif';
  ctx.fillText('WHOLESALE', w / 2, h * 0.87);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 建立手抱或棧板上的 ps5主機盒 / GTA 6 遊戲片 3D 模型（配合人物 0.48 比例）。 */
export function makeLootBox(kind: LootKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'ps5') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.2, 0.14),
      new THREE.MeshLambertMaterial({ color: '#f8fafc' })
    );
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(0.245, 0.055, 0.145),
      new THREE.MeshLambertMaterial({ color: '#00439c' })
    );
    band.position.y = 0.065;
    const consoleSilhouette = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.11, 0.15),
      new THREE.MeshLambertMaterial({ color: '#1b1f27' })
    );
    consoleSilhouette.position.y = -0.015;
    g.add(body, band, consoleSilhouette);
  } else {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.22, 0.09),
      new THREE.MeshLambertMaterial({ color: '#c2185b' })
    );
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.205, 0.06, 0.095),
      new THREE.MeshLambertMaterial({ color: '#ffb300' })
    );
    trim.position.y = 0.04;
    const vi = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.09, 0.1),
      new THREE.MeshLambertMaterial({ color: '#00e5ff' })
    );
    vi.position.y = -0.03;
    g.add(box, trim, vi);
  }
  return g;
}

/**
 * 建立內建的好市多收銀員／店員 3D 人物模型（總高 0.48，與玩家角色等高，穿好市多紅背心與名牌）。
 * 直接掛在賣場模型內，確保在任何時刻收銀台與熟食部都有人站櫃檯！
 */
function makeCashierFigure(hairColor: string, shirtColor: string): THREE.Group {
  const g = new THREE.Group();
  const part = (w: number, h: number, d: number, color: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y + h / 2, z);
    m.castShadow = true;
    g.add(m);
    return m;
  };
  // 雙腿與鞋（0 .. 0.18）
  part(0.075, 0.04, 0.1, '#1e293b', -0.045, 0, 0.01);
  part(0.075, 0.04, 0.1, '#1e293b', 0.045, 0, 0.01);
  part(0.07, 0.14, 0.08, '#1d4ed8', -0.045, 0.04, 0);
  part(0.07, 0.14, 0.08, '#1d4ed8', 0.045, 0.04, 0);
  // 身體與好市多紅背心（0.18 .. 0.34）
  part(0.17, 0.16, 0.1, shirtColor, 0, 0.18, 0);
  part(0.18, 0.15, 0.11, '#e31837', 0, 0.185, 0); // 好市多紅背心
  part(0.045, 0.028, 0.01, '#ffffff', 0.045, 0.28, 0.056); // 白色員工名牌
  // 雙手（微往前伸操作收銀機）
  part(0.055, 0.13, 0.06, shirtColor, -0.115, 0.2, 0.02);
  part(0.055, 0.13, 0.06, shirtColor, 0.115, 0.2, 0.02);
  part(0.05, 0.045, 0.05, '#fcd34d', -0.115, 0.17, 0.04);
  part(0.05, 0.045, 0.05, '#fcd34d', 0.115, 0.17, 0.04);
  // 頭部、五官與髮型（0.34 .. 0.48）
  part(0.14, 0.13, 0.13, '#fde68a', 0, 0.34, 0);
  part(0.15, 0.045, 0.14, hairColor, 0, 0.44, -0.005);
  part(0.15, 0.09, 0.04, hairColor, 0, 0.36, -0.055);
  // 眼睛（朝 +z 正面）
  part(0.022, 0.022, 0.01, '#0f172a', -0.032, 0.39, 0.065);
  part(0.022, 0.022, 0.01, '#0f172a', 0.032, 0.39, 0.065);
  return g;
}

export interface CostcoView {
  root: THREE.Group;
  ps5Meshes: THREE.Object3D[];
  gta6Meshes: THREE.Object3D[];
  alarmLights: THREE.Mesh[];
  builtInStaff: THREE.Object3D[];
  /** open 0 關門、1 門扇滑開。顧客靠近時也會開。 */
  setDoor: (open: number) => void;
  /** 電梯廂地板的高度。0 在賣場，COSTCO_WALL_H 在屋頂停車場。 */
  setLift: (y: number) => void;
  update: (state: CostcoState, nowSec: number, playerDoor?: number) => void;
}

/** 建立郊區好市多（Costco Wholesale）兩倍規模（52×36）旗艦倉儲賣場與 40 座貨架、5 道有人站櫃檯的收銀台 3D 模型。 */
export function makeCostcoView(c: Costco): CostcoView {
  const root = new THREE.Group();
  const mats = new Map<string, THREE.MeshLambertMaterial>();
  const mat = (color: string) => {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color })));
    return m;
  };

  // 以賣場正門 (c.door) 為基準建立局部群組，+z 朝賣場內部（c.out）、+x 朝右手邊（c.right）
  const local = new THREE.Group();
  local.position.set(c.door.x, 0, c.door.z);
  local.rotation.y = Math.atan2(c.out.x, c.out.z);
  root.add(local);

  const addBox = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y + h / 2, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    local.add(m);
    return m;
  };

  /** 建立正反兩面都不會鏡像顛倒的雙面招牌（正面朝入口 -z、背面朝賣場深處 +z）。 */
  const addDoubleSidedSign = (
    tex: THREE.CanvasTexture | null,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
    frameColor = '#1e293b'
  ) => {
    addBox(w + 0.08, h + 0.08, 0.04, frameColor, x, y - h / 2, z, false);
    if (!tex) return;
    const m = new THREE.MeshBasicMaterial({ map: tex });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    front.position.set(x, y, z - 0.025);
    front.rotation.y = Math.PI;
    const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    back.position.set(x, y, z + 0.025);
    local.add(front, back);
  };

  const W = WAREHOUSE_HW * 2; // 52
  const D = WAREHOUSE_D; // 36
  const H = COSTCO_WALL_H; // 3.2
  const T = 0.4;
  const doorW = COSTCO_DOOR_W; // 6.8

  // 1. 戶外超大型停車場柏油地面與 10 格車格標線（z: -7.5 到 0）
  addBox(W + 2, 0.02, 7.6, '#393d44', 0, 0, -3.8, false);
  for (const u of [-23, -19, -15, -11, -7, -3, 3, 7, 11, 15, 19, 23]) {
    addBox(0.08, 0.025, 2.8, '#f1f5f9', u, 0.005, -4.0, false);
  }
  // 入口右側購物推車棚（符合人物高度 0.58）與成排紅色推車
  addBox(4.8, 0.62, 1.5, '#005daa', -18.5, 0, -1.3);
  for (const cx of [-20.2, -19.1, -18.0, -16.9]) {
    addBox(0.45, 0.24, 0.9, '#e31837', cx, 0.02, -1.3);
    addBox(0.42, 0.14, 0.85, '#cbd5e1', cx, 0.14, -1.3);
  }
  // 外牆左側：COSTCO TIRE CENTER（米其林輪胎中心鐵捲門）
  addBox(7.2, 1.8, 0.15, '#475569', -16.5, 0, -0.12);
  addBox(2.8, 1.4, 0.18, '#94a3b8', -18.2, 0, -0.14);
  addBox(2.8, 1.4, 0.18, '#94a3b8', -14.8, 0, -0.14);
  const tireTex = makeSignTexture('TIRE CENTER', '🛞 米其林輪胎中心', '#005daa', '#fde047', '#ffffff', 384, 110);
  addDoubleSidedSign(tireTex, 5.2, 0.85, -16.5, 2.35, -0.18, '#0f172a');

  // 2. 賣場室內拋光石英混凝土地板與中央迎賓主幹道標線（z: 0 到 36）
  addBox(W, 0.03, D, '#d6d3cb', 0, 0, D / 2, false);
  addBox(6.4, 0.035, D - 2.5, '#c7c2b8', 0, 0, D / 2, false); // 中央主大道
  addBox(W - 4, 0.034, 2.8, '#c7c2b8', 0, 0, 30.8, false); // 後段生鮮冷藏前橫向大道

  // 3. 賣場四面挑高外牆（米白浪板外牆＋經典紅藍 COSTCO 雙色橫帶）
  const sideW = (W - doorW) / 2;
  addBox(sideW, H, T, '#e5e2da', -(doorW / 2 + sideW / 2), 0, 0); // 前牆左
  addBox(sideW, H, T, '#e5e2da', doorW / 2 + sideW / 2, 0, 0); // 前牆右
  addBox(doorW + 0.5, 0.9, T + 0.08, '#e5e2da', 0, H - 0.9, 0); // 正門上方門楣
  addBox(W, H, T, '#dedad0', 0, 0, D); // 後牆
  addBox(T, H, D, '#dedad0', -W / 2, 0, D / 2); // 左牆
  addBox(T, H, D, '#dedad0', W / 2, 0, D / 2); // 右牆

  // 外牆與內牆頂部紅藍裝飾橫帶
  addBox(W + 0.15, 0.28, T + 0.1, '#e31837', 0, H - 0.35, -0.02, false);
  addBox(W + 0.15, 0.2, T + 0.1, '#005daa', 0, H - 0.6, -0.02, false);
  addBox(W - 0.4, 0.24, 0.12, '#e31837', 0, H - 0.38, D - 0.25, false);
  addBox(W - 0.4, 0.18, 0.12, '#005daa', 0, H - 0.6, D - 0.25, false);

  // 4. 挑高倉儲鋼骨橫樑與天井高壓燈，上面蓋實心屋頂，電梯口留一個洞
  const lift = COSTCO_LIFT;
  const holeU0 = lift.u - lift.halfU - 0.2;
  const holeU1 = lift.u + lift.halfU + 0.2;
  const holeS0 = lift.s - lift.halfS - 0.2;
  const holeS1 = lift.s + lift.halfS + 0.2;
  const roof = (x0: number, z0: number, x1: number, z1: number) => {
    if (x1 - x0 < 0.08 || z1 - z0 < 0.08) return;
    const mesh = addBox(x1 - x0, 0.16, z1 - z0, '#c5c2b8', (x0 + x1) / 2, H - 0.16, (z0 + z1) / 2, false);
    mesh.userData.walkSurface = true;
  };
  roof(-W / 2 + 0.1, 0.1, W / 2 - 0.1, holeS0);
  roof(-W / 2 + 0.1, holeS1, W / 2 - 0.1, D - 0.1);
  roof(-W / 2 + 0.1, holeS0, holeU0, holeS1);
  roof(holeU1, holeS0, W / 2 - 0.1, holeS1);
  for (const u of [-20, -14, -8, -2, 4, 10, 16, 22]) {
    addBox(0.07, 0.02, 7.4, '#f8fafc', u, H, 8, false);
    addBox(0.07, 0.02, 7.4, '#f8fafc', u, H, 18, false);
    addBox(0.07, 0.02, 7.4, '#f8fafc', u, H, 28, false);
  }
  addBox(W - 1.2, 0.02, 0.08, '#facc15', 0, H, 4.2, false);
  addBox(W - 1.2, 0.02, 0.08, '#facc15', 0, H, 14.2, false);
  addBox(W - 1.2, 0.02, 0.08, '#facc15', 0, H, 24.2, false);
  const railH = 0.4;
  addBox(0.16, railH, D, '#9a978f', -W / 2 + 0.12, H, D / 2);
  addBox(W, railH, 0.16, '#9a978f', 0, H, 0.1);
  addBox(W, railH, 0.16, '#9a978f', 0, H, D - 0.1);
  addBox(0.16, railH, 26.2, '#9a978f', W / 2 - 0.12, H, 13.1);
  addBox(0.16, railH, D - 34.4, '#9a978f', W / 2 - 0.12, H, (34.4 + D) / 2);
  const ramp = COSTCO_RAMP;
  const rampW = ramp.u1 - ramp.u0;
  const rampRun = ramp.s1 - ramp.s0;
  const rampLen = Math.hypot(rampRun, H);
  const rampGroup = new THREE.Group();
  rampGroup.position.set(ramp.u0, 0, ramp.s0);
  rampGroup.rotation.x = -Math.atan2(H, rampRun);
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(rampW, 0.12, rampLen), mat('#4b5563'));
  rampDeck.position.set(rampW / 2, 0.06, rampLen / 2);
  rampDeck.castShadow = true;
  rampDeck.receiveShadow = true;
  rampDeck.userData.walkSurface = true;
  rampGroup.add(rampDeck);
  for (const side of [0.08, rampW - 0.08]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, rampLen), mat('#9ca3af'));
    rail.position.set(side, 0.28, rampLen / 2);
    rampGroup.add(rail);
  }
  local.add(rampGroup);
  // 頂端平台到 COSTCO_RAMP_LAND 為止（與碰撞、地面高度同一段）
  const landLen = COSTCO_RAMP_LAND - ramp.s1;
  const landing = addBox(rampW, 0.12, landLen, '#4b5563', ramp.u0 + rampW / 2, H - 0.12, ramp.s1 + landLen / 2, false);
  landing.userData.walkSurface = true;
  // 平台外側與盡頭的欄杆（高度同屋頂女兒牆），開車、走路都不會衝出去
  addBox(0.14, railH, landLen, '#9ca3af', ramp.u1 - 0.08, H, ramp.s1 + landLen / 2, false);
  addBox(rampW, railH, 0.14, '#9ca3af', ramp.u0 + rampW / 2, H, COSTCO_RAMP_LAND - 0.08, false);

  // 左前方電梯：三面牆，門朝賣場。廂體跟著人上下。
  addBox(0.14, H, lift.halfS * 2, '#d6d3d1', lift.u - lift.halfU, 0, lift.s);
  addBox(0.14, H, lift.halfS * 2, '#d6d3d1', lift.u + lift.halfU, 0, lift.s);
  addBox(lift.halfU * 2, H, 0.14, '#d6d3d1', lift.u, 0, lift.s - lift.halfS);
  addBox(0.12, H, 0.12, '#005daa', lift.u - lift.halfU, 0, lift.s + lift.halfS);
  addBox(0.12, H, 0.12, '#005daa', lift.u + lift.halfU, 0, lift.s + lift.halfS);
  const cabin = new THREE.Group();
  cabin.position.set(lift.u, 0, lift.s);
  local.add(cabin);
  const cabW = lift.halfU * 2 - 0.36;
  const cabD = lift.halfS * 2 - 0.28;
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(cabW, 0.08, cabD), mat('#f5f5f4'));
  cabFloor.position.y = 0.04;
  cabin.add(cabFloor);
  const cabGlass = new THREE.MeshLambertMaterial({ color: '#dbeafe', transparent: true, opacity: 0.38, depthWrite: false });
  const cabH = 2.05;
  for (const x of [-cabW / 2, cabW / 2]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.04, cabH, cabD), cabGlass);
    pane.position.set(x, cabH / 2, 0);
    cabin.add(pane);
  }
  const cabBack = new THREE.Mesh(new THREE.BoxGeometry(cabW, cabH, 0.04), cabGlass);
  cabBack.position.set(0, cabH / 2, -cabD / 2);
  cabin.add(cabBack);
  const liftTex = makeSignTexture('電梯', '按 E 搭乘', '#005daa', '#ffffff', '#fde68a', 420, 140);
  addDoubleSidedSign(liftTex, 1.7, 0.52, lift.u, 2.35, lift.s + lift.halfS + 0.08, '#005daa');
  addDoubleSidedSign(liftTex, 1.9, 0.58, lift.u, H + 0.85, lift.s + lift.halfS + 0.15, '#005daa');
  addBox(lift.halfU * 2 - 0.1, 0.02, 1.15, '#facc15', lift.u, H, lift.s + lift.halfS + 0.75, false);
  const setLift = (y: number) => { cabin.position.y = y; };

  for (const zBeam of [5.5, 11.5, 17.5, 23.5, 29.5]) {
    addBox(W - 0.6, 0.1, 0.12, '#64748b', 0, H - 0.15, zBeam, false);
    for (const xLamp of [-19, -12, -5, 0, 5, 12, 19]) {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.24, 0.14, 8),
        new THREE.MeshBasicMaterial({ color: '#fef9c3' })
      );
      lamp.position.set(xLamp, H - 0.24, zBeam);
      local.add(lamp);
    }
  }

  // 正門招牌：紅底 COSTCO、藍條 WHOLESALE
  const signTex = makeCostcoLogo();
  addDoubleSidedSign(signTex, 11.2, 2.5, 0, H + 1.35, -0.18, '#e31837');

  // 5. 正門半透明玻璃滑門（平常關著，只有玩家按 E 才打開）與紅藍警報燈
  const alarmLights: THREE.Mesh[] = [];
  const leafW = COSTCO_DOOR_W / 2 + 0.02;
  const doorH = 2.45;
  const glassMat = new THREE.MeshLambertMaterial({ color: '#dbeafe', transparent: true, opacity: 0.28, depthWrite: false });
  const makeLeaf = (sign: number) => {
    const g = new THREE.Group();
    const pane = new THREE.Mesh(new THREE.BoxGeometry(leafW - 0.1, doorH - 0.14, 0.025), glassMat);
    pane.position.y = doorH / 2;
    const top = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.07, 0.05), mat('#e2e8f0'));
    top.position.y = doorH - 0.035;
    const bot = new THREE.Mesh(new THREE.BoxGeometry(leafW, 0.07, 0.05), mat('#e2e8f0'));
    bot.position.y = 0.035;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, doorH, 0.05), mat('#e2e8f0'));
    edge.position.set(-sign * (leafW / 2 - 0.03), doorH / 2, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.55, 0.04), mat('#334155'));
    handle.position.set(sign * (leafW / 2 - 0.14), doorH * 0.48, 0.04);
    g.add(pane, top, bot, edge, handle);
    g.position.set(sign * (leafW / 2 - 0.01), 0, 0.02);
    local.add(g);
    return g;
  };
  const doorLeft = makeLeaf(-1);
  const doorRight = makeLeaf(1);
  const setDoor = (open: number) => {
    const slide = Math.max(0, Math.min(1, open)) * (leafW - 0.15);
    doorLeft.position.x = -(leafW / 2 - 0.01) - slide;
    doorRight.position.x = leafW / 2 - 0.01 + slide;
  };
  for (const sx of [-(COSTCO_DOOR_W / 2 + 0.18), COSTCO_DOOR_W / 2 + 0.18]) {
    addBox(0.1, 0.52, 0.32, '#f1f5f9', sx, 0, 0.45);
    addBox(0.11, 0.18, 0.34, '#e31837', sx, 0.18, 0.45);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 8),
      new THREE.MeshBasicMaterial({ color: '#38bdf8' })
    );
    bulb.position.set(sx, 0.58, 0.45);
    local.add(bulb);
    alarmLights.push(bulb);
  }
  for (const bx of [-2.9, -1.4, 1.4, 2.9]) {
    addBox(0.08, 0.32, 0.08, '#eab308', bx, 0, -0.4);
  }

  // 6. 多元工業重型鋼架建構器（橘色立柱＋綠色橫樑＋滿載棧板商品，共 30 座分佈於 6 大縱列 × 5 排）
  const buildIndustrialRack = (
    cx: number,
    cz: number,
    rw: number,
    rd: number,
    rh: number,
    theme: CostcoRackTheme
  ) => {
    for (const dx of [-rw / 2, rw / 2]) {
      for (const dz of [-rd / 2, rd / 2]) {
        addBox(0.11, rh, 0.11, '#ea580c', cx + dx, 0, cz + dz);
      }
      addBox(0.1, rh, 0.1, '#ea580c', cx + dx, 0, cz);
    }
    const levels = rh > 2.0 ? [0.52, 1.04, 1.56, 2.04] : [0.48, 0.96, 1.44];
    for (const ly of levels) {
      addBox(rw, 0.06, rd, '#15803d', cx, ly, cz);
    }

    for (const i of [-1, 0, 1]) {
      const zOff = cz + i * (rd * 0.29);
      const colorsByTheme: Record<CostcoRackTheme, [string, string, string, string]> = {
        tp: ['#f8fafc', '#e2e8f0', '#2563eb', '#93c5fd'],
        bear: ['#92400e', '#d97706', '#ec4899', '#8b5cf6'],
        wine: ['#7f1d1d', '#451a03', '#14532d', '#b91c1c'],
        tire: ['#18181b', '#1d4ed8', '#ca8a04', '#27272a'],
        bakery: ['#fbbf24', '#fde68a', '#f97316', '#fef3c7'],
        appliance: ['#334155', '#6d28d9', '#0284c7', '#475569'],
        camping: ['#065f46', '#0284c7', '#d97706', '#10b981'],
        tv: ['#0f172a', '#0284c7', '#1e293b', '#3b82f6'],
        snack: ['#dc2626', '#eab308', '#16a34a', '#ea580c'],
        clothing: ['#1d4ed8', '#dc2626', '#15803d', '#f59e0b'],
        water: ['#38bdf8', '#0284c7', '#10b981', '#bae6fd'],
        pet: ['#b45309', '#15803d', '#7c3aed', '#f59e0b'],
        pharmacy: ['#f97316', '#eab308', '#22c55e', '#f8fafc'],
        office: ['#1e293b', '#ef4444', '#334155', '#64748b'],
        cooler: ['#ffffff', '#ef4444', '#f59e0b', '#38bdf8'],
        promo: ['#1e293b', '#38bdf8', '#a855f7', '#facc15'],
        food: ['#e31837', '#f8fafc', '#005daa', '#fef08a']
      };
      const [c0, c1, c2, c3] = colorsByTheme[theme];
      addBox(rw * 0.8, 0.4, rd * 0.25, c0, cx, 0.03, zOff);
      addBox(rw * 0.78, 0.38, rd * 0.25, c1, cx, levels[0]! + 0.06, zOff);
      addBox(rw * 0.76, 0.36, rd * 0.24, c2, cx, levels[1]! + 0.06, zOff);
      if (levels[2] !== undefined && rh > 2.0) {
        addBox(rw * 0.72, 0.34, rd * 0.24, c3, cx, levels[2]! + 0.06, zOff);
      }
    }
  };

  // 中島木紋服飾折疊花車桌建構器（桌面高度 0.22，剛好在人物 0.48 腰部，上面疊放折好的各色品牌衣服）
  const buildClothingTable = (cx: number, cz: number) => {
    addBox(2.6, 0.22, 3.6, '#d6c7b2', cx, 0, cz);
    addBox(2.7, 0.03, 3.7, '#78350f', cx, 0.2, cz);
    for (const [dx, dz, col] of [
      [-0.65, -1.1, '#1d4ed8'],
      [0.65, -1.1, '#dc2626'],
      [-0.65, 0, '#15803d'],
      [0.65, 0, '#f59e0b'],
      [-0.65, 1.1, '#7c3aed'],
      [0.65, 1.1, '#0f172a']
    ] as const) {
      addBox(0.9, 0.08, 0.85, col, cx + dx, 0.23, cz + dz);
      addBox(0.82, 0.06, 0.78, '#f8fafc', cx + dx, 0.31, cz + dz);
    }
  };

  const rowZs = [7.15, 11.8, 17.1, 22.4, 27.7];
  const leftWallThemes: CostcoRackTheme[] = ['tp', 'tp', 'bear', 'wine', 'tire'];
  const leftMidThemes: CostcoRackTheme[] = ['tv', 'tv', 'appliance', 'appliance', 'camping'];
  const leftInnerThemes: CostcoRackTheme[] = ['bakery', 'bakery', 'camping', 'appliance', 'snack'];
  const rightInnerThemes: CostcoRackTheme[] = ['clothing', 'clothing', 'clothing', 'snack', 'snack'];
  const rightMidThemes: CostcoRackTheme[] = ['pharmacy', 'pharmacy', 'pet', 'office', 'office'];
  const rightWallThemes: CostcoRackTheme[] = ['water', 'water', 'pet', 'tire', 'office'];

  rowZs.forEach((rz, i) => {
    // 左側三縱列（共 15 座）
    buildIndustrialRack(-22.5, rz, 3.2, 3.9, 2.2, leftWallThemes[i]!);
    buildIndustrialRack(-15.7, rz, 2.8, 3.6, 1.85, leftMidThemes[i]!);
    buildIndustrialRack(-9.1, rz, 2.6, 3.6, 1.65, leftInnerThemes[i]!);
    // 右側三縱列（共 15 座：含 3 座服飾折疊花車桌 + 12 座工業高架）
    if (rightInnerThemes[i] === 'clothing') {
      buildClothingTable(9.1, rz);
    } else {
      buildIndustrialRack(9.1, rz, 2.6, 3.6, 1.65, rightInnerThemes[i]!);
    }
    buildIndustrialRack(15.7, rz, 2.8, 3.6, 1.85, rightMidThemes[i]!);
    buildIndustrialRack(22.5, rz, 3.2, 3.9, 2.2, rightWallThemes[i]!);
  });

  // 7. 後牆一排玻璃門立式冷藏櫃（框、把手、層板、貨、燈條），範圍仍在碰撞框 u ±18.2、z 32.6–35 裡
  const caseW = 2.02;
  const casePitch = 2.16;
  const caseN = 16;
  const caseU0 = -((caseN - 1) * casePitch) / 2;
  const coolerGlass = new THREE.MeshLambertMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.42 });
  const productColors = ['#f8fafc', '#ef4444', '#f59e0b', '#38bdf8', '#fde68a', '#fb7185'];
  for (let i = 0; i < caseN; i++) {
    const u = caseU0 + i * casePitch;
    addBox(caseW, 0.08, 1.35, '#94a3b8', u, 0, 33.85); // 底座
    addBox(0.06, 1.7, 1.22, '#cbd5e1', u - caseW / 2 + 0.04, 0.08, 33.9); // 左框
    addBox(0.06, 1.7, 1.22, '#cbd5e1', u + caseW / 2 - 0.04, 0.08, 33.9); // 右框
    addBox(caseW, 0.1, 1.28, '#0284c7', u, 1.78, 33.88); // 頂蓋
    addBox(caseW - 0.14, 0.08, 1.05, '#0f172a', u, 1.62, 33.7); // 內頂
    const pane = new THREE.Mesh(new THREE.BoxGeometry(caseW - 0.2, 1.48, 0.03), coolerGlass);
    pane.position.set(u, 0.9, 33.18);
    local.add(pane);
    addBox(0.045, 0.55, 0.05, '#f8fafc', u + caseW * 0.36, 0.7, 33.12); // 把手
    for (const sy of [0.42, 0.88, 1.32]) {
      addBox(caseW - 0.28, 0.035, 0.72, '#e2e8f0', u, sy, 33.75);
    }
    const c0 = productColors[i % productColors.length]!;
    const c1 = productColors[(i + 2) % productColors.length]!;
    const c2 = productColors[(i + 4) % productColors.length]!;
    addBox(0.32, 0.26, 0.28, c0, u - 0.45, 0.45, 33.72);
    addBox(0.28, 0.22, 0.26, c1, u + 0.15, 0.45, 33.78);
    addBox(0.3, 0.2, 0.26, c2, u - 0.2, 0.91, 33.74);
    addBox(0.26, 0.18, 0.24, c0, u + 0.4, 0.91, 33.7);
    addBox(caseW - 0.3, 0.03, 0.06, '#fef9c3', u, 1.55, 33.28, false); // 燈條
  }
  const coolerTex = makeSignTexture(
    'FRESH MEAT · DAIRY · ROTISSERIE CHICKEN',
    '🥩 美國 Prime 牛排 · 🥛 科克蘭鮮奶 · 🍗 現烤美式烤雞',
    '#0c4a6e',
    '#38bdf8',
    '#fef08a',
    640,
    130
  );
  addDoubleSidedSign(coolerTex, 12.0, 1.1, 0, 2.45, 32.9, '#0f172a');

  // 8. 中央迎賓大道 8 座副促銷棧板（高度約 0.30，符合人物 0.48 比例，不遮擋視線）
  const buildMiniPromoPallet = (u: number, s: number, c1: string, c2: string) => {
    addBox(2.1, 0.06, 1.75, '#b45309', u, 0, s);
    addBox(1.9, 0.14, 1.55, c1, u, 0.06, s);
    addBox(1.65, 0.12, 1.35, c2, u, 0.2, s);
  };
  buildMiniPromoPallet(-2.7, 7.7, '#1e293b', '#38bdf8');
  buildMiniPromoPallet(2.7, 7.7, '#312e81', '#a855f7');
  buildMiniPromoPallet(-2.7, 17.1, '#451a03', '#d97706');
  buildMiniPromoPallet(2.7, 17.1, '#dc2626', '#facc15');
  buildMiniPromoPallet(-2.7, 22.1, '#065f46', '#34d399');
  buildMiniPromoPallet(2.7, 22.1, '#334155', '#94a3b8');
  buildMiniPromoPallet(-2.7, 27.1, '#1e40af', '#60a5fa');
  buildMiniPromoPallet(2.7, 27.1, '#831843', '#f472b6');

  // 9. 左前方：好市多熟食部（吧台高 0.22 為腰高；飲料機總高 0.48 與人物 0.48 完全等高！附店員 NPC 與紅傘野餐桌）
  const builtInStaff: THREE.Object3D[] = [];
  addBox(7.2, 0.22, 0.65, '#e31837', -10.5, 0, 2.3); // 熟食部紅櫃檯（高 0.22）
  addBox(7.3, 0.03, 0.72, '#f8fafc', -10.5, 0.22, 2.3); // 白色檯面
  // 兩台立式百事可樂汽水飲料機（放在櫃檯右側地面，高 0.48 ＝ 與人物 0.48 等高！）
  for (const dx of [-7.6, -8.5]) {
    addBox(0.55, 0.22, 0.48, '#334155', dx, 0, 2.3); // 飲料機下座（0 .. 0.22）
    addBox(0.52, 0.26, 0.44, '#0284c7', dx, 0.22, 2.3); // 飲料機上半部（0.22 .. 0.48，頂高剛好 0.48！）
    addBox(0.46, 0.08, 0.04, '#fde047', dx, 0.36, 2.53); // 飲料機燈箱標頭
    // 出水嘴與接水盤
    addBox(0.44, 0.02, 0.12, '#1e293b', dx, 0.23, 2.52);
  }
  // 熱狗保溫箱與點餐收銀機（在 0.22 檯面上，高 0.12，總高 0.34）
  addBox(0.6, 0.12, 0.36, '#cbd5e1', -11.5, 0.25, 2.3);
  addBox(0.32, 0.12, 0.26, '#1e293b', -9.8, 0.25, 2.3);
  // 熟食部內建店員 NPC（站在櫃檯後方 z = 1.85，總高 0.48，上半身 0.22..0.48 完整露出！）
  const foodClerk = makeCashierFigure('#1e293b', '#f8fafc');
  foodClerk.position.set(-10.5, 0, 1.82);
  local.add(foodClerk);
  builtInStaff.push(foodClerk);

  // 熟食部前方 3 張紅色野餐桌（桌面高 0.18、長椅高 0.10）
  for (const tx of [-13.2, -10.5, -7.8]) {
    addBox(0.9, 0.18, 0.55, '#dc2626', tx, 0, 3.55);
    addBox(0.9, 0.1, 0.2, '#b91c1c', tx, 0, 3.12);
    addBox(0.9, 0.1, 0.2, '#b91c1c', tx, 0, 3.98);
  }
  const foodTex = makeSignTexture(
    'COSTCO FOOD COURT',
    '🌭 50 元牛肉熱狗堡＋汽水無限續杯 (按 E 補滿血)',
    '#991b1b',
    '#fef08a',
    '#ffffff',
    512,
    130
  );
  addDoubleSidedSign(foodTex, 6.2, 0.85, -10.5, 1.65, 2.1, '#7f1d1d');

  // 10. 右前方出口旁：5 道完整收銀結帳櫃台（櫃檯高度 0.22 ＝ 人物腰部高度；5 位收銀員 NPC 清楚站在櫃檯旁！）
  const laneUs = [4.2, 7.2, 10.2, 13.2, 16.2];
  const hairPalette = ['#1c1917', '#78350f', '#451a03', '#312e81', '#7f1d1d'];
  laneUs.forEach((laneU, i) => {
    // 主輸送帶櫃檯（高 0.22，剛好到 0.48 人物的腰部！）
    addBox(0.72, 0.22, 1.65, '#dc2626', laneU - 0.2, 0, 2.55);
    addBox(0.58, 0.025, 1.5, '#18181b', laneU - 0.2, 0.22, 2.55); // 黑色電動輸送帶
    addBox(0.66, 0.02, 0.35, '#cbd5e1', laneU - 0.2, 0.225, 1.62); // 前方不鏽鋼打包台
    // 收銀機底座（高 0.22）與 POS 雙向觸控螢幕（高 0.10，總高 0.32，絕不擋住收銀員的臉！）
    addBox(0.38, 0.22, 0.55, '#b91c1c', laneU + 0.22, 0, 2.55);
    addBox(0.18, 0.1, 0.16, '#e2e8f0', laneU + 0.22, 0.22, 2.55); // POS 收銀螢幕
    addBox(0.15, 0.07, 0.03, '#38bdf8', laneU + 0.22, 0.24, 2.65); // 亮藍結帳顯示屏
    // 收銀車道編號燈柱（1 .. 5，高度 0.95）
    addBox(0.04, 0.75, 0.04, '#cbd5e1', laneU + 0.22, 0.22, 2.15);
    const numTex = makeSignTexture(`${i + 1}`, 'OPEN', '#fef08a', '#0f172a', '#15803d', 128, 128);
    addDoubleSidedSign(numTex, 0.32, 0.32, laneU + 0.22, 1.05, 2.15, '#eab308');

    // 直接在每道收銀櫃台右側站立 1 位內建 3D 收銀員 NPC（高 0.48，穿好市多紅背心，面向輸送帶與顧客！）
    const cashier = makeCashierFigure(hairPalette[i % hairPalette.length]!, '#e2e8f0');
    cashier.position.set(laneU + 0.55, 0, 2.55);
    cashier.rotation.y = -0.35; // 面向賣場內排隊顧客與輸送帶
    local.add(cashier);
    builtInStaff.push(cashier);
  });

  const chkTex = makeSignTexture(
    'CHECKOUT 1 - 5',
    '💳 1~5 號收銀結帳櫃台 · 收銀員為您服務 (按 E 結帳)',
    '#0f172a',
    '#38bdf8',
    '#f8fafc',
    560,
    130
  );
  addDoubleSidedSign(chkTex, 9.6, 0.95, 10.2, 1.85, 2.55, '#1e293b');

  // 11. 中央「ps5主機」與「GTA 6」限量搶購主棧板（u = ±2.7, s = 12.2，棧板高度符合人物比例）
  const ps5Meshes: THREE.Object3D[] = [];
  const gta6Meshes: THREE.Object3D[] = [];

  const buildPromoPallet = (u: number, s: number, kind: LootKind, targetArr: THREE.Object3D[]) => {
    addBox(2.2, 0.08, 2.2, '#b45309', u, 0, s); // 木棧板底座
    addBox(2.0, 0.16, 2.0, kind === 'ps5' ? '#1e3a8a' : '#831843', u, 0.08, s); // 展示墊高箱（頂高 0.24，剛好在人物膝蓋到腰部）
    const offsets: [number, number][] = [
      [-0.45, -0.4],
      [0.45, -0.4],
      [-0.45, 0.4],
      [0.45, 0.4]
    ];
    for (let i = 0; i < MAX_STOCK; i++) {
      const cluster = new THREE.Group();
      for (const [ox, oz] of offsets.slice(i * 2, i * 2 + 2)) {
        const item = makeLootBox(kind);
        item.scale.setScalar(1.25);
        item.position.set(u + ox, 0.24 + 0.13, s + oz);
        cluster.add(item);
      }
      local.add(cluster);
      targetArr.push(cluster);
    }
    const bannerTex =
      kind === 'ps5'
        ? makeSignTexture('ps5主機', '🔥 限量搶購 · 按 E 抱走', '#00439c', '#ffffff', '#93c5fd', 420, 140)
        : makeSignTexture('GTA VI 首發版', '🌴 罪惡城市 · 按 E 搶購', '#4a044e', '#f472b6', '#fde047', 420, 140);
    addDoubleSidedSign(bannerTex, 2.4, 0.78, u, 1.45, s, kind === 'ps5' ? '#1e3a8a' : '#831843');
  };

  buildPromoPallet(-2.7, 12.2, 'ps5', ps5Meshes);
  buildPromoPallet(2.7, 12.2, 'gta6', gta6Meshes);

  return {
    root,
    ps5Meshes,
    gta6Meshes,
    alarmLights,
    builtInStaff,
    setDoor,
    setLift,
    update(state: CostcoState, nowSec: number, playerDoor = 0) {
      ps5Meshes.forEach((m, idx) => {
        m.visible = idx < state.ps5Stock;
      });
      gta6Meshes.forEach((m, idx) => {
        m.visible = idx < state.gta6Stock;
      });
      const alarming = state.alarmTimer > 0;
      alarmLights.forEach((bulb, idx) => {
        const matBasic = bulb.material as THREE.MeshBasicMaterial;
        if (!alarming) {
          matBasic.color.set('#38bdf8');
        } else {
          const flash = Math.floor(nowSec * 10 + idx) % 2 === 0;
          matBasic.color.set(flash ? '#ef4444' : '#2563eb');
        }
      });
      setDoor(playerDoor);
    }
  };
}

/** deploy/assets 裡要在電視輪播的影片。GTA6.jpeg 與快逃.jpg 不在這裡。切到該台才載入、才播放，切走就暫停。 */
const TV_FILES = [
  '1713517862474.gif.mp4',
  'e7a2233df427006202f5ad344cba76ff.gif',
  'faker-shush.mp4',
  'lizard-meme.gif',
  'video123_out.webm',
  '佛心公司-亞洲統神.mp4',
  '桶神-打工.gif'
] as const;
const PS5_STILL = 'GTA6.jpeg';
const PC_STILL = '快逃.jpg';
/** 電視頻道數（不含關掉）。 */
export const HOME_TV_COUNT = TV_FILES.length;

function mediaLabel(file: string, index: number): string {
  const name = file.replace(/\.(mp4|webm|gif|jpe?g|png)$/i, '').replace(/\.gif$/i, '');
  if (/^[0-9a-f-]{12,}$/i.test(name)) return `影片 ${index + 1}`;
  return name;
}

export function homeTvLabel(channel: number): string {
  const file = TV_FILES[channel];
  return file ? mediaLabel(file, channel) : '電視';
}

type GifClip = { kind: 'gif'; frames: ImageBitmap[]; delays: number[]; elapsed: number; last: number | null; loading: boolean };
type VideoClip = { kind: 'video'; video: HTMLVideoElement };
type TvClip = GifClip | VideoClip;

function tvUrl(file: string): string {
  return `/tv-media/${encodeURIComponent(file)}`;
}

function drawCover(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, w: number, h: number) {
  if (!sw || !sh) return;
  const scale = Math.max(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

function drawContain(ctx: CanvasRenderingContext2D, src: CanvasImageSource, sw: number, sh: number, w: number, h: number) {
  ctx.fillStyle = '#07080c';
  ctx.fillRect(0, 0, w, h);
  if (!sw || !sh) return;
  const scale = Math.min(w / sw, h / sh);
  const dw = sw * scale;
  const dh = sh * scale;
  ctx.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

type StillPic = { img: HTMLImageElement; ready: boolean; failed: boolean };

function stillPic(file: string): StillPic {
  const img = new Image();
  const pic: StillPic = { img, ready: false, failed: false };
  img.onload = () => { pic.ready = true; };
  img.onerror = () => { pic.failed = true; };
  img.src = tvUrl(file);
  return pic;
}

type GifFrame = { duration: number | null; close: () => void } & CanvasImageSource;
type GifDecoder = {
  tracks: { ready: Promise<void>; selectedTrack: { frameCount: number } | null };
  decode: (opts: { frameIndex: number }) => Promise<{ image: GifFrame }>;
  close: () => void;
};

async function loadGif(url: string): Promise<{ frames: ImageBitmap[]; delays: number[] }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(String(res.status));
  const Ctor = (globalThis as { ImageDecoder?: new (opts: { data: BufferSource; type: string }) => GifDecoder }).ImageDecoder;
  if (!Ctor) throw new Error('no ImageDecoder');
  const decoder = new Ctor({ data: await res.arrayBuffer(), type: 'image/gif' });
  await decoder.tracks.ready;
  const count = decoder.tracks.selectedTrack?.frameCount ?? 0;
  const frames: ImageBitmap[] = [];
  const delays: number[] = [];
  for (let i = 0; i < count; i++) {
    const { image } = await decoder.decode({ frameIndex: i });
    delays.push(Math.max(20, (image.duration ?? 100000) / 1000));
    frames.push(await createImageBitmap(image));
    image.close();
  }
  decoder.close();
  if (!frames.length) throw new Error('empty gif');
  return { frames, delays };
}

export interface HomeView {
  root: THREE.Group;
  ps5Console: THREE.Object3D;
  gta6Case: THREE.Object3D;
  /** open 0 關門、1 木門往屋內打開。 */
  setDoor: (open: number) => void;
  /** 電視沒開是黑的。ps5 為 true 時蓋過頻道，顯示 GTA6.jpeg。頻道切走會暫停影片。 */
  setTv: (channel: number, now: number, ps5?: boolean) => void;
  /** 書桌螢幕：打開才顯示快逃.jpg。 */
  setComputer: (on: boolean) => void;
  /** 人在屋裡（畫原本的牆）或屋外（畫 Kenney 住宅外觀）；外觀模型還沒載好照舊畫原本的牆。 */
  setInside: (inside: boolean) => void;
  update: (bag: LootBag, owned: OwnedLoot) => void;
}

function screenCanvas(w: number, h: number): { tex: THREE.CanvasTexture; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { tex, ctx };
}

/**
 * 兩層住家：一樓客廳，西邊樓梯上二樓臥室。北面木門面向外圍道路。
 * 電視沒開是黑的，打開輪播 deploy/assets 的影片。二樓床可以躺，書桌電腦打開顯示快逃.jpg。
 */
// 住家外觀用哪一款 Kenney 住宅（兩層、長寬比接近小屋的 5.6 × 4.6；模型正面 −z 是門，同小屋的北面正門）
const HOME_SHELL = 'building-type-e'; // 門在正面正中間（量過：type-o 的門偏一側，使用者回報走到門口沒有進門提示、走到花台才有）
const HOME_SHELL_PAD = 0.32; // 模型比方塊外牆每邊大多少（外牆厚 0.18 置中，要整個包住）
const HOME_EAVE = 0.72; // 模型牆頂大約在全高的幾成（其餘是斜屋頂），照它把牆頂對到小屋的 HOME_H
let homeShell: Promise<THREE.Group | null> | null = null;
/** 載一次就好（每次 makeHomeView 複製一份）；照小屋大小縮放、置中、底在 0。失敗回 null，照舊是方塊小屋。 */
function loadHomeShell(): Promise<THREE.Group | null> {
  homeShell ??= new GLTFLoader()
    .loadAsync(`${import.meta.env.BASE_URL}models/city-kit-suburban/${HOME_SHELL}.glb`)
    .then((gltf) => {
      const g = new THREE.Group();
      g.add(gltf.scene);
      gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      const c = box.getCenter(new THREE.Vector3());
      gltf.scene.position.set(-c.x, -box.min.y, -c.z);
      g.scale.set((HOME_W + HOME_SHELL_PAD * 2) / size.x, (HOME_H + 0.08) / (size.y * HOME_EAVE), (HOME_D + HOME_SHELL_PAD * 2) / size.z);
      g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      return g;
    })
    .catch((err) => (console.error('住家外觀模型載入失敗，照舊用方塊小屋', err), null));
  return homeShell.then((g) => (g ? g.clone() : null));
}

export function makeHomeView(home: Home): HomeView {
  const root = new THREE.Group();
  root.position.set(home.center.x, 0, home.center.z);

  const mats = new Map<string, THREE.MeshLambertMaterial>();
  const mat = (color: string) => {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color })));
    return m;
  };
  const addBox = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, y + h / 2, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  const W = HOME_W;
  const D = HOME_D;
  const H = HOME_H;
  const story = HOME_STORY;
  const T = 0.18;
  const doorW = HOME_DOOR_W;
  const doorH = 1.05;
  const sideW = (W - doorW) / 2;
  const stair = home.stair;
  const sofaX = home.sofaSpot.x - home.center.x;
  const sofaZ = home.sofaSpot.z - home.center.z;
  const bedX = home.bedSpot.x - home.center.x;
  const bedZ = home.bedSpot.z - home.center.z;
  const deskX = home.deskSpot.x - home.center.x;
  const deskZ = home.deskSpot.z - home.center.z;

  // 1. 門前一小段草坪與兩塊步道石。北緣停在 local z = -2.15，退在車道外側。
  const lawnNorth = -2.15;
  const lawnSouth = D / 2 + 0.28;
  addBox(W + 0.9, 0.015, lawnSouth - lawnNorth, '#4d7c43', 0, 0, (lawnNorth + lawnSouth) / 2, false);
  for (const sz of [-2.02, -1.84]) {
    addBox(0.95, 0.025, 0.28, '#d6d3cb', 0, 0.005, sz, false);
  }

  // 2. 屋內溫馨木質地板與客廳地毯
  addBox(W, 0.04, D, '#b07d4f', 0, 0, 0, false);
  addBox(2.3, 0.05, 1.6, '#14532d', 0, 0, 0.1, false); // 森林綠客廳地毯

  // 3. 兩層外牆。北牆只在一樓留門，門以上是牆。
  // 外殼（牆、屋頂、窗、門）記在 boxShell：外觀換成 Kenney 住宅後，人在屋外只畫 Kenney 模型、在屋裡只畫這些（setInside）
  const boxShell: THREE.Object3D[] = [
    addBox(sideW, H, T, '#f4ede2', -(doorW / 2 + sideW / 2), 0, -D / 2),
    addBox(sideW, H, T, '#f4ede2', doorW / 2 + sideW / 2, 0, -D / 2),
    addBox(doorW, H - doorH, T, '#f4ede2', 0, doorH, -D / 2),
    addBox(doorW + 0.12, 0.08, T + 0.02, '#78716c', 0, doorH - 0.02, -D / 2),
    addBox(W, H, T, '#f4ede2', 0, 0, D / 2),
    addBox(T, H, D, '#efe6d5', -W / 2, 0, 0),
    addBox(T, H, D, '#efe6d5', W / 2, 0, 0),
    addBox(W + 0.36, 0.1, D + 0.42, '#78716c', 0, H, 0),
    addBox(W * 0.42, 0.16, D + 0.12, '#57534e', 0, H + 0.1, 0)
  ];
  // 外觀換成 Kenney City Kit Suburban 的兩層住宅（2026-11-19 使用者：住家太陽春）：Kenney 的門廊往內凹，方塊外牆會從凹處凸出來
  // （使用者截圖），所以不是疊在一起，而是照人在屋裡屋外換著畫；屋內照舊是原本的牆、樓梯、家具，進出門照舊按 E 傳送
  let kenney: THREE.Object3D | null = null;
  let inside = false;
  const applyInside = () => {
    if (!kenney) return;
    kenney.visible = !inside;
    for (const o of boxShell) o.visible = inside;
  };
  void loadHomeShell().then((shell) => {
    if (!shell) return;
    root.add(shell);
    kenney = shell;
    applyInside();
  });
  // 二樓地板同時是一樓天花板，樓梯開口留空。
  const ix0 = -W / 2 + T;
  const ix1 = W / 2 - T;
  const iz0 = -D / 2 + T;
  const iz1 = D / 2 - T;
  const slab = (x0: number, x1: number, z0: number, z1: number, y: number) => {
    if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
    addBox(x1 - x0, 0.05, z1 - z0, '#e7d7c3', (x0 + x1) / 2, y, (z0 + z1) / 2, false);
  };
  slab(ix0, ix1, iz0, stair.z0, story - 0.05);
  slab(ix0, ix1, stair.z1, iz1, story - 0.05);
  slab(stair.x1, ix1, stair.z0, stair.z1, story - 0.05);
  addBox(W - T * 2, 0.045, D - T * 2, '#f7f1e6', 0, H - 0.08, 0, false);
  const hangLight = (x: number, y: number, z: number) => {
    addBox(0.5, 0.03, 0.34, '#fef9c3', x, y, z, false);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff7d6' }));
    bulb.position.set(x, y - 0.04, z);
    root.add(bulb);
  };
  hangLight(0.4, story - 0.12, 0.1);
  hangLight(0.5, H - 0.16, -0.2);

  const floorLamp = (x: number, z: number, y0: number) => {
    addBox(0.16, 0.03, 0.16, '#292524', x, y0, z);
    addBox(0.04, 0.72, 0.04, '#44403c', x, y0 + 0.03, z);
    addBox(0.18, 0.05, 0.18, '#fde68a', x, y0 + 0.74, z, false);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: '#fef3c7' }));
    glow.position.set(x, y0 + 0.72, z);
    root.add(glow);
  };
  floorLamp(W / 2 - 0.38, D / 2 - 0.38, 0.04);
  floorLamp(bedX - 0.85, bedZ, story + 0.05);

  const potX = W / 2 - 0.38;
  const potZ = -D / 2 + 0.5;
  addBox(0.22, 0.16, 0.22, '#7c4a2d', potX, 0.04, potZ);
  addBox(0.3, 0.2, 0.3, '#166534', potX, 0.18, potZ);
  addBox(0.2, 0.16, 0.2, '#22c55e', potX, 0.32, potZ);
  const win = '#bae6fd';
  boxShell.push(
    addBox(0.46, 0.36, 0.04, win, -(doorW / 2 + sideW / 2), 0.48, -D / 2 - 0.02, false),
    addBox(0.46, 0.36, 0.04, win, doorW / 2 + sideW / 2, 0.48, -D / 2 - 0.02, false),
    addBox(0.46, 0.32, 0.04, win, -(doorW / 2 + sideW / 2), story + 0.42, -D / 2 - 0.02, false),
    addBox(0.46, 0.32, 0.04, win, doorW / 2 + sideW / 2, story + 0.42, -D / 2 - 0.02, false),
    addBox(0.04, 0.36, 0.55, win, W / 2 + 0.01, 0.5, 0.2, false),
    addBox(0.04, 0.32, 0.55, win, W / 2 + 0.01, story + 0.42, -0.4, false)
  );

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW / 2, 0, -D / 2);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.08, doorH - 0.08, 0.07), mat('#8b5a2b'));
  leaf.position.set((doorW - 0.08) / 2, (doorH - 0.08) / 2, 0);
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.05), mat('#e7e5e4'));
  knob.position.set(doorW - 0.18, doorH * 0.48, 0.05);
  doorPivot.add(leaf, knob);
  root.add(doorPivot);
  boxShell.push(doorPivot);
  const setDoor = (open: number) => {
    doorPivot.rotation.y = -Math.max(0, Math.min(1, open)) * 1.35;
  };

  // 西牆樓梯，北低南高，接到二樓。
  const steps = 8;
  const stepW = stair.x1 - stair.x0;
  const stepD = (stair.z1 - stair.z0) / steps;
  for (let i = 0; i < steps; i++) {
    const z = stair.z0 + stepD * (i + 0.5);
    addBox(stepW, story / steps, stepD * 0.98, i % 2 ? '#d6d3d1' : '#e7e5e4', (stair.x0 + stair.x1) / 2, (story / steps) * i, z);
  }
  addBox(0.06, 0.42, stair.z1 - stair.z0 - 0.5, '#a8a29e', stair.x1, story, (stair.z0 + stair.z1 - 0.5) / 2);

  // 一樓客廳沙發，面向南牆電視。坐墊本身不擋路。
  addBox(1.7, 0.11, 0.46, '#b91c1c', sofaX, 0.04, sofaZ);
  addBox(1.7, 0.34, 0.14, '#991b1b', sofaX, 0.04, sofaZ - 0.28);
  addBox(0.14, 0.24, 0.5, '#991b1b', sofaX - 0.84, 0.04, sofaZ);
  addBox(0.14, 0.24, 0.5, '#991b1b', sofaX + 0.84, 0.04, sofaZ);
  addBox(0.95, 0.12, 0.36, '#5c3a21', sofaX, 0.04, 0.48);
  addBox(0.12, 0.03, 0.08, '#f8fafc', sofaX - 0.18, 0.16, 0.48);
  addBox(0.12, 0.03, 0.08, '#f8fafc', sofaX + 0.18, 0.16, 0.48);

  const tvX = 0.75;
  addBox(1.7, 0.22, 0.36, '#1e293b', tvX, 0.04, D / 2 - 0.32);
  addBox(1.55, 0.82, 0.06, '#0f172a', tvX, 0.32, D / 2 - 0.14);
  const tvPaint = screenCanvas(480, 270);
  const tvMat = new THREE.MeshBasicMaterial({ color: '#07080c', map: tvPaint?.tex ?? null });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.7), tvMat);
  tvScreen.position.set(tvX, 0.74, D / 2 - 0.18);
  tvScreen.rotation.y = Math.PI;
  root.add(tvScreen);
  const clips: Array<TvClip | null> = TV_FILES.map(() => null);
  let ps5Pic: StillPic | null = null;
  const paintWait = (ctx: CanvasRenderingContext2D, w: number, h: number, text: string) => {
    ctx.fillStyle = '#07080c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 22px "Microsoft JhengHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2);
  };
  const paintStill = (ctx: CanvasRenderingContext2D, w: number, h: number, pic: StillPic) => {
    if (pic.failed) return paintWait(ctx, w, h, '無法播放');
    if (!pic.ready) return paintWait(ctx, w, h, '載入中');
    drawContain(ctx, pic.img, pic.img.naturalWidth, pic.img.naturalHeight, w, h);
  };
  const ensureClip = (index: number) => {
    if (clips[index]) return;
    const file = TV_FILES[index];
    if (!file) return;
    const url = tvUrl(file);
    if (file.endsWith('.gif')) {
      const clip: GifClip = { kind: 'gif', frames: [], delays: [], elapsed: 0, last: null, loading: true };
      clips[index] = clip;
      loadGif(url).then((loaded) => {
        clip.frames = loaded.frames;
        clip.delays = loaded.delays;
        clip.loading = false;
      }).catch(() => {
        clip.loading = false;
      });
      return;
    }
    const video = document.createElement('video');
    video.src = url;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.addEventListener('error', () => {
      video.dataset.failed = '1';
    });
    clips[index] = { kind: 'video', video };
  };
  const holdClips = (active: number) => {
    clips.forEach((clip, i) => {
      if (!clip) return;
      if (clip.kind === 'video') {
        if (i === active) {
          if (clip.video.paused) void clip.video.play().catch(() => {});
        } else if (!clip.video.paused) clip.video.pause();
        return;
      }
      if (i !== active) clip.last = null;
    });
  };
  const paintClip = (ctx: CanvasRenderingContext2D, w: number, h: number, index: number, nowMs: number) => {
    const clip = clips[index];
    if (!clip) return paintWait(ctx, w, h, '載入中');
    if (clip.kind === 'video') {
      if (clip.video.dataset.failed) return paintWait(ctx, w, h, '無法播放');
      if (clip.video.readyState >= 2) drawCover(ctx, clip.video, clip.video.videoWidth, clip.video.videoHeight, w, h);
      else paintWait(ctx, w, h, '載入中');
      return;
    }
    if (clip.loading) return paintWait(ctx, w, h, '載入中');
    if (!clip.frames.length) return paintWait(ctx, w, h, '無法播放');
    if (clip.last !== null) clip.elapsed += Math.min(100, nowMs - clip.last);
    clip.last = nowMs;
    const total = clip.delays.reduce((sum, d) => sum + d, 0) || 1;
    let t = clip.elapsed % total;
    let frame = 0;
    for (let i = 0; i < clip.delays.length; i++) {
      if (t < clip.delays[i]!) break;
      t -= clip.delays[i]!;
      frame = i + 1;
    }
    const bitmap = clip.frames[Math.min(frame, clip.frames.length - 1)]!;
    drawCover(ctx, bitmap, bitmap.width, bitmap.height, w, h);
  };
  const paintTv = (channel: number, now: number, ps5 = false) => {
    const ctx = tvPaint?.ctx;
    if (!ctx || !tvPaint) return;
    const w = 480;
    const h = 270;
    const clipIndex = ps5 ? -1 : channel;
    if (clipIndex >= 0 && clipIndex < TV_FILES.length) ensureClip(clipIndex);
    holdClips(clipIndex);
    ctx.clearRect(0, 0, w, h);
    if (ps5) {
      ps5Pic ??= stillPic(PS5_STILL);
      paintStill(ctx, w, h, ps5Pic);
    } else if (channel < 0 || channel >= TV_FILES.length) {
      ctx.fillStyle = '#07080c';
      ctx.fillRect(0, 0, w, h);
    } else paintClip(ctx, w, h, channel, now * 1000);
    tvPaint.tex.needsUpdate = true;
    tvMat.color.set('#ffffff');
  };
  paintTv(-1, 0);

  const ps5Console = new THREE.Group();
  const finL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.18), mat('#f8fafc'));
  finL.position.x = -0.045;
  const finR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.18), mat('#f8fafc'));
  finR.position.x = 0.045;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.24, 0.16), mat('#0f172a'));
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.23, 0.17), new THREE.MeshBasicMaterial({ color: '#22c55e' }));
  ps5Console.add(finL, finR, core, led);
  ps5Console.position.set(tvX - 0.55, 0.39, D / 2 - 0.32);
  root.add(ps5Console);

  const gta6Case = makeLootBox('gta6');
  gta6Case.scale.setScalar(0.85);
  gta6Case.position.set(tvX + 0.55, 0.36, D / 2 - 0.32);
  root.add(gta6Case);

  // 二樓臥室：床、衣櫃、書桌與檯燈。床墊留空給人躺。
  const bedY = story + 0.05;
  addBox(1.55, 0.16, 0.78, '#e7e5e4', bedX, bedY, bedZ);
  addBox(1.62, 0.2, 0.12, '#44403c', bedX, bedY, bedZ - 0.4);
  addBox(1.62, 0.2, 0.12, '#44403c', bedX, bedY, bedZ + 0.4);
  addBox(0.28, 0.08, 0.42, '#f8fafc', bedX + 0.5, bedY + 0.16, bedZ);
  addBox(1.15, 0.04, 0.62, '#1d4ed8', bedX - 0.1, bedY + 0.16, bedZ, false);
  addBox(0.7, 0.85, 0.4, '#57534e', 0.28, story, -D / 2 + 0.48);

  addBox(1.05, 0.08, 0.52, '#92400e', deskX, story + 0.05, deskZ);
  addBox(0.08, 0.42, 0.08, '#78350f', deskX - 0.42, story, deskZ - 0.18);
  addBox(0.08, 0.42, 0.08, '#78350f', deskX + 0.42, story, deskZ - 0.18);
  addBox(0.08, 0.42, 0.08, '#78350f', deskX - 0.42, story, deskZ + 0.18);
  addBox(0.08, 0.42, 0.08, '#78350f', deskX + 0.42, story, deskZ + 0.18);
  addBox(0.32, 0.28, 0.32, '#44403c', deskX - 0.7, story, deskZ + 0.15);
  addBox(0.34, 0.06, 0.34, '#292524', deskX - 0.7, story + 0.28, deskZ + 0.15);
  addBox(0.08, 0.16, 0.08, '#1c1917', deskX + 0.32, story + 0.13, deskZ - 0.12);
  addBox(0.16, 0.08, 0.16, '#fde68a', deskX + 0.32, story + 0.28, deskZ - 0.12, false);
  const chairZ = deskZ + 0.51;
  addBox(0.34, 0.06, 0.32, '#44403c', deskX, story + 0.2, chairZ);
  addBox(0.34, 0.36, 0.06, '#292524', deskX, story + 0.26, chairZ + 0.14);
  addBox(0.05, 0.2, 0.05, '#1c1917', deskX - 0.12, story, chairZ - 0.1);
  addBox(0.05, 0.2, 0.05, '#1c1917', deskX + 0.12, story, chairZ - 0.1);
  addBox(0.05, 0.2, 0.05, '#1c1917', deskX - 0.12, story, chairZ + 0.1);
  addBox(0.05, 0.2, 0.05, '#1c1917', deskX + 0.12, story, chairZ + 0.1);

  const pc = screenCanvas(640, 400);
  const pcMat = new THREE.MeshBasicMaterial({ color: '#0b0d12', map: pc?.tex ?? null });
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), pcMat);
  monitor.position.set(deskX, story + 0.48, deskZ - 0.12);
  root.add(monitor);
  addBox(0.46, 0.28, 0.04, '#111827', deskX, story + 0.34, deskZ - 0.16);
  let pcPic: StillPic | null = null;
  const paintPc = (on: boolean) => {
    const ctx = pc?.ctx;
    if (!ctx || !pc) return;
    if (!on) {
      ctx.fillStyle = '#0b0d12';
      ctx.fillRect(0, 0, 640, 400);
    } else {
      pcPic ??= stillPic(PC_STILL);
      paintStill(ctx, 640, 400, pcPic);
    }
    pc.tex.needsUpdate = true;
    pcMat.color.set('#ffffff');
  };
  paintPc(false);

  return {
    root,
    ps5Console,
    gta6Case,
    setDoor,
    setTv: paintTv,
    setComputer: paintPc,
    setInside(v: boolean) {
      if (v === inside) return;
      inside = v;
      applyInside();
    },
    update(bag: LootBag, owned: OwnedLoot) {
      const hasPs5 = bag.ps5 || owned.ps5;
      const hasGta = bag.gta6 || owned.gta6;
      (led.material as THREE.MeshBasicMaterial).color.set(hasPs5 ? '#4ade80' : '#334155');
      gta6Case.visible = hasGta;
    }
  };
}
