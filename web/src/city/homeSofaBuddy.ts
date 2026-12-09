/**
 * 住家二樓沙發旁「哆啦O夢」（bjWib-18r-C）與二樓沙發坐姿輔助：
 * - 3D 模型本體執行三段式反應動作（微微嘆氣 → 歪頭思考 → 欠揍彈跳），對話文字改由底部 RPG 對話條清楚顯示。
 * - 中槍抖動：照命中點在模型上的位置分頭、身體、左右手、左右腳，各自一種反應，疊在原本的動作上。
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HOME_STORY, type Home } from './costco';
import type { Point } from './walk';

export const HOME_SOFA_BUDDY_LOCAL = { x: -2.76, y: HOME_STORY, z: 1.06, heading: Math.PI * 0.58 };
export const HOME_UPPER_SOFA_LOCAL = { x: -2.84, y: HOME_STORY, z: 1.62, heading: Math.PI / 2 };

export function nearHomeSofaBuddy(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY < HOME_STORY * 0.5) return false;
  const x = p.x - home.center.x;
  const z = p.z - home.center.z;
  return Math.hypot(x - HOME_SOFA_BUDDY_LOCAL.x, z - HOME_SOFA_BUDDY_LOCAL.z) <= 1.05;
}

export function nearHomeUpperSofa(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY < HOME_STORY * 0.5) return false;
  const x = p.x - home.center.x;
  const z = p.z - home.center.z;
  return Math.hypot(x - -2.72, z - HOME_UPPER_SOFA_LOCAL.z) <= 0.92;
}

export type BuddyZone = 'head' | 'body' | 'handL' | 'handR' | 'footL' | 'footR';

/**
 * 命中部位：照打到的那個零件（手、腳在模型裡各是獨立的網格）中心在整隻模型的位置判斷。
 * nx 是中心離中線多遠（除以半寬，正的是它自己的左手邊）、ny 是從腳底算的高度比例。
 * 照 sofa-buddy.glb 量的：雙手中心 |nx| 約 0.77、腳 ny 約 0.08、尾巴 0.17、項圈 0.53、頭與臉 0.58 以上。
 */
export function buddyZone(nx: number, ny: number): BuddyZone {
  if (ny > 0.56) return 'head';
  if (ny < 0.12) return nx >= 0 ? 'footL' : 'footR';
  if (Math.abs(nx) > 0.5) return nx >= 0 ? 'handL' : 'handR';
  return 'body';
}

const HIT_SECONDS: Record<BuddyZone, number> = { head: 0.8, body: 0.55, handL: 0.6, handR: 0.6, footL: 0.9, footR: 0.9 };

export interface HomeSofaBuddyView {
  root: THREE.Group;
  /** 射線打到模型就回距離與部位（沒載好、看不到回 null） */
  rayHit(ray: THREE.Raycaster): { dist: number; zone: BuddyZone } | null;
  hit(zone: BuddyZone): void;
  startReply(): void;
  update(dt: number): void;
  dispose(): void;
}

const loader = new GLTFLoader();

export function makeHomeSofaBuddyView(): HomeSofaBuddyView {
  const root = new THREE.Group();
  root.position.set(HOME_SOFA_BUDDY_LOCAL.x, HOME_SOFA_BUDDY_LOCAL.y, HOME_SOFA_BUDDY_LOCAL.z);
  root.rotation.y = HOME_SOFA_BUDDY_LOCAL.heading;

  const body = new THREE.Group();
  root.add(body);

  // 載入 bjWib-18r-C 模型並轉正 180 度面向二樓空間與玩家
  loader.load(
    `${import.meta.env.BASE_URL}models/home/sofa-buddy.glb`,
    (gltf) => {
      const m = gltf.scene;
      m.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      });
      const box = new THREE.Box3().setFromObject(m);
      modelBox = box.clone(); // 縮放前，跟各零件幾何同一個座標
      const sz = box.getSize(new THREE.Vector3());
      const scale = 0.50 / Math.max(sz.x, sz.y, sz.z, 1e-4);
      m.scale.setScalar(scale);
      m.rotation.y = Math.PI;
      const box2 = new THREE.Box3().setFromObject(m);
      const center = box2.getCenter(new THREE.Vector3());
      m.position.x -= center.x;
      m.position.z -= center.z;
      m.position.y -= box2.min.y;
      body.add(m);
    },
    undefined,
    () => {}
  );

  let idleT = 0;
  let scriptT = -1;
  let modelBox: THREE.Box3 | null = null;
  let shot: { zone: BuddyZone; t: number } | null = null;
  const part = new THREE.Vector3();

  // 中槍反應疊在當下的姿勢上：e 是衰減、各部位抖動方向與頻率不同
  const applyShot = (dt: number) => {
    body.scale.set(1, 1, 1);
    body.position.x = 0; // 原本的動作不碰 x，這裡每格歸零，不然會越抖越偏
    if (!shot) return;
    shot.t += dt;
    const { zone, t } = shot;
    if (t >= HIT_SECONDS[zone]) { shot = null; return; }
    const shake = (f: number, k: number) => Math.sin(t * f) * Math.exp(-t * k);
    if (zone === 'head') {
      // 頭：往後仰一下、腦袋高頻亂顫、腳離地小跳
      body.rotation.x -= 0.35 * Math.exp(-t * 6);
      body.rotation.z += 0.09 * shake(52, 5);
      body.rotation.y += 0.06 * shake(37, 5);
      if (t < 0.22) body.position.y += Math.sin((t / 0.22) * Math.PI) * 0.035;
    } else if (zone === 'body') {
      // 肚子：整隻壓扁再彈回、往後退一下
      const squash = 0.18 * Math.cos(t * 26) * Math.exp(-t * 8);
      body.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
      body.rotation.x -= 0.16 * Math.exp(-t * 7);
      body.position.x += 0.012 * shake(60, 7);
    } else if (zone === 'handL' || zone === 'handR') {
      // 手：被打的那邊往後甩、身體扭過去，往另一側歪著抖
      const s = zone === 'handL' ? 1 : -1;
      body.rotation.y += s * 0.45 * Math.exp(-t * 5);
      body.rotation.z -= s * 0.1 * Math.exp(-t * 6);
      body.rotation.z += 0.05 * shake(46, 6);
    } else {
      // 腳：被掃到彈起來，單腳站不穩左右晃
      const s = zone === 'footL' ? 1 : -1;
      if (t < 0.3) body.position.y += Math.sin((t / 0.3) * Math.PI) * 0.06;
      body.rotation.z += s * 0.26 * shake(14, 3.5);
      body.rotation.x += 0.04 * shake(30, 5);
    }
  };

  return {
    root,
    rayHit(ray) {
      if (!modelBox) return null;
      let shown = root.visible;
      root.traverseAncestors((a) => { shown = shown && a.visible; });
      if (!shown) return null;
      const h = ray.intersectObject(body, true)[0];
      const geo = (h?.object as THREE.Mesh | undefined)?.geometry;
      if (!h || !geo || h.distance > ray.far) return null;
      if (!geo.boundingBox) geo.computeBoundingBox();
      geo.boundingBox!.getCenter(part);
      const b = modelBox;
      // 模型的臉朝 −z，它的左手邊是 −x
      const nx = -(part.x - (b.min.x + b.max.x) / 2) / ((b.max.x - b.min.x) / 2);
      const ny = (part.y - b.min.y) / (b.max.y - b.min.y);
      return { dist: h.distance, zone: buddyZone(nx, ny) };
    },
    hit(zone) {
      shot = { zone, t: 0 };
    },
    startReply() {
      scriptT = 0;
    },
    update(dt: number) {
      idleT += dt;
      if (scriptT < 0) {
        body.position.y = 0;
        body.rotation.x = Math.sin(idleT * 1.4) * 0.02;
        body.rotation.z = 0;
        body.rotation.y = Math.sin(idleT * 0.6) * 0.05;
        applyShot(dt);
        return;
      }

      scriptT += dt;
      if (scriptT < 2.2) {
        // 第一段：「真拿你沒辦法」（微微嘆氣搖頭）
        body.position.y = 0;
        body.rotation.z = Math.sin(scriptT * 4.2) * 0.07;
        body.rotation.x = 0.06;
        body.rotation.y = Math.sin(scriptT * 3.2) * 0.1;
      } else if (scriptT < 5.4) {
        // 第二段：歪頭點頭思考中
        const tt = scriptT - 2.2;
        body.position.y = Math.abs(Math.sin(tt * 2.4)) * 0.015;
        body.rotation.z = 0.16 * Math.sin(tt * 1.8);
        body.rotation.x = -0.06 + Math.sin(tt * 3.0) * 0.05;
        body.rotation.y = Math.sin(tt * 1.3) * 0.18;
      } else if (scriptT < 11.0) {
        // 第三段：「關我屁事，自己想辦法」（小彈跳）
        const tt = scriptT - 5.4;
        const pop = tt < 0.45 ? Math.sin((tt / 0.45) * Math.PI) * 0.075 : 0;
        body.position.y = pop;
        body.rotation.z = Math.sin(tt * 5.0) * 0.06;
        body.rotation.x = -0.04;
        body.rotation.y = 0;
      } else {
        scriptT = -1;
        body.position.y = 0;
        body.rotation.set(0, 0, 0);
      }
      applyShot(dt);
    },
    dispose() {
      root.parent?.remove(root);
      root.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
        else mesh.material?.dispose();
      });
    },
  };
}
