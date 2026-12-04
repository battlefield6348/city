/**
 * 玩家可召喚並親自駕駛的 3D UFO（從 C 叫車輪盤選「🛸 UFO」上機）：
 * - WASD 自由飛行、Space 上升、Shift 下降，保留原模型配色並具強烈白光自體發光（預設城市與 AI 城皆耀眼）
 * - 雙噴射器藍火、尾光與煙霧嚴格只往機身後方噴射（前方不會有藍色光柱）
 * - 按 E 投射強烈白藍光柱，吸走下方的 NPC、動物（家豬／街頭動物）或玩家並強制送走
 * - 按 R 點燃超高速噴射衝刺 3.45 秒躍遷至 AI 城市（在 AI 城市再按 R 噴射回原城市）
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface PilotUfoTarget {
  kind: 'npc' | 'animal' | 'pig' | 'car' | 'peer';
  id: number;
  x: number;
  y: number;
  z: number;
  label?: string;
}

export interface PilotUfoAbductPose {
  kind: PilotUfoTarget['kind'];
  id: number;
  x: number;
  y: number;
  z: number;
  spin: number;
  scale: number;
}

export interface PilotUfoInput {
  forward: number; // -1..1 (W=+1, S=-1)
  right: number; // -1..1 (D=+1, A=-1)
  up: number; // -1..1 (Space=+1, Shift=-1)
  yaw: number; // 鏡頭水平朝向（弧度）
  groundY: number;
  targets: readonly PilotUfoTarget[];
}

export interface PilotUfoStepResult {
  x: number;
  y: number;
  z: number;
  heading: number;
  fovBoost: number; // 0..26 躍遷噴射時的鏡頭張角拉寬
  warpReady: boolean; // 3.45 秒噴射衝刺結束，通知切換城市
  abductedDone: PilotUfoTarget | null; // 本幀剛成功吸進飛碟送走的目標
}

export interface PilotUfoController {
  root: THREE.Group;
  position: THREE.Vector3;
  warping: boolean;
  beamActive: boolean;
  purpleMode: boolean;
  startWarp(): void;
  toggleBeam(): boolean;
  setPurpleMode(on: boolean): void;
  abductPose(): PilotUfoAbductPose | null;
  step(dt: number, input: PilotUfoInput): PilotUfoStepResult;
  dispose(): void;
}

const UFO_MODEL_URL = 'models/wildlife/ufo.glb';

interface ExhaustDot {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  scale: number;
  kind: 'streak' | 'smoke';
}

/** light：場景一直留著的點光源（借來跟著機身、收掉時強度歸 0）。自己建的話叫出來、收掉時場景點光源數會變，全城受光材質要整批重編譯、卡好幾秒 */
export function createPilotUfo(startPos: { x: number; y: number; z: number }, startHeading: number, entrySwoop = false, light?: THREE.PointLight): PilotUfoController {
  const root = new THREE.Group();
  const craft = new THREE.Group();
  const body = new THREE.Group();
  craft.add(body);
  const fxGroup = new THREE.Group();
  root.add(craft, fxGroup);

  const position = new THREE.Vector3(startPos.x, startPos.y, startPos.z);
  craft.position.copy(position);

  // 1) 強烈純白自體發光外環與底部能量核（預設城市沒有 NeonBloom 也呈現耀眼白光）
  const whiteHaloMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const whiteHalo = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.055, 10, 36), whiteHaloMat);
  whiteHalo.rotation.x = Math.PI / 2;
  whiteHalo.position.y = -0.06;
  body.add(whiteHalo);

  const whiteCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
    toneMapped: false,
  });
  const whiteCore = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), whiteCoreMat);
  whiteCore.scale.set(1.3, 0.45, 1.3);
  whiteCore.position.y = -0.26;
  body.add(whiteCore);

  const glowLight = light ?? new THREE.PointLight();
  glowLight.color.set(0xe0f2fe);
  glowLight.intensity = 15;
  glowLight.distance = 32;
  glowLight.decay = 1.3;
  const LIGHT_AT = new THREE.Vector3(0, -0.22, 0);
  if (!light) body.add(glowLight.translateY(LIGHT_AT.y));

  // 2) 雙噴射器藍色火光（嚴格置於後方噴嘴之後 z = -0.78，只往 -Z 後方噴射，前方絕不突出）
  const nozzleLocal: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(-0.78, 0.11, -0.78),
    new THREE.Vector3(0.78, 0.11, -0.78),
  ];
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    toneMapped: false,
  });
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    toneMapped: false,
  });
  const flameGroups: THREE.Group[] = [];
  for (const pos of nozzleLocal) {
    const fg = new THREE.Group();
    fg.position.copy(pos);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.19, 1.25, 12, 1, true), outerFlameMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.z = -0.625;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.78, 10, 1, true), innerFlameMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.z = -0.39;
    fg.add(outer, inner);
    body.add(fg);
    flameGroups.push(fg);
  }

  // 3) 玩家主動操控的強力吸人光柱（按 E 開關，可吸走 NPC／動物／玩家）
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  craft.add(beamGroup);

  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.46,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.85, 1, 24, 1, true), outerBeamMat);
  outerBeam.position.y = -0.5;
  beamGroup.add(outerBeam);

  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.92, 1, 20, 1, true), innerBeamMat);
  innerBeam.position.y = -0.5;
  beamGroup.add(innerBeam);

  const groundDiscMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const groundDisc = new THREE.Mesh(new THREE.CircleGeometry(1.95, 28), groundDiscMat);
  groundDisc.rotation.x = -Math.PI / 2;
  beamGroup.add(groundDisc);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    toneMapped: false,
  });
  const beamRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.055, 8, 28), ringMat);
    r.rotation.x = Math.PI / 2;
    beamGroup.add(r);
    beamRings.push(r);
  }

  // 4) 尾光與噴射煙霧粒子池（嚴格沿機尾 -Z 方向往後噴）
  const streakGeo = new THREE.BoxGeometry(0.11, 0.11, 1.05);
  const smokeGeo = new THREE.SphereGeometry(0.26, 8, 8);
  const particles: ExhaustDot[] = [];
  for (let i = 0; i < 48; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x38bdf8 : 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(streakGeo, mat);
    mesh.visible = false;
    fxGroup.add(mesh);
    particles.push({ mesh, mat, vx: 0, vy: 0, vz: 0, age: 1, life: 1, scale: 1, kind: 'streak' });
  }
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(smokeGeo, mat);
    mesh.visible = false;
    fxGroup.add(mesh);
    particles.push({ mesh, mat, vx: 0, vy: 0, vz: 0, age: 1, life: 1, scale: 1, kind: 'smoke' });
  }
  let sCur = 0;
  let mCur = 48;
  let emitAcc = 0;
  const tmpW = new THREE.Vector3();
  const rearEmitLocal: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(-0.78, 0.11, -1.25),
    new THREE.Vector3(0.78, 0.11, -1.25),
  ];

  function emitExhaust(rearX: number, rearZ: number, power: number) {
    for (const loc of rearEmitLocal) {
      tmpW.copy(loc).applyMatrix4(body.matrixWorld);
      const sp = particles[sCur]!;
      sCur = (sCur + 1) % 48;
      sp.mesh.visible = true;
      sp.mesh.position.copy(tmpW);
      sp.mesh.lookAt(tmpW.x + rearX, tmpW.y, tmpW.z + rearZ);
      sp.vx = rearX * (4 + Math.random() * 4);
      sp.vy = (Math.random() - 0.5) * 0.6;
      sp.vz = rearZ * (4 + Math.random() * 4);
      sp.age = 0;
      sp.life = 0.36 + Math.random() * 0.28;
      sp.scale = 0.75 + power * 1.1;
      sp.mat.opacity = 0.85 * power;

      const sm = particles[mCur]!;
      mCur = 48 + ((mCur - 48 + 1) % 36);
      sm.mesh.visible = true;
      sm.mesh.position.set(tmpW.x + (Math.random() - 0.5) * 0.2, tmpW.y, tmpW.z + (Math.random() - 0.5) * 0.2);
      sm.vx = rearX * 2.6 + (Math.random() - 0.5) * 0.8;
      sm.vy = 0.35 + Math.random() * 0.4;
      sm.vz = rearZ * 2.6 + (Math.random() - 0.5) * 0.8;
      sm.age = 0;
      sm.life = 0.78 + Math.random() * 0.45;
      sm.scale = 0.55 + power * 0.55;
      sm.mat.opacity = 0.42 * power;
    }
  }

  // 5) 載入原模型：保留原本配色並加上強烈自體白光微輝
  const loader = new GLTFLoader();
  loader.load(
    `${import.meta.env.BASE_URL}${UFO_MODEL_URL}`,
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const sz = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(sz.x, sz.y, sz.z, 1e-4);
      model.scale.setScalar(2.35 / maxDim);
      model.rotation.y = -Math.PI / 2;
      const box2 = new THREE.Box3().setFromObject(model);
      model.position.sub(box2.getCenter(new THREE.Vector3()));
      // 保留模型原始配色（不混白沖淡原色），僅給予細微自體微光
      model.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const boost = (m: THREE.Material) => {
          const cloned = m.clone();
          if ('emissive' in cloned && cloned.emissive instanceof THREE.Color) {
            const orig = 'color' in cloned && cloned.color instanceof THREE.Color ? cloned.color : new THREE.Color(0xffffff);
            const isLightPart = /Свет|Турбо|Экран|Полосы/i.test(cloned.name || '');
            cloned.emissive.copy(orig);
            (cloned as THREE.MeshStandardMaterial).emissiveIntensity = isLightPart ? 0.55 : 0.14;
          }
          return cloned;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(boost) : boost(mesh.material);
      });
      body.add(model);
    },
    undefined,
    () => {}
  );

  let vx = entrySwoop ? Math.sin(startHeading) * 26 : 0;
  let vy = 0;
  let vz = entrySwoop ? Math.cos(startHeading) * 26 : 0;
  let heading = startHeading;
  let clock = 0;
  let warping = false;
  let warpT = 0;
  let warpDirX = 0;
  let warpDirZ = -1;
  let entryTimer = entrySwoop ? 1.2 : 0;

  let beamActive = false;
  let purpleMode = false;
  let lockedTarget: PilotUfoTarget | null = null;
  let abductT = 0;
  let currentAbductPose: PilotUfoAbductPose | null = null;

  const WARP_DURATION = 3.45; // 噴射躍遷動畫拉長 +2 秒（總計 3.45 秒）

  return {
    root,
    position,
    get warping() {
      return warping;
    },
    get beamActive() {
      return beamActive;
    },
    get purpleMode() {
      return purpleMode;
    },
    setPurpleMode(on: boolean) {
      purpleMode = on;
      if (on) {
        beamActive = true;
        outerBeamMat.color.setHex(0xa855f7);
        innerBeamMat.color.setHex(0xf5d0fe);
        groundDiscMat.color.setHex(0xc084fc);
        ringMat.color.setHex(0xe879f9);
        whiteHaloMat.color.setHex(0xc084fc);
        glowLight.color.setHex(0xa855f7);
      } else {
        outerBeamMat.color.setHex(0xbae6fd);
        innerBeamMat.color.setHex(0xffffff);
        groundDiscMat.color.setHex(0xe0f2fe);
        ringMat.color.setHex(0xffffff);
        whiteHaloMat.color.setHex(0xf8fafc);
        glowLight.color.setHex(0xe0f2fe);
      }
    },
    startWarp() {
      if (warping) return;
      warping = true;
      beamActive = false;
      lockedTarget = null;
      currentAbductPose = null;
      beamGroup.visible = false;
      warpT = 0;
      warpDirX = Math.sin(heading);
      warpDirZ = Math.cos(heading);
    },
    toggleBeam() {
      if (warping) return false;
      beamActive = !beamActive;
      if (!beamActive) {
        lockedTarget = null;
        currentAbductPose = null;
        beamGroup.visible = false;
      }
      return beamActive;
    },
    abductPose() {
      return currentAbductPose;
    },
    step(dt: number, input: PilotUfoInput): PilotUfoStepResult {
      const step = Math.max(0, Math.min(0.1, dt));
      clock += step;
      if (entryTimer > 0) entryTimer = Math.max(0, entryTimer - step);

      // 更新粒子
      for (const p of particles) {
        if (!p.mesh.visible) continue;
        p.age += step;
        if (p.age >= p.life) {
          p.mesh.visible = false;
          continue;
        }
        const k = p.age / p.life;
        p.mesh.position.x += p.vx * step;
        p.mesh.position.y += p.vy * step;
        p.mesh.position.z += p.vz * step;
        if (p.kind === 'smoke') {
          p.mesh.scale.setScalar(p.scale * (0.7 + k * 2.1));
          p.mat.opacity = (1 - k) * 0.42;
        } else {
          p.mesh.scale.set(p.scale * (1 - k * 0.5), p.scale * (1 - k * 0.5), p.scale * (1.2 + k * 0.9));
          p.mat.opacity = (1 - k) * 0.85;
        }
      }

      let thrust = 0.2;
      let fovBoost = 0;
      let warpReady = false;
      let abductedDone: PilotUfoTarget | null = null;

      if (warping) {
        warpT += step;
        const t = Math.min(1, warpT / WARP_DURATION);
        const speed = 16 + Math.pow(t, 1.35) * 62;
        vx = warpDirX * speed;
        vz = warpDirZ * speed;
        vy = 1.6 + t * 4.5;
        position.x += vx * step;
        position.y += vy * step;
        position.z += vz * step;
        thrust = 1.4;
        fovBoost = Math.min(26, t * 28);
        body.rotation.y = Math.atan2(warpDirX, warpDirZ);
        body.rotation.x = 0.20 * Math.min(1, t * 1.4);
        body.rotation.z = Math.sin(warpT * 18) * 0.04;
        if (warpT >= WARP_DURATION) warpReady = true;
      } else {
        const fwdX = -Math.sin(input.yaw);
        const fwdZ = -Math.cos(input.yaw);
        const rightX = Math.cos(input.yaw);
        const rightZ = -Math.sin(input.yaw);
        const wantX = (fwdX * input.forward + rightX * input.right) * 16.5;
        const wantZ = (fwdZ * input.forward + rightZ * input.right) * 16.5;
        const wantY = input.up * 10.5;
        const damp = Math.min(1, step * (entryTimer > 0 ? 2.4 : 5.2));
        vx += (wantX - vx) * damp;
        vz += (wantZ - vz) * damp;
        vy += (wantY - vy) * Math.min(1, step * 6.0);

        position.x += vx * step;
        position.z += vz * step;
        position.y = Math.max(input.groundY + 1.0, Math.min(68, position.y + vy * step));

        const targetHead = Math.atan2(fwdX, fwdZ);
        const diff = Math.atan2(Math.sin(targetHead - heading), Math.cos(targetHead - heading));
        heading += diff * Math.min(1, step * 8.5);
        body.rotation.y = heading;
        body.rotation.x = input.forward * 0.16;
        body.rotation.z = -input.right * 0.22;

        const hSpd = Math.hypot(vx, vz);
        thrust = input.forward > 0.05 || entryTimer > 0
          ? Math.min(1.0, 0.35 + hSpd / 16 + (entryTimer > 0 ? 0.55 : 0))
          : 0.14;
        fovBoost = entryTimer > 0 ? (entryTimer / 1.2) * 14 : Math.min(6, hSpd * 0.24);
      }

      craft.position.set(position.x, position.y + Math.sin(clock * 2.4) * 0.08, position.z);

      // 主動光柱吸人／吸動物／吸玩家邏輯（按 E 開啟）
      beamGroup.visible = beamActive && !warping;
      if (beamGroup.visible) {
        const beamH = Math.max(1.8, position.y - input.groundY);
        outerBeam.scale.set(1, beamH, 1);
        outerBeam.position.y = -beamH * 0.5;
        innerBeam.scale.set(1, beamH, 1);
        innerBeam.position.y = -beamH * 0.5;
        groundDisc.position.y = -beamH + 0.06;
        const pulse = 0.84 + 0.16 * Math.sin(clock * 11);
        outerBeamMat.opacity = 0.46 * pulse;
        innerBeamMat.opacity = 0.68 * pulse;
        groundDiscMat.opacity = 0.72 * pulse;
        ringMat.opacity = 0.84 * pulse;
        for (let i = 0; i < beamRings.length; i++) {
          const frac = (clock * 1.0 + i / beamRings.length) % 1;
          beamRings[i]!.position.y = -beamH * (1 - frac);
          beamRings[i]!.scale.setScalar(1.45 - frac * 0.85);
        }

        if (!lockedTarget) {
          let best: PilotUfoTarget | null = null;
          let bestD = 3.8;
          for (const cand of input.targets) {
            const d = Math.hypot(cand.x - position.x, cand.z - position.z);
            if (d < bestD && cand.y < position.y - 0.5) {
              bestD = d;
              best = cand;
            }
          }
          if (best) {
            lockedTarget = { ...best };
            abductT = 0;
          }
        }

        if (lockedTarget) {
          abductT += step;
          const liftT = Math.min(1, abductT / 2.6);
          const ease = liftT * liftT * (3 - 2 * liftT);
          const tx = lockedTarget.x + (position.x - lockedTarget.x) * ease;
          const tz = lockedTarget.z + (position.z - lockedTarget.z) * ease;
          const ty = lockedTarget.y + (position.y - 0.45 - lockedTarget.y) * ease;
          currentAbductPose = {
            kind: lockedTarget.kind,
            id: lockedTarget.id,
            x: tx,
            y: ty,
            z: tz,
            spin: abductT * 6.0,
            scale: liftT > 0.8 ? Math.max(0.05, 1 - (liftT - 0.8) / 0.2) : 1,
          };
          if (liftT >= 1) {
            abductedDone = lockedTarget;
            lockedTarget = null;
            currentAbductPose = null;
            // 成功吸走目標後自動關閉光柱，下次需要再按 E 開啟
            beamActive = false;
            beamGroup.visible = false;
          }
        }
      } else {
        lockedTarget = null;
        currentAbductPose = null;
      }

      // 雙噴射器藍火：只在往前噴射或躍遷時變長，嚴格只往機身後方噴
      const flicker = 0.85 + Math.random() * 0.32;
      const showFlame = warping || input.forward > 0.05 || entryTimer > 0;
      for (const fg of flameGroups) {
        fg.visible = showFlame;
        fg.scale.set(0.65 + thrust * 0.5, 0.65 + thrust * 0.5, (0.35 + thrust * 1.45) * flicker);
      }
      outerFlameMat.opacity = Math.min(0.95, thrust * 0.9);
      innerFlameMat.opacity = Math.min(1, thrust * 1.05);

      // 機體強烈白光脈動（預設城市也清楚閃耀）
      const whitePulse = 0.88 + 0.12 * Math.sin(clock * 4.2);
      whiteHaloMat.opacity = 0.78 * whitePulse;
      whiteCoreMat.opacity = 0.94 * whitePulse;
      glowLight.intensity = (beamGroup.visible ? 22 : 14 + thrust * 6) * whitePulse;
      if (light) {
        body.updateWorldMatrix(true, false);
        glowLight.position.copy(LIGHT_AT).applyMatrix4(body.matrixWorld);
      }

      if (showFlame && thrust > 0.45) {
        const rearX = -Math.sin(heading);
        const rearZ = -Math.cos(heading);
        emitAcc += step * (14 + thrust * 24);
        body.updateMatrixWorld(true);
        while (emitAcc >= 1) {
          emitAcc -= 1;
          emitExhaust(rearX, rearZ, Math.min(1.3, thrust));
        }
      }

      return { x: position.x, y: position.y, z: position.z, heading, fovBoost, warpReady, abductedDone };
    },
    dispose() {
      if (light) light.intensity = 0;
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

export interface RemoteUfoView {
  root: THREE.Group;
  update(x: number, y: number, z: number, heading: number, groundY: number, beam: 0 | 1 | 2, dt: number): void;
  dispose(): void;
}

/** 給其他在線玩家看到的遠端 UFO 3D 模型（同步機身、高亮度自體發光、雙噴射藍火、懸浮晃動與白藍／PPP 強烈紫光吸人光柱）。 */
export function createRemoteUfoView(): RemoteUfoView {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // 立即顯示的發光飛碟本體（在 ufo.glb 載入完成前也能清楚看到飛碟外型，載入後切換為高亮度 GLB）
  const fallbackGroup = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.55,
    metalness: 0.7,
    roughness: 0.25,
  });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.38, 0.36, 24), hullMat);
  const domeMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.9,
    toneMapped: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
  dome.position.y = 0.14;
  fallbackGroup.add(hull, dome);
  body.add(fallbackGroup);

  const haloMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    toneMapped: false,
  });
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.08, 10, 36), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = -0.04;
  body.add(halo);

  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
    toneMapped: false,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), coreMat);
  core.scale.set(1.35, 0.48, 1.35);
  core.position.y = -0.28;
  body.add(core);

  // 雙噴射器藍火尾焰（讓遠方玩家一眼辨識有人在開飛碟）
  const thrusterMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    toneMapped: false,
  });
  const thrusterCoreMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false,
  });
  const flames: THREE.Group[] = [];
  for (const sx of [-0.46, 0.46]) {
    const fg = new THREE.Group();
    fg.position.set(sx, -0.02, -1.05);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.05, 12), thrusterMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.z = -0.52;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 10), thrusterCoreMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.z = -0.36;
    fg.add(outer, inner);
    body.add(fg);
    flames.push(fg);
  }

  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  root.add(beamGroup);

  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 2.05, 1, 20, 1, true), outerBeamMat);
  outerBeam.position.y = -0.5;
  beamGroup.add(outerBeam);

  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 1.02, 1, 16, 1, true), innerBeamMat);
  innerBeam.position.y = -0.5;
  beamGroup.add(innerBeam);

  const discMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.1, 24), discMat);
  disc.rotation.x = -Math.PI / 2;
  beamGroup.add(disc);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    toneMapped: false,
  });
  const beamRings: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.045, 8, 24), ringMat);
    r.rotation.x = Math.PI / 2;
    beamGroup.add(r);
    beamRings.push(r);
  }

  const loader = new GLTFLoader();
  loader.load(
    `${import.meta.env.BASE_URL}${UFO_MODEL_URL}`,
    (gltf) => {
      const model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const sz = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(sz.x, sz.y, sz.z, 1e-4);
      model.scale.setScalar(2.85 / maxDim);
      model.rotation.y = -Math.PI / 2;
      const box2 = new THREE.Box3().setFromObject(model);
      model.position.sub(box2.getCenter(new THREE.Vector3()));
      // 保留模型原色並給予自體微光，白天與黑夜 AI 城市都清楚可見
      model.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const boost = (m: THREE.Material) => {
          const cloned = m.clone();
          if ('emissive' in cloned && cloned.emissive instanceof THREE.Color) {
            const orig = 'color' in cloned && cloned.color instanceof THREE.Color ? cloned.color : new THREE.Color(0xffffff);
            const isLightPart = /Свет|Турбо|Экран|Полосы/i.test(cloned.name || '');
            cloned.emissive.copy(orig);
            (cloned as THREE.MeshStandardMaterial).emissiveIntensity = isLightPart ? 0.65 : 0.22;
          }
          return cloned;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(boost) : boost(mesh.material);
      });
      fallbackGroup.visible = false;
      body.add(model);
    },
    undefined,
    () => {}
  );

  let clock = 0;
  let lastBeam: 0 | 1 | 2 = 0;
  let curY: number | null = null;

  return {
    root,
    update(x: number, y: number, z: number, heading: number, groundY: number, beam: 0 | 1 | 2, dt: number) {
      clock += dt;
      curY = curY === null ? y : curY + (y - curY) * Math.min(1, dt * 12);
      root.position.set(x, curY + Math.sin(clock * 2.6) * 0.09, z);
      body.rotation.y = heading;
      const pulse = 0.86 + 0.14 * Math.sin(clock * 4.8);
      haloMat.opacity = 0.9 * pulse;
      for (const fg of flames) {
        fg.scale.set(1, 1, 0.8 + 0.35 * Math.sin(clock * 16));
      }
      beamGroup.visible = beam > 0;
      if (beam !== lastBeam) {
        lastBeam = beam;
        if (beam === 2) {
          outerBeamMat.color.setHex(0xa855f7);
          innerBeamMat.color.setHex(0xf5d0fe);
          discMat.color.setHex(0xc084fc);
          ringMat.color.setHex(0xe879f9);
          haloMat.color.setHex(0xc084fc);
        } else {
          outerBeamMat.color.setHex(0xbae6fd);
          innerBeamMat.color.setHex(0xffffff);
          discMat.color.setHex(0xe0f2fe);
          ringMat.color.setHex(0xffffff);
          haloMat.color.setHex(0xf8fafc);
        }
      }
      if (beam > 0) {
        const beamH = Math.max(1.4, curY - groundY);
        outerBeam.scale.set(1, beamH, 1);
        outerBeam.position.y = -beamH * 0.5;
        innerBeam.scale.set(1, beamH, 1);
        innerBeam.position.y = -beamH * 0.5;
        disc.position.y = -beamH + 0.05;
        for (let i = 0; i < beamRings.length; i++) {
          const frac = (clock * 1.0 + i / beamRings.length) % 1;
          beamRings[i]!.position.y = -beamH * (1 - frac);
          beamRings[i]!.scale.setScalar(1.45 - frac * 0.85);
        }
      }
    },
    dispose() {
      root.removeFromParent();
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
