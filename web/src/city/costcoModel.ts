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
  HOME_MEZZ, HOME_TV,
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
  /** 遊戲室 RGB 燈光動畫。秒。 */
  updateTime: (now: number) => void;
  update: (bag: LootBag, owned: OwnedLoot) => void;
}

/** 遊戲室 RGB 每八秒循環一圈。獨立成純函式，模型與測試共用。 */
export function homeRgbColor(now: number): THREE.Color {
  return new THREE.Color().setHSL((((now % 8) + 8) % 8) / 8, 0.9, 0.55);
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
// —— 住家家具（2026-11-19 開放式 Loft）：模型在 public/models/home/（另外共用 office/ 的幾件），作者寫在各自的 License.txt ——
type HomeFit = { len?: number; height?: number; alongZ?: boolean }; // len：水平最長邊；height：高（兩個都給就各縮各的）；alongZ：長邊轉到 z
// 尺寸照真人比例（2026-11-19 使用者：比例整個跑掉）：角色高 0.47 ≈ 176 公分，1 單位 ≈ 3.75 公尺
const HOME_FILES: Record<string, { url: string; fit: HomeFit; yaw?: number }> = {
  lcouch: { url: 'home/lcouch.glb', fit: { len: 0.9 } }, // 約 3.4 公尺的 L 型沙發
  coffee: { url: 'home/coffee-table.glb', fit: { len: 0.36, height: 0.11 } },
  tvBench: { url: 'home/coffee-table.glb', fit: { len: 0.6, height: 0.12 } }, // 電視下的低矮長櫃
  counter: { url: 'home/counter.glb', fit: { height: 0.24 } }, // 約 90 公分高
  stove: { url: 'home/stove.glb', fit: { height: 0.24 } },
  fridge: { url: 'office/fridge.glb', fit: { height: 0.5 } },
  dining: { url: 'office/table.glb', fit: { len: 0.72, height: 0.2 } },
  stool: { url: 'office/stool.glb', fit: { height: 0.2 } },
  lowStool: { url: 'office/stool.glb', fit: { height: 0.13 } },
  beanbag: { url: 'home/beanbag.glb', fit: { height: 0.17 } },
  rug: { url: 'office/rug.glb', fit: { len: 1.05 } },
  plant: { url: 'office/plant.glb', fit: { height: 0.36 } },
  lamp: { url: 'office/lamp.glb', fit: { height: 0.43 } },
  armchair: { url: 'office/armchair.glb', fit: { len: 0.24 } },
  bed: { url: 'home/bed.glb', fit: { len: 0.58, alongZ: true } }, // 約 2.2 公尺長的雙人床
  nightstand: { url: 'home/nightstand.glb', fit: { height: 0.15 } },
  wardrobe: { url: 'home/wardrobe.glb', fit: { height: 0.53 } },
  gamingDesk: { url: 'home/gaming-desk.glb', fit: { len: 0.5 } },
  gamingPc: { url: 'home/gaming-pc.glb', fit: { height: 0.14 } },
  gameConsole: { url: 'home/game-console.glb', fit: { len: 0.11 } },
  gamingChair: { url: 'office/chair.glb', fit: { height: 0.33 }, yaw: Math.PI },
  toilet: { url: 'home/toilet.glb', fit: { len: 0.25 } },
  bathtub: { url: 'home/bathtub.glb', fit: { len: 0.65 } },
  sink: { url: 'home/sink.glb', fit: { len: 0.25, height: 0.23 } },
  shower: { url: 'home/shower.glb', fit: { len: 0.32, height: 0.58 } },
  mirror: { url: 'home/mirror.glb', fit: { len: 0.24 } },
  singleBed: { url: 'home/bed-single.glb', fit: { len: 0.58, alongZ: true } },
  diningChair: { url: 'home/dining-chair.glb', fit: { height: 0.25 } },
  bookshelf: { url: 'home/bookshelf.glb', fit: { height: 0.53 } },
  arcade: { url: 'home/arcade.glb', fit: { height: 0.48 }, yaw: -Math.PI / 2 }, // 約 1.8 公尺高的街機台（原本用鐵管、圓環拼的賽車模擬器，2026-11-19 使用者：素材不真實）
  shelves: { url: 'home/shelves.glb', fit: { height: 0.5 } } // 遊戲室靠牆層架（原本是浮空的方塊層板）
};
let homeFurniture: Promise<Map<string, THREE.Object3D> | null> | null = null;
/** 每件載一次、轉正（yaw）、照 fit 縮放、置中、底在 0；之後每個住家 clone。失敗回 null（沒有家具，只有房子）。 */
function loadHomeFurniture(): Promise<Map<string, THREE.Object3D> | null> {
  homeFurniture ??= (async () => {
    const loader = new GLTFLoader();
    const out = new Map<string, THREE.Object3D>();
    await Promise.all(
      Object.entries(HOME_FILES).map(async ([key, f]) => {
        try {
          const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${f.url}`);
          const inner = gltf.scene;
          inner.rotation.y = f.yaw ?? 0;
          inner.updateMatrixWorld(true);
          let box = new THREE.Box3().setFromObject(inner);
          let size = box.getSize(new THREE.Vector3());
          if (f.fit.alongZ && size.x > size.z) {
            inner.rotation.y += Math.PI / 2;
            inner.updateMatrixWorld(true);
            box = new THREE.Box3().setFromObject(inner);
            size = box.getSize(new THREE.Vector3());
          }
          const kLen = f.fit.len ? f.fit.len / Math.max(1e-9, size.x, size.z) : null;
          const kH = f.fit.height ? f.fit.height / Math.max(1e-9, size.y) : null;
          const c = box.getCenter(new THREE.Vector3());
          inner.position.set(-c.x, -box.min.y, -c.z);
          const g = new THREE.Group();
          g.add(inner);
          g.scale.set(kLen ?? kH!, kH ?? kLen!, kLen ?? kH!);
          g.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              o.castShadow = true;
              o.receiveShadow = true;
            }
          });
          out.set(key, g);
        } catch (err) {
          console.error(`住家家具 ${f.url} 載入失敗`, err);
        }
      })
    );
    return out;
  })();
  return homeFurniture;
}

let homeExterior: Promise<{ house: THREE.Object3D; garage: THREE.Object3D } | null> | null = null;
/** 完整 CC0 豪宅與車庫外殼，各載一次後 clone。 */
function loadHomeExterior(): Promise<{ house: THREE.Object3D; garage: THREE.Object3D } | null> {
  homeExterior ??= (async () => {
    try {
      const loader = new GLTFLoader();
      const [house, garage] = await Promise.all([
        loader.loadAsync(`${import.meta.env.BASE_URL}models/home/modern-home.glb`),
        loader.loadAsync(`${import.meta.env.BASE_URL}models/home/garage.glb`)
      ]);
      return { house: house.scene, garage: garage.scene };
    } catch (err) {
      console.error('住家豪宅外觀載入失敗', err);
      return null;
    }
  })();
  return homeExterior;
}

export function homeExteriorScale(size: { x: number; y: number; z: number }, width: number, height: number, depth: number): number {
  return Math.min(width / Math.max(size.x, 1e-6), height / Math.max(size.y, 1e-6), depth / Math.max(size.z, 1e-6));
}

/** stretch：三軸各自縮到剛好填滿（屋身用：等比縮的話模型只剩 4.9 寬、比房子 6.4 窄，屋內的牆與外面加的東西凸出模型外，2026-11-19 使用者截圖浮空的板子）。 */
function fitHomeExterior(source: THREE.Object3D, width: number, height: number, depth: number, stretch = false): THREE.Group {
  const inner = source.clone();
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  inner.position.set(-center.x, -box.min.y, -center.z);
  const out = new THREE.Group();
  out.add(inner);
  if (stretch) out.scale.set(width / Math.max(size.x, 1e-6), height / Math.max(size.y, 1e-6), depth / Math.max(size.z, 1e-6));
  else out.scale.setScalar(homeExteriorScale(size, width, height, depth));
  out.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return out;
}

/** 開放式 Loft 的擺法（小屋本地座標，北 −z 是門、南 +z 是電視牆；heading 0 是正面朝 +z）。碰撞方框與夾層範圍在 costco.ts 的 homeAt。 */
function homeItems(home: Home, sofaX: number, sofaZ: number, bedX: number, bedZ: number, deskX: number, deskZ: number) {
  const ix = HOME_W / 2 - 0.09;
  const iz = HOME_D / 2 - 0.09;
  const story = HOME_STORY;
  const it = (file: string, x: number, z: number, heading = 0, y = 0, tint?: string) => ({ file, x, z, heading, y, tint });
  const chair = { x: home.chairSpot.x - home.center.x, z: home.chairSpot.z - home.center.z };
  const white = '#f3f2ee'; // 廚房白色櫃體（2026-11-19 使用者：廚房應該以白色為主）
  const grey = '#cfccc6'; // 淺灰皮沙發（參考使用者給的豪宅照片）
  return [
    // 一樓・挑高客廳：地毯、L 型沙發面向南牆電視、茶几、兩個懶骨頭、落地燈
    it('rug', sofaX, 0.85, 0, 0.012),
    it('lcouch', sofaX, sofaZ, 0, 0, grey),
    it('coffee', sofaX, 1.0),
    it('tvBench', sofaX, iz - 0.085, Math.PI),
    it('beanbag', sofaX - 0.68, 1.2, 0.35),
    it('beanbag', sofaX + 0.68, 1.2, -0.35),
    it('lamp', sofaX - 0.6, sofaZ - 0.02),
    // 一樓・東北 L 型白色廚房：北牆流理台與爐台、角落冰箱、東牆流理台，前面中島加三張高腳椅
    it('counter', 0.6, -iz + 0.09, 0, 0, white),
    it('counter', 0.84, -iz + 0.09, 0, 0, white),
    it('stove', 1.08, -iz + 0.09, 0, 0, white),
    it('counter', 1.32, -iz + 0.09, 0, 0, white),
    it('counter', 1.56, -iz + 0.09, 0, 0, white),
    it('fridge', ix - 0.14, -iz + 0.12, 0, 0, white),
    it('counter', ix - 0.09, -1.15, -Math.PI / 2, 0, white),
    it('counter', ix - 0.09, -0.91, -Math.PI / 2, 0, white),
    it('counter', 0.69, -0.86, Math.PI, 0, white),
    it('counter', 0.93, -0.86, Math.PI, 0, white),
    it('counter', 1.17, -0.86, Math.PI, 0, white),
    it('counter', 1.41, -0.86, Math.PI, 0, white),
    it('stool', 0.8, -0.6, Math.PI),
    it('stool', 1.05, -0.6, Math.PI),
    it('stool', 1.3, -0.6, Math.PI),
    // 長餐桌，六張有椅背的餐椅。
    it('dining', 0, -1.08),
    ...[-0.26, 0, 0.26].flatMap(x => [it('diningChair', x, -1.36), it('diningChair', x, -0.8, Math.PI)]),
    // 玄關鞋櫃與換鞋椅，保留正門正中的通路。
    it('nightstand', -0.6, -2.0),
    it('lowStool', 0.38, -2.08),
    // 綠植
    it('plant', ix - 0.1, iz - 0.1),
    it('plant', -0.95, iz - 0.1),
    it('plant', -0.5, -iz + 0.1),
    // 二樓・主臥套房、次臥與共用浴室：床頭靠北牆、兩側床頭櫃、東牆衣櫃
    it('bed', bedX, bedZ, 0, story + 0.01),
    it('nightstand', bedX - 0.44, -iz + 0.08, 0, story),
    it('nightstand', bedX + 0.44, -iz + 0.08, 0, story),
    it('wardrobe', 1.72, -0.95, -Math.PI / 2, story),
    it('singleBed', -1.9, -1.92, 0, story),
    it('wardrobe', -0.7, -1.9, -Math.PI / 2, story),
    it('toilet', -0.29, -2.04, 0, story),
    it('shower', 0.24, -2.08, 0, story),
    it('sink', -0.28, -1.19, Math.PI / 2, story),
    it('mirror', -0.43, -1.19, Math.PI / 2, story + 0.34),
    it('bathtub', 2.52, -2.08, 0, story),
    it('toilet', 2.82, -1.26, -Math.PI / 2, story),
    it('sink', 2.32, -0.99, Math.PI, story),
    it('mirror', 2.32, -0.76, Math.PI, story + 0.34),
    // 一樓・獨立遊戲室：電競桌靠北牆、電競椅、RGB 主機（螢幕與燈條照桌子載好後的實際桌面擺，在 makeHomeView）
    it('gamingDesk', deskX, deskZ, 0, 0), // L 型桌深約 0.49，背貼北牆
    it('gamingChair', chair.x, chair.z, Math.PI, 0),
    it('gamingPc', deskX + 0.38, deskZ - 0.08, 0, 0),
    it('arcade', -1.85, -1.12, Math.PI / 2, 0), // 兩台街機面向房間（佔 costco.ts 的 gameSimulator 那格）
    it('arcade', -1.85, -0.66, Math.PI / 2, 0),
    it('shelves', -2.98, -0.85, 0, 0),
    // 二樓・西南：南牆書架（單人沙發椅、閱讀燈原本擺在樓梯上來的走道正中間，2026-11-19 使用者：路中間很奇怪，拿掉）
    it('bookshelf', -1.5, iz - 0.07, Math.PI, story)
  ];
}

/** 白色大理石紋（電視主牆用，canvas 畫一次整頁共用）。 */
let marbleTex: THREE.CanvasTexture | null = null;
function marbleTexture(): THREE.CanvasTexture | null {
  if (marbleTex) return marbleTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#f1f0ec';
  ctx.fillRect(0, 0, 256, 512);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    ctx.strokeStyle = `rgba(110,110,118,${0.12 + rnd() * 0.35})`;
    ctx.lineWidth = 0.6 + rnd() * 1.8;
    ctx.beginPath();
    let x = rnd() * 256;
    let y = rnd() * 512;
    ctx.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      x += (rnd() - 0.35) * 60;
      y += (rnd() - 0.5) * 70;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  marbleTex = new THREE.CanvasTexture(c);
  marbleTex.colorSpace = THREE.SRGBColorSpace;
  return marbleTex;
}

export function makeHomeView(home: Home): HomeView {
  const root = new THREE.Group();
  root.position.set(home.center.x, 0, home.center.z);

  const mats = new Map<string, THREE.MeshLambertMaterial>();
  // 室內白牆、天花板、地板在屋裡照不太到光，看起來灰灰的（2026-11-19 使用者：配色）：亮色加一點自發光
  const BRIGHT = new Set(['#f2f1ee', '#ecebe7', '#f7f1e6', '#f7f7f5', '#e4e1db', '#e7d7c3']);
  const mat = (color: string) => {
    let m = mats.get(color);
    if (!m) mats.set(color, (m = new THREE.MeshLambertMaterial({ color, emissive: BRIGHT.has(color) ? new THREE.Color(color).multiplyScalar(0.35) : 0x000000 })));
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
  const doorW = HOME_DOOR_W; // 畫出來的門（約 1.65 × 2.6 公尺的豪宅大門；2026-11-19 使用者：大門不夠大）。進門判定照舊用 HOME_DOOR_W
  const doorH = 0.7;
  const sideW = (W - doorW) / 2;
  const stair = home.stair;
  const sofaX = home.sofaSpot.x - home.center.x;
  const sofaZ = home.sofaSpot.z - home.center.z;
  const bedX = home.bedSpot.x - home.center.x;
  const bedZ = home.bedSpot.z - home.center.z;
  const deskX = home.deskSpot.x - home.center.x;
  const deskZ = home.deskSpot.z - home.center.z;

  // 1. 門前一小段草坪與兩塊步道石。北緣停在 local z = -2.15，退在車道外側。
  const lawnNorth = -3.45;
  const lawnSouth = D / 2 + 0.28;
  const yard = new Set<THREE.Object3D>([addBox(W + 0.9, 0.015, lawnSouth - lawnNorth, '#4d7c43', 0, 0, (lawnNorth + lawnSouth) / 2, false)]);
  for (const sz of [-3.25, -2.95, -2.65]) {
    yard.add(addBox(0.95, 0.025, 0.28, '#d6d3cb', 0, 0.005, sz, false));
  }

  // 2. 屋內溫馨木質地板與客廳地毯
  addBox(W, 0.04, D, '#e4e1db', 0, 0, 0, false); // 淺灰拋光石材地板（參考使用者給的豪宅照片；地毯改用模型）

  // 3. 兩層外牆。北牆只在一樓留門，門以上是牆。
  // 外殼（牆、屋頂、窗、門）記在 boxShell：外觀換成 Kenney 住宅後，人在屋外只畫 Kenney 模型、在屋裡只畫這些（setInside）
  const boxShell: THREE.Object3D[] = [
    addBox(sideW, H, T, '#f2f1ee', -(doorW / 2 + sideW / 2), 0, -D / 2),
    addBox(sideW, H, T, '#f2f1ee', doorW / 2 + sideW / 2, 0, -D / 2),
    addBox(doorW, H - doorH, T, '#f2f1ee', 0, doorH, -D / 2),
    addBox(doorW + 0.12, 0.08, T + 0.02, '#78716c', 0, doorH - 0.02, -D / 2),
    addBox(W/2-1.3, H, T, '#f2f1ee', (-W/2-1.3)/2, 0, D / 2),
    addBox(1.95, H, T, '#f2f1ee', 0.675, 0, D / 2),
    addBox(W/2-2.85, H, T, '#f2f1ee', (W/2+2.85)/2, 0, D / 2),
    addBox(T, H, D, '#ecebe7', -W / 2, 0, 0),
    addBox(T, H, D/2+0.2, '#ecebe7', W / 2, 0, (-D/2+0.2)/2),
    addBox(T, H, D/2-1.65, '#ecebe7', W / 2, 0, (D/2+1.65)/2),
    addBox(T, H-0.75, 1.45, '#ecebe7', W / 2, 0.75, 0.925),
    addBox(T, 0.04, 1.45, '#44484c', W / 2, 0.25, 0.925),
    addBox(W + 0.36, 0.1, D + 0.42, '#78716c', 0, H, 0),
    addBox(W * 0.42, 0.16, D + 0.12, '#57534e', 0, H + 0.1, 0)
  ];
  const interior = new THREE.Group();
  const exterior = new THREE.Group();
  const garageShell: THREE.Object3D[] = [];
  root.add(exterior);
  let inside = false;
  let exteriorReady = false;
  const applyInside = () => {
    interior.visible = inside;
    exterior.visible = !inside;
    const showFallback = inside || !exteriorReady;
    for (const o of [...boxShell, ...garageShell]) o.visible = showFallback;
  };
  // 車庫與屋身共用建築比例；屋外換成完整車庫模型，載入前以這組量體回退。
  const garage = home.garage;
  const gx = (garage.minX + garage.maxX) / 2 - home.center.x;
  const gz = (garage.minZ + garage.maxZ) / 2 - home.center.z;
  const gw = garage.maxX - garage.minX;
  const gd = garage.maxZ - garage.minZ;
  const garageFloor = addBox(gw, 0.025, gd, '#a9adb0', gx, 0, gz);
  yard.add(garageFloor); garageShell.push(garageFloor);
  const garageRoof = addBox(gw + 0.12, 0.08, gd + 0.12, '#52565b', gx, story, gz);
  yard.add(garageRoof); garageShell.push(garageRoof);
  for (const b of home.garageWalls) {
    const wall = addBox(b.maxX-b.minX, story, b.maxZ-b.minZ, '#deded8', (b.minX+b.maxX)/2-home.center.x, 0, (b.minZ+b.maxZ)/2-home.center.z);
    yard.add(wall); garageShell.push(wall);
  }
  for (const dx of [-gw * 0.32, gw * 0.32]) yard.add(addBox(0.018, 0.006, gd * 0.7, '#fafafa', gx + dx, 0.027, gz, false));
  // 門前雨遮與暖色木格柵，外觀直接對應內部，避免模型殼遮住房間與車庫。
  yard.add(addBox(1.35, 0.07, 0.6, '#44484c', 0, 0.78, -D/2-0.15));
  for (const x of [-0.55, -0.48, -0.41]) yard.add(addBox(0.025, 0.7, 0.03, '#88694c', x, 0.04, -D/2-0.11));
  // 正面大門（2026-11-19 使用者：大門看不出來）：外觀模型自己的門在東側，我們進門的位置（北面正中間、nearHomeDoor）那裡是牆，
  // 所以照模型北面在 x = 0 實際的牆面（射線量）補一扇看得出來的大門：深色門框、木門、長把手、側邊玻璃、兩盞壁燈。門是建築面，用方塊
  const addFrontDoor = (house: THREE.Object3D) => {
    root.updateMatrixWorld(true);
    const rc = new THREE.Raycaster(root.localToWorld(new THREE.Vector3(0, 0.3, -D / 2 - 3)), new THREE.Vector3(0, 0, 1), 0, 6);
    const hit = rc.intersectObject(house, true)[0];
    const face = hit ? root.worldToLocal(hit.point.clone()).z : -D / 2;
    const door = new THREE.Group();
    const part = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, glow = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow ? new THREE.MeshBasicMaterial({ color }) : mat(color));
      m.position.set(x, y + h / 2, z);
      door.add(m);
    };
    const dw = doorW;
    const dh = doorH;
    part(dw + 0.08, dh + 0.05, 0.03, '#26282b', 0, 0, -0.005); // 門框
    part(dw * 0.78, dh, 0.03, '#5a3d29', -dw * 0.11, 0, -0.02); // 木門扇
    for (let i = 1; i < 6; i++) part(0.004, dh * 0.92, 0.006, '#463020', -dw * 0.11 - dw * 0.39 + (dw * 0.78 * i) / 6, dh * 0.04, -0.037); // 木紋直溝
    part(0.012, dh * 0.45, 0.012, '#c9a96e', dw * 0.22, dh * 0.28, -0.045); // 長把手
    part(dw * 0.17, dh * 0.92, 0.02, '#bfe3f2', dw * 0.38, dh * 0.04, -0.02, true); // 側邊玻璃（亮的，看得出是入口）
    for (const sx of [-1, 1]) part(0.04, 0.07, 0.03, '#fff1c4', sx * (dw / 2 + 0.12), dh * 0.62, -0.02, true); // 壁燈
    part(dw + 0.5, 0.012, 0.32, '#c9c5bd', 0, 0, -0.16); // 門前石階
    door.position.set(0, 0, Math.min(face, -D / 2 + 0.05) - 0.005);
    exterior.add(door);
  };
  void loadHomeExterior().then((models) => {
    if (!models) return;
    const house = fitHomeExterior(models.house, W, H, D, true);
    const garageModel = fitHomeExterior(models.garage, gw, story + 0.34, gd);
    garageModel.position.set(gx, 0, gz);
    exterior.add(house, garageModel);
    addFrontDoor(house);
    exteriorReady = true;
    applyInside();
  });
  for (const wall of home.partitions) {
    const b = wall.box;
    addBox(b.maxX-b.minX, story-0.05, b.maxZ-b.minZ, '#f2f1ee', (b.minX+b.maxX)/2-home.center.x, wall.level, (b.minZ+b.maxZ)/2-home.center.z);
  }
  // 暫緩區用木作封板、警示帶與工作燈呈現「裝潢中」，不露出半成品房間。
  const renovationTex = makeSignTexture('裝潢中', '二樓空間施工整理', '#6b4f36', '#fef3c7', '#fbbf24', 420, 150);
  for (const b of home.renovationBarriers) {
    const x = (b.minX + b.maxX) / 2 - home.center.x;
    const z = (b.minZ + b.maxZ) / 2 - home.center.z;
    const w = b.maxX - b.minX;
    addBox(w, 0.66, 0.045, '#9a744f', x, story, z);
    for (const dx of [-w * 0.38, w * 0.38]) addBox(0.025, 0.72, 0.06, '#5f4632', x + dx, story, z + 0.01);
    addBox(w * 0.95, 0.035, 0.065, '#fbbf24', x, story + 0.34, z + 0.035, false);
    if (renovationTex) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(0.34, w * 0.82), 0.12), new THREE.MeshBasicMaterial({ map: renovationTex, transparent: true }));
      sign.position.set(x, story + 0.4, z + 0.036);
      root.add(sign);
    }
    const work = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffd166' }));
    work.position.set(x, story + 0.7, z + 0.08);
    root.add(work);
  }
  // 東南側內凹陽台：木紋鋪面、玻璃欄杆，與客廳的通道在北端。
  addBox(0.74, 0.016, 1.15, '#ad9271', W/2-0.48, 0.042, 0.93, false);
  // 二樓地板同時是一樓天花板，樓梯開口留空。
  const ix0 = -W / 2 + T;
  const ix1 = W / 2 - T;
  const iz0 = -D / 2 + T;
  const iz1 = D / 2 - T;
  const slab = (x0: number, x1: number, z0: number, z1: number, y: number) => {
    if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
    addBox(x1 - x0, 0.05, z1 - z0, '#e7d7c3', (x0 + x1) / 2, y, (z0 + z1) / 2, false);
  };
  // 二樓只鋪 L 型夾層（costco.ts 的 HOME_MEZZ：西側 x < −1、北側 z < −0.4），客廳上空挑高；樓梯口留空
  const mx = HOME_MEZZ.x;
  const mz = HOME_MEZZ.z;
  slab(ix0, ix1, iz0, stair.z0, story - 0.05); // 北側那條在樓梯北邊的部分
  slab(stair.x1, ix1, stair.z0, mz, story - 0.05); // 北側那條在樓梯東邊的部分
  slab(stair.x1, mx, mz, iz1, story - 0.05); // 西側那條在樓梯東邊的部分
  slab(ix0, stair.x1, stair.z1, iz1, story - 0.05); // 樓梯南端上來的平台
  // 夾層邊緣：白色樓板側邊、底下一條暖白 LED 間接燈、上面玻璃欄杆（參考使用者給的挑高 Loft 照片）
  const glass = new THREE.MeshLambertMaterial({ color: '#cfeef7', transparent: true, opacity: 0.35, depthWrite: false });
  const balconyRail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.25, 1.45), glass);
  balconyRail.position.set(W/2, 0.125, 0.925);
  yard.add(balconyRail);
  root.add(balconyRail);
  const cove = new THREE.MeshBasicMaterial({ color: '#ffe8b8' }); // 暖白 LED 間接燈
  const edge = (x0: number, x1: number, z0: number, z1: number) => {
    const w = Math.max(0.03, x1 - x0);
    const d = Math.max(0.03, z1 - z0);
    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;
    addBox(w, 0.08, d, '#f7f7f5', cx, story - 0.1, cz, false);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.01, d), cove);
    strip.position.set(cx, story - 0.105, cz);
    root.add(strip);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.012, w * (w > d ? 1 : 0.4)), 0.27, Math.max(0.012, d * (d > w ? 1 : 0.4))), glass);
    pane.position.set(cx, story + 0.135, cz);
    root.add(pane);
    addBox(w > d ? w : 0.02, 0.012, d > w ? d : 0.02, '#3f3f46', cx, story + 0.27, cz, false); // 扶手
  };
  edge(mx - 0.015, mx + 0.015, mz, iz1); // 西側那條的東緣
  edge(mx, ix1, mz - 0.015, mz + 0.015); // 北側那條的南緣
  // 天花板四周的 LED 間接燈（暖白）
  for (const [w, d, x, z] of [[W - T * 2, 0.02, 0, -D / 2 + T + 0.01], [W - T * 2, 0.02, 0, D / 2 - T - 0.01], [0.02, D - T * 2, -W / 2 + T + 0.01, 0], [0.02, D - T * 2, W / 2 - T - 0.01, 0]] as const) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), cove);
    m.position.set(x, H - 0.11, z);
    root.add(m);
  }
  // 對外的大窗（一樓南牆電視兩側挑高落地窗、東牆客廳一面、二樓北牆床邊與書房；畫在牆內側，亮天空色加深色窗框）
  const sky = new THREE.MeshBasicMaterial({ color: '#cfe6f5' });
  const frame = '#2f3136';
  const addWindow = (cx: number, cy: number, cz: number, w: number, h: number, facing: 'n' | 's' | 'e' | 'w') => {
    const along = facing === 'n' || facing === 's';
    const off = facing === 'n' ? 0.012 : facing === 's' ? -0.012 : facing === 'w' ? 0.012 : -0.012;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sky);
    pane.position.set(cx + (along ? 0 : off), cy, cz + (along ? off : 0));
    pane.rotation.y = facing === 'n' ? 0 : facing === 's' ? Math.PI : facing === 'w' ? Math.PI / 2 : -Math.PI / 2;
    root.add(pane);
    const t2 = 0.025;
    const fx = (dx: number, dy: number, sw: number, sh: number) => addBox(along ? sw : 0.02, sh, along ? 0.02 : sw, frame, cx + (along ? dx : off * 1.5), cy - sh / 2 + dy, cz + (along ? off * 1.5 : dx), false);
    fx(0, h / 2, w + t2, t2);
    fx(0, -h / 2, w + t2, t2);
    fx(-w / 2, 0, t2, h);
    fx(w / 2, 0, t2, h);
    fx(0, 0, t2, h); // 中間直框
  };
  // 南牆：電視主牆兩側整面挑高落地窗；東牆客廳一整面；二樓北牆床邊與書房各一扇
  // 客廳跨兩層的真正落地玻璃，內外都看得到，牆體在這兩段留空。
  for (const [x, w] of [[-0.8, 1], [2.25, 1.2]]) {
    const glazing = new THREE.Mesh(new THREE.BoxGeometry(w!, H-0.1, 0.018), glass);
    glazing.position.set(x!, H/2, D/2);
    root.add(glazing); yard.add(glazing);
    for (const dx of [-w!/2, 0, w!/2]) yard.add(addBox(0.022, H, 0.035, frame, x!+dx, 0, D/2));
    for (const y of [0.035, H-0.035]) yard.add(addBox(w!, 0.035, 0.035, frame, x!, y, D/2));
  }
  // 陽台對外敞開，實際欄杆保留安全碰撞。
  addWindow(1.15, story + 0.45, -D / 2 + T / 2, 0.7, 0.32, 'n');
  addWindow(-0.5, story + 0.45, -D / 2 + T / 2, 0.55, 0.32, 'n');
  // 落地窗旁從天花板垂下的淺灰窗簾（參考照片）
  for (const cx of [-1.32, -0.28, 1.63, 2.87]) addBox(0.1, H - 0.14, 0.03, '#b9b4ab', cx, 0.04, D / 2 - T / 2 - 0.05, false);
  addBox(0.03, H - 0.14, 0.1, '#b9b4ab', W / 2 - T / 2 - 0.05, 0.04, -0.05, false);
  // 電視主牆：白色大理石紋（參考照片），夾在兩扇落地窗中間、從地板到天花板
  {
    const tex = marbleTexture();
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.3, H - 0.12), new THREE.MeshLambertMaterial({ color: '#ffffff', map: tex, emissive: '#3a3a3a' }));
    wall.position.set(0.5, (H - 0.12) / 2, D / 2 - T / 2 - 0.012);
    wall.rotation.y = Math.PI;
    root.add(wall);
  }
  // 客廳上空的圓環吊燈（參考照片）：三圈發光的環，從天花板吊下來
  for (const [r, y] of [[0.18, H - 0.42], [0.13, H - 0.5], [0.085, H - 0.58]] as const) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 6, 40), cove);
    ring.position.set(0.5, y, 0.8);
    ring.rotation.x = Math.PI / 2 + 0.15;
    root.add(ring);
  }
  addBox(0.004, 0.42, 0.004, '#3f3f46', 0.5, H - 0.42, 0.8, false);
  addBox(W - T * 2, 0.045, D - T * 2, '#f7f1e6', 0, H - 0.08, 0, false);
  const hangLight = (x: number, y: number, z: number) => {
    addBox(0.5, 0.03, 0.34, '#fef9c3', x, y, z, false);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff7d6' }));
    bulb.position.set(x, y - 0.04, z);
    root.add(bulb);
  };
  hangLight(0, story - 0.07, -1.08); // 餐桌上方（夾層底下）
  // 餐桌上的黑色筆記本（S171：按 E 留言；最後一頁是死亡筆記彩蛋）
  addBox(0.09, 0.012, 0.12, '#111111', 0, 0.2, -1.08, false);
  addBox(0.05, 0.002, 0.018, '#e7e5e4', 0, 0.212, -1.11, false);
  hangLight(1.15, H - 0.11, -1.2); // 二樓臥室

  const floorLamp = (x: number, z: number, y0: number) => {
    addBox(0.16, 0.03, 0.16, '#292524', x, y0, z);
    addBox(0.04, 0.72, 0.04, '#44403c', x, y0 + 0.03, z);
    addBox(0.18, 0.05, 0.18, '#fde68a', x, y0 + 0.74, z, false);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: '#fef3c7' }));
    glow.position.set(x, y0 + 0.72, z);
    root.add(glow);
  };
  void floorLamp; // 落地燈改用模型（HOME_ITEMS）

  const potX = W / 2 - 0.38;
  const potZ = -D / 2 + 0.5;
  void potX;
  void potZ; // 盆栽改用模型（HOME_ITEMS）
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW / 2, 0, -D / 2);
  // 門扇填滿整個門洞（原本四周各留 4 公分縫，屋裡看得到外面，2026-11-19 使用者：會透出去）
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.04), mat('#3b2a1e'));
  leaf.position.set(doorW / 2, doorH / 2, 0);
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.3, 0.02), mat('#c9a96e'));
  knob.position.set(doorW - 0.05, doorH * 0.5, 0.035);
  doorPivot.add(leaf, knob);
  root.add(doorPivot);
  boxShell.push(doorPivot);
  const setDoor = (open: number) => {
    doorPivot.rotation.y = -Math.max(0, Math.min(1, open)) * 1.35;
  };

  // 西牆樓梯，南低北高：從客廳那側往北爬，上到二樓走廊（2026-11-19 使用者：原本北低南高，起點落在遊戲室裡）
  const steps = 16; // 每階約 21 公分（原本 8 階每階 56 公分）
  const stepW = stair.x1 - stair.x0;
  const stepD = (stair.z1 - stair.z0) / steps;
  for (let i = 0; i < steps; i++) {
    const z = stair.z1 - stepD * (i + 0.5);
    addBox(stepW, story / steps, stepD * 0.98, i % 2 ? '#6b4f3a' : '#7a5a42', (stair.x0 + stair.x1) / 2, (story / steps) * i, z); // 深色木階
  }
  // 樓梯外側玻璃欄杆：照坡度斜著跟上去（原本是一塊不透明的板子）
  {
    const len = stair.z1 - stair.z0;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.25, Math.hypot(len, story)), new THREE.MeshLambertMaterial({ color: '#cfeef7', transparent: true, opacity: 0.35, depthWrite: false }));
    rail.position.set(stair.x1 + 0.01, story / 2 + 0.13, (stair.z0 + stair.z1) / 2);
    rail.rotation.x = Math.atan2(story, len);
    root.add(rail);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, Math.hypot(len, story)), mat('#3f3f46'));
    bar.position.set(stair.x1 + 0.01, story / 2 + 0.26, (stair.z0 + stair.z1) / 2);
    bar.rotation.x = Math.atan2(story, len);
    root.add(bar);
    // 二樓樓梯口南緣的玻璃欄杆
    const lip = new THREE.Mesh(new THREE.BoxGeometry(stair.x1 - stair.x0, 0.25, 0.01), rail.material);
    lip.position.set((stair.x0 + stair.x1) / 2, story + 0.13, stair.z1);
    root.add(lip);
  }

  // 家具（2026-11-19 使用者：內部都是色塊、不現代）：開放式 Loft，全部改用模型（HOME_ITEMS，載好才放）；
  // 沙發、床、書桌椅的位置照舊（坐下、躺下的點在 costco.ts 的 homeAt）。茶几上的兩支手把照舊是小方塊
  addBox(0.04, 0.01, 0.025, '#f8fafc', sofaX - 0.06, 0.112, 1.0); // 茶几上的兩支手把
  addBox(0.04, 0.01, 0.025, '#f8fafc', sofaX + 0.06, 0.112, 1.0);
  void loadHomeFurniture().then((kit) => {
    if (!kit) return;
    for (const it of homeItems(home, sofaX, sofaZ, bedX, bedZ, deskX, deskZ)) {
      const src = kit.get(it.file);
      if (!src) continue;
      const o = src.clone();
      if (it.tint) {
        // 白色櫃體：每塊材質複製一份換顏色（不動共用的原件）；最深的那塊（檯面、把手）留深色
        o.traverse((m) => {
          if (!(m instanceof THREE.Mesh)) return;
          const mt = (m.material as THREE.MeshStandardMaterial).clone();
          const l = mt.color.r * 0.3 + mt.color.g * 0.59 + mt.color.b * 0.11;
          mt.color.set(l < 0.025 ? '#2b2b2e' : it.tint!);
          mt.map = null;
          mt.vertexColors = false; // 有的模型顏色在頂點色裡，不關掉的話白色乘上去還是深灰（2026-11-19 使用者截圖：廚房還是深色）
          if ('emissive' in mt && l >= 0.025) (mt as THREE.MeshStandardMaterial).emissive = new THREE.Color(it.tint!).multiplyScalar(0.25);
          mt.needsUpdate = true;
          m.material = mt;
        });
      }
      o.position.set(it.x, it.y, it.z);
      o.rotation.y = it.heading;
      if (it.file === 'dining') o.scale.z *= 0.4;
      interior.add(o);
      if (it.file === 'gamingDesk') placeDeskGear(o, kit);
    }
  });

  const tvX = sofaX;
  addBox(0.96, 0.55, 0.02, '#0f172a', tvX, 0.2, D / 2 - T / 2 - 0.03); // 電視框（約 3.6 公尺寬、160 吋嵌在大理石主牆上，2026-11-19 使用者兩次說電視不夠大；螢幕要播影片）
  const tvPaint = screenCanvas(480, 270);
  const tvMat = new THREE.MeshBasicMaterial({ color: '#07080c', map: tvPaint?.tex ?? null });
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(HOME_TV.w, HOME_TV.h), tvMat);
  tvScreen.position.set(tvX, HOME_TV.y, D / 2 - T / 2 - 0.042);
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
  ps5Console.scale.setScalar(0.4); // 照真人比例（原本配 5.8 公尺寬的電視）
  ps5Console.position.set(tvX - 0.18, 0.12 + 0.05, D / 2 - T / 2 - 0.09);
  root.add(ps5Console);

  const gta6Case = makeLootBox('gta6');
  gta6Case.scale.setScalar(0.3);
  gta6Case.position.set(tvX + 0.18, 0.12 + 0.03, D / 2 - T / 2 - 0.09);
  root.add(gta6Case);

  // 二樓臥室：床、衣櫃、書桌與檯燈。床墊留空給人躺。
  const bedY = story + 0.05;
  void bedY; // 床、衣櫃、書桌、椅子、床頭櫃、書架改用模型（HOME_ITEMS）

  const pc = screenCanvas(640, 400);
  const pcMat = new THREE.MeshBasicMaterial({ color: '#0b0d12', map: pc?.tex ?? null });
  const rgbMats: THREE.MeshBasicMaterial[] = [];
  const rgbMaterial = () => {
    const m = new THREE.MeshBasicMaterial({ color: homeRgbColor(0) });
    rgbMats.push(m);
    return m;
  };
  const rgbStrip = (w: number, d: number, x: number, y: number, z: number) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), rgbMaterial());
    strip.position.set(x, y, z);
    root.add(strip);
  };
  // 獨立遊戲室四周的 RGB 間接燈（層架、街機改用模型，在 homeItems）
  rgbStrip(1.55, 0.012, -1.6, story - 0.1, -2.22);
  rgbStrip(1.55, 0.012, -1.6, story - 0.1, -0.38);
  rgbStrip(0.012, 1.84, -2.38, story - 0.1, -1.3);
  // 電競桌上的超寬曲面主螢幕（快逃.jpg 那台）、副螢幕、主機與桌緣 RGB 燈條。
  // 桌子模型載好才照它真正的桌面高度與前後緣擺（先寫死高度時螢幕、燈條浮在半空，使用者：電腦桌解體了）
  const monitorGeo = new THREE.PlaneGeometry(0.34, 0.13, 24, 1);
  const monitorPos = monitorGeo.attributes.position!;
  for (let i = 0; i < monitorPos.count; i++) {
    const nx = monitorPos.getX(i) / 0.17;
    monitorPos.setZ(i, nx * nx * 0.035);
  }
  monitorGeo.computeVertexNormals();
  const monitor = new THREE.Mesh(monitorGeo, pcMat);
  const gear = new THREE.Group();
  gear.visible = false;
  gear.add(monitor);
  root.add(gear);
  const placeDeskGear = (desk: THREE.Object3D, kit: Map<string, THREE.Object3D>) => {
    // 照桌子自己的外框算（不經過世界座標：上層群組有位移時換算會錯，螢幕跑到看不到的地方）；桌子朝向是 0
    const copy = desk.clone();
    copy.position.set(0, 0, 0);
    copy.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(copy);
    box.translate(desk.position);
    const top = box.max.y;
    const back = Math.max(box.min.z, -D / 2 + T / 2) + 0.05;
    const cx = (box.min.x + box.max.x) / 2;
    const frameAt = (w: number, h: number, x: number, rotY: number) => {
      const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.01, h + 0.01, 0.01), mat('#111827'));
      f.position.set(x, top + 0.03 + h / 2, back);
      f.rotation.y = rotY;
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.012), mat('#111827'));
      leg.position.set(x, top + 0.015, back);
      gear.add(f, leg);
      return f.position;
    };
    const at = frameAt(0.35, 0.14, cx - 0.04, 0);
    monitor.position.set(at.x, at.y, at.z + 0.006);
    const sideAt = frameAt(0.12, 0.07, cx + 0.13, -0.35);
    const sideScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ color: '#1e3a8a' }));
    sideScreen.position.set(sideAt.x - Math.sin(0.35) * 0.006, sideAt.y, sideAt.z + Math.cos(0.35) * 0.006);
    sideScreen.rotation.y = -0.35;
    gear.add(sideScreen);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(box.max.x - box.min.x - 0.02, 0.005, 0.005), rgbMaterial());
    strip.position.set(cx, top - 0.012, box.max.z + 0.002); // 桌面前緣下方一條桃紅燈條
    gear.add(strip);
    const console = kit.get('gameConsole')?.clone();
    if (console) {
      console.position.set(box.max.x - 0.08, top + 0.005, (box.min.z + box.max.z) / 2);
      console.rotation.y = Math.PI / 2;
      gear.add(console);
    }
    gear.visible = true;
  };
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

  for (const o of [...root.children]) if (o !== exterior && !boxShell.includes(o) && !yard.has(o)) interior.add(o);
  root.add(interior);
  applyInside();
  return {
    root,
    ps5Console,
    gta6Case,
    setDoor,
    setTv: paintTv,
    setComputer: paintPc,
    updateTime(now: number) {
      const color = homeRgbColor(now);
      for (const m of rgbMats) m.color.copy(color);
    },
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
