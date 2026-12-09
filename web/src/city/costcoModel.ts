import { KH, KS, ISLAND_PREP_X, ISLAND_PREP_Z, ISLAND_STAGING_X, ISLAND_STAGING_Z, STAGING_SLOT_DX, ISLAND_PLATES_X, ISLAND_PLATES_Z, KITCHEN_PAN, KITCHEN_HOBS, KITCHEN_SINK, KITCHEN_RETURN, KITCHEN_TOASTER, KITCHEN_FRIDGE, KITCHEN_BINS } from './homeKitchenLayout';
import { buildKitchenStage } from './homeKitchenStage';
import { dishes, ingredients } from './homeCookingRules';
import { COOKING_START, COOKING_STATIONS, type HomeCooking } from './homeCooking';
import type { HomeCat } from './homeCat';
import { makeHomeCatView } from './homeCatModel';
import type { HomePig } from './homePig';
import { makeHomePigView } from './homePigModel';
import { HomeArcades } from './arcade/cabinets';
import type { Point } from './walk';
// 好市多（Costco）超大型旗艦倉儲賣場（52×36）與城市邊陲我的住家（電玩小屋）的 3D 模型（S160，Three.js）
// 比例基準：場景 1 單位 ≈ 3.75 公尺，人物高 AVATAR_HEIGHT = 0.48（約 180cm）、人眼高 EYE_HEIGHT = 0.43：
// - 收銀櫃台高度：0.22（約 82cm，剛好在人物腰部，收銀員上半身完整露出）
// - 熟食部飲料機高度：0.48（與人物 0.48 等高，同場景販賣機 VEND_HEIGHT = 0.48）
// - 客廳沙發坐墊高度：0.11（約 42cm，坐下時自然舒適）
import type { BeatLevel } from './tabBeat';
import type { DiscoState } from './homeTv';
import * as THREE from 'three';
import { gltfLoader } from './gltfLoader';

import {
  COSTCO_DOOR_W,
  COSTCO_LIFT,
  COSTCO_RAMP,
  COSTCO_RAMP_LAND,
  COSTCO_WALL_H,
  HOME_D,
  HOME_MEZZ, HOME_TV, HOME_GARAGE_DOOR, HOME_POOL, HOME_POOL_DOOR, HOME_DECK_Y, HOME_POOL_FLOOR, HOME_WATER_Y, HOME_LOUNGERS,
  HOME_DOOR_W,
  HOME_H,
  HOME_STORY,
  HOME_W,
  HOME_EAST,
  HOME_KITCHEN_WINDOW,
  MAX_STOCK,
  WAREHOUSE_D,
  WAREHOUSE_HW,
  type Costco,
  type CostcoRackTheme,
  type CostcoState,
  type Home,
  type LootBag,
  type LootKind,
  type OwnedLoot,
  HOME_GARAGE_H,
  GARAGE_DOOR_TOP,
} from './costco';
import { hazard } from './garageHallModel';
import { holoMaterial } from './futureBuildings';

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
    // 遊戲片（2026-11-19 使用者：遊戲片不像遊戲片）：照真的遊戲盒比例（約 13.5 × 17 × 1.4 公分）做薄盒、正面貼封面；手抱時要看得到，照原本的大小放大
    const c = makeGameCase('GTA 6', '#c2185b', '#ffb300');
    c.scale.setScalar(0.2 / GAME_CASE.w);
    g.add(c);
  }
  return g;
}

/** 遊戲盒尺寸（真實比例：約 13.5 × 17 × 1.4 公分；1 單位 ≈ 3.75 公尺）。 */
const GAME_CASE = { w: 0.036, h: 0.045, d: 0.0045 };
const gameCovers = new Map<string, THREE.CanvasTexture>();
/** 遊戲盒封面（原創，不放真實商標）：上方藍色平台帶、中間大標題與漸層插畫、下方分級框。 */
function gameCover(title: string, c1: string, c2: string): THREE.CanvasTexture | null {
  const key = `${title}|${c1}|${c2}`;
  const hit = gameCovers.get(key);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const cv = document.createElement('canvas');
  cv.width = 135;
  cv.height = 170;
  const ctx = cv.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 135, 170);
  grad.addColorStop(0, c1);
  grad.addColorStop(1, c2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 135, 170);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  for (let i = 0; i < 6; i++) ctx.fillRect(10 + i * 20, 70 + (i % 3) * 12, 14, 100); // 剪影大樓
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 135, 18);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.fillText('IINI GAMES', 6, 13);
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(title, 67, 62);
  ctx.fillText(title, 67, 62);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(6, 146, 20, 18);
  ctx.fillStyle = '#111';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('M', 16, 160);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  gameCovers.set(key, tex);
  return tex;
}

/** 一盒遊戲片：底部中心為原點，正面（封面）朝 +z。 */
export function makeGameCase(title: string, c1: string, c2: string): THREE.Group {
  const g = new THREE.Group();
  const plastic = new THREE.MeshLambertMaterial({ color: '#1e3a8a' });
  const cover = new THREE.MeshLambertMaterial({ color: '#ffffff', map: gameCover(title, c1, c2) });
  // 藍色塑膠盒身，前後各貼一張封面（不用多材質陣列：城市釋放模型時當成單一材質呼叫 dispose）
  const box = new THREE.Mesh(new THREE.BoxGeometry(GAME_CASE.w, GAME_CASE.h, GAME_CASE.d), plastic);
  box.position.y = GAME_CASE.h / 2;
  g.add(box);
  for (const side of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(GAME_CASE.w * 0.96, GAME_CASE.h * 0.97), cover);
    face.position.set(0, GAME_CASE.h / 2, side * (GAME_CASE.d / 2 + 0.0002));
    if (side < 0) face.rotation.y = Math.PI;
    g.add(face);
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
  return `${import.meta.env.BASE_URL}tv-media/${encodeURIComponent(file)}`;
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

export type HomeLightMode = 'off' | 'warm' | 'bright';

export interface HomeView {
  arcades: HomeArcades;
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
  /** 料理鏡頭剖切（S186）：只在自己畫面藏掉二樓以上（樓板、天花板、屋頂、二樓家具），關掉時照原本的顯示放回。 */
  setCutaway: (on: boolean) => void;
  /** 暫放兩格的點擊範圍（v2.18 stagingHitAreas），料理鏡頭左鍵點選用。 */
  kitchenSlotHits: THREE.Mesh[];
  setCat: (lounger: number | null, pattern: number) => void;
  setGarage: (open: number) => void;
  setLift: (dy: number) => void; // S222 車庫升降平台往下沉多少（負的）
  setInnerDoor: (open: number) => void; // 主屋通車庫的雙開門開多少 0～1（2026-12-02）
  setPoolDoor: (open: boolean) => void;
  setHomeUse: (state: HomeUseState) => void;
  setCookingCarry: (avatar: THREE.Object3D, model: string | null) => void;
  updateCooking: (p: Point | null, cooking: HomeCooking, now: number) => void;
  /** 客廳舞廳燈（2026-11-23 使用者）：開了窗簾慢慢捲下、屋內變暗、天花板彩球轉。 */
  setDisco: (mode: DiscoMode) => void;
  /** 手動拉上／拉開住家窗簾。 */
  setCurtains: (closed: boolean) => void;
  /** 目前窗簾放下比例（0＝全開，1＝全關）。 */
  curtainClosed: () => number;
  /** 室內燈光模式（關／暖黃氛圍／明亮主燈）。 */
  setIndoorLight: (mode: HomeLightMode) => void;
  /** 屋內暗了幾成（0～1，人不在屋裡是 0）；場景照它調暗全場光線。 */
  darkness: () => number;
  /** 屋內光線要染成什麼顏色、染幾成（舞廳燈開著、人在屋裡才有）。 */
  tint: () => { color: THREE.Color; amount: number } | null;
  /** 跟著音樂的節拍（tabBeat.ts）；null 回到固定節奏。 */
  setBeat: (read: (() => BeatLevel) | null) => void;
  /** 遊戲室 RGB 燈光動畫。秒。 */
  updateTime: (now: number) => void;
  /** S199：同步一樓寵物豬的位置與動作。 */
  syncPig: (pig: HomePig) => void;
  setPeek: (on: boolean) => void;
  /** S199：同步一樓沙發旁貓咪（含 OIIA CAT 迷因旋轉）。 */
  syncCat: (cat: HomeCat) => void;
  /** S223：筆記本、計算機有人靠近時微微發光，amount 0～1（場景每格照距離平滑後給，只是畫面不同步）。 */
  setGlow: (kind: HomeGlowKind, amount: number) => void;
  update: (bag: LootBag, owned: OwnedLoot) => void;
}

export type HomeGlowKind = 'notebook' | 'calc';
/** S223 靠近發光的顏色與最大強度（輕微，不是霓虹）。 */
const GLOW_COLOR = new THREE.Color('#ffd58a');
const GLOW_MAX = 0.14; // 筆記本、計算機底色很深：0.3 整塊變土黃；本身只微微亮，看得出來靠底下那圈光暈（2026-12-01 使用者：計算機沒發光）
const HALO_MAX = 0.6; // 底下光暈最亮的不透明度
// 光暈貼圖：中間暖黃、往外淡掉（疊加）
let haloTex: THREE.CanvasTexture | null = null;
function haloMap() {
  if (haloTex) return haloTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,214,140,1)');
  grad.addColorStop(0.5, 'rgba(255,200,120,0.45)');
  grad.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return (haloTex = new THREE.CanvasTexture(c));
}
function makeHalo(size: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: haloMap(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  m.visible = false;
  return m;
}
const GLOW_TMP = new THREE.Color();

export type DiscoMode = DiscoState['mode']; // 開關的線上格式在 homeTv.ts

export interface HomeUseState {
  kitchenTap: boolean;
  bathTap: boolean;
  shower: boolean;
  tub: boolean;
  toiletFlush: boolean;
  stove: boolean;
  food: 'raw' | 'cooked' | 'burnt' | null;
  toaster: 'off' | 'toasting' | 'ready';
  fridgeOpen: boolean;
  fridgeStock: boolean;
  drink: 'cola' | 'beer' | null;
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
type HomeFit = { len?: number; height?: number; alongZ?: boolean; flat?: boolean }; // flat：最薄的那一軸轉成垂直（手把模型原本立著） // len：水平最長邊；height：高（兩個都給就各縮各的）；alongZ：長邊轉到 z
// 尺寸照真人比例（2026-11-19 使用者：比例整個跑掉）：角色高 0.47 ≈ 176 公分，1 單位 ≈ 3.75 公尺
const HOME_FILES: Record<string, { url: string; fit: HomeFit; yaw?: number }> = {
  lcouch: { url: 'home/lcouch.glb', fit: { len: 1.55, height: 0.36 } }, // 加大 5 人座 L 型沙發（維持原版飽滿高度 0.36，不再壓扁）
  coffee: { url: 'home/coffee-table.glb', fit: { len: 0.36, height: 0.11 } },
  tvBench: { url: 'home/coffee-table.glb', fit: { len: 0.6, height: 0.12 } }, // 電視下的低矮長櫃
  counter: { url: 'home/counter.glb', fit: { height: 0.24 } }, // 約 90 公分高
  stove: { url: 'home/stove.glb', fit: { height: 0.24 } },
  dining: { url: 'office/table.glb', fit: { len: 0.72, height: 0.2 } },
  stool: { url: 'office/stool.glb', fit: { height: 0.2 } },
  lowStool: { url: 'office/stool.glb', fit: { height: 0.13 } },
  beanbag: { url: 'home/beanbag.glb', fit: { height: 0.17 } },
  rug: { url: 'office/rug.glb', fit: { len: 1.7 } },
  plant: { url: 'office/plant.glb', fit: { height: 0.36 } },
  lamp: { url: 'office/lamp.glb', fit: { height: 0.43 } },
  armchair: { url: 'office/armchair.glb', fit: { len: 0.24 } },
  bed: { url: 'home/master-bed.glb', fit: { len: 0.66, height: 0.26, alongZ: true } }, // 約 2.2 公尺長的雙人床（CreativeTrio Bed；檔案原本留在本機 stash 沒進 repo，2026-11-24 補進）
  nightstand: { url: 'home/nightstand.glb', fit: { height: 0.15 } },
  wardrobe: { url: 'home/wardrobe.glb', fit: { height: 0.53 } },
  studyDesk: { url: 'home/desk.glb', fit: { len: 0.7, height: 0.2 } },
  gamingDesk: { url: 'home/desk.glb', fit: { len: 0.82, height: 0.22 } }, // Kenney 直桌（原本的 L 型桌側邊伸進房間，螢幕擺上去歪一邊，2026-11-20 使用者：桌椅角度）
  loungeSofa: { url: 'office/sofa.glb', fit: { len: 0.6 } },
  gamingPc: { url: 'home/gaming-pc.glb', fit: { height: 0.14 } },
  gameConsole: { url: 'home/game-console.glb', fit: { len: 0.11 } },
  gamingChair: { url: 'office/chair.glb', fit: { height: 0.33 }, yaw: Math.PI },
  toilet: { url: 'home/toilet.glb', fit: { len: 0.2 } },
  bathtub: { url: 'home/bathtub.glb', fit: { len: 0.5 } },
  sink: { url: 'home/sink.glb', fit: { len: 0.25, height: 0.23 } },
  shower: { url: 'home/shower.glb', fit: { len: 0.32, height: 0.58 } },
  mirror: { url: 'home/mirror.glb', fit: { len: 0.24 } },
  singleBed: { url: 'home/bed-single.glb', fit: { len: 0.58, alongZ: true } },
  diningChair: { url: 'home/dining-chair.glb', fit: { height: 0.25 } },
  // 後院（名稱 yard 開頭的放在一直畫的 exterior）：泳池邊躺椅、遮陽傘
  yardLounger: { url: 'home/lounger.glb', fit: { len: 0.5, alongZ: true } },
  yardParasol: { url: 'home/parasol.glb', fit: { height: 0.62 } },
  yardCat: { url: 'home/cat.glb', fit: { len: 0.13 } }, // 偶爾躺在空躺椅上的貓（setCat）
  // 廚房（2026-11-20 使用者選全白＋大理石）：水槽、上櫃、爐台上方的微波爐、檯面上的咖啡機、烤麵包機、水果盤
  kitchenSink: { url: 'home/kitchen-sink.glb', fit: { height: 0.24 }, yaw: Math.PI },
  upperCabinet: { url: 'home/kitchen-cabinet.glb', fit: { len: 0.24 }, yaw: Math.PI },
  microwave: { url: 'home/microwave.glb', fit: { len: 0.2 } },
  coffeeMachine: { url: 'home/coffee-machine.glb', fit: { height: 0.09 } },
  toaster: { url: 'home/toaster.glb', fit: { len: 0.05 } },
  fruitBowl: { url: 'home/fruit-bowl.glb', fit: { len: 0.07 } },
  mouse: { url: 'home/mouse.glb', fit: { len: 0.03 }, yaw: Math.PI },
  studyShelf: { url: 'home/bookcase-open.glb', fit: { len: 0.38, height: 0.53 } },
  bedRug: { url: 'office/rug.glb', fit: { len: 0.95 } },
  bookshelf: { url: 'home/bookshelf.glb', fit: { height: 0.53 } },
  books: { url: 'home/books.glb', fit: { len: 0.13, height: 0.065 } },
  tableLamp: { url: 'home/table-lamp.glb', fit: { height: 0.1 } },
  mug: { url: 'home/mug.glb', fit: { height: 0.027 } },
  smallPlant: { url: 'office/plant.glb', fit: { height: 0.075 } },
  towelRack: { url: 'home/towel-rack.glb', fit: { len: 0.2 } },
  toiletPaper: { url: 'home/toilet-paper.glb', fit: { len: 0.055 } },
  bathVanity: { url: 'home/wardrobe.glb', fit: { len: 0.7, height: 0.16 } },
  monitor: { url: 'home/monitor.glb', fit: { len: 0.29 }, yaw: Math.PI }, // 約 34 吋（2026-11-20 使用者：螢幕還是太小） // 約 27 吋螢幕（原本用方塊當螢幕框，2026-11-19 使用者：電競室物品像色塊）
  keyboard: { url: 'home/keyboard.glb', fit: { len: 0.12 }, yaw: Math.PI },
  tissueBox: { url: 'home/tissue-box.glb', fit: { len: 0.065 } }, // 二樓書桌上的一盒衛生紙（2026-12-01 使用者；CreativeTrio，CC0），約 24 公分長
  calculator: { url: 'home/calculator.glb', fit: { len: 0.065 } }, // S223 二樓書房書桌上的計算機（smallbigsquare，CC0），約 24 公分（再小在桌上看不出來）
  gameTv: { url: 'home/monitor.glb', fit: { len: 0.46 }, yaw: Math.PI }, // Kenney 螢幕正面原本朝 −z，轉過來 // 遊戲室大電視（約 75 吋）
  bookcaseOpen: { url: 'home/bookcase-open.glb', fit: { height: 0.5 } }, // 遊戲片牆的開放書櫃
  switchConsole: { url: 'home/switch.glb', fit: { len: 0.065 } },
  gameboy: { url: 'home/gameboy.glb', fit: { height: 0.04 } },
  nes: { url: 'home/nes.glb', fit: { len: 0.07 } },
  atari: { url: 'home/atari.glb', fit: { len: 0.09 } },
  controller: { url: 'home/controller.glb', fit: { len: 0.045, flat: true } }
};
let homeFurniture: Promise<Map<string, THREE.Object3D> | null> | null = null;
/** 每件載一次、轉正（yaw）、照 fit 縮放、置中、底在 0；之後每個住家 clone。失敗回 null（沒有家具，只有房子）。 */
function loadHomeFurniture(): Promise<Map<string, THREE.Object3D> | null> {
  homeFurniture ??= (async () => {
    const loader = gltfLoader();
    const out = new Map<string, THREE.Object3D>();
    await Promise.all(
      Object.entries(HOME_FILES).map(async ([key, f]) => {
        try {
          const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${f.url}`);
          const inner = gltf.scene;
          // 有的模型檔內嵌燈光（KHR_lights_punctual，強度上千），會把整間屋子照到過曝成一片白：一律拿掉
          const lights: THREE.Object3D[] = [];
          inner.traverse((o) => {
            if ((o as THREE.Light).isLight) lights.push(o);
          });
          for (const l of lights) l.removeFromParent();
          inner.rotation.y = f.yaw ?? 0;
          inner.updateMatrixWorld(true);
          let box = new THREE.Box3().setFromObject(inner);
          let size = box.getSize(new THREE.Vector3());
          if (f.fit.flat && Math.min(size.x, size.z) < size.y) {
            if (size.x < size.z) inner.rotation.z = Math.PI / 2;
            else inner.rotation.x = -Math.PI / 2;
            inner.updateMatrixWorld(true);
            box = new THREE.Box3().setFromObject(inner);
            size = box.getSize(new THREE.Vector3());
          }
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

/** 開放式 Loft 的擺法（小屋本地座標，北 −z 是門、南 +z 是電視牆；heading 0 是正面朝 +z）。碰撞方框與夾層範圍在 costco.ts 的 homeAt。 */
function homeItems(home: Home, sofaX: number, sofaZ: number, bedX: number, bedZ: number, deskX: number, deskZ: number) {
  const ix = HOME_W / 2 + HOME_EAST - 0.09;
  const iz = HOME_D / 2 - 0.09;
  const D2 = HOME_D / 2 + 0.09; // 南面外牆面（後院木平台從這裡開始）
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
    it('beanbag', sofaX - 1.02, 1.2, Math.PI + 0.35, 0, '#17365d'),
    it('beanbag', sofaX + 1.02, 1.2, Math.PI - 0.35, 0, '#17365d'),
    it('lamp', sofaX - 0.95, sofaZ - 0.02),
    // 一樓廚房（S186）：家具改成 v2.18 原版（homeKitchenStage.ts），這裡只留 S176 互動的吐司機，放在原版右段檯面
    it('toaster', KITCHEN_TOASTER.x, KITCHEN_TOASTER.z, 0, 0.232),
    // 長餐桌，六張有椅背的餐椅。
    // 深色長餐桌配黑色餐椅（參考使用者給的紐約頂樓公寓：深色大理石長桌）
    // 2026-11-20 使用者：餐桌、中島擋住一進門的動線，往東挪；餐桌放到中島南邊
    it('dining', 2.25, 0.1, 0, 0, '#2a2427'),
    ...[1.99, 2.25, 2.51].flatMap(x => [it('diningChair', x, -0.18, 0, 0, '#1d1d20'), it('diningChair', x, 0.38, Math.PI, 0, '#1d1d20')]),
    // 玄關鞋櫃與換鞋椅，保留正門正中的通路。
    it('nightstand', -0.6, -2.0),
    it('lowStool', 0.38, -2.08),
    // 綠植
    it('plant', ix - 0.1, iz - 0.1),
    it('plant', -3.0, iz - 0.12), // 原本在 x −0.95 擋在折疊門內側，移到西南牆角
    it('plant', -0.5, -iz + 0.1),
    // S172：西北暖木書房，中央更衣室經主臥串接，東側主浴。
    it('bed', bedX, bedZ, 0, story + 0.01),
    it('bedRug', bedX, bedZ + 0.05, 0, story + 0.022),
    it('nightstand', bedX - 0.44, -iz + 0.08, 0, story, '#695343'),
    it('nightstand', bedX + 0.44, -iz + 0.08, 0, story, '#695343'),
    it('studyDesk', -1.75, -1.45, 0, story, '#594432'),
    it('gamingChair', -1.75, -1.94, 0, story, '#44382e'),
    ...[-1.95, -1.58, -1.21].map(z => it('studyShelf', -3.01, z, Math.PI / 2, story, '#49392b')),
    it('armchair', -0.85, -1.05, -2.5, story, '#80644a'),
    it('lamp', -0.7, -0.92, 0, story),
    it('plant', -0.75, -2.13, 0, story),
    ...[-0.25, 0.12].map(x => it('wardrobe', x, -2.2, 0, story, '#9a8064')),
    ...[-1.65, -1.25].map(z => it('wardrobe', -0.36, z, Math.PI / 2, story, '#9a8064')),
    it('mirror', -0.45, -0.95, Math.PI / 2, story + 0.3),
    it('bathtub', 2.85 + HOME_EAST, -2.0, Math.PI / 2, story, '#f6f4ef'),
    it('toilet', 2.94 + HOME_EAST, -1.43, -Math.PI / 2, story, '#f4f2ee'),
    it('bathVanity', 2.475 + HOME_EAST, -0.88, Math.PI, story + 0.05, '#8d735a'),
    it('towelRack', 2.045 + HOME_EAST, -1.78, Math.PI / 2, story + 0.37), // S200：原本掛在東牆，那面是整片落地玻璃（z −2.0～−0.84）；移到西牆、淋浴間出口旁
    it('toiletPaper', 3.04 + HOME_EAST, -1.43, -Math.PI / 2, story + 0.22),
    it('smallPlant', 2.92 + HOME_EAST, -0.88, 0, story + 0.217), // 跟著檯面降到櫃子頂
    ...[2.3 + HOME_EAST, 2.65 + HOME_EAST].flatMap(x => [
      it('sink', x, -0.88, Math.PI, story + 0.09, '#f4f2ee'),
      it('mirror', x, -0.755, 0, story + 0.34) // 模型的玻璃面朝 +z：原本轉 π，背板朝浴室、看起來是一片棕色木板（S200）
    ]),
    // 一樓・獨立遊戲室（2026-11-20 使用者：擺放不合理、要遊戲片牆與歷代主機、通往車庫的門）：
    // 北牆西段電競桌（雙螢幕在 placeDeskGear）、主機立在桌旁地上；西牆四座書櫃是遊戲片牆（片盒在 fillGameWall）、北端留車庫門；
    // 東牆電視櫃放大電視與歷代主機、前面懶骨頭；南牆兩台街機
    it('gamingDesk', deskX, deskZ, Math.PI, 0, '#16161a'), // 黑色電競桌（2026-11-20 使用者：方向反了、不夠電競），桌緣紫藍燈條在 placeDeskGear
    it('gamingChair', chair.x, chair.z, Math.PI, 0, '#252833'), // 面向桌子（北）
    it('gamingPc', deskX + 0.5, -2.12, 0, 0),
    ...[-1.47, -1.24, -1.01, -0.78].map((z) => it('bookcaseOpen', -3.03, z, Math.PI / 2, 0)),
    it('tvBench', -0.92, -1.87, -Math.PI / 2, 0),
    it('gameTv', -0.93, -1.87, -Math.PI / 2, 0.12),
    it('gameConsole', -0.92, -2.08, -Math.PI / 2, 0.12),
    it('nes', -0.92, -1.66, -Math.PI / 2, 0.12),
    it('switchConsole', -0.9, -1.98, -Math.PI / 2, 0.12),
    it('atari', -0.92, -1.75, -Math.PI / 2, 0.12),
    it('controller', -0.95, -2.16, 0.4, 0.12),
    it('controller', -0.95, -1.6, -0.6, 0.12),
    it('beanbag', -1.42, -2.0, -Math.PI / 2 + 0.3, 0, '#17365d'),
    it('beanbag', -1.42, -1.7, -Math.PI / 2 - 0.3, 0, '#17365d'),
    // 二樓・西南：南牆書架（單人沙發椅、閱讀燈原本擺在樓梯上來的走道正中間，2026-11-19 使用者：路中間很奇怪，拿掉）
    // 後院：泳池東邊木平台三張躺椅（頭朝房子）、一把遮陽傘
    ...HOME_LOUNGERS.map((l) => it('yardLounger', l.x, l.z, 0, HOME_DECK_Y)),
    it('yardParasol', 2.8, D2 + 0.66, 0, HOME_DECK_Y),
    it('yardCat', 0, 0, 0, 0),
    it('bookshelf', -1.5, iz - 0.07, Math.PI, story),
    // 二樓樓梯口旁的開放起居角（2026-11-20 使用者：上樓不該直接進房間，要有開放空間）：靠西牆沙發、地毯、綠植
    it('loungeSofa', -2.95, 1.62, Math.PI / 2, story),
    it('rug', -2.3, 1.62, Math.PI / 2, story + 0.012),
    it('plant', -2.95, 2.15, 0, story)
  ];
}

const GAME_PURPLE = new THREE.Color('#8b5cf6');
const GAME_BLUE = new THREE.Color('#3b82f6');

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
  // 緩和的弧形淺灰紋，避免舊式隨機折線看起來像裂痕。
  for (const [y, bend, alpha, width] of [[92, 24, 0.16, 2.2], [248, -18, 0.12, 1.5], [405, 32, 0.1, 1.3]] as const) {
    ctx.strokeStyle = `rgba(122,126,132,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(-10, y);
    ctx.bezierCurveTo(74, y + bend, 156, y - bend * 0.45, 268, y + bend * 0.25);
    ctx.stroke();
  }
  marbleTex = new THREE.CanvasTexture(c);
  marbleTex.colorSpace = THREE.SRGBColorSpace;
  return marbleTex;
}

export function makeHomeView(home: Home, arcades = new HomeArcades(), futureLook = false): HomeView {
  const root = new THREE.Group();
  root.position.set(home.center.x, 0, home.center.z);

  const mats = new Map<string, THREE.MeshLambertMaterial>();
  // S223 靠近發光的材質：emissive 原值記在 userData.glowBase
  const glowMats: Record<HomeGlowKind, (THREE.MeshLambertMaterial | THREE.MeshStandardMaterial)[]> = { notebook: [], calc: [] };
  const halos: Record<HomeGlowKind, THREE.Mesh[]> = { notebook: [], calc: [] };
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
  const E = HOME_EAST; // S186 東牆往東推；整片寬的東西寬 W + E、中心在 E / 2
  const R = W / 2 + E; // 東牆中線
  const KW = HOME_KITCHEN_WINDOW;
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
  const lawnSouth = D / 2 + 1.5; // 草坪往南包住泳池木平台
  const yard = new Set<THREE.Object3D>([addBox(W + E + 0.9, 0.015, lawnSouth - lawnNorth, '#4d7c43', E / 2, 0, (lawnNorth + lawnSouth) / 2, false)]);
  for (const sz of [-3.25, -2.95, -2.65]) {
    yard.add(addBox(0.95, 0.025, 0.28, '#d6d3cb', 0, 0.005, sz, false));
  }

  // 2. 屋內溫馨木質地板與客廳地毯
  addBox(W + E, 0.04, D, '#e4e1db', E / 2, 0, 0, false); // 淺灰拋光石材地板（參考使用者給的豪宅照片；地毯改用模型）

  // 3. 兩層外牆。北牆只在一樓留門，門以上是牆。
  // 外殼（牆、屋頂、窗、門）記在 boxShell：外觀換成 Kenney 住宅後，人在屋外只畫 Kenney 模型、在屋裡只畫這些（setInside）
  const boxShell: THREE.Object3D[] = [
    // 北面二樓兩扇全高玻璃；一樓門洞上方保留橫樑。
    addBox(sideW, story, T, '#f2f1ee', -(doorW / 2 + sideW / 2), 0, -D / 2),
    // 北牆一樓東段：S186 廚房窗（HOME_KITCHEN_WINDOW）把牆拆成左、右、窗台下、窗頂上四塊
    addBox(KW.x0 - doorW / 2, story, T, '#f2f1ee', (doorW / 2 + KW.x0) / 2, 0, -D / 2),
    addBox(R - KW.x1, story, T, '#f2f1ee', (KW.x1 + R) / 2, 0, -D / 2),
    addBox(KW.x1 - KW.x0, KW.y0, T, '#f2f1ee', (KW.x0 + KW.x1) / 2, 0, -D / 2),
    addBox(KW.x1 - KW.x0, story - KW.y1, T, '#f2f1ee', (KW.x0 + KW.x1) / 2, KW.y1, -D / 2),
    ...([-2.12, 2.12] as const).flatMap((cx) => {
      const winW = 1.24;
      const wallL = cx < 0 ? -W / 2 : doorW / 2;
      const wallR = cx < 0 ? -doorW / 2 : R;
      const winL = cx - winW / 2;
      const winR = cx + winW / 2;
      const leftW = winL - wallL;
      const rightW = wallR - winR;
      return [
        addBox(leftW, HOME_H - story, T, '#f2f1ee', (wallL + winL) / 2, story, -D / 2),
        addBox(rightW, HOME_H - story, T, '#f2f1ee', (winR + wallR) / 2, story, -D / 2)
      ];
    }),
    addBox(doorW, H - doorH, T, '#f2f1ee', 0, doorH, -D / 2),
    addBox(doorW + 0.12, 0.08, T + 0.02, '#78716c', 0, doorH - 0.02, -D / 2),
    // 南牆：通往泳池的折疊門開口 HOME_POOL_DOOR（2026-11-27 往西加寬；原本左段寬度寫成 R − 1.3、蓋到一部分開口）
    addBox(HOME_POOL_DOOR.x0 + W / 2, H, T, '#f2f1ee', (-W / 2 + HOME_POOL_DOOR.x0) / 2, 0, D / 2),
    addBox(1.65 - HOME_POOL_DOOR.x1, H, T, '#f2f1ee', (HOME_POOL_DOOR.x1 + 1.65) / 2, 0, D / 2),
    addBox(R-2.85, H, T, '#f2f1ee', (R+2.85)/2, 0, D / 2),
    // 西牆：樓梯底下留車庫門（HOME_GARAGE_DOOR，2026-11-20 使用者指定），門洞上方是牆
    addBox(T, H, HOME_GARAGE_DOOR.z0 + D / 2, '#ecebe7', -W / 2, 0, (-D / 2 + HOME_GARAGE_DOOR.z0) / 2),
    addBox(T, H, D / 2 - HOME_GARAGE_DOOR.z1, '#ecebe7', -W / 2, 0, (HOME_GARAGE_DOOR.z1 + D / 2) / 2),
    addBox(T, H - HOME_GARAGE_DOOR.h, HOME_GARAGE_DOOR.z1 - HOME_GARAGE_DOOR.z0, '#ecebe7', -W / 2, HOME_GARAGE_DOOR.h, (HOME_GARAGE_DOOR.z0 + HOME_GARAGE_DOOR.z1) / 2), // 車庫門在樓梯底下，門洞約 2.3 公尺高
    addBox(T, story, D/2+0.2, '#ecebe7', R, 0, (-D/2+0.2)/2),
    addBox(T, HOME_H - story, 0.4, '#ecebe7', R, story, -2.2),
    addBox(T, HOME_H - story, 1.04, '#ecebe7', R, story, -0.32),
    addBox(T, H, D/2-1.65, '#ecebe7', R, 0, (D/2+1.65)/2),
    addBox(T, H-0.75, 1.45, '#ecebe7', R, 0.75, 0.925),
    addBox(T, 0.04, 1.45, '#44484c', R, 0.25, 0.925)
  ];
  const interior = new THREE.Group();
  arcades.attach(interior);
  // S186 Kitchen v2.18 原版廚房常駐（櫥櫃、水槽、爐區、延長中島、雙格暫放、盤墊、高腳椅），料理狀態只動食材與動畫
  const kitchenStage = buildKitchenStage();
  root.add(kitchenStage.root);
  const islandZ = ISLAND_PREP_Z;

  const cookingRingGeometry = new THREE.RingGeometry(0.16, 0.185, 32);
  // 光圈只給料理中的人（2026-11-24 使用者）；八個食材籃各一個小光圈
  const cookingRings = [{ ...COOKING_START, id: 'start' }, ...COOKING_STATIONS, ...KITCHEN_BINS.map(b => ({ id: 'supply', name: b.kind as string, ...b.front }))].map(station => {
    const ring = new THREE.Mesh(cookingRingGeometry, new THREE.MeshBasicMaterial({
      color: '#36d888', transparent: true, opacity: 0.24, depthWrite: false
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(station.x, 0.046, station.z);
    ring.visible = false;
    ring.userData.base = station.id === 'supply' ? 0.45 : 1;
    ring.scale.setScalar(ring.userData.base);
    ring.renderOrder = 3;
    interior.add(ring);
    // v2.18 光圈底下的淡光暈（buildInteractionRings 的 glow）
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.155 * ring.userData.base, 40), new THREE.MeshBasicMaterial({ color: '#86d9a6', transparent: true, opacity: 0, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(station.x, 0.044, station.z);
    glow.renderOrder = 2;
    glow.visible = false;
    interior.add(glow);
    return { station, ring, glow };
  });
  // v2.18 砧板、刀具與有鍋底和把手的煎鍋。
  const knife = new THREE.Group();
  const knifeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.025, 0.005), mat('#c5c9cc'));
  const knifeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.012), mat('#333033'));
  knifeHandle.position.x = 0.06;
  knife.add(knifeBlade, knifeHandle);
  knife.position.set(ISLAND_PREP_X + 0.07, 0.29, islandZ + 0.02);
  interior.add(knife);
  const stovePan = new THREE.Group();
  const panShell = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.062, 0.025, 24, 1, true), mat('#55595d'));
  panShell.material = new THREE.MeshLambertMaterial({ color: '#55595d', side: THREE.DoubleSide });
  const panBase = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.062, 0.01, 24), mat('#282f34'));
  panBase.position.y = -0.009;
  const panHandle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.016, 0.11), mat('#49494a'));
  panHandle.position.z = 0.117;
  stovePan.add(panShell, panBase, panHandle);
  stovePan.position.set(KITCHEN_PAN.x, 0.278, KITCHEN_PAN.z);
  interior.add(stovePan);
  const steam = Array.from({ length: 5 }, (_, i) => {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.012 + 0.002 * i, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#edf0e8', transparent: true, opacity: 0, depthWrite: false }));
    stovePan.add(puff);
    return puff;
  });
  const cookingPositions = [
    [ISLAND_PREP_X, ISLAND_PREP_Z],
    [KITCHEN_PAN.x, KITCHEN_PAN.z],
    [ISLAND_STAGING_X - STAGING_SLOT_DX, ISLAND_STAGING_Z],
    [ISLAND_STAGING_X + STAGING_SLOT_DX, ISLAND_STAGING_Z],
    ...ISLAND_PLATES_X.map(x => [x, ISLAND_PLATES_Z] as const)
  ];
  // 空盤照 v2.18 makePlateMesh：白色圓盤（Kenney plate-dinner 本身盛著菜，不能當空盤）
  const plateGeometry = new THREE.CylinderGeometry(0.235 * KH, 0.235 * KH, 0.035 * KS, 28);
  const plateMaterial = new THREE.MeshLambertMaterial({ color: '#fffaf4' });
  const plateDisc = () => {
    const m = new THREE.Mesh(plateGeometry, plateMaterial);
    m.position.y = 0.035 * KS / 2;
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const cookingFoodModels = new Map<string, THREE.Object3D>();
  {
    // 手上的髒盤（key 沿用 'plate-dinner'，CityScene／useHomeCookingRoom 照這個名字拿）：原版圓盤染成用過的顏色
    const dirty = new THREE.Group();
    const disc = new THREE.Mesh(plateGeometry, new THREE.MeshLambertMaterial({ color: '#d8cfbd' }));
    disc.position.y = 0.035 * KS / 2;
    dirty.add(disc);
    cookingFoodModels.set('plate-dinner', dirty);
  }
  const dinnerPlates = ISLAND_PLATES_X.map(x => {
    const plate = new THREE.Group();
    plate.position.set(x, 0.253, ISLAND_PLATES_Z);
    plate.add(plateDisc());
    plate.visible = false;
    interior.add(plate);
    return plate;
  });
  const cookingFoodSlots = cookingPositions.map(([x, z]) => {
    const slot = new THREE.Group();
    slot.position.set(x!, 0.27, z!);
    interior.add(slot);
    return slot;
  });
  const binFood = KITCHEN_BINS.map(bin => {
    const slot = new THREE.Group();
    slot.position.set(bin.x, 0.274, bin.z);
    slot.visible = false;
    interior.add(slot);
    return slot;
  });
  // v2.18 工作站進度條（buildStationProgress／updateStationProgress 照搬）：切菜、煎煮（快焦變橘、焦了變紅、熟了打勾）、組裝、洗碗
  const progressBars = new Map<'prep' | 'stove' | 'sink' | 'plate', { sprite: THREE.Sprite; texture: THREE.CanvasTexture; ctx: CanvasRenderingContext2D; last: string }>();
  for (const kind of ['prep', 'stove', 'sink', 'plate'] as const) {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }));
    sprite.scale.set(0.94 * KH, 0.225 * KH, 1);
    sprite.renderOrder = 35;
    sprite.visible = false;
    interior.add(sprite);
    progressBars.set(kind, { sprite, texture, ctx, last: '' });
  }
  const updateCookingProgress = (cooking: HomeCooking) => {
    const g = cooking.game;
    const pan = g.pan;
    const cookedAt = pan ? ingredients[pan.kind].seconds : 1;
    const burnSoon = !!pan && pan.stage === 'cooked' && g.frying >= cookedAt + g.burnGraceSeconds * 0.72;
    const on = cooking.active && g.phase === 'playing';
    const cfg = {
      prep: { show: on && g.prep?.stage === 'raw', ratio: Math.min(1, g.chopping / 1.6), state: 'work', at: [ISLAND_PREP_X, 0.42, ISLAND_PREP_Z] },
      stove: { show: on && !!pan, ratio: pan?.stage === 'cooked' || pan?.stage === 'burnt' ? 1 : Math.min(1, g.frying / cookedAt), state: pan?.stage === 'burnt' ? 'burnt' : burnSoon ? 'danger' : pan?.stage === 'cooked' ? 'ready' : 'work', at: [KITCHEN_PAN.x, 0.42, KITCHEN_PAN.z] },
      sink: { show: on && g.washing, ratio: Math.min(1, g.washingProgress / g.washSeconds), state: 'work', at: [KITCHEN_SINK.x, 0.42, KITCHEN_SINK.z] },
      plate: { show: on && g.order.assembly && g.ingredientsReady && !g.assembled, ratio: Math.min(1, g.assemblyProgress), state: 'work', at: [ISLAND_PLATES_X[g.selectedOrderSlot] ?? ISLAND_PLATES_X[0], 0.4, ISLAND_PLATES_Z] }
    } as const;
    for (const [kind, bar] of progressBars) {
      const c = cfg[kind];
      bar.sprite.visible = !!c.show;
      if (!c.show) continue;
      bar.sprite.position.set(c.at[0], c.at[1], c.at[2]);
      const ratio = Math.max(0, Math.min(1, c.ratio));
      const key = `${c.state}:${Math.round(ratio * 70)}`;
      if (key === bar.last) continue;
      bar.last = key;
      const ctx = bar.ctx;
      const round = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
      ctx.clearRect(0, 0, 400, 96);
      ctx.fillStyle = 'rgba(28,42,39,.87)'; round(10, 18, 380, 60, 24); ctx.fill();
      ctx.fillStyle = '#f8f6e7'; round(19, 28, 362, 40, 18); ctx.fill();
      ctx.fillStyle = '#53635c'; round(24, 33, 352, 30, 14); ctx.fill();
      const accent = c.state === 'burnt' ? '#e36555' : c.state === 'danger' ? '#ed8d4b' : c.state === 'ready' ? '#66d88d' : '#80d9a5';
      if (ratio > 0) { ctx.fillStyle = accent; round(27, 36, Math.max(7, 346 * ratio), 24, 11); ctx.fill(); }
      if (c.state === 'ready' || c.state === 'burnt' || c.state === 'danger') {
        ctx.fillStyle = '#213b32'; ctx.beginPath(); ctx.arc(351, 48, 19, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 29px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(c.state === 'ready' ? '✓' : '!', 351, 47);
      }
      bar.texture.needsUpdate = true;
    }
  };
  // v2.18 引導箭頭（buildGuideArrow 照搬）：教學指的工作站上方一支黃色箭頭，上下浮動、慢慢轉；食材步驟指缺的那一籃
  const guideArrow = new THREE.Group();
  {
    const yellow = new THREE.MeshBasicMaterial({ color: '#ffc34c', depthTest: false, transparent: true, opacity: 0.97 });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.4, 5), yellow);
    cone.rotation.z = Math.PI;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.32, 8), yellow);
    stem.position.y = 0.33;
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), yellow);
    top.position.y = 0.54;
    for (const m of [cone, stem, top]) { m.renderOrder = 20; guideArrow.add(m); }
    guideArrow.scale.set(KH * 1.8, KS * 1.8, KH * 1.8); // 城市鏡頭比原版遠，照原版比例只有約 10 公分看不清楚
    guideArrow.visible = false;
    interior.add(guideArrow);
  }
  // v2.18 出餐（showServedPlate）：完成一單時餐桌上出現白盤加那道菜，回收時間（returnDelaySeconds）到了收走、變成回收區的髒盤
  const served = new THREE.Group();
  served.visible = false;
  {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.33 * KH, 0.33 * KH, 0.04 * KS, 32), plateMaterial);
    plate.position.y = 0.02 * KS;
    served.add(plate);
  }
  const servedDish = new THREE.Group();
  servedDish.position.y = 0.03 * KS;
  served.add(servedDish);
  served.position.set(home.notebookSpot.x - home.center.x - 0.22, 0.2, home.notebookSpot.z - home.center.z); // 長餐桌左段，避開筆記本
  interior.add(served);
  let servedCount = -1;
  let servedUntil = 0;
  // v2.18 盤子實體（refreshFoodVisuals 的 dishVisual、buildWashCelebration 照搬，原版座標、跟家具同一個縮放）：
  // 水槽左邊乾淨盤架（最多 5 個）、右邊回收托盤加髒盤疊、水槽裡待洗的盤、洗碗中的泡泡、洗完一個盤子浮起來的慶祝
  const dishVisual = new THREE.Group();
  dishVisual.position.set(kitchenStage.root.position.x, 0, kitchenStage.root.position.z);
  dishVisual.scale.copy(kitchenStage.root.scale);
  interior.add(dishVisual);
  let dishKey = '';
  const dishMat = (c: string) => new THREE.MeshLambertMaterial({ color: c });
  const refreshDishes = (cooking: HomeCooking) => {
    const g = cooking.game;
    const key = cooking.active ? `${g.cleanPlates}:${g.dirtyPlates}:${g.sinkPlates}:${g.washing}` : '';
    if (key === dishKey) return;
    dishKey = key;
    for (const o of [...dishVisual.children]) { dishVisual.remove(o); (o as THREE.Mesh).geometry?.dispose(); }
    if (!cooking.active) return;
    const add = (m: THREE.Mesh, x: number, y: number, z: number) => { m.position.set(x, y, z); dishVisual.add(m); return m; };
    add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.035, 0.28), dishMat('#b78f62')), -1.53, 0.98, -3.49);
    for (let i = 0; i < Math.min(g.cleanPlates, 5); i++) add(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.022, 24), dishMat('#fafaf2')), -1.53, 1.015 + i * 0.027, -3.49);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.36), dishMat('#94704f')), -0.18, 0.99, -3.49);
    add(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 28), dishMat('#b77b59')), -0.18, 1.025, -3.49).rotation.x = Math.PI / 2;
    const stain = (r: number, c: string, x: number, y: number, z: number) => {
      const m = add(new THREE.Mesh(new THREE.CircleGeometry(r, 14), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })), x, y, z);
      m.rotation.x = -Math.PI / 2;
    };
    for (let i = 0; i < Math.min(g.dirtyPlates, 5); i++) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.023, 28), dishMat('#c9ac87')), -0.18, 1.043 + i * 0.029, -3.49);
      stain(0.058, '#ab7957', -0.17, 1.056 + i * 0.029, -3.48);
    }
    for (let i = 0; i < Math.min(g.sinkPlates, 4); i++) {
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.018, 24), dishMat('#ddd7c4')), -0.85, 0.948 + i * 0.023, -3.54);
      stain(0.043, '#ab8066', -0.84, 0.96 + i * 0.023, -3.54);
    }
    if (g.washing) for (let i = 0; i < 7; i++) {
      add(new THREE.Mesh(new THREE.SphereGeometry(0.035 + (i % 3) * 0.012, 8, 6), new THREE.MeshLambertMaterial({ color: '#deffff', transparent: true, opacity: 0.7 })), -0.95 + (i % 3) * 0.11, 1.04 + (i % 2) * 0.08, -3.48 + Math.floor(i / 3) * 0.07);
    }
  };
  const washCelebration = new THREE.Group();
  {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.034, 28), dishMat('#fffdf2'));
    plate.rotation.x = 0.27;
    washCelebration.add(plate);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffe3a0' : '#a6f4d7' }));
      star.position.set(Math.cos(a) * 0.35, Math.sin(a) * 0.25, Math.sin(a) * 0.15);
      washCelebration.add(star);
    }
    washCelebration.position.set(-0.85, 1.48, -3.46);
    washCelebration.visible = false;
  }
  const washGroup = new THREE.Group(); // 慶祝跟盤子同一個縮放，但不能被 refreshDishes 清掉
  washGroup.position.copy(dishVisual.position);
  washGroup.scale.copy(dishVisual.scale);
  washGroup.add(washCelebration);
  interior.add(washGroup);
  let washUntil = 0;
  let washSerial = -1;
  const tossedFood = new THREE.Group();
  const droppedFood = Array.from({ length: 10 }, () => new THREE.Group());
  tossedFood.visible = false;
  droppedFood.forEach(slot => { slot.visible = false; interior.add(slot); });
  interior.add(tossedFood);
  const putFoodModel = (group: THREE.Group, item: { kind: string; stage: string }, finished = false) => {
    const model = cookingFoodModels.get(finished ? item.kind : `${item.kind}_${item.stage === 'burnt' ? 'cooked' : item.stage}`);
    if (group.userData.model === model) return;
    group.clear();
    if (model) group.add(model.clone());
    group.userData.model = model;
  };
  let cookingFoodRequested = false;
  const loadCookingFood = () => {
    if (cookingFoodRequested) return;
    cookingFoodRequested = true;
    const loader = gltfLoader();
    const models = [
      'egg_cooked', 'egg_raw', 'lettuce_chopped', 'lettuce_raw', 'mushroom_chopped', 'mushroom_cooked',
      'mushroom_raw', 'onion_chopped', 'onion_cooked', 'onion_raw', 'patty_cooked', 'patty_raw',
      'tomato_chopped', 'tomato_raw', 'bun_raw', 'cheese_raw', ...dishes.map(dish => dish.finalModel)
    ];
    for (const id of models) {
      void loader.loadAsync(`${import.meta.env.BASE_URL}models/home-cooking/${id}.glb`).then(({ scene }) => {
        const box = new THREE.Box3().setFromObject(scene);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale = 0.11 / Math.max(size.x, size.z, 0.001);
        const model = new THREE.Group();
        scene.scale.multiplyScalar(scale);
        scene.position.addScaledVector(new THREE.Vector3(-center.x, -box.min.y, -center.z), scale);
        model.add(scene);
        cookingFoodModels.set(id, model);
      }).catch(() => { /* 保留原本的色彩提示。 */ });
    }
  };


  // 外觀（2026-11-20 使用者選 A：外觀改成自己蓋的牆體、跟屋內完全對齊）：原本套的 Luxury Beach House 模型裡真正的房子只有北半邊
  // （約 13.5 × 8.6 公尺），屋內照整個模型外框做，房間有一半蓋在泳池木平台上，南牆落地窗跑到泳池邊。現在外牆就是 boxShell 那些牆，
  // 外面再加德國／加州現代風的細節：白色方塊、黑框落地玻璃、平屋頂深色飾邊、二樓露臺玻璃欄杆、西翼車庫、南邊泳池。都是建築面
  const exterior = new THREE.Group();
  root.add(exterior);
  let inside = false;
  let peek = false; // 從後院平台往屋裡看（2026-11-27 使用者截圖：透過落地窗看進去屋裡是空的）：只畫屋內，不動屋內的燈光與調暗
  const applyInside = () => {
    interior.visible = inside || peek;
  };
  // S199：寵物豬的一樓飼料盆／水碗、電視旁專屬小圓墊、粉紅小豬與沙發旁 OIIA 貓咪 3D 模型
  {
    const bx = home.pigBowlSpot.x - home.center.x;
    const bz = home.pigBowlSpot.z - home.center.z;
    const matPad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.008, 0.44), mat('#cbd5e1'));
    matPad.position.set(bx - 0.14, 0.044, bz);
    matPad.receiveShadow = true;
    interior.add(matPad);
    // 粉紅飼料盆 + 飼料顆粒
    const foodBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.036, 16), mat('#f472b6'));
    foodBowl.position.set(bx - 0.14, 0.062, bz - 0.1);
    foodBowl.castShadow = true;
    const kibble = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 14), mat('#78350f'));
    kibble.position.set(bx - 0.14, 0.076, bz - 0.1);
    interior.add(foodBowl, kibble);
    // 水藍色水碗 + 清水面
    const waterBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.036, 16), mat('#38bdf8'));
    waterBowl.position.set(bx - 0.14, 0.062, bz + 0.1);
    waterBowl.castShadow = true;
    const waterSurface = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.008, 14), new THREE.MeshBasicMaterial({ color: '#bae6fd' }));
    waterSurface.position.set(bx - 0.14, 0.075, bz + 0.1);
    interior.add(waterBowl, waterSurface);

    // 客廳電視旁專屬小圓墊（放大配合 2 倍體型小豬，有人坐沙發時會來這裡躺著陪看）
    const tx = home.pigTvSpot.x - home.center.x;
    const tz = home.pigTvSpot.z - home.center.z;
    const cushionBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.034, 22), mat('#fbcfe8'));
    cushionBase.position.set(tx, 0.057, tz);
    cushionBase.receiveShadow = true;
    const cushionRim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.032, 10, 26), mat('#f9a8d4'));
    cushionRim.rotation.x = Math.PI / 2;
    cushionRim.position.set(tx, 0.076, tz);
    cushionRim.castShadow = true;
    interior.add(cushionBase, cushionRim);
  }
  const pigView = makeHomePigView();
  root.add(pigView.root); // S202：豬會跑到後院，不能掛在人在屋外就藏起來的 interior
  const catView = makeHomeCatView();
  interior.add(catView.root);
  const ext = (w: number, h: number, d: number, color: string, x: number, y: number, z: number, glow = false) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow ? new THREE.MeshBasicMaterial({ color }) : mat(color));
    m.position.set(x, y + h / 2, z);
    m.castShadow = !glow;
    m.receiveShadow = true;
    exterior.add(m);
    return m;
  };
  const glassMat = new THREE.MeshLambertMaterial({ color: '#9fc4d6', transparent: true, opacity: 0.45, depthWrite: false });
  // 通往泳池的折疊門（2026-11-27 使用者選折疊門）：6 片一樓高的玻璃，左右各 3 片像手風琴一樣往屋內摺到兩側；
  // poolFold 0 關、1 開，updateTime 照 poolFoldTarget 約 0.6 秒動完
  let poolPanels: { group: THREE.Group; side: 1 | -1; k: number }[] = [];
  let poolFold = 0;
  let poolFoldTarget = 0;
  let poolFoldAt: number | null = null;
  const placePoolPanels = () => {
    const w = HOME_POOL_DOOR.x1 - HOME_POOL_DOOR.x0;
    const pw = w / 6;
    const a = poolFold * (Math.PI / 2 - 0.12); // 摺到快垂直，留一點角度看得出是一疊
    for (const { group, side, k } of poolPanels) {
      const jamb = side === 1 ? HOME_POOL_DOOR.x0 + 0.015 : HOME_POOL_DOOR.x1 - 0.015;
      const dx = side * pw * Math.cos(a);
      const dz = -pw * Math.sin(a); // 往屋內（−z）摺
      const x0 = jamb + k * dx;
      const z0 = D / 2 + (k % 2 === 1 ? dz : 0);
      const ez = k % 2 === 1 ? -dz : dz; // 一片往內、下一片往外，手風琴鋸齒
      group.position.set(x0 + dx / 2, 0, z0 + ez / 2);
      group.rotation.y = Math.atan2(-ez, dx);
    }
  };
  const pane = (w: number, h: number, x: number, y: number, z: number, along: 'x' | 'z') => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(along === 'x' ? w : 0.01, h, along === 'x' ? 0.01 : w), glassMat);
    m.position.set(x, y + h / 2, z);
    exterior.add(m);
    return m;
  };
  const FRAME = '#1f2226';
  {
    // S186 一樓北牆廚房窗：玻璃與外框（牆在 boxShell 拆好了）
    const kw = KW.x1 - KW.x0, kh = KW.y1 - KW.y0, kx = (KW.x0 + KW.x1) / 2, kz = -D / 2 - T / 2 - 0.01;
    pane(kw, kh, kx, KW.y0, -D / 2, 'x');
    for (const x of [KW.x0, KW.x1]) ext(0.035, kh, 0.04, FRAME, x, KW.y0, kz);
    ext(kw, 0.035, 0.04, FRAME, kx, KW.y0, kz);
    ext(kw, 0.035, 0.04, FRAME, kx, KW.y1 - 0.035, kz);
    ext(0.018, kh, 0.04, FRAME, kx, KW.y0, kz);
  }
  const oz = -D / 2 - T / 2; // 北面外牆面
  const sz = D / 2 + T / 2; // 南面外牆面
  // 平屋頂：深色飾邊（女兒牆）蓋住原本的方塊屋頂，屋頂上一塊淺灰面
  ext(W + E + 0.3, 0.12, D + 0.3, '#2b2e33', E / 2, H, 0);
  ext(W + E + 0.1, 0.02, D + 0.1, '#c9c7c1', E / 2, H + 0.12, 0);
  // 樓層之間一道深色腰帶（看得出是兩層）
  ext(W + E + T + 0.02, 0.06, 0.02, '#2b2e33', E / 2, story - 0.03, oz - 0.01);
  ext(W + E + T + 0.02, 0.06, 0.02, '#2b2e33', E / 2, story - 0.03, sz + 0.01);
  ext(0.02, 0.06, D + T, '#2b2e33', R + T / 2 + 0.01, story - 0.03, 0);
  // 北面：書房與主臥各一組落地窗，內外雙層玻璃讓屋內也能看到庭院。
  for (const x of [-2.12, 2.12]) {
    const winW = 1.24;
    pane(winW - 0.07, HOME_H - story - 0.06, x, story + 0.03, -D / 2, 'x');
    const frameZ = oz - 0.01;
    ext(0.035, HOME_H - story, 0.04, FRAME, x - winW / 2, story, frameZ);
    ext(0.035, HOME_H - story, 0.04, FRAME, x + winW / 2, story, frameZ);
    ext(winW, 0.035, 0.04, FRAME, x, story, frameZ);
    ext(winW, 0.035, 0.04, FRAME, x, HOME_H - 0.035, frameZ);
    ext(0.018, HOME_H - story, 0.04, FRAME, x, story, frameZ);
  }
  for (const x of [-1.25, 1.25, 2.4]) {
    ext(0.5, 0.48, 0.015, FRAME, x, 0.1, oz - 0.008);
    pane(0.44, 0.42, x, 0.13, oz - 0.018, 'x');
  }
  // 南面：一樓兩處開口裝整面落地玻璃（牆體在 boxShell 已經留開口，碰撞照舊擋），二樓露臺
  for (const [x0, x1] of [[HOME_POOL_DOOR.x0, HOME_POOL_DOOR.x1], [1.65, 2.85]] as const) {
    const w = x1 - x0;
    const cx = (x0 + x1) / 2;
    if (x0 < 0) {
      // 折疊門 6 片（一樓高），門上方到屋頂是固定玻璃
      const pw = w / 6;
      for (const side of [1, -1] as const) {
        for (let k = 0; k < 3; k++) {
          const group = new THREE.Group();
          const glass = new THREE.Mesh(new THREE.BoxGeometry(pw - 0.012, story - 0.05, 0.012), glassMat);
          glass.position.y = (story - 0.03) / 2;
          group.add(glass);
          for (const dx of [-pw / 2, pw / 2]) {
            const stile = new THREE.Mesh(new THREE.BoxGeometry(0.016, story - 0.03, 0.024), mat(FRAME));
            stile.position.set(dx, (story - 0.03) / 2, 0);
            group.add(stile);
          }
          for (const y of [0.012, story - 0.042]) {
            const rail = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.024, 0.024), mat(FRAME));
            rail.position.y = y;
            group.add(rail);
          }
          exterior.add(group);
          poolPanels.push({ group, side, k });
        }
      }
      placePoolPanels();
      // 門上方：原本那塊（x −1.3～−0.3）照舊是到屋頂的玻璃，往西加寬的那段二樓保留實牆（二樓房間的南牆）；放進 boxShell 才不會在屋外被藏起來
      pane(-0.3 - -1.3, H - story - 0.02, -0.8, story, D / 2, 'x');
      boxShell.push(addBox(-1.3 - x0, H - story, T, '#f2f1ee', (x0 + -1.3) / 2, story, D / 2));
      ext(w, 0.02, 0.06, FRAME, cx, 0, D / 2); // 地上的軌道
    } else pane(w, H - 0.02, cx, 0, D / 2, 'x');
    ext(0.025, H, 0.03, FRAME, x0, 0, D / 2);
    ext(0.025, H, 0.03, FRAME, x1, 0, D / 2);
    if (x0 > 0) ext(0.025, H, 0.03, FRAME, cx, 0, D / 2); // 折疊門那個開口中間不立柱
    ext(w, 0.025, 0.03, FRAME, cx, story - 0.03, D / 2);
  }
  // 二樓南面露臺：從牆面伸出的平台加玻璃欄杆（只是外觀，人走不出去）
  ext(W * 0.7, 0.05, 0.42, '#e9e7e2', 0.4, story - 0.05, sz + 0.21);
  pane(W * 0.7, 0.24, 0.4, story, sz + 0.41, 'x');
  ext(W * 0.7, 0.012, 0.015, FRAME, 0.4, story + 0.24, sz + 0.41);
  // 東面：浴室整片落地窗可透出室內，保留腰線與窄框。
  pane(1.45, 0.73, R + T / 2 + 0.005, 0, 0.925, 'z');
  const eastX = R + T / 2 + 0.018;
  const bathWinZ = -1.42;
  pane(1.16, HOME_H - story - 0.06, eastX, story + 0.03, bathWinZ, 'z');
  ext(0.04, HOME_H - story, 0.04, FRAME, R + T / 2 + 0.01, story, bathWinZ - 0.6);
  ext(0.04, HOME_H - story, 0.04, FRAME, R + T / 2 + 0.01, story, bathWinZ + 0.6);
  ext(0.04, 0.035, 1.2, FRAME, R + T / 2 + 0.01, story, bathWinZ);
  ext(0.04, 0.035, 1.2, FRAME, R + T / 2 + 0.01, HOME_H - 0.035, bathWinZ);
  ext(0.04, HOME_H - story, 0.018, FRAME, R + T / 2 + 0.01, story, bathWinZ);
  // 東北角一道木紋直條外牆（參考照片的木格柵，跟白牆對比）
  ext(0.012, H - 0.02, 0.38, '#8a6a4c', R + T / 2 + 0.006, 0, -2.21); // 只留窗戶北邊的牆角：原本 1.1 寬（z −2.4～−1.3）從外面蓋住半扇主浴落地窗（z −2.0～−0.84）

  // 主屋通車庫的雙開門（2026-12-02 使用者：門太小、不像門）：深色門框加兩扇木紋門板與門把，有人走近往車庫那側打開（setInnerDoor）
  const innerLeaves: THREE.Group[] = [];
  {
    const { z0: dz0, z1: dz1, h: dh } = HOME_GARAGE_DOOR;
    const x = -W / 2;
    for (const z of [dz0, dz1]) ext(T + 0.03, dh + 0.03, 0.03, '#2b2420', x, 0, z);
    ext(T + 0.03, 0.035, dz1 - dz0 + 0.06, '#2b2420', x, dh, (dz0 + dz1) / 2);
    const leafW = (dz1 - dz0) / 2 - 0.006;
    const wood = mat('#7a5534');
    const inset = mat('#6a4a2e');
    const knob = new THREE.MeshLambertMaterial({ color: '#c9b37a' });
    for (const side of [-1, 1] as const) {
      // 門軸在兩側門框：北扇繞 dz0、南扇繞 dz1
      const pivot = new THREE.Group();
      pivot.position.set(x - T / 2 - 0.01, 0.005, side < 0 ? dz0 + 0.006 : dz1 - 0.006);
      pivot.userData.side = side;
      exterior.add(pivot);
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.03, dh - 0.01, leafW), wood);
      leaf.position.set(0, (dh - 0.01) / 2, -side * leafW / 2);
      leaf.castShadow = true;
      pivot.add(leaf);
      for (const y of [0.18, 0.44]) {
        // 門板上下兩塊凹框（兩面都有）
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.2, leafW - 0.06), inset);
        p.position.set(0, y, -side * leafW / 2);
        pivot.add(p);
      }
      const k = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.03), knob);
      k.position.set(0, 0.3, -side * (leafW - 0.04));
      pivot.add(k);
      innerLeaves.push(pivot);
    }
  }
  // 車庫門門檻：主屋地板只鋪到 −W/2、車庫地坪從牆外開始，門洞底下有一條縫看得到草地（2026-11-20 使用者截圖）
  ext(T + 0.02, 0.04, HOME_GARAGE_DOOR.z1 - HOME_GARAGE_DOOR.z0, '#cfccc6', -W / 2, 0, (HOME_GARAGE_DOOR.z0 + HOME_GARAGE_DOOR.z1) / 2);
  // 四個外牆角補實（北、南牆只做到西 −W/2、東 R，東西牆在中線上，牆角缺一塊 T/2 × T/2，從車庫看得到外面的細縫）
  for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) ext(T, H, T, '#f2f1ee', sx > 0 ? R : -W / 2, 0, (sz2 * D) / 2);
  // 西翼車庫：跟主屋同一個白色量體、平屋頂，正面（北）一扇橫條木紋車庫門跟大門並排，車庫門兩側壁燈
  const garage = home.garage;
  const gx0 = garage.minX - home.center.x;
  const gx1 = garage.maxX - home.center.x;
  const gz0 = garage.minZ - home.center.z;
  const gz1 = garage.maxZ - home.center.z;
  const gw = gx1 - gx0;
  const gd = gz1 - gz0;
  const gcx = (gx0 + gx1) / 2;
  const gcz = (gz0 + gz1) / 2;
  const GH = HOME_GARAGE_H; // 挑高（2026-12-01 使用者）
  // 車庫亮面地坪：升降平台（S222，原本 S201 的改裝區）那塊挖開成井口，四周拼起來
  const lb = home.garageBay;
  const lx0 = lb.minX - home.center.x, lx1 = lb.maxX - home.center.x, lz0 = lb.minZ - home.center.z, lz1 = lb.maxZ - home.center.z;
  {
    const F = '#b9bcbf';
    ext(gw, 0.02, lz0 - gz0, F, gcx, 0, (gz0 + lz0) / 2);
    ext(gw, 0.02, gz1 - lz1, F, gcx, 0, (lz1 + gz1) / 2);
    ext(lx0 - gx0, 0.02, lz1 - lz0, F, (gx0 + lx0) / 2, 0, (lz0 + lz1) / 2);
    ext(gx1 - lx1, 0.02, lz1 - lz0, F, (lx1 + gx1) / 2, 0, (lz0 + lz1) / 2);
  }
  for (const b of home.garageWalls) ext(b.maxX - b.minX, GH, b.maxZ - b.minZ, '#f2f1ee', (b.minX + b.maxX) / 2 - home.center.x, 0, (b.minZ + b.maxZ) / 2 - home.center.z);
  ext(gw + 0.2, 0.1, gd + 0.2, '#2b2e33', gcx, GH, gcz); // 平屋頂飾邊
  ext(gw - 0.02, 0.01, gd - 0.02, '#e8e6e1', gcx, GH - 0.012, gcz); // 車庫天花板（屋頂底面是深色飾邊，從裡面看一片黑）
  ext(gw + 0.05, 0.02, gd + 0.05, '#c9c7c1', gcx, GH + 0.1, gcz);
  // 車庫門（2026-12-01 使用者：改到西牆）：門洞框、門楣，金屬捲門（橫條往上捲進門頂捲軸箱、兩側直立導軌）
  const gdz0 = home.garageGate.minZ - home.center.z, gdz1 = home.garageGate.maxZ - home.center.z;
  const gdw = gdz1 - gdz0;
  const gdcz = (gdz0 + gdz1) / 2;
  const gdx = gx0 - 0.065;
  const ROLL_TOP = GARAGE_DOOR_TOP; // 門洞頂（上面是門楣與捲軸箱）
  for (const sz of [-1, 1]) ext(0.04, ROLL_TOP + 0.04, 0.04, FRAME, gdx, 0, gdcz + sz * (gdw / 2 + 0.02));
  ext(0.06, GH - ROLL_TOP, gdw + 0.12, '#f2f1ee', gx0 - 0.03, ROLL_TOP, gdcz);
  const garageDoor = new THREE.Group();
  garageDoor.name = 'home-garage-door';
  garageDoor.position.set(gdx - 0.012, 0, gdcz);
  garageDoor.rotation.y = Math.PI / 2; // 門片的寬（本地 x）沿著西牆（世界 z）
  exterior.add(garageDoor);
  const SLAT_H = 0.05;
  const slatGeo = new THREE.BoxGeometry(gdw, SLAT_H - 0.004, 0.02);
  const slatMats = [mat('#a7adb3'), mat('#959ba2')];
  const rollSlats: THREE.Mesh[] = [];
  for (let i = 0; i * SLAT_H < ROLL_TOP; i++) {
    const slat = new THREE.Mesh(slatGeo, slatMats[i % 2]!);
    slat.userData.y0 = 0.02 + i * SLAT_H + SLAT_H / 2;
    slat.position.y = slat.userData.y0;
    slat.castShadow = true;
    garageDoor.add(slat);
    rollSlats.push(slat);
  }
  const bottomBar = new THREE.Mesh(new THREE.BoxGeometry(gdw, 0.02, 0.03), mat('#3f4449'));
  bottomBar.position.y = 0.01;
  garageDoor.add(bottomBar);
  ext(0.1, 0.09, gdw + 0.1, '#7d838a', gdx - 0.03, ROLL_TOP + 0.005, gdcz); // 捲軸箱
  for (const sz of [-1, 1]) ext(0.04, ROLL_TOP, 0.025, '#6b7177', gdx - 0.01, 0, gdcz + sz * (gdw / 2 + 0.012)); // 直立導軌
  for (const sz of [-1, 1]) ext(0.03, 0.07, 0.04, '#fff1c4', gdx, ROLL_TOP - 0.15, gdcz + sz * (gdw / 2 + 0.1), true);
  // 車道：車庫門前（西邊）一塊淺灰鋪面
  ext(1.4, 0.012, gdw + 0.3, '#b0aea8', gx0 - 0.75, 0.004, gdcz);
  // 車庫裡天花板兩條燈
  for (const dx of [-gw * 0.25, gw * 0.25]) ext(0.04, 0.01, gd * 0.7, '#fff7e0', gcx + dx, GH - 0.03, gcz, true);
  // 升降平台（S222 地下車庫展廳）：原本 S201 的改裝區。井口四周一圈黃黑警示邊，井裡四面暗牆往下；
  // 平台（花紋鋼板）照 setLift 往下沉，車、人一起下去
  const liftDeck = new THREE.Group();
  liftDeck.name = 'home-garage-lift';
  exterior.add(liftDeck);
  {
    const bw = lx1 - lx0, bd = lz1 - lz0, bcx = (lx0 + lx1) / 2, bcz = (lz0 + lz1) / 2;
    const pit = mat('#16181b');
    const wallBox = (w: number, d: number, x: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, d), pit);
      m.position.set(x, -0.6, z);
      exterior.add(m);
    };
    wallBox(bw, 0.02, bcx, lz0 - 0.01);
    wallBox(bw, 0.02, bcx, lz1 + 0.01);
    wallBox(0.02, bd, lx0 - 0.01, bcz);
    wallBox(0.02, bd, lx1 + 0.01, bcz);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.02, bd), pit);
    floor.position.set(bcx, -1.2, bcz);
    exterior.add(floor);
    // 跟展廳那座同一個樣子（2026-12-02 使用者）：花紋鋼板加黃黑警示邊（貼圖是直的，這座長邊東西向，轉 90 度）；不加導軌柱（使用者）
    const tex = hazard();
    tex.center.set(0.5, 0.5);
    tex.rotation = bw > bd ? Math.PI / 2 : 0;
    const edge = mat('#3d4146');
    const plate = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.01, 0.04, bd - 0.01), [edge, edge, new THREE.MeshLambertMaterial({ map: tex }), edge, edge, edge]);
    plate.position.set(bcx, 0.004, bcz); // 頂面 0.024，高過地面挖洞的範圍（−0.03～0.02，見 weatherSurface）
    plate.receiveShadow = true;
    liftDeck.add(plate);
  }

  // 南側後院（2026-11-20 使用者：泳池進得去、跳進去有水花）：木平台架高 HOME_DECK_Y（繞著泳池鋪四塊），泳池池底就是地面、
  // 池壁貼石材、水面半透明看得到池底；範圍與高度在 costco.ts（HOME_POOL、homeYardY），畫面與走路共用
  {
    const P = HOME_POOL;
    const dz0 = D / 2 + 0.14;
    const dz1 = D / 2 + 1.39;
    const deck = (x0: number, x1: number, z0: number, z1: number) => {
      if (x1 - x0 > 0.01 && z1 - z0 > 0.01) ext(x1 - x0, HOME_DECK_Y, z1 - z0, '#a98563', (x0 + x1) / 2, 0, (z0 + z1) / 2);
    };
    deck(-W / 2, R, dz0, P.z0); // 泳池北邊
    deck(-W / 2, R, P.z1, dz1); // 南邊
    deck(-W / 2, P.x0, P.z0, P.z1); // 西邊
    deck(P.x1, R, P.z0, P.z1); // 東邊
    const pw = P.x1 - P.x0;
    const pd = P.z1 - P.z0;
    const pcx = (P.x0 + P.x1) / 2;
    const pcz = (P.z0 + P.z1) / 2;
    ext(pw, 0.01, pd, '#6fc9de', pcx, HOME_POOL_FLOOR - 0.01, pcz); // 池底磁磚
    // 池壁（內側，從池底到平台面）與池邊石材壓條
    ext(pw, HOME_DECK_Y - HOME_POOL_FLOOR, 0.012, '#cfd8dc', pcx, HOME_POOL_FLOOR, P.z0 + 0.006);
    ext(pw, HOME_DECK_Y - HOME_POOL_FLOOR, 0.012, '#cfd8dc', pcx, HOME_POOL_FLOOR, P.z1 - 0.006);
    ext(0.012, HOME_DECK_Y - HOME_POOL_FLOOR, pd, '#cfd8dc', P.x0 + 0.006, HOME_POOL_FLOOR, pcz);
    ext(0.012, HOME_DECK_Y - HOME_POOL_FLOOR, pd, '#cfd8dc', P.x1 - 0.006, HOME_POOL_FLOOR, pcz);
    ext(pw + 0.08, 0.015, 0.04, '#e3e0d8', pcx, HOME_DECK_Y, P.z0 - 0.02);
    ext(pw + 0.08, 0.015, 0.04, '#e3e0d8', pcx, HOME_DECK_Y, P.z1 + 0.02);
    ext(0.04, 0.015, pd, '#e3e0d8', P.x0 - 0.02, HOME_DECK_Y, pcz);
    ext(0.04, 0.015, pd, '#e3e0d8', P.x1 + 0.02, HOME_DECK_Y, pcz);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(pw - 0.02, pd - 0.02), new THREE.MeshLambertMaterial({ color: '#2fa6c9', emissive: '#0b4b5c', transparent: true, opacity: 0.6, depthWrite: false }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(pcx, HOME_WATER_Y, pcz);
    exterior.add(water);
    // 池底兩盞水下燈
    for (const x of [P.x0 + 0.3, P.x1 - 0.3]) ext(0.05, 0.004, 0.05, '#bff4ff', x, HOME_POOL_FLOOR, pcz, true);
  }

  // 正面大門：深色門框、木門、長把手、側邊玻璃、兩盞壁燈、門前石階，雨遮從牆面伸出、木柱撐著
  {
    const dw = doorW;
    const dh = doorH;
    const z = oz - 0.005;
    ext(dw + 0.08, dh + 0.05, 0.03, '#26282b', 0, 0, z);
    ext(dw * 0.78, dh, 0.03, '#5a3d29', -dw * 0.11, 0, z - 0.015);
    for (let i = 1; i < 6; i++) ext(0.004, dh * 0.92, 0.006, '#463020', -dw * 0.11 - dw * 0.39 + (dw * 0.78 * i) / 6, dh * 0.04, z - 0.032);
    ext(0.012, dh * 0.45, 0.012, '#c9a96e', dw * 0.22, dh * 0.28, z - 0.04);
    ext(dw * 0.17, dh * 0.92, 0.02, '#bfe3f2', dw * 0.38, dh * 0.04, z - 0.015, true);
    for (const sx of [-1, 1]) ext(0.04, 0.07, 0.03, '#fff1c4', sx * (dw / 2 + 0.12), dh * 0.62, z - 0.015, true);
    ext(dw + 0.5, 0.012, 0.32, '#c9c5bd', 0, 0, z - 0.16);
    ext(1.35, 0.07, 0.7, '#2b2e33', 0, 0.78, z - 0.35);
    for (const x of [-0.6, -0.53, -0.46]) ext(0.025, 0.78, 0.03, '#88694c', x, 0, z - 0.66);
    if (futureLook) ext(1.35, 0.012, 0.02, '#f2c46d', 0, 0.772, z - 0.69, true);
  }
  // AI-03：屋簷與車庫的外部裝飾以原有樓層、門窗和碰撞為基準。
  if (futureLook) {
    const CY = '#64cbd3';
    const bronze = '#b38d62';
    const charcoal = '#302f31';
    const warmEdge = '#dca76d';
    // 北側屋簷由門廊向東延伸，側翼逐段退縮。下緣高於二樓窗，不遮擋視線。
    const canopyWidth = R + 1.12;
    const canopyX = (R - 1.12) / 2;
    ext(canopyWidth, 0.135, 0.58, charcoal, canopyX, H + 0.045, oz - 0.16);
    ext(canopyWidth - 0.18, 0.036, 0.035, bronze, canopyX, H + 0.108, oz - 0.46);
    ext(canopyWidth - 0.3, 0.009, 0.016, warmEdge, canopyX, H + 0.043, oz - 0.43, true);
    ext(0.3, 0.115, 1.6, charcoal, R + 0.09, H + 0.045, oz + 0.98);
    ext(0.043, 0.03, 1.47, bronze, R + 0.242, H + 0.103, oz + 0.98);

    // 車庫上緣和門楣採相同金屬包覆，飾條落在捲門機構以上。
    ext(gw + 0.27, 0.055, gd + 0.22, charcoal, gcx - 0.07, GH + 0.12, gcz);
    ext(0.065, 0.044, gd + 0.16, bronze, gx0 - 0.217, GH + 0.125, gcz);
    ext(0.016, 0.011, Math.min(gdw + 0.15, gd), warmEdge, gx0 - 0.255, GH + 0.117, gdcz, true);
    for (let slat = 0; slat < 7; slat++) {
      ext(0.033, H * 0.78, 0.018, slat % 2 ? '#6c4b38' : '#886148',
        R + T / 2 + 0.024, 0.09, -2.36 + slat * 0.047);
    }
    const ring = (w: number, d: number, cx: number, cz: number, y: number, faces: ('n' | 's' | 'e' | 'w')[]) => {
      for (const f of faces) {
        if (f === 'n' || f === 's') ext(w, 0.014, 0.012, warmEdge, cx, y, cz + (f === 'n' ? -1 : 1) * (d / 2 + 0.006), true);
        else ext(0.012, 0.014, d, warmEdge, cx + (f === 'w' ? -1 : 1) * (w / 2 + 0.006), y, cz, true);
      }
    };
    ring(W + E + 0.3, D + 0.3, E / 2, 0, H + 0.035, ['n', 's', 'e', 'w']);
    ring(W + E + T + 0.04, D + T + 0.04, E / 2, 0, story - 0.012, ['n', 's', 'e']);
    ring(gw + 0.2, gd + 0.2, gcx, gcz, GH + 0.03, ['n', 's', 'w']);
    for (const x of [-W / 2 - T / 2 - 0.01, R + T / 2 + 0.01]) ext(0.018, H - 0.04, 0.018, CY, x, 0.02, oz - 0.015, true);
    const holo = holoMaterial(0.75);
    const projector = new THREE.MeshBasicMaterial({ color: CY, toneMapped: false });
    for (const x of [-1.45, 1.45]) {
      const tree = new THREE.Group();
      tree.position.set(x, 0, -2.85);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.05, 20), mat('#23344a'));
      base.position.y = 0.025;
      const ringGlow = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.008, 6, 28), projector);
      ringGlow.rotation.x = Math.PI / 2;
      ringGlow.position.y = 0.052;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.32, 6), projector);
      stem.position.y = 0.2;
      const crown = (r: number) => {
        // 全息材質吃頂點色
        const g = new THREE.IcosahedronGeometry(r, 1);
        const c = new THREE.Color('#4cbbaa');
        g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat(), 3));
        return new THREE.Mesh(g, holo);
      };
      const low = crown(0.2);
      low.position.y = 0.42;
      low.scale.set(1, 0.8, 1);
      const top = crown(0.13);
      top.position.y = 0.62;
      for (const m of [low, top]) m.renderOrder = 2;
      tree.add(base, ringGlow, stem, low, top);
      exterior.add(tree);
    }
  }
  for (const wall of home.partitions) {
    const b = wall.box;
    addBox(b.maxX-b.minX, story-0.05, b.maxZ-b.minZ, '#f2f1ee', (b.minX+b.maxX)/2-home.center.x, wall.level, (b.minZ+b.maxZ)/2-home.center.z);
  }
  // S172 二樓完成裝潢：書房暖木地板，主臥布面床頭與燈槽，主浴大理石。
  addBox(2.55, 0.012, 1.5, '#a68b6d', -1.82, story + 0.006, -1.5, false);
  addBox(0.91, 0.012, 1.5, '#aa9276', 0, story + 0.006, -1.5, false);
  addBox(1.43 + E, 0.012, 1.5, '#d4c6b6', 1.25 + E / 2, story + 0.006, -1.5, false);
  addBox(1.05, 0.012, 1.5, '#edeae4', 2.57 + E, story + 0.006, -1.5, false);
  // 布面床頭整牆，暖燈兩側對稱；只屬建築裝飾，家具使用授權模型。
  for (const x of [0.72, 1.03, 1.34, 1.65]) addBox(0.29, 0.5, 0.025, '#b4a596', x, story + 0.12, -2.29, false);
  const warm = new THREE.MeshBasicMaterial({ color: '#ffddb0' });
  for (const x of [bedX - 0.44, bedX + 0.44]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), warm);
    lamp.position.set(x, story + 0.48, -2.13);
    root.add(lamp);
    addBox(0.006, 0.25, 0.006, '#b7bcc2', x, story + 0.51, -2.13, false);
  }
  const bathFrom = root.children.length; // 主浴整間跟東牆往東（中間夾的書房 x 是負的，不動）
  const marble = new THREE.MeshLambertMaterial({ color: '#faf9f6', map: marbleTexture(), side: THREE.DoubleSide });
  const marblePanel = (w: number, h: number, x: number, y: number, z: number, yaw = 0) => {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), marble);
    panel.position.set(x, y + h / 2, z);
    panel.rotation.y = yaw;
    root.add(panel);
  };
  // 主浴細節寫的是 S186 以前的座標，後面 bathFrom 那段統一把二樓 x > 1.9 的東西往東推 HOME_EAST；這裡不要自己再加
  // （S200 第一版誤以為沒推、每個都加了一次，水與小鴨被推到浴室牆外）。只有 InstancedMesh（淋浴水柱、水花）座標在 instance 矩陣裡、推不到，要自己加
  marblePanel(1.05, 0.73, 2.57, story + 0.02, -2.298);
  // 東牆內側的大理石：S177 在東牆開了整面落地窗（z −2.0～−0.84），整片大理石會把窗封住；只留窗戶兩側
  marblePanel(0.25, 0.73, 3.102, story + 0.02, -2.125, -Math.PI / 2);
  marblePanel(0.09, 0.73, 3.102, story + 0.02, -0.795, -Math.PI / 2);
  marblePanel(1.05, 0.73, 2.57, story + 0.02, -0.742, Math.PI);
  // 雙台盆下方懸吊大理石檯面與銀色邊框。
  // 檯面原本在 0.225～0.26，整片穿過洗手盆（盆 0.209～0.285），盆裡被蓋掉；改貼在櫃子頂（櫃頂 0.21），盆子坐在上面
  addBox(0.72, 0.012, 0.23, '#e6e3de', 2.475, story + 0.205, -0.88, false);
  for (const x of [2.3, 2.65]) {
    addBox(0.25, 0.006, 0.014, '#c4cbd2', x, story + 0.64, -0.76, false);
    for (const dx of [-0.125, 0.125]) addBox(0.006, 0.25, 0.014, '#c4cbd2', x + dx, story + 0.39, -0.76, false);
  }
  // 書房深木護牆板與層板暖光，對照使用者提供的豪宅書房參考。
  addBox(2.55, 0.24, 0.022, '#554332', -1.82, story + 0.025, -2.29, false);
  for (let i = 0; i < 7; i++) addBox(0.008, 0.22, 0.008, '#8e7759', -2.98 + i * 0.35, story + 0.035, -2.275, false);
  addBox(2.55, 0.018, 0.034, '#8e7759', -1.82, story + 0.265, -2.275, false);
  addBox(2.55, 0.018, 0.034, '#8e7759', -1.82, story + 0.015, -2.275, false);
  // S172 驗收細化：主浴石材地坪與細縫、懸吊木櫃、鏡前暖光、淋浴玻璃及銀色五金。
  const bathFloor = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.5), marble);
  bathFloor.rotation.x = -Math.PI / 2;
  bathFloor.position.set(2.57, story + 0.021, -1.5);
  root.add(bathFloor);
  for (let i = 1; i < 4; i++) addBox(0.003, 0.002, 1.5, '#c3bfb7', 2.045 + i * 0.2625, story + 0.022, -1.5, false);
  for (let i = 1; i < 6; i++) addBox(1.05, 0.002, 0.003, '#c3bfb7', 2.57, story + 0.022, -2.25 + i * 0.25, false);
  const bathGlow = new THREE.MeshBasicMaterial({ color: '#ffe9c5' });
  for (const x of [2.3, 2.65]) {
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.012, 0.018), bathGlow);
    light.position.set(x, story + 0.66, -0.77);
    root.add(light);
  }
  const showerPan = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.025, 0.36), new THREE.MeshLambertMaterial({ color: '#f4f2ee' }));
  showerPan.position.set(2.27, story + 0.025, -2.11);
  root.add(showerPan);
  // 開放式淋浴位：背板與頂噴靠北牆，南側整面敞開，角色可直接走入。
  addBox(0.3, 0.54, 0.025, '#b8c1c4', 2.27, story + 0.02, -2.285, false);
  addBox(0.012, 0.36, 0.012, '#aeb8be', 2.27, story + 0.13, -2.25, false);
  addBox(0.012, 0.012, 0.13, '#aeb8be', 2.27, story + 0.49, -2.185, false);
  const showerHead = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16), new THREE.MeshStandardMaterial({ color: '#b7c1c7', metalness: 0.75, roughness: 0.25 }));
  showerHead.position.set(2.27, story + 0.49, -2.12);
  root.add(showerHead);
  const showerKnob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshStandardMaterial({ color: '#c4a46b', metalness: 0.65, roughness: 0.3 }));
  showerKnob.position.set(2.38, story + 0.27, -2.245);
  root.add(showerKnob);
  const showerLever = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.008), showerKnob.material);
  showerLever.position.set(2.38, story + 0.27, -2.23);
  root.add(showerLever);
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.003, 16), new THREE.MeshStandardMaterial({ color: '#aeb8be', metalness: 0.65, roughness: 0.3 }));
  drain.position.set(2.34, story + 0.039, -2.2);
  root.add(drain);
  let cutaway: THREE.Object3D[] | null = null; // 料理鏡頭藏起來的二樓以上物件
  const homeUseState: HomeUseState = { kitchenTap: false, bathTap: false, shower: false, tub: false, toiletFlush: false, stove: false, food: null, toaster: 'off', fridgeOpen: false, fridgeStock: true, drink: null };
  const waterMaterial = new THREE.MeshStandardMaterial({ color: '#86cdea', transparent: true, opacity: 0.8, roughness: 0.05, metalness: 0.1, depthWrite: false }); // S200：原本實心亮藍；淡透明那版在白色洗手台前看不見，改成看得出來的淡藍
  const waterStreams: THREE.Mesh[] = [];
  // 洗手台水流（S200 使用者截圖：另外拼的灰色龍頭浮在檯面上、水沒從洗手台出來）：拿掉自己拼的龍頭，水從洗手台模型的龍頭出水口落進盆裡
  // （sink 模型外框 x ±0.125、z −0.95～−0.81、頂 0.32；龍頭在靠牆那側，出水口約離中心往牆 0.03）
  const faucet = (x: number, y: number, z: number, length: number) => {
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, length, 8), waterMaterial);
    stream.position.set(x, y - length / 2, z);
    stream.visible = false;
    root.add(stream);
    waterStreams.push(stream);
  };
  {
    // S186 廚房水流從原版黃銅龍頭出水口（水槽群組 (0, .43, -.02)）落到槽底
    const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.09, 8), waterMaterial);
    stream.position.set(KITCHEN_SINK.x, 0.343 - 0.045, KITCHEN_SINK.z - 0.005);
    stream.visible = false;
    root.add(stream);
    waterStreams.push(stream);
  }
  // 龍頭立柱 x ±0.015、z −0.90～−0.81；水柱放在立柱前方、盆子前半（z −0.915），−0.85、−0.875 都包在立柱裡看不到（使用者回報沒出水）
  for (const x of [2.3, 2.65]) faucet(x, story + 0.305, -0.915, 0.085);
  // 淋浴（S200 使用者：水看起來假）：原本 5 顆藍色圓球上下跳，改成從蓮蓬頭往下撒開的細水絲（LineSegments，每條各自循環往下落）
  // 加淋浴盤上散開的水花；水絲淡藍半透明疊加，不像實心的藍珠子
  // 淋浴（S200）：蓮蓬頭往下散開的細水柱（InstancedMesh 細圓柱，淡藍、一般透明）加淋浴盤上的水花；
  // 第一版用疊加發光的細線，在白牆白地板前幾乎看不見（使用者回報淋浴間整個是空的）
  const SHOWER = { x: 2.27 + HOME_EAST, z: -2.12, top: story + 0.48, floor: story + 0.04, count: 60 };
  const dropMat = new THREE.MeshLambertMaterial({ color: '#7fc3e6', transparent: true, opacity: 0.75, depthWrite: false });
  const spray = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.05, 5), dropMat, SHOWER.count);
  spray.frustumCulled = false;
  spray.visible = false;
  root.add(spray);
  const spraySeed = Array.from({ length: SHOWER.count }, (_, i) => ({ a: (i * 2.399) % (Math.PI * 2), r: 0.01 + (((i * 7) % 10) / 10) * 0.035, phase: (i * 0.618) % 1, speed: 0.85 + ((i * 13) % 7) / 20 }));
  const splash = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 6, 4), new THREE.MeshLambertMaterial({ color: '#cdeefc', transparent: true, opacity: 0.8, depthWrite: false }), 24);
  splash.frustumCulled = false;
  splash.visible = false;
  root.add(splash);
  const showerSprays: THREE.Object3D[] = [spray, splash];
  const dropM = new THREE.Matrix4();
  const stepShower = (now: number) => {
    if (!spray.visible) return;
    const span = SHOWER.top - SHOWER.floor;
    spraySeed.forEach((d, i) => {
      const k = (now * 1.6 * d.speed + d.phase) % 1; // 0 在蓮蓬頭、1 落到盤上
      const spread = d.r * (1 + k * 2.2); // 越往下散越開
      dropM.makeTranslation(SHOWER.x + Math.cos(d.a) * spread, SHOWER.top - k * span, SHOWER.z + Math.sin(d.a) * spread);
      spray.setMatrixAt(i, dropM);
    });
    spray.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 24; i++) {
      const k = (now * 2.2 + i * 0.137) % 1;
      const a = i * 2.6;
      const r = 0.03 + k * 0.08;
      dropM.makeTranslation(SHOWER.x + Math.cos(a) * r, SHOWER.floor + Math.sin(k * Math.PI) * 0.03, SHOWER.z + Math.sin(a) * r);
      splash.setMatrixAt(i, dropM);
    }
    splash.instanceMatrix.needsUpdate = true;
  };
  // 浴缸水面（S200）：原本不透明的淡藍方塊，改成會反光的半透明水（低粗糙度、映出燈光）
  const tubWater = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.012, 0.16), new THREE.MeshStandardMaterial({ color: '#7cc3d6', transparent: true, opacity: 0.55, roughness: 0.06, metalness: 0.2, depthWrite: false }));
  tubWater.position.set(2.85, story + 0.12, -2.0); // 浴缸長邊東西向（模型外框 0.5 × 0.2）
  tubWater.visible = false;
  root.add(tubWater);
  const tubBubbles: THREE.Mesh[] = [];
  // 泡泡鋪滿整個缸面（S200 使用者回報看不到泡泡：原本 18 顆小顆的都被坐著的身體擋住）
  for (let i = 0; i < 36; i++) {
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(0.014 + (i % 4) * 0.003, 8, 6), new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.9 }));
    bubble.position.set(2.63 + (i % 9) * 0.055, story + 0.13 + (i % 2) * 0.01, -2.07 + Math.floor(i / 9) * 0.046);
    bubble.visible = false;
    root.add(bubble);
    tubBubbles.push(bubble);
  }
  const duck = new THREE.Group();
  const duckBody = new THREE.Mesh(new THREE.SphereGeometry(0.016, 12, 8), new THREE.MeshLambertMaterial({ color: '#ffd43b' }));
  duckBody.scale.set(1.25, 0.78, 0.95);
  const duckHead = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), duckBody.material);
  duckHead.position.set(0.018, 0.008, -0.004);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.004, 0.012, 8), new THREE.MeshBasicMaterial({ color: '#f97316' }));
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.033, 0.005, 0);
  duck.add(duckBody, duckHead, beak);
  duck.scale.setScalar(2); // 原本 3 公分大小，看不出來
  duck.position.set(3.03, story + 0.14, -1.96); // 缸尾（東端），坐著的身體擋不到
  duck.visible = false;
  root.add(duck);
  // 沖水：馬桶模型的蓋子是蓋上的（量到整個碗口頂在 0.119），水看不到；S200 改成音效加提示（CityScene），不畫漩渦
  const flushWater = new THREE.Object3D();
  flushWater.visible = false;
  const hobRings: THREE.Mesh[] = [];
  const flames: THREE.Mesh[] = [];
  for (const { x, z } of KITCHEN_HOBS) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.004, 6, 16), new THREE.MeshStandardMaterial({ color: '#34383e', metalness: 0.55, roughness: 0.35 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(x, 0.252, z);
    root.add(ring);
    hobRings.push(ring);
    const flameMat = new THREE.MeshBasicMaterial({ color: '#ff8a24', transparent: true, opacity: 0.8 });
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.055, 8), flameMat);
    flame.position.set(x, 0.29, z);
    flame.visible = false;
    root.add(flame);
    flames.push(flame);
  }
  const steakMat = new THREE.MeshLambertMaterial({ color: '#b94b3b' });
  const steak = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.012, 0.045), steakMat);
  steak.position.set(KITCHEN_PAN.x, 0.285, KITCHEN_PAN.z);
  steak.visible = false;
  root.add(steak);
  const toast = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.045, 0.006), new THREE.MeshLambertMaterial({ color: '#d9b47a' }));
  toast.position.set(KITCHEN_TOASTER.x, 0.25, KITCHEN_TOASTER.z); // 先插在吐司機槽內，完成後才彈出
  toast.visible = false;
  root.add(toast);
  // 冰箱（S186 換成 v2.18 原版造型與位置：後牆最右、右緣貼東牆，象牙白箱體加黃銅把手）；S176 的開門、內膽層架、拿飲料照舊
  const F = KITCHEN_FRIDGE;
  const fridgeMetal = new THREE.MeshLambertMaterial({ color: '#ebece7' });
  const fridgeFront = F.z + F.d / 2;
  for (const sx of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.025, F.h, F.d), fridgeMetal);
    side.position.set(F.x + sx * (F.w / 2 - 0.0125), F.h / 2, F.z);
    root.add(side);
  }
  for (const y of [0.012, F.h - 0.012]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(F.w, 0.024, F.d), fridgeMetal);
    cap.position.set(F.x, y, F.z);
    root.add(cap);
  }
  const fridgeBack = new THREE.Mesh(new THREE.BoxGeometry(F.w, F.h, 0.012), fridgeMetal);
  fridgeBack.position.set(F.x, F.h / 2, F.z - F.d / 2 + 0.006);
  root.add(fridgeBack);
  const fridgeCavity = new THREE.Mesh(new THREE.BoxGeometry(F.w - 0.05, F.h - 0.05, 0.014), new THREE.MeshLambertMaterial({ color: '#252b30' }));
  fridgeCavity.position.set(F.x, F.h / 2, F.z - F.d / 2 + 0.02);
  root.add(fridgeCavity);
  const shelfY = [0.24, 0.5, 0.76].map(k => F.h * k);
  for (const y of shelfY) addBox(F.w - 0.05, 0.012, F.d - 0.04, '#aeb6bb', F.x, y, F.z, false);
  // 門以東側為軸往室內（+z）外推，不掃過站在西南側的人
  const fridgeDoor = new THREE.Group();
  fridgeDoor.position.set(F.x + F.w / 2, 0, fridgeFront);
  root.add(fridgeDoor);
  const fridgePanel = new THREE.Mesh(new THREE.BoxGeometry(F.w, F.h - 0.02, 0.025), new THREE.MeshLambertMaterial({ color: '#ebece7' }));
  fridgePanel.position.set(-F.w / 2, F.h / 2, 0.0125);
  fridgeDoor.add(fridgePanel);
  for (const dy of [0, 0.15]) {
    const fridgeHandle = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.13, 0.014), new THREE.MeshLambertMaterial({ color: '#b38a43' }));
    fridgeHandle.position.set(-F.w + 0.03, F.h * 0.5 + dy, 0.034);
    fridgeDoor.add(fridgeHandle);
  }
  const stockCans: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.07, 12), new THREE.MeshStandardMaterial({ color: i === 0 ? '#dc2626' : i === 1 ? '#d6a636' : '#16a34a', roughness: 0.35, metalness: 0.4 }));
    can.position.set(F.x - 0.05 + (i % 2) * 0.085, shelfY[Math.floor(i / 2)]! + 0.041, F.z + 0.03);
    can.visible = false;
    root.add(can);
    stockCans.push(can);
  }
  const setHomeApplianceState = (next: HomeUseState) => {
    Object.assign(homeUseState, next);
    waterStreams[0]!.visible = next.kitchenTap;
    waterStreams.slice(1).forEach((m) => { m.visible = next.bathTap; });
    showerSprays.forEach((m) => { m.visible = next.shower; });
    tubWater.visible = next.tub;
    tubBubbles.forEach((m) => { m.visible = next.tub; });
    duck.visible = next.tub;
    flushWater.visible = next.toiletFlush;
    hobRings.forEach((m) => (m.material as THREE.MeshStandardMaterial).color.set(next.stove ? '#ff9b37' : '#34383e'));
    flames.forEach((m) => { m.visible = next.stove; });
    steak.visible = next.food !== null;
    steakMat.color.set(next.food === 'raw' ? '#b94b3b' : next.food === 'cooked' ? '#8b4b2e' : '#282321');
    toast.visible = next.toaster !== 'off';
    if (next.toaster === 'toasting') toast.material.color.set('#d9b47a');
    if (next.toaster === 'off') toast.material.color.set('#d9b47a');
    // 玩家站在冰箱南側；門以東側為軸向室內（+z）外推，不掃過角色。
    fridgeDoor.rotation.y = next.fridgeOpen ? Math.PI / 2 : 0;
    stockCans.forEach((m, i) => { m.visible = next.fridgeOpen && next.fridgeStock && i < 2; });
  };
  // 南側留 0.16 單位入口，人從更衣室進浴室後可直接踏入淋浴區。
  const showerGlass = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.54, 0.16), new THREE.MeshLambertMaterial({ color: '#c9e9ec', transparent: true, opacity: 0.24, depthWrite: false }));
  showerGlass.position.set(2.46, story + 0.29, -2.22);
  root.add(showerGlass);
  for (const z of [-2.30, -2.14]) addBox(0.012, 0.55, 0.012, '#b7c1c7', 2.46, story + 0.02, z, false);
  addBox(0.012, 0.012, 0.17, '#b7c1c7', 2.46, story + 0.56, -2.22, false);
  // 踢腳線與壁龕是建築面；小物使用授權模型。
  addBox(1.05, 0.05, 0.025, '#c9c3b9', 2.57, story + 0.02, -2.285, false);
  addBox(0.025, 0.05, 1.5, '#c9c3b9', 3.09, story + 0.02, -1.5, false);
  for (const x of [2.3, 2.8]) {
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.008, 16), bathGlow);
    light.position.set(x, H - 0.105, -1.65);
    root.add(light);
  }
  for (const o of root.children.slice(bathFrom)) if (o.position.x > 1.9 && o.position.y > story - 0.01) o.position.x += E; // 主浴整間跟東牆往東（一樓的冰箱、吐司機、書房不動）
  // 東南側內凹陽台：木紋鋪面、玻璃欄杆，與客廳的通道在北端。
  addBox(0.74, 0.016, 1.15, '#ad9271', R-0.48, 0.042, 0.93, false);
  // 二樓地板同時是一樓天花板，樓梯開口留空。
  const ix0 = -W / 2 + T;
  const ix1 = R - T;
  const iz = D / 2 - 0.09;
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
  balconyRail.position.set(R, 0.125, 0.925);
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
  for (const [w, d, x, z] of [[W + E - T * 2, 0.02, E / 2, -D / 2 + T + 0.01], [W + E - T * 2, 0.02, E / 2, D / 2 - T - 0.01], [0.02, D - T * 2, -W / 2 + T + 0.01, 0], [0.02, D - T * 2, R - T - 0.01, 0]] as const) {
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
  // 2026-11-27：通往泳池那段（原本 x −0.8、寬 1）一樓改成折疊門、上方玻璃在南面那段畫，這裡只剩電視東側那扇
  for (const [x, w] of [[2.25, 1.2]]) {
    const glazing = new THREE.Mesh(new THREE.BoxGeometry(w!, H-0.1, 0.018), glass);
    glazing.position.set(x!, H/2, D/2);
    root.add(glazing); yard.add(glazing);
    for (const dx of [-w!/2, 0, w!/2]) yard.add(addBox(0.022, H, 0.035, frame, x!+dx, 0, D/2));
    for (const y of [0.035, H-0.035]) yard.add(addBox(w!, 0.035, 0.035, frame, x!, y, D/2));
  }
  // 陽台對外敞開，實際欄杆保留安全碰撞。
  addWindow(1.15, story + 0.7, -D / 2 + T / 2, 0.7, 0.12, 'n');
  addWindow(-1.35, story + 0.45, -D / 2 + T / 2, 0.65, 0.32, 'n');
  // 落地窗旁從天花板垂下的淺灰窗簾（參考照片）
  for (const cx of [HOME_POOL_DOOR.x0 - 0.02, HOME_POOL_DOOR.x1 + 0.02, 1.63, 2.87]) addBox(0.1, H - 0.14, 0.03, '#b9b4ab', cx, 0.04, D / 2 - T / 2 - 0.05, false); // 折疊門兩端（原本 −1.32 那片垂在加寬後的開口中間）
  addBox(0.03, H - 0.14, 0.1, '#b9b4ab', R - T / 2 - 0.05, 0.04, -0.05, false);
  // 舞廳燈的捲簾（2026-11-23 使用者：開關打開後所有窗戶窗簾慢慢捲下來）：[中心, 寬, 頂, 高, 沿哪個軸]，貼在窗內側；頂端捲筒一直在
  const blinds: { mesh: THREE.Mesh; h: number }[] = [];
  {
    const sIn = D / 2 - T / 2 - 0.02;
    const nIn = -D / 2 + T / 2 + 0.02;
    const eIn = R - T / 2 - 0.02;
    const up = HOME_H - story - 0.06;
    const fabric = new THREE.MeshLambertMaterial({ color: '#4a4540', side: THREE.DoubleSide });
    const list: [number, number, number, number, number, 'x' | 'z'][] = [
      [(HOME_POOL_DOOR.x0 + HOME_POOL_DOOR.x1) / 2, sIn, HOME_POOL_DOOR.x1 - HOME_POOL_DOOR.x0, story - 0.02, story - 0.04, 'x'], // 折疊門那段
      [-0.8, sIn, 1.0, H - 0.02, H - story - 0.04, 'x'], // 上方挑高玻璃
      [2.25, sIn, 1.2, H - 0.02, H - 0.04, 'x'],
      [-2.12, nIn, 1.24, HOME_H - 0.03, up, 'x'],
      [2.12, nIn, 1.24, HOME_H - 0.03, up, 'x'],
      ...([-1.25, 1.25, 2.4] as const).map((x): [number, number, number, number, number, 'x'] => [x, nIn, 0.5, 0.58, 0.48, 'x']),
      [eIn, 0.925, 1.45, 0.73, 0.73, 'z'],
      [eIn, -1.42, 1.16, HOME_H - 0.03, up, 'z']
    ];
    for (const [x, z, w, top, h, axis] of list) {
      const geo = new THREE.BoxGeometry(axis === 'x' ? w : 0.012, 1, axis === 'x' ? 0.012 : w).translate(0, -0.5, 0);
      const mesh = new THREE.Mesh(geo, fabric);
      mesh.position.set(x, top - 0.03, z);
      mesh.visible = false;
      root.add(mesh);
      blinds.push({ mesh, h: h - 0.03 });
      addBox(axis === 'x' ? w + 0.04 : 0.04, 0.03, axis === 'x' ? 0.04 : w + 0.04, '#d6d3cc', mesh.position.x, top - 0.03, mesh.position.z, false);
    }
  }
  // 客廳挑高處的舞廳彩球（加平面鏡片的多面球）與投在牆、地、天花板上的光點；光點不用真的光源（加光源所有材質要重新編譯）
  const ballMat = new THREE.MeshLambertMaterial({ color: '#c9ced6', flatShading: true, emissive: 0x000000 });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.085, 2), ballMat);
  const BALL = new THREE.Vector3(0.65, H - 0.36, 1.35);
  ball.position.copy(BALL);
  root.add(ball);
  addBox(0.004, 0.27, 0.004, '#3f3f46', BALL.x, H - 0.36 + 0.08, BALL.z, false);
  // 2026-11-23 使用者：不夠閃、要浮誇——光點加多加大、EDM 每拍整間換色＋白閃、雷射光束掃來掃去、屋內光線跟著染色
  // 同日使用者：光線太多，數量全部縮 30%
  const DOTS = 98;
  const LASERS = 4; // 細光束只有彩球射出的四道，其他靠搖頭燈的圓錐
  const NEON = ['#ff2bd6', '#00e5ff', '#39ff14', '#ffe600', '#ff5a1f', '#7c4dff'];
  const WARM = ['#ffb4c8', '#ffd9a8', '#c8b4ff', '#ff8fb1'];
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const X_AXIS = new THREE.Vector3(1, 0, 0);
  // 疊加發光、但不動畫布的透明度：電視那塊畫布是挖空的（CityScene 的 tvHole），光束掃過時要疊在電視上，不能把洞補起來變成一塊黑
  const glowMat = () => new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide
  });
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.055, 14), glowMat(), DOTS);
  const lasers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.008, 0.008, 1).translate(0, 0, 0.5), glowMat(), LASERS);
  // 搖頭燈（2026-11-23 使用者：要像圓錐體那樣大片的燈光）：天花板四顆，每顆往下打一道半透明光錐、地上一圈光
  // 光錐頂點亮、往底部漸暗（頂點色乘 instance 色，疊加混色時黑就是透明）；圓錐沿 +z，長度與開口一起照 scale.z 放大
  // 同日使用者：不要只有頭頂的光球，四周也要燈、架在二樓——夾層欄杆（HOME_MEZZ 西側、北側那兩條）上再架五顆，往客廳裡打
  const RAIL_Y = story + 0.3;
  const HEADS: { at: THREE.Vector3; aim: THREE.Vector3 }[] = [
    ...[-0.2, 1.8].flatMap((x) => [0.35, 1.9].map((z) => ({ at: new THREE.Vector3(x, H - 0.13, z), aim: new THREE.Vector3(0, -1, 0) }))),
    ...[0.6, 1.8].map((z) => ({ at: new THREE.Vector3(HOME_MEZZ.x + 0.04, RAIL_Y, z), aim: new THREE.Vector3(1, -0.5, 0) })),
    ...[0.3, 1.5, 2.7].map((x) => ({ at: new THREE.Vector3(x, RAIL_Y, HOME_MEZZ.z + 0.04), aim: new THREE.Vector3(0, -0.5, 1) }))
  ];
  const coneGeo = new THREE.ConeGeometry(0.26, 1, 28, 6, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2);
  {
    const pos = coneGeo.getAttribute('position');
    const shade = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) shade.fill(0.9 * (1 - pos.getZ(i)) ** 1.6 + 0.05, i * 3, i * 3 + 3);
    coneGeo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  }
  const coneMat = glowMat();
  coneMat.vertexColors = true;
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, HEADS.length);
  const poolGeo = new THREE.CircleGeometry(1, 28);
  {
    const pos = poolGeo.getAttribute('position');
    const shade = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) shade.fill(1 - Math.hypot(pos.getX(i), pos.getY(i)) ** 2, i * 3, i * 3 + 3);
    poolGeo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  }
  const poolMat = glowMat();
  poolMat.vertexColors = true;
  const pools = new THREE.InstancedMesh(poolGeo, poolMat, HEADS.length);
  for (const { at } of HEADS) addBox(0.07, 0.05, 0.07, '#1c1c22', at.x, at.y - (at.y > H - 0.3 ? 0.01 : 0.05), at.z, false); // 燈頭（欄杆上的坐在欄杆頂）
  // 霓虹燈條（參考使用者給的夜店照片：牆邊與欄杆一圈發光線）：客廳地板沿東、南牆，二樓欄杆底與扶手；開燈才亮
  const neonMat = new THREE.MeshBasicMaterial({ color: '#000000', fog: false, toneMapped: false });
  const neon = new THREE.Group();
  neon.visible = false;
  const strip = (w: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), neonMat);
    m.position.set(x, y, z);
    neon.add(m);
  };
  const rx0 = HOME_MEZZ.x;
  const rz0 = HOME_MEZZ.z;
  const rx1 = R - T - 0.01;
  const rz1 = D / 2 - T - 0.01;
  strip(0.012, rz1 - rz0, rx1, 0.012, (rz0 + rz1) / 2); // 東牆地腳
  strip(rx1 - rx0, 0.012, (rx0 + rx1) / 2, 0.012, rz1); // 南牆地腳
  for (const y of [story - 0.02, RAIL_Y - 0.08]) {
    strip(0.012, rz1 - rz0, rx0 + 0.02, y, (rz0 + rz1) / 2); // 西側欄杆
    strip(rx1 - rx0, 0.012, (rx0 + rx1) / 2, y, rz0 + 0.02); // 北側欄杆
  }
  interior.add(neon);
  for (const m of [dots, lasers, cones, pools]) {
    m.frustumCulled = false;
    m.visible = false;
    for (let i = 0; i < m.count; i++) m.setColorAt(i, new THREE.Color(0, 0, 0));
    interior.add(m);
  }
  // 光點的方向固定（費氏球面），彩球轉時整組繞 y 轉（EDM 再前後搖）；落點是從球心射出去碰到客廳盒子的哪一面
  const dirs = Array.from({ length: DOTS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / DOTS;
    const r = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
  const ROOM = { x0: HOME_MEZZ.x, x1: R - T, y0: 0.005, y1: H - 0.1, z0: HOME_MEZZ.z, z1: D / 2 - T };
  /** 從彩球沿 d 射出去碰到客廳盒子的距離與哪一面（0/1 是 x 的低高、2/3 是 y、4/5 是 z）。 */
  const hitRoom = (d: THREE.Vector3, o: THREE.Vector3 = BALL) => {
    let t = Infinity;
    let face = -1;
    const axes = [[d.x, o.x, ROOM.x0, ROOM.x1, 0], [d.y, o.y, ROOM.y0, ROOM.y1, 1], [d.z, o.z, ROOM.z0, ROOM.z1, 2]] as const;
    for (const [v, o, lo, hi, k] of axes) {
      if (Math.abs(v) < 1e-6) continue;
      const tt = ((v > 0 ? hi : lo) - o) / v;
      if (tt < t) { t = tt; face = k * 2 + (v > 0 ? 1 : 0); }
    }
    return { t, face };
  };
  // 開關在客廳東牆、落地窗南邊（站的位置在 costco.ts 的 nearHomeUse 'disco'）
  addBox(0.012, 0.07, 0.05, '#f7f7f5', R - T - 0.006, 0.3, 1.95, false);
  const discoKnob = addBox(0.014, 0.025, 0.018, '#71717a', R - T - 0.014, 0.322, 1.95, false);
  let disco: DiscoMode = 'off';
  let manualCurtains = false;
  let indoorLight: HomeLightMode = 'off';
  let beatOf: (() => BeatLevel) | null = null;
  let rolled = 0; // 捲簾放下幾成
  let lastNow = 0;
  let spin = 0;
  let beatNo = 0; // 第幾拍（EDM 每拍換一組顏色）
  let flash = 0; // 白閃剩幾成
  const tint = new THREE.Color(); // 屋內光線染成什麼顏色
  let tintAmt = 0;
  const baseEmissive = new Map<THREE.MeshLambertMaterial, THREE.Color>();
  const tmp = new THREE.Object3D();
  const col = new THREE.Color();
  const dir = new THREE.Vector3();
  const updateDisco = (now: number) => {
    const dt = Math.min(0.5, Math.max(0, now - lastNow)); // 照真實時間，畫面卡的電腦一樣捲完
    lastNow = now;
    const target = disco !== 'off' || manualCurtains ? 1 : 0;
    const rollDur = disco !== 'off' ? 4 : 2.2;
    rolled = target > rolled ? Math.min(1, rolled + dt / rollDur) : Math.max(0, rolled - dt / rollDur);
    for (const b of blinds) {
      b.mesh.visible = rolled > 0.001;
      b.mesh.scale.y = Math.max(0.001, rolled * b.h);
    }
    const edm = disco === 'edm';
    const lit = disco === 'off' ? 0 : Math.max(0, rolled - 0.3) / 0.7; // 窗簾放到一半才開始亮
    // 拍子：有分享分頁音訊照真的節拍，沒有就 EDM 128 BPM、抒情 70 BPM
    const heard = beatOf && lit > 0 ? beatOf() : null;
    const bpm = edm ? 128 : 70;
    const nowBeat = heard ? beatNo + (heard.pulse > 0.95 && flash < 0.5 ? 1 : 0) : Math.floor((now * bpm) / 60);
    const hit = nowBeat !== beatNo;
    beatNo = nowBeat;
    const phase = heard ? 1 - heard.pulse : ((now * bpm) / 60) % 1; // 這拍過了多少
    if (hit && edm) flash = 1;
    flash = Math.max(0, flash - dt / 0.09); // 白閃約 0.09 秒
    const pulse = edm ? 0.3 + 0.7 * (1 - phase) ** 3 : heard ? 0.4 + 0.6 * Math.min(1, heard.energy * 2.5) : 0.55 + 0.45 * Math.sin(now * 1.3);
    // EDM：快轉加前後搖、每拍多甩一下；抒情：慢轉
    spin += dt * (edm ? 2.4 : 0.35) + (hit && edm ? 0.5 : 0);
    const wobble = edm ? Math.sin(now * 1.7) * 0.35 : Math.sin(now * 0.4) * 0.1;
    ball.rotation.set(wobble, spin, 0);
    const scheme = edm ? NEON : WARM;
    const main = scheme[beatNo % scheme.length]!;
    ballMat.emissive.set(edm ? main : '#ff9ec0').multiplyScalar(lit * (0.35 + 0.65 * pulse) * (edm ? 1 : 0.6));
    // 屋內光線：EDM 每拍換一個霓虹色，打拍時白閃；抒情粉紫慢慢呼吸
    tint.set(edm && flash > 0 ? '#ffffff' : main);
    tintAmt = lit * (edm ? (flash > 0 ? 1 : 0.25 + 0.35 * pulse) : 0.3 + 0.15 * pulse); // 夜店：底光很暗、只淡淡染色，靠雷射與光點撐場
    // 屋內自發光的白牆跟著變暗（全場光線由場景照 light() 調）
    const keep = 1 - darkness() * 0.85;
    // 天花板燈條、圓環吊燈：一般狀態照室內燈模式（關燈自然／暖黃／明亮白）；開舞廳燈變霓虹
    const neonCol = disco === 'edm' ? (beatNo % 2 ? '#ff2bd6' : '#00e5ff') : '#ff8fb1';
    const baseCove = indoorLight === 'bright' ? '#ffffff' : indoorLight === 'warm' ? '#ffd98a' : '#ffe8b8';
    cove.color.set(baseCove).lerp(col.set(neonCol), disco === 'off' ? 0 : rolled);
    neonMat.color.set(neonCol).multiplyScalar(disco === 'off' ? 0 : rolled * (edm ? 0.6 + 0.6 * pulse : 0.7));
    neon.visible = rolled > 0.01 && disco !== 'off';
    for (const m of mats.values()) {
      let base = baseEmissive.get(m);
      if (!base) baseEmissive.set(m, (base = m.emissive.clone()));
      m.emissive.copy(base).multiplyScalar(keep);
    }
    dots.visible = lasers.visible = cones.visible = pools.visible = lit > 0;
    if (!dots.visible) return;
    for (let i = 0; i < DOTS; i++) {
      dir.copy(dirs[i]!).applyAxisAngle(X_AXIS, wobble).applyAxisAngle(Y_AXIS, spin);
      const { t, face } = hitRoom(dir);
      const open = face === 0 || face === 4; // 往西、往北是開放的（夾層欄杆外），那邊不投光點
      tmp.position.copy(BALL).addScaledVector(dir, t - 0.004);
      tmp.rotation.set(face === 2 || face === 3 ? -Math.PI / 2 : 0, face === 0 || face === 1 ? Math.PI / 2 : 0, 0);
      tmp.scale.setScalar(open ? 0 : (0.7 + t * 0.2) * (edm ? 0.8 + 0.5 * pulse : 1));
      tmp.updateMatrix();
      dots.setMatrixAt(i, tmp.matrix);
      // EDM：每拍換一組顏色、三分之一的點輪流全亮全滅（頻閃）；抒情：暖色慢慢閃爍
      const on = edm ? ((i + beatNo) % 3 === 0 ? 1.8 : (i + beatNo) % 3 === 1 ? 0.9 : 0.05) : 0.7 + 0.5 * Math.sin(now * 2.2 + i);
      col.set(edm ? scheme[(i + beatNo) % scheme.length]! : scheme[i % scheme.length]!);
      dots.setColorAt(i, col.multiplyScalar(lit * pulse * on));
    }
    // 細光束：彩球射出四道（同日使用者：細的太多，總共四支就好、其他以圓錐為主）；EDM 快轉每拍換色，抒情兩道慢晃
    const beams = edm ? LASERS : 2;
    for (let i = 0; i < LASERS; i++) {
      const a = (i / beams) * Math.PI * 2 + (edm ? now * 1.9 : now * 0.3);
      const down = edm ? 0.25 + 0.35 * Math.sin(now * 2.3 + i) : 0.45 + 0.1 * Math.sin(now * 0.5 + i);
      dir.set(Math.cos(a), -down, Math.sin(a)).normalize();
      const { t } = hitRoom(dir);
      tmp.position.copy(BALL);
      tmp.lookAt(BALL.x + dir.x, BALL.y + dir.y, BALL.z + dir.z);
      tmp.scale.set(1, 1, i < beams ? t : 0);
      tmp.updateMatrix();
      lasers.setMatrixAt(i, tmp.matrix);
      col.set(edm ? scheme[(i + beatNo * 2) % scheme.length]! : scheme[i % scheme.length]!);
      lasers.setColorAt(i, col.multiplyScalar(lit * (edm ? 0.6 + 0.8 * pulse : 0.5 * pulse)));
    }
    // 搖頭燈：EDM 全部快速畫圈、每拍換色、打拍子時開口最亮；抒情隔一顆開、慢慢晃、暖色
    HEADS.forEach(({ at: h, aim }, i) => {
      const on = edm || i % 2 === 0;
      const sway = edm ? now * 2.1 + i * 1.3 : now * 0.35 + i * 2;
      if (aim.y === -1) {
        // 天花板的：往下打、畫圈
        const tilt = edm ? 0.35 + 0.3 * Math.sin(now * 1.3 + i) : 0.25 + 0.12 * Math.sin(now * 0.5 + i);
        dir.set(Math.sin(sway) * tilt, -1, Math.cos(sway) * tilt * (i % 2 ? -1 : 1)).normalize();
      } else {
        // 欄杆上的：朝客廳左右掃、上下點頭（偶爾掃上天花板）
        const yaw = Math.sin(sway) * (edm ? 0.9 : 0.5);
        const pitch = edm ? -0.15 - 0.75 * (0.5 + 0.5 * Math.sin(now * 1.7 + i * 0.9)) : -0.45 + 0.15 * Math.sin(now * 0.4 + i);
        dir.set(aim.x, 0, aim.z).applyAxisAngle(Y_AXIS, yaw);
        dir.y = Math.tan(-pitch) * -1;
        dir.normalize();
      }
      const { t, face } = hitRoom(dir, h);
      tmp.position.copy(h);
      tmp.lookAt(h.x + dir.x, h.y + dir.y, h.z + dir.z);
      const narrow = aim.y === -1 ? 0.7 : 0.4; // 參考照片的光束細長；欄杆的離得近更要窄，不然疊成一片白
      tmp.scale.set(on ? t * narrow : 0, on ? t * narrow : 0, on ? t : 0);
      tmp.updateMatrix();
      cones.setMatrixAt(i, tmp.matrix);
      // 地上（或牆上）那一圈光，大小照光錐到那裡的開口
      tmp.position.copy(h).addScaledVector(dir, t - 0.006);
      tmp.rotation.set(face === 2 || face === 3 ? -Math.PI / 2 : 0, face === 0 || face === 1 ? Math.PI / 2 : 0, 0);
      tmp.scale.setScalar(on ? 0.26 * t * narrow * 1.15 : 0);
      tmp.updateMatrix();
      pools.setMatrixAt(i, tmp.matrix);
      // EDM 每隔 4 拍有 4 拍分成紅藍兩邊（參考照片那排 PAR 燈），其他時候每拍換色
      const split = edm && Math.floor(beatNo / 4) % 2 === 1;
      col.set(split ? (h.x + h.z < 1.6 ? '#ff1a3c' : '#1a5cff') : edm ? scheme[(i + beatNo) % scheme.length]! : scheme[i % scheme.length]!);
      const k = lit * (edm ? 0.08 + 0.18 * pulse + (flash > 0 ? 0.12 : 0) : 0.065 + 0.05 * pulse); // 光錐要看得穿，不然一道道實心柱子
      cones.setColorAt(i, col.clone().multiplyScalar(k));
      pools.setColorAt(i, col.multiplyScalar(k * 2.2));
    });
    for (const m of [dots, lasers, cones, pools]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };
  // 打拍白閃時一下子亮回來
  const darkness = () => {
    if (!inside) return 0;
    if (disco !== 'off') return rolled * (disco === 'edm' ? 0.96 : 0.88) * (1 - flash * 0.8);
    return manualCurtains && indoorLight === 'off' ? rolled * 0.28 : 0;
  };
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
  addBox(W + E - T * 2, 0.045, D - T * 2, '#f7f1e6', E / 2, H - 0.08, 0, false);
  const hangLight = (x: number, y: number, z: number) => {
    addBox(0.5, 0.03, 0.34, '#fef9c3', x, y, z, false);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff7d6' }));
    bulb.position.set(x, y - 0.04, z);
    root.add(bulb);
  };
  // 餐桌上方的圓環吊燈（取代原本方形吊燈）
  {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.007, 6, 40), cove);
    ring.position.set(2.25, H - 0.5, 0.1);
    ring.rotation.x = Math.PI / 2;
    root.add(ring);
    addBox(0.004, 0.49, 0.004, '#3f3f46', 2.25, H - 0.5, 0.1, false);
  }
  // 中島上方三盞球形吊燈（S186 跟著原版中島；舊的大理石中島與北牆大理石檯面拿掉）
  for (const x of [ISLAND_PLATES_X[0] - 0.4, ISLAND_PLATES_X[0], ISLAND_PLATES_X[2]]) {
    addBox(0.003, story - 0.66, 0.003, '#3f3f46', x, 0.66, ISLAND_PREP_Z, false);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff3d6' }));
    bulb.position.set(x, 0.64, ISLAND_PREP_Z);
    root.add(bulb);
  }
  // 餐桌上的黑色筆記本（S171：按 E 留言；最後一頁是死亡筆記彩蛋）
  {
    const nx = home.notebookSpot.x - home.center.x;
    const nz = home.notebookSpot.z - home.center.z;
    // S223：靠近發光要改 emissive，不能用 mat() 共用的材質（同色的其他方塊會一起亮）
    for (const m of [addBox(0.09, 0.012, 0.12, '#111111', nx, 0.2, nz, false), addBox(0.05, 0.002, 0.018, '#e7e5e4', nx, 0.212, nz - 0.03, false)]) {
      const own = (m.material as THREE.MeshLambertMaterial).clone();
      m.material = own;
      glowMats.notebook.push(own);
    }
    {
      const h = makeHalo(0.26);
      h.position.set(nx, 0.2015, nz);
      interior.add(h);
      halos.notebook.push(h);
    }
  }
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

  const potX = R - 0.38;
  const potZ = -D / 2 + 0.5;
  void potX;
  void potZ; // 盆栽改用模型（HOME_ITEMS）
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-doorW / 2, 0, -D / 2);
  // 門扇填滿整個門洞（原本四周各留 4 公分縫，屋裡看得到外面，2026-11-19 使用者：會透出去）
  // 屋內這一側跟外面同一扇木門：暖木色加側邊亮玻璃（原本整片深棕，從屋裡看像一塊黑板，2026-11-20 使用者截圖）
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.04), mat('#7a5638'));
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.16, doorH * 0.9, 0.045), new THREE.MeshBasicMaterial({ color: '#cfe8f5' }));
  sideGlass.position.set(doorW * 0.12, doorH / 2, 0);
  leaf.position.set(doorW / 2, doorH / 2, 0);
  const knob = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.3, 0.02), mat('#c9a96e'));
  knob.position.set(doorW - 0.05, doorH * 0.5, 0.035);
  doorPivot.add(leaf, sideGlass, knob);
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
  // 遊戲片牆：書櫃載好後，從上往下打射線找出每一層板的高度，每層排一列遊戲盒（封面朝房間）；最上面那層擺掌機
  const gameShelves: THREE.Object3D[] = [];
  const studyShelves: THREE.Object3D[] = [];
  // 偶爾躺在空躺椅上的貓（CityScene 每格照 homeCatLounger 給第幾張，null 是沒有）
  let cat: THREE.Object3D | null = null;
  let catAt: number | null = null;
  let catPattern = -1;
  const catBaseMaterials = new Map<THREE.Mesh, THREE.Material | THREE.Material[]>();
  const coatPalettes = [
    ['#c8753e', '#f0dfc4', '#70442e'], // 橘白
    ['#34363c', '#f2f0eb', '#575b62'], // 黑白
    ['#bd6d3a', '#f4e9d7', '#363238'], // 三花
    ['#747d88', '#d9dce0', '#4a5058'], // 灰白
    ['#e6d3ae', '#fff4df', '#a9865d'], // 奶油色
    ['#89664d', '#d8c1a7', '#493b33']  // 虎斑棕
  ];
  const colorCat = () => {
    if (!cat) return;
    const palette = coatPalettes[Math.abs(catPattern) % coatPalettes.length]!;
    let mi = 0;
    cat.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (!catBaseMaterials.has(o)) catBaseMaterials.set(o, o.material);
      const source = catBaseMaterials.get(o)!;
      const recolor = (material: THREE.Material) => {
        const m = material.clone();
        const c = (m as THREE.MeshStandardMaterial).color;
        if (c) {
          const luminance = c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
          c.set(luminance < 0.08 ? '#25252a' : luminance > 0.82 ? palette[1]! : mi++ % 3 === 1 ? palette[2]! : palette[0]!);
          if ('vertexColors' in m) (m as THREE.MeshStandardMaterial).vertexColors = false;
        }
        return m;
      };
      o.material = Array.isArray(source) ? source.map(recolor) : recolor(source);
    });
  };
  const placeCat = () => {
    if (!cat) return;
    colorCat();
    const l = catAt === null ? null : HOME_LOUNGERS[catAt];
    cat.visible = !!l;
    if (l) {
      cat.position.set(l.x, HOME_DECK_Y + 0.1, l.z + 0.05);
      cat.rotation.y = 0.6;
    }
  };
  const GAME_TITLES: [string, string, string][] = [
    ['GTA 6', '#c2185b', '#ffb300'], ['快逃', '#0f766e', '#22d3ee'], ['IINI', '#4c1d95', '#f472b6'], ['RACER', '#b91c1c', '#f97316'],
    ['DUNGEON', '#1e293b', '#a3e635'], ['SPACE', '#1e3a8a', '#38bdf8'], ['NINJA', '#3f3f46', '#ef4444'], ['FARM', '#166534', '#fde047'],
    ['KART', '#9333ea', '#facc15'], ['SOCCER', '#065f46', '#f8fafc'], ['ZOMBIE', '#3f6212', '#7f1d1d'], ['PUZZLE', '#be185d', '#93c5fd']
  ];
  const fillGameWall = (kit: Map<string, THREE.Object3D>) => {
    root.updateMatrixWorld(true);
    const rc = new THREE.Raycaster();
    let n = 0;
    gameShelves.forEach((shelf, si) => {
      const ys: number[] = [];
      const origin = root.localToWorld(new THREE.Vector3(shelf.position.x + 0.02, 0.62, shelf.position.z + 0.03));
      rc.set(origin, new THREE.Vector3(0, -1, 0));
      rc.far = 0.7;
      for (const h of rc.intersectObject(shelf, true)) {
        const y = root.worldToLocal(h.point.clone()).y;
        if (h.face && h.face.normal.y > 0.5 && !ys.some((v) => Math.abs(v - y) < 0.03)) ys.push(y);
      }
      ys.sort((a, b) => b - a);
      ys.forEach((y, li) => {
        if (li === 0) {
          const gb = kit.get(si % 2 ? 'gameboy' : 'controller')?.clone();
          if (gb) {
            gb.position.set(shelf.position.x, y + 0.001, shelf.position.z);
            gb.rotation.y = Math.PI / 2;
            interior.add(gb);
          }
          return;
        }
        for (let k = 0; k < 5; k++) {
          const [t, a1, a2] = GAME_TITLES[n++ % GAME_TITLES.length]!;
          const gc = makeGameCase(t, a1, a2);
          gc.position.set(shelf.position.x + 0.03, y + 0.001, shelf.position.z - 0.08 + k * 0.04);
          gc.rotation.y = Math.PI / 2;
          interior.add(gc);
        }
      });
    });
  };
  void loadHomeFurniture().then((kit) => {
    if (!kit) return;
    for (const it of homeItems(home, sofaX, sofaZ, bedX, bedZ, deskX, deskZ)) {
      const src = kit.get(it.file);
      if (!src) continue;
      const o = src.clone();
      o.name = `home-${it.file}`;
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
      // 車庫在主屋外框外面，人在車庫裡時 setInside 是 false：車庫的車放在一直畫的 exterior
      (it.file.startsWith('garage') || it.file.startsWith('yard') ? exterior : interior).add(o);
      if (it.file === 'gamingDesk') placeDeskGear(o, kit);
      if (it.file === 'studyDesk') {
        o.updateMatrixWorld(true);
        const top = new THREE.Box3().setFromObject(o).max.y - root.position.y;
        // S193：二樓書房寬螢幕顯示器外框（YouTube 影片透過 CSS3DRenderer 直接投影在螢幕上，不跳出視窗）
        const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.016), mat('#0f172a'));
        bezel.position.set(it.x, HOME_STORY + 0.35, it.z + 0.068);
        interior.add(bezel);
        const screenBack = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), new THREE.MeshBasicMaterial({ color: '#07080c' }));
        screenBack.position.set(it.x, HOME_STORY + 0.35, it.z + 0.059);
        screenBack.rotation.y = Math.PI;
        interior.add(screenBack);
        const standNeck = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.06, 0.02), mat('#1e293b'));
        standNeck.position.set(it.x, top + 0.03, it.z + 0.072);
        interior.add(standNeck);
        const standFoot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 0.07), mat('#1e293b'));
        standFoot.position.set(it.x, top + 0.004, it.z + 0.065);
        interior.add(standFoot);
        for (const [key, x, z] of [['keyboard', it.x, it.z - 0.08], ['mouse', it.x - 0.12, it.z - 0.08], ['tableLamp', it.x - 0.25, it.z + 0.06], ['smallPlant', it.x + 0.27, it.z + 0.06], ['tissueBox', it.x + 0.24, it.z - 0.06]] as const) { // 2026-12-01 使用者：書桌上不放書跟馬克杯（換成 50嵐 手搖杯）
          const device = kit.get(key)?.clone();
          if (!device) continue;
          device.position.set(x, top + 0.002, z);
          device.rotation.y = Math.PI;
          interior.add(device);
        }
        // S223 計算機（2026-12-01 使用者：放二樓書房）：書桌左前角（人坐的那側是 −z），材質各自複製一份給靠近發光用
        const calc = kit.get('calculator')?.clone();
        if (calc) {
          calc.position.set(it.x - 0.27, top + 0.001, it.z - 0.09);
          calc.rotation.y = Math.PI - 0.25;
          calc.traverse((m) => {
            if (!(m instanceof THREE.Mesh)) return;
            const own = (m.material as THREE.MeshStandardMaterial).clone();
            m.material = own;
            glowMats.calc.push(own);
          });
          interior.add(calc);
          const h = makeHalo(0.2);
          h.position.set(it.x - 0.27, top + 0.0015, it.z - 0.09);
          interior.add(h);
          halos.calc.push(h);
        }
        // 手搖杯（2026-12-01 使用者：書桌上放一杯 50嵐、要像 50嵐）：Poly Pizza 沒有珍奶模型（只有咖啡杯、整塊灰的果昔杯），
        // 使用者要的樣子拼得出來就用簡單幾何（同溫泉毛巾的例外）：透明塑膠杯、奶茶、杯底黑珍珠、封膜、粗吸管、杯身店名貼紙
        interior.add(bubbleTea(it.x + 0.1, top + 0.001, it.z + 0.02));
      }
      if (it.file === 'bookcaseOpen') gameShelves.push(o);
      if (it.file === 'studyShelf' && it.x < -2.9 && it.z < -0.7) studyShelves.push(o);
      if (it.file === 'yardCat') {
        cat = o;
        o.visible = false;
        placeCat();
      }
    }
    fillGameWall(kit);
    root.updateMatrixWorld(true);
    for (const shelf of studyShelves) for (const dz of [-0.09, 0.09]) {
      // 完整分層書櫃，書籍依真正層板高度排列；法線轉到世界座標。
      const ray = new THREE.Raycaster(root.localToWorld(new THREE.Vector3(shelf.position.x + 0.01, story + 0.6, shelf.position.z + dz)), new THREE.Vector3(0, -1, 0), 0, 0.65);
      const levels: number[] = [];
      for (const hit of ray.intersectObject(shelf, true)) {
        const y = root.worldToLocal(hit.point.clone()).y;
        const normal = hit.face?.normal.clone().transformDirection(hit.object.matrixWorld);
        if (normal && normal.y > 0.5 && !levels.some(v => Math.abs(v - y) < 0.03)) levels.push(y);
      }
      levels.sort((a, b) => b - a);
      for (const y of levels.slice(1)) {
        const books = kit.get('books')?.clone();
        if (!books) continue;
        books.name = 'study-shelf-books';
        books.scale.x *= 0.95;
        books.position.set(shelf.position.x + 0.005, y + 0.002, shelf.position.z + dz);
        books.rotation.y = Math.PI / 2;
        interior.add(books);
        if (dz < 0) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.004, 0.31), new THREE.MeshBasicMaterial({ color: '#f3cf91' }));
          strip.position.set(shelf.position.x + 0.065, y - 0.006, shelf.position.z);
          interior.add(strip);
        }
      }
    }
    // 二樓書房大書櫃中發光的書《出社會要注意的大小事》（稍微抽出、金邊暖亮微光）
    const glowBook = new THREE.Group();
    glowBook.name = 'study-life-book';
    const bookCover = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.095, 0.028),
      new THREE.MeshStandardMaterial({ color: '#fef08a', emissive: '#f59e0b', emissiveIntensity: 0.95, roughness: 0.32, metalness: 0.25 })
    );
    const bookPages = new THREE.Mesh(
      new THREE.BoxGeometry(0.104, 0.088, 0.022),
      new THREE.MeshBasicMaterial({ color: '#fffbeb' })
    );
    bookPages.position.x = 0.005;
    const bookHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 10),
      new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.28, depthWrite: false })
    );
    bookHalo.position.x = 0.03;
    glowBook.add(bookCover, bookPages, bookHalo);
    glowBook.position.set(-2.90, story + 0.30, -1.58);
    glowBook.rotation.y = 0.14;
    interior.add(glowBook);
  });

  const tvX = sofaX;
  addBox(0.96, 0.55, 0.02, '#0f172a', tvX, 0.2, D / 2 - T / 2 - 0.03); // 電視框（約 3.6 公尺寬、160 吋嵌在大理石主牆上，2026-11-19 使用者兩次說電視不夠大；螢幕要播影片）

  // 住家客廳高級 Hi-Fi 劇院音響組（S192：電視左右旗艦落地塔型喇叭＋香檳金單體＋電視下全景聲 Soundbar＋右側重低音）
  const spkZ = D / 2 - T / 2 - 0.11;
  const spkGoldMat = new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.72, roughness: 0.26 });
  const spkConeMat = new THREE.MeshStandardMaterial({ color: '#1b1f27', metalness: 0.35, roughness: 0.45 });
  const spkLedMat = new THREE.MeshBasicMaterial({ color: '#60a5fa' });
  const makeTowerSpeaker = (sx: number) => {
    const g = new THREE.Group();
    g.position.set(sx, 0.04, spkZ);
    // 香檳金避震底座
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.018, 0.145), spkGoldMat);
    base.position.y = 0.009;
    base.castShadow = true;
    g.add(base);
    // 鋼琴黑主箱體
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.52, 0.125), mat('#111318'));
    body.position.y = 0.018 + 0.26;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    // 兩側胡桃木高級飾板
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.48, 0.11), mat('#5c3a24'));
      panel.position.set(side * 0.064, 0.278, 0);
      g.add(panel);
    }
    // 正面三顆同軸／低音單體（朝 -z 面對沙發：高音＋中音＋大低音）
    const drivers: [number, number][] = [
      [0.45, 0.022], // 高音單體
      [0.34, 0.036], // 中音單體
      [0.19, 0.046], // 低音單體
    ];
    for (const [dy, r] of drivers) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.006, r + 0.006, 0.006, 16), spkGoldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, dy, -0.064);
      g.add(ring);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.65, 0.008, 16), spkConeMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(0, dy, -0.066);
      g.add(cone);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.01, 12), spkGoldMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(0, dy, -0.068);
      g.add(cap);
    }
    // 頂部藍光 Hi-Fi 指示燈條
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.006, 0.006), spkLedMat);
    led.position.set(0, 0.525, -0.064);
    g.add(led);
    root.add(g);
  };
  makeTowerSpeaker(tvX - 0.59);
  makeTowerSpeaker(tvX + 0.59);

  // 電視正下方全景聲 Soundbar（黑鋼琴烤漆＋金色邊飾）
  addBox(0.62, 0.032, 0.055, '#111318', tvX, 0.145, D / 2 - T / 2 - 0.065);
  const sbTrim = new THREE.Mesh(new THREE.BoxGeometry(0.624, 0.005, 0.006), spkGoldMat);
  sbTrim.position.set(tvX, 0.161, D / 2 - T / 2 - 0.094);
  root.add(sbTrim);

  // 右側地板重低音 Subwoofer
  const subX = tvX + 0.76;
  addBox(0.16, 0.18, 0.16, '#111318', subX, 0.04, spkZ);
  const subRing = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.006, 16), spkGoldMat);
  subRing.rotation.x = Math.PI / 2;
  subRing.position.set(subX, 0.13, spkZ - 0.082);
  root.add(subRing);
  const subCone = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.032, 0.008, 16), spkConeMat);
  subCone.rotation.x = Math.PI / 2;
  subCone.position.set(subX, 0.13, spkZ - 0.084);
  root.add(subCone);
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
  // 場景每格都呼叫：關著（全黑）、PS5 靜態畫面沒變時不重畫，不然每格重新上傳一張 480×270（約 0.5 MB）；播影片照樣每格畫
  let tvStill = '';
  const paintTv = (channel: number, now: number, ps5 = false) => {
    const ctx = tvPaint?.ctx;
    if (!ctx || !tvPaint) return;
    const still = ps5 ? `ps5:${ps5Pic?.ready ?? false}:${ps5Pic?.failed ?? false}` : channel < 0 || channel >= TV_FILES.length ? 'off' : '';
    if (still && still === tvStill) return;
    tvStill = still;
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
  // 遊戲室（2026-11-20 使用者選深灰底＋紫藍燈）：四面內牆貼深灰牆面，天花板四周一圈紫藍燈條，西牆留車庫門洞
  {
    const R = { x0: -W / 2 + T / 2, x1: -0.83, z0: -D / 2 + T / 2, z1: -0.38 };
    const wallH = story - 0.06;
    const grey = new THREE.MeshLambertMaterial({ color: '#545a68' }); // 深灰（不是黑）
    const panel = (w: number, x: number, z: number, rotY: number, y0 = 0, h = wallH) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), grey);
      m.position.set(x, y0 + h / 2, z);
      m.rotation.y = rotY;
      root.add(m);
    };
    const gz0 = HOME_GARAGE_DOOR.z0;
    const gz1 = HOME_GARAGE_DOOR.z1;
    panel(R.x1 - R.x0, (R.x0 + R.x1) / 2, R.z0 + 0.004, 0); // 北牆
    panel(-0.53 - R.z0, R.x0 + 0.004, (R.z0 - 0.53) / 2, Math.PI / 2); // 西牆
    panel(-1.45 - R.z0, R.x1 - 0.004, (R.z0 - 1.45) / 2, -Math.PI / 2); // 東牆（門北邊）
    panel(R.z1 + 1.0, R.x1 - 0.004, (-1.0 + R.z1) / 2, -Math.PI / 2); // 東牆（門南邊）
    panel(-1.35 + 2.37, (-2.37 - 1.35) / 2, R.z1 - 0.004, Math.PI); // 南牆
    panel(-0.83 + 0.95, (-0.95 - 0.83) / 2, R.z1 - 0.004, Math.PI);
    panel(-2.37 - R.x0, (R.x0 - 2.37) / 2, -0.53 - 0.004, Math.PI); // 南牆西段（樓梯那邊退後的那段）
    rgbStrip(R.x1 - R.x0, 0.012, (R.x0 + R.x1) / 2, story - 0.1, R.z0 + 0.01);
    rgbStrip(R.x1 - R.x0, 0.012, (R.x0 + R.x1) / 2, story - 0.1, R.z1 - 0.01);
    rgbStrip(0.012, R.z1 - R.z0, R.x0 + 0.01, story - 0.1, (R.z0 + R.z1) / 2);
    rgbStrip(0.012, R.z1 - R.z0, R.x1 - 0.01, story - 0.1, (R.z0 + R.z1) / 2);
    void gz0;
    void gz1; // 門框、門板改在外面那段畫（innerDoor，兩邊都看得到）
  }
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
    // 雙螢幕、鍵盤用模型（Kenney，原本是方塊框加平面）；快逃.jpg 的畫面貼在左邊那台的螢幕面上
    const screenFor = (x: number, rotY: number) => {
      const m = kit.get('monitor')?.clone();
      if (!m) return null;
      m.position.set(x, top, back + 0.02);
      m.rotation.y = rotY;
      gear.add(m);
      m.updateMatrixWorld(true);
      const mb = new THREE.Box3().setFromObject(m);
      return { m, height: mb.max.y - mb.min.y };
    };
    const left = screenFor(cx - 0.155, 0.1);
    screenFor(cx + 0.155, -0.1);
    if (left) {
      monitor.geometry.dispose();
      monitor.geometry = new THREE.PlaneGeometry(0.252, 0.145);
      monitor.position.set(cx - 0.155 + Math.sin(0.1) * 0.016, top + left.height * 0.6, back + 0.02 + Math.cos(0.1) * 0.016);
      monitor.rotation.y = 0.1;
    } else monitor.visible = false;
    const kb = kit.get('keyboard')?.clone();
    if (kb) {
      kb.position.set(cx - 0.02, top + 0.001, (box.min.z + box.max.z) / 2 + 0.06);
      gear.add(kb);
    }
    const mouse = kit.get('mouse')?.clone();
    if (mouse) { mouse.position.set(cx + 0.14, top + 0.001, (box.min.z + box.max.z) / 2 + 0.06); gear.add(mouse); }
    // 桌子前緣與桌腳的紫藍燈條（跟遊戲室燈條同一組顏色，一起呼吸）
    for (const [w, d, x, y, z] of [
      [box.max.x - box.min.x, 0.006, cx, top - 0.006, box.max.z + 0.002],
      [0.006, 0.006, box.min.x + 0.01, 0, box.max.z],
      [box.max.x - box.min.x - 0.04, 0.006, cx, 0.004, box.max.z - 0.02]
    ] as const) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w, w === 0.006 ? top : 0.006, d), rgbMaterial());
      strip.position.set(x, w === 0.006 ? top / 2 : y, z);
      gear.add(strip);
    }
    // 桌上一疊遊戲片（立著、封面朝人）
    [['GTA 6', '#c2185b', '#ffb300'], ['快逃', '#0f766e', '#22d3ee'], ['IINI', '#4c1d95', '#f472b6']].forEach(([t, a1, a2], i) => {
      const gc = makeGameCase(t!, a1!, a2!);
      gc.position.set(box.max.x - 0.2 + i * 0.006, top + 0.001, back + 0.06 + i * 0.006);
      gc.rotation.y = -0.2;
      gear.add(gc);
    });
    const console = kit.get('gameConsole')?.clone();
    if (console) {
      console.position.set(box.max.x - 0.08, top + 0.005, (box.min.z + box.max.z) / 2);
      console.rotation.y = Math.PI / 2;
      gear.add(console);
    }
    gear.visible = true;
  };
  let pcPic: StillPic | null = null;
  let pcShown = '';
  // 場景每格都呼叫：畫面（開關、圖片載好沒）沒變就不重畫，不然每格重新上傳一張 640×400（約 1 MB）
  const paintPc = (on: boolean) => {
    const ctx = pc?.ctx;
    if (!ctx || !pc) return;
    const shown = on ? `on:${pcPic?.ready ?? false}:${pcPic?.failed ?? false}` : 'off';
    if (shown === pcShown) return;
    pcShown = shown;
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
    arcades,
    ps5Console,
    gta6Case,
    setDoor,
    setInnerDoor(open: number) {
      // 兩扇都往車庫那側（−x）打開：北扇繞門軸轉、南扇反方向
      for (const p of innerLeaves) p.rotation.y = p.userData.side * (Math.PI / 2) * 0.92 * Math.max(0, Math.min(1, open));
    },
    setLift(dy: number) {
      liftDeck.position.y = dy;
    },
    setGarage(open: number) {
      // 整片往上收：超過門洞頂的橫條捲進捲軸箱（藏起來），底條跟著上去
      const lift = Math.max(0, Math.min(1, open)) * ROLL_TOP;
      for (const slat of rollSlats) {
        const y = slat.userData.y0 + lift;
        slat.position.y = y;
        slat.visible = y < ROLL_TOP - SLAT_H / 2 + 0.001;
      }
      bottomBar.position.y = Math.min(ROLL_TOP - 0.01, 0.01 + lift);
    },
    // 通往泳池的折疊門（2026-11-27）：只設目標，updateTime 動畫
    setPoolDoor(open: boolean) {
      poolFoldTarget = open ? 1 : 0;
    },
    setHomeUse: setHomeApplianceState,
    setCookingCarry(avatar, id) {
      let grip = avatar.getObjectByName('home-cooking-grip');
      const model = id ? cookingFoodModels.get(id) : undefined;
      if (!model && !grip) return;
      if (!grip) {
        // 捧在胸前（S186：原本掛右手側邊，斜俯視鏡頭從上面看會被肩膀擋住、看起來手上沒東西）；照根節點縮放換回世界大小
        grip = new THREE.Group();
        grip.name = 'home-cooking-grip';
        const sc = avatar.scale.x || 1;
        grip.position.set(0, 0.27 / sc, 0.11 / sc);
        grip.scale.setScalar(1.15 / sc);
        avatar.add(grip);
      }
      if (grip.userData.model !== model) {
        grip.clear();
        if (model) grip.add(model.clone());
        grip.userData.model = model;
      }
    },
    updateCooking(p, cooking, now) {
      const nearby = p && p.x > 0.65 && p.z < 0.45;
      const focus = p && cooking.station(p);
      // v2.18 updateInteractionFocus：工作站光圈 3 公尺內才淡淡出現，對準的綠色呼吸、教學指的黃色；
      // 食材籃平常不畫光圈，只有站在前面那一籃（綠、放大）和教學要拿的那一籃（黃）
      const missingKind = cooking.game.order.needs.find(n => !cooking.game.plate.some(it => it.kind === n.kind && it.stage === n.stage))?.kind;
      for (const { station, ring, glow } of cookingRings) {
        const start = station.id === 'start';
        const bin = station.id === 'supply';
        const selected = !!p && (start ? cooking.atStart(p) : !!focus && focus.x === station.x && focus.z === station.z);
        const guided = !start && !selected && cooking.guide === station.id && (!bin || missingKind === ('name' in station ? station.name : ''));
        const discoverable = !bin && !!p && Math.hypot(p.x - station.x, p.z - station.z) < 3 * KH;
        const shown = !!nearby && cooking.active && (bin ? selected || guided : selected || guided || discoverable);
        ring.visible = glow.visible = shown;
        if (!shown) continue;
        ring.material.color.set(selected ? (bin ? '#30db85' : '#36d888') : guided ? '#ffbf47' : '#739d8c');
        ring.material.opacity = selected ? (bin ? 0.92 : 0.86) : guided ? 0.76 : 0.22;
        ring.scale.setScalar(ring.userData.base * (selected ? (bin ? 1.16 : 1 + 0.055 * Math.sin(now * 5)) : 1));
        glow.material.opacity = selected ? 0.16 : guided ? 0.15 : 0.035;
      }
      // 選中的訂單那個盤位 ghost 圈變深金（v2.18）；暫放兩格：選中綠、有東西灰綠、空的淡（updateStagingSlotRings）
      kitchenStage.plateGhosts.forEach((ring, slot) => {
        const on = slot === cooking.game.selectedOrderSlot;
        (ring.material as THREE.MeshBasicMaterial).color.set(on ? '#bc8738' : '#a7895b');
        (ring.material as THREE.MeshBasicMaterial).opacity = on ? 0.85 : 0.28;
      });
      kitchenStage.slotRings.forEach((ring, i) => {
        const on = i === cooking.stagingSlot;
        const full = !!cooking.game.staging[i];
        (ring.material as THREE.MeshBasicMaterial).color.set(on ? '#66b58c' : full ? '#c9d7c6' : '#edf0e1');
        (ring.material as THREE.MeshBasicMaterial).opacity = on ? 0.95 : full ? 0.42 : 0.65;
      });
      steam.forEach((puff, i) => {
        const phase = (now + i / steam.length) % 1;
        puff.position.set(Math.sin(i * 2.4 + phase) * 0.03, 0.035 + phase * 0.15, Math.cos(i * 2.4) * 0.028);
        puff.material.opacity = cooking.game.pan ? 0.28 * (1 - phase) : 0;
      });
      const cutting = cooking.game.chopping > 0 && cooking.game.prep?.stage === 'raw';
      knife.position.y = cutting ? 0.29 + Math.abs(Math.sin(now * 19)) * 0.055 : 0.278;
      knife.rotation.z = cutting ? Math.sin(now * 19) * 0.16 : Math.PI / 2;
      if (cooking.active) loadCookingFood();
      updateCookingProgress(cooking);
      refreshDishes(cooking);
      {
        const g = cooking.game;
        if (washSerial >= 0 && g.messageSerial !== washSerial && g.lastOk && g.lastMessage.includes('洗乾淨了')) washUntil = now + 1;
        washSerial = g.messageSerial;
        const left = washUntil - now;
        washCelebration.visible = cooking.active && left > 0;
        if (washCelebration.visible) {
          washCelebration.position.y = 1.48 + (0.95 - left) * 0.2;
          washCelebration.rotation.y += 0.035;
          washCelebration.scale.setScalar(0.86 + 0.12 * Math.sin(now * 11));
        }
      }
      {
        const g = cooking.game;
        if (servedCount >= 0 && g.completed > servedCount && cooking.active) {
          const id = g.lastServedDish ?? g.activeOrders[g.selectedOrderSlot];
          putFoodModel(servedDish, { kind: dishes.find(d => d.id === id)?.finalModel ?? '', stage: '' }, true);
          servedUntil = now + g.returnDelaySeconds;
        }
        servedCount = g.completed;
        served.visible = cooking.active && now < servedUntil;
      }
      {
        const g = cooking.game;
        const missing = g.order.needs.find(n => !g.plate.some(it => it.kind === n.kind && it.stage === n.stage))?.kind;
        const bin = cooking.guide === 'supply' ? KITCHEN_BINS.find(b => b.kind === missing) : undefined;
        const at = bin ?? (cooking.guide ? COOKING_STATIONS.find(st => st.id === cooking.guide) : undefined);
        guideArrow.visible = cooking.active && !!at;
        if (at) {
          guideArrow.position.set(at.x, 2.12 * KS + Math.sin(now * 4) * 0.16 * KS, at.z);
          guideArrow.rotation.y = now * 0.6;
        }
      }
      // 食材架、籃裡食材只給料理中的人；沒在料理的人看到空廚房
      kitchenStage.binShelf.visible = cooking.active;
      binFood.forEach((slot, i) => {
        slot.visible = cooking.active;
        if (cooking.active) putFoodModel(slot, { kind: KITCHEN_BINS[i]!.kind, stage: 'raw' });
      });
      const g = cooking.game;
      const toss = cooking.toss;
      // v2.18 投擲飛行：0.42 秒、從手（0.9 公尺）飛到目標高度（地上 0.13、其他是檯面上），弧高 0.78 公尺，邊飛邊轉
      const t = toss ? (Date.now() - toss.at) / 420 : -1;
      tossedFood.visible = cooking.active && !!toss && t >= 0 && t < 1;
      if (toss && tossedFood.visible) {
        const endY = (g.groundItems.some(item => item.x === toss.to.x && item.z === toss.to.z) ? 0.13 : 1.1) * KS;
        tossedFood.position.set(
          THREE.MathUtils.lerp(toss.from.x, toss.to.x, t),
          THREE.MathUtils.lerp(0.9 * KS, endY, t) + Math.sin(Math.PI * t) * 0.78 * KS,
          THREE.MathUtils.lerp(toss.from.z, toss.to.z, t)
        );
        tossedFood.rotation.y = t * 0.42 * 9;
        putFoodModel(tossedFood, toss.item);
      }
      droppedFood.forEach((slot, i) => {
        const item = g.groundItems[i];
        slot.visible = cooking.active && item?.x !== undefined && item.z !== undefined;
        if (slot.visible && item) {
          slot.position.set(item.x!, 0.05, item.z!);
          putFoodModel(slot, item);
        }
      });
      const items = [g.prep, g.pan, ...g.staging, ...g.plateStates.map(plate => plate.items[plate.items.length - 1])];
      cookingFoodSlots.forEach((slot, i) => {
        const item = items[i];
        const plate = g.plateStates[i - 4];
        const plateModel = dinnerPlates[i - 4];
        if (plateModel) plateModel.visible = cooking.active && !plate?.held;
        const dish = plate?.assembled ? dishes.find(d => d.id === g.activeOrders[i - 4]) : null;
        const key = dish?.finalModel ?? (item && `${item.kind}_${item.stage === 'burnt' ? 'cooked' : item.stage}`);
        const model = key && cookingFoodModels.get(key);
        if (slot.userData.model !== model) {
          slot.clear();
          if (model) slot.add(model.clone());
          slot.userData.model = model;
        }
        slot.visible = cooking.active && !plate?.held;
      });
    },
    setDisco(mode: DiscoMode) {
      disco = mode;
      discoKnob.material = mat(mode === 'off' ? '#71717a' : mode === 'edm' ? '#22d3ee' : '#f9a8d4');
    },
    setCurtains(closed: boolean) {
      manualCurtains = closed;
    },
    curtainClosed: () => rolled,
    setIndoorLight(mode: HomeLightMode) {
      indoorLight = mode;
    },
    darkness,
    tint: () => (inside && tintAmt > 0 ? { color: tint, amount: tintAmt } : null),
    setBeat(read: (() => BeatLevel) | null) {
      beatOf = read;
    },
    setTv: paintTv,
    setComputer: paintPc,
    updateTime(now: number) {
      const fdt = poolFoldAt === null ? 0 : Math.min(0.1, now - poolFoldAt);
      poolFoldAt = now;
      if (poolFold !== poolFoldTarget) {
        poolFold = poolFoldTarget > poolFold ? Math.min(poolFoldTarget, poolFold + fdt / 0.6) : Math.max(poolFoldTarget, poolFold - fdt / 0.6);
        placePoolPanels();
      }
      updateDisco(now);
      // 遊戲室燈條在紫與藍之間慢慢呼吸（2026-11-20 使用者選深灰底＋紫藍燈）
      const k = (Math.sin(now * 0.7) + 1) / 2;
      const color = GAME_PURPLE.clone().lerp(GAME_BLUE, k);
      for (const m of rgbMats) m.color.copy(color);
      waterStreams.forEach((m, i) => { m.scale.y = 0.8 + (Math.sin(now * 11 + i) + 1) * 0.12; });
      stepShower(now);
      tubBubbles.forEach((m, i) => { m.position.y = story + 0.13 + (Math.sin(now * 2 + i) + 1) * 0.006; });
      duck.position.y = story + 0.14 + Math.sin(now * 1.7) * 0.005;
      toast.position.y = 0.25 + (homeUseState.toaster === 'ready' ? 0.055 : homeUseState.toaster === 'toasting' ? Math.max(0, Math.sin(now * 13)) * 0.012 : 0);
      if (homeUseState.toaster === 'ready') toast.material.color.set('#b97839');
    },
    setCat(i: number | null, pattern: number) {
      if (i === catAt && pattern === catPattern) return;
      catAt = i;
      catPattern = pattern;
      placeCat();
    },
    kitchenSlotHits: kitchenStage.slotHits,
    setCutaway(on: boolean) {
      if (on === !!cutaway) return;
      if (on) {
        root.updateMatrixWorld(true);
        const base = root.getWorldPosition(new THREE.Vector3()).y;
        const box = new THREE.Box3();
        cutaway = [];
        root.traverse(o => {
          if (!(o instanceof THREE.Mesh) || !o.visible) return;
          box.setFromObject(o);
          // 二樓以上：頂碰到二樓地板、底不低於地板 0.2（樓板有厚度，底比地板低；夾層邊條、天花燈條底約 0.77 也藏；一樓上櫃、抽油煙機底約 0.5 不藏，整面高牆底在 0 不藏）
          if (box.min.y - base > HOME_STORY - 0.12 || (box.max.y - base > HOME_STORY - 0.01 && box.min.y - base > HOME_STORY - 0.2)) {
            o.visible = false;
            cutaway!.push(o);
          }
        });
      } else {
        for (const o of cutaway!) o.visible = true;
        cutaway = null;
      }
    },
    setInside(v: boolean) {
      if (v === inside) return;
      inside = v;
      applyInside();
    },
    syncPig: pigView.sync,
    setPeek(on: boolean) {
      if (on === peek) return;
      peek = on;
      applyInside();
    },
    syncCat: catView.sync,
    setGlow(kind: HomeGlowKind, amount: number) {
      const a = Math.max(0, Math.min(1, amount)) * GLOW_MAX;
      for (const m of glowMats[kind]) {
        const base = ((m.userData.glowBase as THREE.Color | undefined) ??= m.emissive.clone());
        m.emissive.copy(base).add(GLOW_TMP.copy(GLOW_COLOR).multiplyScalar(a));
      }
      for (const h of halos[kind]) {
        (h.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, amount)) * HALO_MAX;
        h.visible = amount > 0.01;
      }
    },
    update(bag: LootBag, owned: OwnedLoot) {
      const hasPs5 = bag.ps5 || owned.ps5;
      const hasGta = bag.gta6 || owned.gta6;
      (led.material as THREE.MeshBasicMaterial).color.set(hasPs5 ? '#4ade80' : '#334155');
      gta6Case.visible = hasGta;
    }
  };
}

// 50嵐 的杯子（2026-12-01 使用者附照片）：不透明黃色杯身、白色圓點、正面藍色圓角標誌寫白字店名、杯口白邊、透明吸管。
// 杯身一張 canvas 貼圖繞一圈（CylinderGeometry 的 u = 0.5 在 −z，標誌朝書桌坐人那側）；約 19 公分高，原點在杯底中心
function cupWrap() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f7d83a';
  g.fillRect(0, 0, 512, 320);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  for (let k = 0; k < 22; k++) {
    const x = (k * 97 + 30) % 512, y = 18 + ((k * 61) % 290);
    if (Math.abs(x - 256) < 82 && y > 60 && y < 190) continue; // 標誌框裡不放圓點
    g.beginPath();
    g.arc(x, y, 5 + (k % 3) * 2, 0, Math.PI * 2);
    g.fill();
  }
  // 白色斜線紋塊
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 2;
  for (const [x0, y0] of [[60, 40], [400, 210], [300, 250], [140, 230]] as const)
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.moveTo(x0 + k * 7, y0);
      g.lineTo(x0 + k * 7 + 22, y0 + 28);
      g.stroke();
    }
  // 標誌：細白線正方形框、裡面藍色橢圓、白字店名
  g.strokeStyle = '#ffffff';
  g.lineWidth = 3;
  g.strokeRect(186, 66, 140, 120);
  g.fillStyle = '#1f5fbf';
  g.beginPath();
  g.ellipse(256, 128, 54, 30, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffffff';
  g.font = 'bold 36px "Microsoft JhengHei", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('50嵐', 256, 129);
  g.fillStyle = '#1f3f7a';
  g.font = 'bold 14px sans-serif';
  g.fillText('SINCE 1994', 256, 236);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bubbleTea(x: number, y: number, z: number) {
  const g = new THREE.Group();
  g.name = 'bubble-tea';
  g.position.set(x, y, z);
  const H = 0.056, RT = 0.0135, RB = 0.0102;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(RT, RB, H, 28, 1, true).translate(0, H / 2, 0), new THREE.MeshLambertMaterial({ map: cupWrap(), side: THREE.DoubleSide }));
  g.add(body);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(RB, 20), new THREE.MeshLambertMaterial({ color: '#e9c22f' }));
  bottom.rotation.x = Math.PI / 2;
  bottom.position.y = 0.0004;
  g.add(bottom);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(RT, 0.0011, 6, 28), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = H;
  g.add(rim);
  const film = new THREE.Mesh(new THREE.CircleGeometry(RT, 24), new THREE.MeshLambertMaterial({ color: '#f4f4f1' }));
  film.rotation.x = -Math.PI / 2;
  film.position.y = H - 0.0008;
  g.add(film);
  const straw = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.075, 10, 1, true).translate(0, 0.0375, 0), new THREE.MeshLambertMaterial({ color: '#e8eef2', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  straw.position.set(0.003, H - 0.03, 0.002);
  straw.rotation.z = -0.12;
  g.add(straw);
  return g;
}
