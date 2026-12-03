/**
 * 住家二樓沙發旁「哆啦O夢」（bjWib-18r-C）與二樓沙發坐姿輔助：
 * - 3D 模型本體執行三段式反應動作（微微嘆氣 → 歪頭思考 → 欠揍彈跳），對話文字改由底部 RPG 對話條清楚顯示。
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

export interface HomeSofaBuddyView {
  root: THREE.Group;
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

  return {
    root,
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
