/**
 * AI 城市小型「算力勞改礦場工廠」3D 模型：
 * - 工業風格（金屬灰牆面、工業黃警示條、鏽紅管線、霓虹招牌「⚡ AI 算力勞改礦場」）
 * - 室內含發光能量礦石堆、輸送帶、工業工作燈、監工 KPI 看板，以及 5 名戴黃色安全帽的苦工 NPC 持續揮鎬挖礦（附火花特效）
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { avatarModelUrl } from './avatars';
import {
  FACTORY_DOOR_HALF_W,
  FACTORY_H,
  FACTORY_HALF,
  LABOR_QUOTA,
  ORE_NODES,
  type LaborFactoryState,
} from './laborFactory';

export interface LaborFactoryView {
  root: THREE.Group;
  update(state: LaborFactoryState, dt: number): void;
  dispose(): void;
}

function makeCanvasSign(text: string, sub: string, bg: string, accent: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, cv.width - 10, cv.height - 10);
  ctx.fillStyle = accent;
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(text, cv.width / 2, 62);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '24px sans-serif';
  ctx.fillText(sub, cv.width / 2, 102);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function makeLaborFactoryView(state: LaborFactoryState): LaborFactoryView {
  const root = new THREE.Group();
  const hx = FACTORY_HALF.x;
  const hz = FACTORY_HALF.z;
  const h = FACTORY_H;
  const dw = FACTORY_DOOR_HALF_W;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.68, metalness: 0.3, emissive: 0x1e293b, emissiveIntensity: 0.35 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.75, metalness: 0.35, emissive: 0x0f172a, emissiveIntensity: 0.25 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55, emissive: 0xca8a04, emissiveIntensity: 0.45 });
  const rustPipeMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.78, metalness: 0.3 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.88, emissive: 0x1e293b, emissiveIntensity: 0.28 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6, metalness: 0.45 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false });

  // 1) 地基與廠房結構（四面牆＋屋頂＋鏽紅工業煙囪與管線）
  const floor = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 0.4, 0.08, hz * 2 + 0.4), floorMat);
  floor.position.set(0, 0.04, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const wallT = 0.16;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, h, wallT), metalMat);
  backWall.position.set(0, h / 2, hz);
  root.add(backWall);

  for (const side of [-1, 1]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, h, hz * 2), metalMat);
    sideWall.position.set(side * hx, h / 2, 0);
    root.add(sideWall);
    // 牆面工業黃警示腰帶
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(wallT + 0.04, 0.16, hz * 2 - 0.1), hazardMat);
    stripe.position.set(side * hx, 0.55, 0);
    root.add(stripe);
    // 鏽紅外管線
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h - 0.4, 10), rustPipeMat);
    pipe.position.set(side * (hx + 0.14), h / 2, 1.2);
    root.add(pipe);
  }

  // 北側前牆左右兩段＋門楣
  const frontSegW = hx - dw;
  for (const side of [-1, 1]) {
    const fw = new THREE.Mesh(new THREE.BoxGeometry(frontSegW, h, wallT), metalMat);
    fw.position.set(side * (dw + frontSegW / 2), h / 2, -hz);
    root.add(fw);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(dw * 2 + 0.2, h - 1.45, wallT), darkMetalMat);
  lintel.position.set(0, 1.45 + (h - 1.45) / 2, -hz);
  root.add(lintel);

  // 可開啟鐵捲門
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(dw * 2 - 0.04, 1.42, 0.09), doorMat);
  doorMesh.position.set(0, 0.72, -hz);
  const doorBar = new THREE.Mesh(new THREE.BoxGeometry(dw * 2 - 0.02, 0.12, 0.11), hazardMat);
  doorBar.position.set(0, -0.52, 0);
  doorMesh.add(doorBar);
  root.add(doorMesh);

  // 屋頂＋兩根工業煙囪
  const roof = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 0.5, 0.18, hz * 2 + 0.5), darkMetalMat);
  roof.position.set(0, h + 0.08, 0);
  root.add(roof);
  for (const cx of [-2.2, 2.2]) {
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.4, 12), rustPipeMat);
    chimney.position.set(cx, h + 0.8, 1.5);
    root.add(chimney);
  }

  // 外牆霓虹招牌 + 室內監工 KPI 看板
  const signTex = makeCanvasSign('⚡ AI 算力勞改礦場', 'UFO 特派打工集中營 · 挖滿配額才准走', '#0f172a', '#facc15');
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 0.92),
    new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false })
  );
  sign.position.set(0, h - 0.55, -hz - 0.12);
  sign.rotation.y = Math.PI;
  root.add(sign);

  const kpiTex = makeCanvasSign('⛏️ 今日勞改 KPI', `挖滿 ${LABOR_QUOTA} 塊算力礦石解鎖大門！`, '#111827', '#38bdf8');
  const kpiBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.68),
    new THREE.MeshBasicMaterial({ map: kpiTex, toneMapped: false })
  );
  kpiBoard.position.set(0, 2.05, hz - 0.11);
  kpiBoard.rotation.y = Math.PI;
  root.add(kpiBoard);

  // 室內頂燈＋常駐照明點光源（隨工廠永久掛在 root，不會動態增減觸發著色器重編）
  for (const lx of [-1.7, 0, 1.7]) {
    for (const lz of [-0.9, 1.0]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.07, 0.24), lampMat);
      lamp.position.set(lx, h - 0.05, lz);
      root.add(lamp);
    }
  }
  const ceilingLight = new THREE.PointLight(0xfffbeb, 14, 16, 1.1);
  ceilingLight.position.set(0, h - 0.35, 0.2);
  root.add(ceilingLight);

  // 2) 中央輸送帶＋5 座發光能量礦石堆
  const belt = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.28, 0.65), darkMetalMat);
  belt.position.set(0.3, 0.18, 0.1);
  root.add(belt);
  const beltCubes: THREE.Mesh[] = [];
  const oreCubeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, toneMapped: false });
  for (let i = 0; i < 4; i++) {
    const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), oreCubeMat);
    c.position.set(-1.4 + i * 0.95, 0.42, 0.1);
    root.add(c);
    beltCubes.push(c);
  }

  const oreGroups: THREE.Group[] = [];
  for (const n of ORE_NODES) {
    const og = new THREE.Group();
    og.position.set(n.x, 0.08, n.z);
    const baseRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), darkMetalMat);
    baseRock.scale.set(1.2, 0.72, 1.05);
    baseRock.position.y = 0.22;
    og.add(baseRock);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: n.color,
      emissive: n.color,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    for (let k = 0; k < 3; k++) {
      const cry = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42 + k * 0.06, 5), crystalMat);
      cry.position.set((k - 1) * 0.18, 0.42, (k % 2 ? 0.1 : -0.1));
      cry.rotation.z = (k - 1) * 0.28;
      og.add(cry);
    }
    root.add(og);
    oreGroups.push(og);
  }

  // 3) 5 名內建苦工 NPC（統一使用玩家／市民同款真實 GLB 角色模型 male-a，絕不用幾何方塊拼人，持十字鎬持續挖礦）
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const pickHeadMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.7, roughness: 0.35 });

  interface WorkerRig {
    root: THREE.Group;
    pick: THREE.Group;
    mixer: THREE.AnimationMixer | null;
    phase: number;
  }
  const workers: WorkerRig[] = [];
  const workerPlacements = [
    { x: -1.65, z: 1.12, face: 0.6 },
    { x: -0.72, z: 1.18, face: 0.05 },
    { x: 0.88, z: 1.18, face: -0.05 },
    { x: 1.72, z: 1.08, face: -0.55 },
    { x: -1.62, z: -0.32, face: -Math.PI / 2 },
  ];
  for (let i = 0; i < workerPlacements.length; i++) {
    const wp = workerPlacements[i]!;
    const wg = new THREE.Group();
    wg.position.set(wp.x, 0.08, wp.z);
    wg.rotation.y = wp.face;

    // 苦工手邊的十字鎬（配合角色揮臂節奏上下敲擊礦石）
    const pick = new THREE.Group();
    pick.position.set(0.13, 0.25, 0.08);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.34, 6), handleMat);
    handle.position.set(0, 0, 0.14);
    handle.rotation.x = Math.PI / 2;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.036), pickHeadMat);
    blade.position.set(0, 0, 0.3);
    pick.add(handle, blade);
    wg.add(pick);

    root.add(wg);
    workers.push({ root: wg, pick, mixer: null, phase: i * 1.25 });
  }

  // 非同步載入統一的市民／玩家同款 GLB（male-a），縮放至標準人高 0.47 並播放內建動作
  const loader = new GLTFLoader();
  void loader.loadAsync(avatarModelUrl('male-a')).then((gltf) => {
    const rawSize = new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3());
    const scale = 0.47 / Math.max(rawSize.y, 1e-4);
    const workClip =
      gltf.animations.find((c) => /attack|interact|pick|melee|sprint|walk/i.test(c.name)) ??
      gltf.animations[0] ??
      null;
    for (const w of workers) {
      const char = cloneSkeleton(gltf.scene);
      char.scale.setScalar(scale);
      const box = new THREE.Box3().setFromObject(char);
      char.position.y -= box.min.y;
      char.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
        }
      });
      w.root.add(char);
      if (workClip) {
        const mixer = new THREE.AnimationMixer(char);
        const action = mixer.clipAction(workClip);
        action.play();
        mixer.setTime(w.phase * 0.4);
        w.mixer = mixer;
      }
    }
  }).catch(() => {});

  // 4) 挖礦火花粒子
  const sparkGroup = new THREE.Group();
  sparkGroup.visible = false;
  const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false });
  const sparkGeo = new THREE.BoxGeometry(0.05, 0.05, 0.05);
  for (let i = 0; i < 6; i++) {
    sparkGroup.add(new THREE.Mesh(sparkGeo, sparkMat));
  }
  root.add(sparkGroup);

  let clock = 0;

  return {
    root,
    update(cur: LaborFactoryState, dt: number) {
      clock += dt;
      // 鐵捲門滑動開關
      const wantDoorY = cur.doorOpen ? 2.02 : 0.72;
      doorMesh.position.y += (wantDoorY - doorMesh.position.y) * Math.min(1, dt * 6.5);

      // 輸送帶礦石緩慢移動
      for (let i = 0; i < beltCubes.length; i++) {
        const c = beltCubes[i]!;
        const u = ((clock * 0.55 + i * 0.95) % 3.6) - 1.5;
        c.position.x = u;
        c.rotation.y = clock * 1.5 + i;
      }

      // 真實苦工 NPC 動作與十字鎬揮動
      for (const w of workers) {
        w.phase += dt * 4.8;
        w.mixer?.update(dt * 1.1);
        w.pick.rotation.x = -0.85 + Math.sin(w.phase) * 1.1;
      }

      // 玩家挖礦火花特效
      if (cur.mineFxTimer > 0) {
        cur.mineFxTimer = Math.max(0, cur.mineFxTimer - dt);
        const node = ORE_NODES.find((n) => n.id === cur.lastMineNode);
        if (node) {
          sparkGroup.visible = true;
          sparkGroup.position.set(node.x, 0.52, node.z);
          const p = 1 - cur.mineFxTimer / 0.55;
          sparkGroup.children.forEach((ch, idx) => {
            const ang = idx * 1.05 + p * 2;
            ch.position.set(Math.cos(ang) * p * 0.45, Math.sin(p * Math.PI) * 0.35, Math.sin(ang) * p * 0.45);
            ch.scale.setScalar(Math.max(0.1, 1 - p));
          });
        }
      } else {
        sparkGroup.visible = false;
      }
    },
    dispose() {
      root.parent?.remove(root);
      signTex.dispose();
      kpiTex.dispose();
      root.traverse((c) => {
        const m = c as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
        else m.material?.dispose();
      });
    },
  };
}
