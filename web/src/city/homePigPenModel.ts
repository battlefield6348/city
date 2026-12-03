/**
 * 住家旁豬圈 3D 模型（正面朝北 -Z 與住家大門同向、前方可開關木柵欄門、南側斜屋頂豬圈屋、泥巴坑、飼料槽、
 * 6 隻自然農舍小豬 pig.glb：四腳可動、自然側躺睡覺、無任何特殊特效或睡眠泡泡）。
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PIG_GATE_HALF_W, PIG_PEN_HALF, PIG_TROUGH_LOCAL, type HomePigPen } from './homePigPen';

export interface HomePigPenView {
  root: THREE.Group;
  update(pen: HomePigPen, dt: number): void;
  dispose(): void;
}

interface PigActor {
  root: THREE.Group;
  body: THREE.Group;
  phase: number;
  softDeform?: (t: number, moving: boolean) => void;
}

const loader = new GLTFLoader();
let pigTemplatePromise: Promise<THREE.Group> | null = null;

function loadPigTemplate(): Promise<THREE.Group> {
  if (!pigTemplatePromise) {
    pigTemplatePromise = new Promise((resolve, reject) => {
      loader.load(
        `${import.meta.env.BASE_URL}models/home/pig.glb`,
        (gltf) => resolve(gltf.scene),
        undefined,
        reject
      );
    });
  }
  return pigTemplatePromise;
}

/** 髖關節鐘擺四腳步態（直接依 pig.glb 網格局部邊界切腿）。 */
function setupPigLegDeform(obj: THREE.Object3D): (t: number, moving: boolean) => void {
  const entries: {
    pos: THREE.BufferAttribute;
    base: Float32Array;
    legCutY: number;
    legHeight: number;
    midX: number;
    midZ: number;
  }[] = [];

  obj.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.computeBoundingBox();
    const gb = mesh.geometry.boundingBox;
    const pos = mesh.geometry.attributes.position as THREE.BufferAttribute | undefined;
    if (!gb || !pos) return;
    const gSize = gb.getSize(new THREE.Vector3());
    if (gSize.y < 1e-5) return;
    entries.push({
      pos,
      base: new Float32Array(pos.array as Float32Array),
      legCutY: gb.min.y + gSize.y * 0.38,
      legHeight: Math.max(1e-5, gSize.y * 0.38),
      midX: (gb.min.x + gb.max.x) * 0.5,
      midZ: (gb.min.z + gb.max.z) * 0.5,
    });
  });

  return (t: number, moving: boolean) => {
    const maxAngle = moving ? 0.34 : 0;
    for (const e of entries) {
      const arr = e.pos.array as Float32Array;
      const b = e.base;
      for (let i = 0; i < b.length; i += 3) {
        const x0 = b[i]!;
        const y0 = b[i + 1]!;
        const z0 = b[i + 2]!;
        if (y0 < e.legCutY && maxAngle > 0) {
          const dy = y0 - e.legCutY;
          const w = Math.min(1, (-dy) / e.legHeight);
          const isFront = z0 > e.midZ;
          const isLeft = x0 < e.midX;
          const diag = (isFront ? 1 : -1) * (isLeft ? 1 : -1);
          const swing = Math.sin(t + (diag > 0 ? 0 : Math.PI));
          const angle = swing * maxAngle * Math.pow(w, 0.72);
          const lift = Math.max(0, Math.cos(t + (diag > 0 ? 0 : Math.PI))) * e.legHeight * 0.1 * w;
          arr[i] = x0;
          arr[i + 1] = e.legCutY + dy * Math.cos(angle) + lift;
          arr[i + 2] = z0 - dy * Math.sin(angle);
        } else {
          arr[i] = x0;
          arr[i + 1] = y0;
          arr[i + 2] = z0;
        }
      }
      e.pos.needsUpdate = true;
    }
  };
}

export function makeHomePigPenView(pen: HomePigPen): HomePigPenView {
  const root = new THREE.Group();
  const hx = PIG_PEN_HALF.x;
  const hz = PIG_PEN_HALF.z;
  const gw = PIG_GATE_HALF_W;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.85 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.9 });
  const gateWoodMat = new THREE.MeshStandardMaterial({ color: 0xa66e38, roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x9e3b2e, roughness: 0.75 });
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xe0bd5a, roughness: 0.95 });
  const dirtMat = new THREE.MeshStandardMaterial({ color: 0x9c7b53, roughness: 0.96 });
  const mudMat = new THREE.MeshStandardMaterial({ color: 0x5d4329, roughness: 0.35, metalness: 0.08 });
  const feedMat = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.75 });

  // 1) 豬圈土地基座與可愛小泥巴坑
  const ground = new THREE.Mesh(new THREE.BoxGeometry(hx * 2 + 0.15, 0.03, hz * 2 + 0.15), dirtMat);
  ground.position.set(0, 0.015, 0);
  ground.receiveShadow = true;
  root.add(ground);

  const mud = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.02, 16), mudMat);
  mud.scale.set(1.25, 1, 0.85);
  mud.position.set(-0.68, 0.032, -0.68);
  mud.receiveShadow = true;
  root.add(mud);

  // 2) 四周木頭圍欄（西／東／南側完整封閉，北側正面中央設置可開關木柵欄門）
  const addFencePost = (x: number, z: number) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.52, 0.08), darkWoodMat);
    post.position.set(x, 0.26, z);
    post.castShadow = true;
    root.add(post);
  };
  const addRail = (x0: number, z0: number, x1: number, z1: number, y: number) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.055, 0.045), woodMat);
    rail.position.set((x0 + x1) * 0.5, y, (z0 + z1) * 0.5);
    rail.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    rail.castShadow = true;
    root.add(rail);
  };

  for (const px of [-hx, 0, hx]) addFencePost(px, hz);
  addRail(-hx, hz, hx, hz, 0.2);
  addRail(-hx, hz, hx, hz, 0.4);
  for (const pz of [-hz, -hz * 0.33, hz * 0.33, hz]) addFencePost(hx, pz);
  addRail(hx, -hz, hx, hz, 0.2);
  addRail(hx, -hz, hx, hz, 0.4);
  for (const pz of [-hz, -hz * 0.33, hz * 0.33, hz]) addFencePost(-hx, pz);
  addRail(-hx, -hz, -hx, hz, 0.2);
  addRail(-hx, -hz, -hx, hz, 0.4);
  addFencePost(-gw, -hz);
  addFencePost(gw, -hz);
  addRail(-hx, -hz, -gw, -hz, 0.2);
  addRail(-hx, -hz, -gw, -hz, 0.4);
  addRail(gw, -hz, hx, -hz, 0.2);
  addRail(gw, -hz, hx, -hz, 0.4);

  // 可開關木柵欄門
  const gatePivot = new THREE.Group();
  gatePivot.position.set(-gw, 0, -hz);
  const gateLen = gw * 2 - 0.04;
  for (const gy of [0.18, 0.38]) {
    const gRail = new THREE.Mesh(new THREE.BoxGeometry(gateLen, 0.055, 0.045), gateWoodMat);
    gRail.position.set(gateLen * 0.5 + 0.02, gy, 0);
    gRail.castShadow = true;
    gatePivot.add(gRail);
  }
  const gDiag = new THREE.Mesh(new THREE.BoxGeometry(gateLen * 0.92, 0.045, 0.04), gateWoodMat);
  gDiag.position.set(gateLen * 0.5 + 0.02, 0.28, 0);
  gDiag.rotation.z = 0.2;
  gatePivot.add(gDiag);
  const gEndPost = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), darkWoodMat);
  gEndPost.position.set(gateLen, 0.24, 0);
  gatePivot.add(gEndPost);
  gatePivot.rotation.y = pen.gateOpen ? 1.62 : 0;
  root.add(gatePivot);

  // 3) 南側遮風避雨「木頭豬圈屋」（配合放大後的豬圈，寬敞遮雨空間）
  const shelter = new THREE.Group();
  shelter.position.set(0, 0, 1.32);
  const shW = 3.55;
  const shD = 1.25;
  const shH = 0.86;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(shW, shH, 0.07), woodMat);
  backWall.position.set(0, shH * 0.5, shD * 0.5);
  backWall.castShadow = true;
  shelter.add(backWall);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.07, shH, shD), woodMat);
  leftWall.position.set(-shW * 0.5, shH * 0.5, 0);
  leftWall.castShadow = true;
  shelter.add(leftWall);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.07, shH, shD), woodMat);
  rightWall.position.set(shW * 0.5, shH * 0.5, 0);
  rightWall.castShadow = true;
  shelter.add(rightWall);
  for (const sx of [-shW * 0.5 + 0.04, shW * 0.5 - 0.04]) {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.08, shH + 0.08, 0.08), darkWoodMat);
    col.position.set(sx, (shH + 0.08) * 0.5, -shD * 0.5);
    col.castShadow = true;
    shelter.add(col);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(shW + 0.32, 0.08, shD + 0.36), roofMat);
  roof.position.set(0, shH + 0.08, -0.04);
  roof.rotation.x = -0.16;
  roof.castShadow = true;
  roof.receiveShadow = true;
  shelter.add(roof);
  const hayBed = new THREE.Mesh(new THREE.BoxGeometry(shW - 0.22, 0.05, shD - 0.18), hayMat);
  hayBed.position.set(0, 0.045, -0.02);
  shelter.add(hayBed);
  root.add(shelter);

  // 4) 木頭飼料槽
  const trough = new THREE.Group();
  trough.position.set(PIG_TROUGH_LOCAL.x, 0.03, PIG_TROUGH_LOCAL.z);
  const troughBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.68), darkWoodMat);
  troughBox.position.y = 0.07;
  troughBox.castShadow = true;
  trough.add(troughBox);
  const feedPile = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.07, 0.58), feedMat);
  feedPile.position.y = 0.14;
  feedPile.visible = true; // 飼料槽平時留少量玉米，按 F 倒滿時會更豐盛
  trough.add(feedPile);
  root.add(trough);

  // 5) 載入 6 隻純淨自然的小豬 pig.glb（無特殊光環、無睡眠泡泡）
  const actors = new Map<number, PigActor>();
  for (const p of pen.pigs) {
    const pRoot = new THREE.Group();
    const pBody = new THREE.Group();
    pRoot.add(pBody);
    pRoot.position.set(p.x, 0.03, p.z);
    pRoot.rotation.y = p.heading;
    root.add(pRoot);
    const actor: PigActor = { root: pRoot, body: pBody, phase: Math.random() * Math.PI * 2 };
    actors.set(p.id, actor);

    loadPigTemplate()
      .then((tpl) => {
        const clone = tpl.clone(true);
        const tint = new THREE.Color(p.tint);
        clone.traverse((c) => {
          const mesh = c as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          if (mesh.material) {
            const apply = (m: THREE.Material) => {
              const cm = m.clone();
              if ('color' in cm && cm.color instanceof THREE.Color) {
                cm.color.lerp(tint, 0.35);
              }
              return cm;
            };
            mesh.material = Array.isArray(mesh.material) ? mesh.material.map(apply) : apply(mesh.material);
          }
        });
        const box = new THREE.Box3().setFromObject(clone);
        const sz = box.getSize(new THREE.Vector3());
        const scale = p.scale / Math.max(sz.x, sz.y, sz.z, 1e-4);
        // 讓小豬更圓潤肥嘟嘟（橫向加寬 38%、身體飽滿 12%）
        clone.scale.set(scale * 1.38, scale * 1.12, scale * 1.04);
        const box2 = new THREE.Box3().setFromObject(clone);
        const center = box2.getCenter(new THREE.Vector3());
        clone.position.x -= center.x;
        clone.position.z -= center.z;
        clone.position.y -= box2.min.y;
        pBody.add(clone);
        actor.softDeform = setupPigLegDeform(clone);
      })
      .catch(() => {});
  }

  return {
    root,
    update(curPen: HomePigPen, dt: number) {
      feedPile.scale.y = curPen.feedLeft > 0 ? 1.45 : 0.65;
      const targetGate = curPen.gateOpen ? 1.62 : 0;
      gatePivot.rotation.y += (targetGate - gatePivot.rotation.y) * Math.min(1, dt * 7);

      for (const p of curPen.pigs) {
        const a = actors.get(p.id);
        if (!a) continue;
        a.root.position.set(p.x, 0.03, p.z);
        a.root.rotation.y = p.heading;

        const spd = p.state === 'happy' ? 14 : p.moving ? 10 : 1.8;
        a.phase += dt * spd;
        const t = a.phase;
        if (a.softDeform) a.softDeform(t, p.moving);

        if (p.state === 'sleep') {
          // 單純自然地側躺／趴在地上睡覺，輕微呼吸起伏，沒有任何泡泡特效
          a.body.position.y = -0.055;
          a.body.scale.set(1.04, 0.86 + Math.sin(t * 0.8) * 0.025, 1.03);
          a.body.rotation.z = 0.30;
          a.body.rotation.x = 0.04;
          continue;
        }

        if (p.state === 'sit') {
          // 坐著休息：屁股微微下坐、頭微抬自然張望
          a.body.position.y = -0.03;
          a.body.scale.set(1.02, 0.96, 1.0);
          a.body.rotation.x = -0.18;
          a.body.rotation.z = 0;
          continue;
        }

        a.body.scale.set(1, 1, 1);
        if (p.state === 'happy') {
          // 自然輕柔地搖晃撒嬌與小小點頭（不再誇張彈跳）
          a.body.position.y = Math.abs(Math.sin(t * 0.7)) * 0.028;
          a.body.rotation.z = Math.sin(t * 0.85) * 0.08;
          a.body.rotation.x = -0.06 + Math.sin(t * 0.9) * 0.05;
        } else if (p.state === 'eat') {
          a.body.position.y = 0;
          a.body.rotation.x = 0.22 + Math.sin(t * 2.5) * 0.08;
          a.body.rotation.z = 0;
        } else if (p.moving) {
          a.body.position.y = Math.abs(Math.sin(t)) * 0.015;
          a.body.rotation.z = Math.sin(t) * 0.035;
          a.body.rotation.x = 0;
        } else {
          a.body.position.y = 0;
          a.body.rotation.z = 0;
          a.body.rotation.x = Math.sin(t * 0.6) * 0.015;
        }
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
