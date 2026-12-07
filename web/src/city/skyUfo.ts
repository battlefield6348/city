/**
 * 天空不定時出現的單台 UFO（Poly Pizza q6vNUoHZXr，保留原模型配色並帶微光）：
 * - 全城隨機出沒：從遠方高速噴射進場（雙噴射器藍火＋光芒尾光＋煙霧）
 * - 三種隨機行為：
 *   1) 不固定軌跡盤旋巡航
 *   2) 偶爾降落在機場停機坪／跑道旁短暫停留後噴射升空
 *   3) 盤旋半空投射強烈光柱，將一名城市 NPC 吸進飛碟帶走
 * - 結束後雙噴射器點燃藍火、留下光芒尾光與煙霧高速噴射飛向遠方消失
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface UfoNpcCandidate {
  id: number;
  x: number;
  z: number;
  y: number;
}

export interface UfoPigCandidate {
  id: number;
  x: number;
  z: number;
  y: number;
}

export interface UfoUpdateContext {
  anchor: { x: number; z: number };
  cityPoints: readonly { x: number; z: number }[];
  airportSpot: { x: number; z: number; y: number } | null;
  npcs: readonly UfoNpcCandidate[];
  pigs: readonly UfoPigCandidate[];
  onlinePlayers: number;
  canAbductPlayer: boolean;
  playerPos: { x: number; y: number; z: number };
}

export interface UfoAbductionPose {
  npcId: number;
  x: number;
  y: number;
  z: number;
  spin: number;
  scale: number;
}

export interface UfoPigAbductionPose {
  pigId: number;
  x: number;
  y: number;
  z: number;
  spin: number;
  scale: number;
}

export interface UfoPlayerAbductionPose {
  x: number;
  y: number;
  z: number;
  stage: 'locking' | 'lifting' | 'done';
}

export interface SkyUfoController {
  root: THREE.Group;
  update(dt: number, ctx: UfoUpdateContext): void;
  abductionPose(): UfoAbductionPose | null;
  pigAbductionPose(): UfoPigAbductionPose | null;
  playerAbductionPose(): UfoPlayerAbductionPose | null;
  consumeAbductedNpc(): number | null;
  consumeAbductedPig(): number | null;
  isNpcAbducted(id: number): boolean;
  dispose(): void;
}

const UFO_MODEL_URL = 'models/wildlife/ufo.glb';

interface TrailParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  baseScale: number;
  kind: 'streak' | 'smoke';
}

type UfoPhase = 'idle' | 'enter' | 'hover' | 'abduct' | 'abduct_pig' | 'abduct_player' | 'airport_land' | 'airport_wait' | 'airport_takeoff' | 'exit';
type UfoMission = 'hover' | 'abduct' | 'abduct_pig' | 'abduct_player' | 'airport';

function disposeUfoMeshes(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of [node.material].flat() as THREE.Material[]) materials.add(material);
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    material.dispose();
  }
  for (const geometry of geometries) geometry.dispose();
  for (const texture of textures) texture.dispose();
}

export function createSkyUfo(): SkyUfoController {
  // root 包含飛碟本體（craft）與世界座標尾跡粒子群（fxGroup）
  const root = new THREE.Group();
  const craft = new THREE.Group();
  craft.visible = false;
  const body = new THREE.Group();
  craft.add(body);
  const fxGroup = new THREE.Group();
  root.add(craft, fxGroup);

  // 1) 雙噴射器藍色火光（對應 ufo.glb 旋轉 -90° 後位於後方兩側的噴射器）
  const nozzleLocal: [THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(-1.12, 0.16, -0.78),
    new THREE.Vector3(1.12, 0.16, -0.78),
  ];
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    toneMapped: false,
  });
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false,
  });
  const flameGroups: THREE.Group[] = [];
  for (const pos of nozzleLocal) {
    const fg = new THREE.Group();
    fg.position.copy(pos);
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.65, 12, 1, true), outerFlameMat);
    outer.rotation.x = -Math.PI / 2;
    outer.position.z = -0.82;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.05, 10, 1, true), innerFlameMat);
    inner.rotation.x = -Math.PI / 2;
    inner.position.z = -0.52;
    fg.add(outer, inner);
    body.add(fg);
    flameGroups.push(fg);
  }

  // 2) 強烈純白自體發光外環與光源（保留原模型配色；點光源掛在 root、沒飛碟時強度 0，避免場景點光源數跳動觸發全城著色器重編）
  const whiteHaloMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    toneMapped: false,
  });
  const whiteHalo = new THREE.Mesh(new THREE.TorusGeometry(1.56, 0.065, 10, 36), whiteHaloMat);
  whiteHalo.rotation.x = Math.PI / 2;
  whiteHalo.position.y = -0.06;
  body.add(whiteHalo);

  const glowLight = new THREE.PointLight(0xe0f2fe, 0, 30, 1.3);
  root.add(glowLight);

  // 3) 強力綁架光線柱（雙層白藍光柱 + 上升能量環 + 地面發光圓盤，採 NormalBlending 不干擾電視挖洞）
  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  craft.add(beamGroup);

  const outerBeamMat = new THREE.MeshBasicMaterial({
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const outerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 1.85, 1, 24, 1, true), outerBeamMat);
  outerBeam.position.y = -0.5;
  beamGroup.add(outerBeam);

  const innerBeamMat = new THREE.MeshBasicMaterial({
    color: 0xf0f9ff,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const innerBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.92, 1, 20, 1, true), innerBeamMat);
  innerBeam.position.y = -0.5;
  beamGroup.add(innerBeam);

  const groundDiscMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false,
  });
  const groundDisc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 28), groundDiscMat);
  groundDisc.rotation.x = -Math.PI / 2;
  beamGroup.add(groundDisc);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.72,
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

  // 4) 尾光與噴射煙霧粒子池（世界座標，進場與離場高速噴射皆會留下）
  const streakGeo = new THREE.BoxGeometry(0.14, 0.14, 1.35);
  const smokeGeo = new THREE.SphereGeometry(0.34, 8, 8);
  const particles: TrailParticle[] = [];
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x38bdf8 : 0xbae6fd,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(streakGeo, mat);
    mesh.visible = false;
    fxGroup.add(mesh);
    particles.push({ mesh, mat, vx: 0, vy: 0, vz: 0, age: 1, life: 1, baseScale: 1, kind: 'streak' });
  }
  for (let i = 0; i < 32; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(smokeGeo, mat);
    mesh.visible = false;
    fxGroup.add(mesh);
    particles.push({ mesh, mat, vx: 0, vy: 0, vz: 0, age: 1, life: 1, baseScale: 1, kind: 'smoke' });
  }
  let streakCursor = 0;
  let smokeCursor = 36;
  let emitAccum = 0;
  const tmpWorld = new THREE.Vector3();

  function emitExhaust(velX: number, velY: number, velZ: number, thrust: number) {
    const spd = Math.hypot(velX, velY, velZ) || 1;
    const bx = -velX / spd;
    const by = -velY / spd;
    const bz = -velZ / spd;
    for (const loc of nozzleLocal) {
      tmpWorld.copy(loc).applyMatrix4(body.matrixWorld);
      // 藍色光芒尾光
      const sp = particles[streakCursor]!;
      streakCursor = (streakCursor + 1) % 36;
      sp.mesh.visible = true;
      sp.mesh.position.copy(tmpWorld);
      sp.mesh.lookAt(tmpWorld.x + velX, tmpWorld.y + velY, tmpWorld.z + velZ);
      sp.vx = bx * (2.5 + Math.random() * 2.5);
      sp.vy = by * (2.5 + Math.random() * 2.5);
      sp.vz = bz * (2.5 + Math.random() * 2.5);
      sp.age = 0;
      sp.life = 0.45 + Math.random() * 0.35;
      sp.baseScale = 0.8 + thrust * 0.9;
      sp.mat.opacity = 0.78 * thrust;

      // 噴射白藍煙霧
      const sm = particles[smokeCursor]!;
      smokeCursor = 36 + ((smokeCursor - 36 + 1) % 32);
      sm.mesh.visible = true;
      sm.mesh.position.set(
        tmpWorld.x + (Math.random() - 0.5) * 0.25,
        tmpWorld.y + (Math.random() - 0.5) * 0.25,
        tmpWorld.z + (Math.random() - 0.5) * 0.25
      );
      sm.vx = bx * (1.8 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.9;
      sm.vy = by * 1.2 + 0.35 + Math.random() * 0.5;
      sm.vz = bz * (1.8 + Math.random() * 1.6) + (Math.random() - 0.5) * 0.9;
      sm.age = 0;
      sm.life = 0.95 + Math.random() * 0.65;
      sm.baseScale = 0.65 + thrust * 0.55;
      sm.mat.opacity = 0.46 * thrust;
    }
  }

  // 5) 載入 Poly Pizza UFO GLB，保留原始配色，只加上柔和自體微光
  let disposed = false;
  const loader = new GLTFLoader();
  loader.load(
    `${import.meta.env.BASE_URL}${UFO_MODEL_URL}`,
    (gltf) => {
      const model = gltf.scene;
      if (disposed) {
        disposeUfoMeshes(model);
        return;
      }
      const box = new THREE.Box3().setFromObject(model);
      const sz = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(sz.x, sz.y, sz.z, 1e-4);
      model.scale.setScalar(3.3 / maxDim);
      // 原模型車頭朝 +X、雙噴射器在 -X，轉 -90° 讓機頭朝 +Z、雙噴射器在後方 -Z
      model.rotation.y = -Math.PI / 2;
      const box2 = new THREE.Box3().setFromObject(model);
      const center = box2.getCenter(new THREE.Vector3());
      model.position.sub(center);

      model.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const glow = (m: THREE.Material) => {
          const cloned = m.clone();
          if ('emissive' in cloned && cloned.emissive instanceof THREE.Color) {
            const orig = 'color' in cloned && cloned.color instanceof THREE.Color ? cloned.color : new THREE.Color(0xffffff);
            const isLightPart = /Свет|Турбо|Экран|Полосы/i.test(cloned.name || '');
            cloned.emissive.copy(orig);
            (cloned as THREE.MeshStandardMaterial).emissiveIntensity = isLightPart ? 0.55 : 0.14;
          }
          return cloned;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(glow) : glow(mesh.material);
      });
      body.add(model);
    },
    undefined,
    () => {}
  );

  // 狀態機（同時間只存在一台，每 30 秒固定出現一次）
  let phase: UfoPhase = 'idle';
  let mission: UfoMission = 'hover';
  let cooldown = 8; // 首次進城約 8 秒出現，之後每 30 秒出現一次
  let phaseT = 0;
  let hoverDur = 12;
  let posX = 0;
  let posY = 18;
  let posZ = 0;
  let velX = 0;
  let velY = 0;
  let velZ = 0;
  let targetX = 0;
  let targetY = 14;
  let targetZ = 0;
  let airportGroundY = 0;
  let hoverFreqA = 0.55;
  let hoverFreqB = 0.85;
  let hoverRadX = 6;
  let hoverRadZ = 5;
  let hoverSeed = 0;
  let exitDirX = 1;
  let exitDirZ = 0;

  // NPC、家豬與玩家綁架狀態
  let abductTarget: UfoNpcCandidate | null = null;
  let abductPigTarget: UfoPigCandidate | null = null;
  let currentAbduction: UfoAbductionPose | null = null;
  let currentPigAbduction: UfoPigAbductionPose | null = null;
  let playerAbduction: UfoPlayerAbductionPose | null = null;
  let pendingRespawnNpcId: number | null = null;
  let pendingRespawnPigId: number | null = null;
  let playerStartPos = { x: 0, y: 0, z: 0 };
  const abductedUntil = new Map<number, number>(); // npcId -> simClock 恢復時間
  let simClock = 0;

  function pickMissionAndSpawn(ctx: UfoUpdateContext) {
    // 1) 決定出沒地點（整座城市隨機地點或玩家附近天空，確保全城各地都可能看到）
    const roll = Math.random();
    const availNpcs = ctx.npcs.filter((n) => !isNpcAbducted(n.id));
    // 5% 上限且分母包含「所有在線玩家 + 所有 NPC」：人數＋NPC 越多，單一玩家被吸往 AI 城市的機率越低
    const totalPool = Math.max(1, ctx.onlinePlayers + availNpcs.length);
    const pickPlayerChance = ctx.canAbductPlayer ? Math.min(0.05, 1 / totalPool) : 0;

    if (pickPlayerChance > 0 && Math.random() < pickPlayerChance) {
      mission = 'abduct_player';
      abductTarget = null;
      abductPigTarget = null;
      playerStartPos = { ...ctx.playerPos };
      targetX = ctx.playerPos.x;
      targetZ = ctx.playerPos.z;
      targetY = ctx.playerPos.y + 6.8;
    } else if (ctx.pigs.length > 0 && roll < 0.38) {
      // 高機率（38%）飛去住家豬圈吸走一隻豬，吸完立刻自動補滿 6 隻
      mission = 'abduct_pig';
      abductTarget = null;
      abductPigTarget = ctx.pigs[Math.floor(Math.random() * ctx.pigs.length)]!;
      targetX = abductPigTarget.x;
      targetZ = abductPigTarget.z;
      targetY = abductPigTarget.y + 6.2;
    } else if (ctx.airportSpot && roll < 0.54) {
      mission = 'airport';
      targetX = ctx.airportSpot.x;
      targetZ = ctx.airportSpot.z;
      airportGroundY = ctx.airportSpot.y;
      targetY = airportGroundY + 7.5;
      abductTarget = null;
      abductPigTarget = null;
    } else if (availNpcs.length > 0 && roll < 0.80) {
      mission = 'abduct';
      abductPigTarget = null;
      // 優先挑離玩家較近的 NPC（48 單位內）讓玩家看得到光柱吸走 NPC
      const nearNpcs = availNpcs.filter((n) => Math.hypot(n.x - ctx.anchor.x, n.z - ctx.anchor.z) < 48);
      const pool = nearNpcs.length ? nearNpcs : availNpcs;
      abductTarget = pool[Math.floor(Math.random() * pool.length)]!;
      targetX = abductTarget.x;
      targetZ = abductTarget.z;
      targetY = abductTarget.y + 6.8;
    } else {
      mission = 'hover';
      abductTarget = null;
      abductPigTarget = null;
      if (ctx.cityPoints.length > 0 && Math.random() < 0.45) {
        const pt = ctx.cityPoints[Math.floor(Math.random() * ctx.cityPoints.length)]!;
        targetX = pt.x + (Math.random() - 0.5) * 14;
        targetZ = pt.z + (Math.random() - 0.5) * 14;
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = 8 + Math.random() * 18;
        targetX = ctx.anchor.x + Math.cos(a) * r;
        targetZ = ctx.anchor.z + Math.sin(a) * r;
      }
      targetY = 12.5 + Math.random() * 5.5;
    }

    // 2) 從遠端隨機方向高速噴射切入
    const entryAng = Math.random() * Math.PI * 2;
    posX = targetX + Math.cos(entryAng) * 92;
    posZ = targetZ + Math.sin(entryAng) * 92;
    posY = targetY + 11 + Math.random() * 5;
    velX = -Math.cos(entryAng) * 28;
    velY = -3.2;
    velZ = -Math.sin(entryAng) * 28;

    hoverDur = 9 + Math.random() * 7;
    hoverFreqA = 0.42 + Math.random() * 0.45;
    hoverFreqB = 0.65 + Math.random() * 0.55;
    hoverRadX = 4.5 + Math.random() * 6.5;
    hoverRadZ = 4.0 + Math.random() * 6.0;
    hoverSeed = Math.random() * Math.PI * 2;

    const exitAng = entryAng + Math.PI + (Math.random() - 0.5) * 1.4;
    exitDirX = Math.cos(exitAng);
    exitDirZ = Math.sin(exitAng);

    phase = 'enter';
    phaseT = 0;
    currentAbduction = null;
    currentPigAbduction = null;
    playerAbduction = null;
    beamGroup.visible = false;
    craft.visible = true;
    craft.scale.setScalar(1);
    craft.position.set(posX, posY, posZ);
  }

  function isNpcAbducted(id: number): boolean {
    const until = abductedUntil.get(id);
    if (until === undefined) return false;
    if (simClock >= until) {
      abductedUntil.delete(id);
      return false;
    }
    return true;
  }

  function startExit() {
    phase = 'exit';
    phaseT = 0;
    beamGroup.visible = false;
    currentAbduction = null;
    currentPigAbduction = null;
    playerAbduction = null;
  }

  return {
    root,
    abductionPose() {
      return currentAbduction;
    },
    pigAbductionPose() {
      return currentPigAbduction;
    },
    playerAbductionPose() {
      return playerAbduction;
    },
    consumeAbductedNpc() {
      const id = pendingRespawnNpcId;
      pendingRespawnNpcId = null;
      return id;
    },
    consumeAbductedPig() {
      const id = pendingRespawnPigId;
      pendingRespawnPigId = null;
      return id;
    },
    isNpcAbducted,
    update(dt: number, ctx: UfoUpdateContext) {
      if (playerAbduction?.stage === 'done') playerAbduction = null;
      const step = Math.max(0, Math.min(0.1, dt));
      simClock += step;

      // 更新世界空間尾光與煙霧粒子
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
          const s = p.baseScale * (0.7 + k * 2.2);
          p.mesh.scale.setScalar(s);
          p.mat.opacity = (1 - k) * 0.42;
        } else {
          p.mesh.scale.set(p.baseScale * (1 - k * 0.5), p.baseScale * (1 - k * 0.5), p.baseScale * (1.2 + k * 0.8));
          p.mat.opacity = (1 - k) * 0.82;
        }
      }

      glowLight.intensity = 0;
      if (phase === 'idle') {
        cooldown -= step;
        if (cooldown <= 0) pickMissionAndSpawn(ctx);
        return;
      }

      phaseT += step;
      let thrust = 0.2;
      let craftVis = 1;

      if (phase === 'enter') {
        // 遠端高速噴射衝向目標點，接近時急煞懸停
        const dx = targetX - posX;
        const dy = targetY - posY;
        const dz = targetZ - posZ;
        const dist = Math.hypot(dx, dy, dz);
        const wantSpd = Math.min(34, Math.max(5.5, dist * 1.15));
        const inv = 1 / Math.max(0.001, dist);
        const blend = Math.min(1, step * 4.5);
        velX += (dx * inv * wantSpd - velX) * blend;
        velY += (dy * inv * wantSpd - velY) * blend;
        velZ += (dz * inv * wantSpd - velZ) * blend;
        posX += velX * step;
        posY += velY * step;
        posZ += velZ * step;
        thrust = Math.min(1, Math.hypot(velX, velZ) / 14);
        craftVis = Math.min(1, phaseT / 0.8);

        if (dist < 1.6 || phaseT > 7.5) {
          phaseT = 0;
          if (mission === 'airport') phase = 'airport_land';
          else if (mission === 'abduct_player') {
            playerStartPos = { ...ctx.playerPos };
            phase = 'abduct_player';
          } else if (mission === 'abduct_pig') phase = 'abduct_pig';
          else if (mission === 'abduct') phase = 'abduct';
          else phase = 'hover';
        }
      } else if (phase === 'abduct_pig') {
        // 懸停在豬圈上方投射強力光柱，把一隻家豬旋轉吸進飛碟（吸完立刻在豬圈補滿 6 隻）
        const livePig = abductPigTarget ? ctx.pigs.find((p) => p.id === abductPigTarget!.id) : null;
        if (livePig && phaseT < 0.9) abductPigTarget = livePig;
        if (!abductPigTarget) {
          startExit();
        } else {
          const wantX = abductPigTarget.x;
          const wantZ = abductPigTarget.z;
          const wantY = abductPigTarget.y + 6.2 + Math.sin(phaseT * 2.4) * 0.2;
          const blend = Math.min(1, step * 3.8);
          velX += ((wantX - posX) * 2.8 - velX) * blend;
          velY += ((wantY - posY) * 2.8 - velY) * blend;
          velZ += ((wantZ - posZ) * 2.8 - velZ) * blend;
          posX += velX * step;
          posY += velY * step;
          posZ += velZ * step;
          thrust = 0.22;

          const beamOn = phaseT >= 0.65 && phaseT <= 5.8;
          beamGroup.visible = beamOn;
          if (beamOn) {
            const beamHeight = Math.max(2.0, posY - abductPigTarget.y);
            outerBeam.scale.set(1, beamHeight, 1);
            outerBeam.position.y = -beamHeight * 0.5;
            innerBeam.scale.set(1, beamHeight, 1);
            innerBeam.position.y = -beamHeight * 0.5;
            groundDisc.position.y = -beamHeight + 0.06;
            const pulse = 0.82 + 0.18 * Math.sin(phaseT * 10);
            outerBeamMat.opacity = 0.45 * pulse;
            innerBeamMat.opacity = 0.64 * pulse;
            groundDiscMat.opacity = 0.70 * pulse;
            ringMat.opacity = 0.80 * pulse;
            for (let i = 0; i < beamRings.length; i++) {
              const frac = (phaseT * 0.9 + i / beamRings.length) % 1;
              beamRings[i]!.position.y = -beamHeight * (1 - frac);
              beamRings[i]!.scale.setScalar(1.45 - frac * 0.85);
            }
            const liftT = Math.max(0, Math.min(1, (phaseT - 1.0) / 4.3));
            if (liftT < 1) {
              const ease = liftT * liftT * (3 - 2 * liftT);
              currentPigAbduction = {
                pigId: abductPigTarget.id,
                x: abductPigTarget.x + Math.sin(phaseT * 6.5) * 0.09 * (1 - ease),
                y: abductPigTarget.y + ease * (beamHeight - 0.5),
                z: abductPigTarget.z + Math.cos(phaseT * 6.5) * 0.09 * (1 - ease),
                spin: phaseT * 5.8,
                scale: liftT > 0.82 ? Math.max(0.05, 1 - (liftT - 0.82) / 0.18) : 1,
              };
            } else {
              // 成功吸進飛碟！通知場景立刻在豬圈補滿 6 隻豬
              if (currentPigAbduction) pendingRespawnPigId = abductPigTarget.id;
              currentPigAbduction = null;
            }
          }
          if (phaseT >= 6.2) startExit();
        }
      } else if (phase === 'abduct_player') {
        // 5% 稀有機率：直接鎖定玩家，用強烈光線柱把玩家吸上天空並強制傳送到 AI 城市
        if (!ctx.canAbductPlayer) {
          startExit();
        } else {
          if (phaseT < 0.7) {
            playerStartPos = { ...ctx.playerPos };
          }
          const wantX = playerStartPos.x;
          const wantZ = playerStartPos.z;
          const wantY = playerStartPos.y + 6.8 + Math.sin(phaseT * 2.5) * 0.2;
          const blend = Math.min(1, step * 4.2);
          velX += ((wantX - posX) * 3.0 - velX) * blend;
          velY += ((wantY - posY) * 3.0 - velY) * blend;
          velZ += ((wantZ - posZ) * 3.0 - velZ) * blend;
          posX += velX * step;
          posY += velY * step;
          posZ += velZ * step;
          thrust = 0.24;

          const beamHeight = Math.max(2.2, posY - playerStartPos.y);
          beamGroup.visible = phaseT >= 0.4;
          if (beamGroup.visible) {
            outerBeam.scale.set(1, beamHeight, 1);
            outerBeam.position.y = -beamHeight * 0.5;
            innerBeam.scale.set(1, beamHeight, 1);
            innerBeam.position.y = -beamHeight * 0.5;
            groundDisc.position.y = -beamHeight + 0.06;
            const pulse = 0.84 + 0.16 * Math.sin(phaseT * 11);
            outerBeamMat.opacity = 0.48 * pulse;
            innerBeamMat.opacity = 0.68 * pulse;
            groundDiscMat.opacity = 0.72 * pulse;
            ringMat.opacity = 0.82 * pulse;
            for (let i = 0; i < beamRings.length; i++) {
              const frac = (phaseT * 0.95 + i / beamRings.length) % 1;
              beamRings[i]!.position.y = -beamHeight * (1 - frac);
              beamRings[i]!.scale.setScalar(1.5 - frac * 0.88);
            }
          }

          if (phaseT < 0.85) {
            playerAbduction = { x: playerStartPos.x, y: playerStartPos.y, z: playerStartPos.z, stage: 'locking' };
          } else if (phaseT < 4.55) {
            const liftT = (phaseT - 0.85) / 3.7;
            const ease = liftT * liftT * (3 - 2 * liftT);
            playerAbduction = {
              x: playerStartPos.x,
              y: playerStartPos.y + ease * (beamHeight - 0.6),
              z: playerStartPos.z,
              stage: 'lifting',
            };
          } else {
            startExit();
            // 離場會清除光束姿勢，完成事件留給同一格的場景轉場。
            playerAbduction = { x: posX, y: posY - 0.4, z: posZ, stage: 'done' };
          }
        }
      } else if (phase === 'hover') {
        // 不固定軌跡盤旋（雙頻 Lissajous 漂移＋輕微上下起伏）
        const wantX = targetX + Math.sin(phaseT * hoverFreqA + hoverSeed) * hoverRadX;
        const wantZ = targetZ + Math.cos(phaseT * hoverFreqB + hoverSeed * 1.7) * hoverRadZ;
        const wantY = targetY + Math.sin(phaseT * 1.15 + hoverSeed) * 1.1;
        const blend = Math.min(1, step * 2.4);
        velX += ((wantX - posX) * 1.8 - velX) * blend;
        velY += ((wantY - posY) * 1.8 - velY) * blend;
        velZ += ((wantZ - posZ) * 1.8 - velZ) * blend;
        posX += velX * step;
        posY += velY * step;
        posZ += velZ * step;
        thrust = 0.24;
        if (phaseT >= hoverDur) startExit();
      } else if (phase === 'abduct') {
        // 追蹤並懸停在目標 NPC 正上方，投射強烈光柱把 NPC 吸進飛碟
        const live = abductTarget ? ctx.npcs.find((n) => n.id === abductTarget!.id) : null;
        if (live && phaseT < 1.0) {
          abductTarget = live;
        }
        if (!abductTarget) {
          startExit();
        } else {
          const wantX = abductTarget.x;
          const wantZ = abductTarget.z;
          const wantY = abductTarget.y + 6.4 + Math.sin(phaseT * 2.4) * 0.2;
          const blend = Math.min(1, step * 3.8);
          velX += ((wantX - posX) * 2.8 - velX) * blend;
          velY += ((wantY - posY) * 2.8 - velY) * blend;
          velZ += ((wantZ - posZ) * 2.8 - velZ) * blend;
          posX += velX * step;
          posY += velY * step;
          posZ += velZ * step;
          thrust = 0.2;

          // 0.8s 起開啟強烈光柱並將 NPC 緩緩旋轉吸起至飛碟底部（5.6s 完成吸走）
          const beamOn = phaseT >= 0.7 && phaseT <= 5.9;
          beamGroup.visible = beamOn;
          if (beamOn) {
            const beamHeight = Math.max(2.0, posY - abductTarget.y);
            outerBeam.scale.set(1, beamHeight, 1);
            outerBeam.position.y = -beamHeight * 0.5;
            innerBeam.scale.set(1, beamHeight, 1);
            innerBeam.position.y = -beamHeight * 0.5;
            groundDisc.position.y = -beamHeight + 0.06;

            const pulse = 0.82 + 0.18 * Math.sin(phaseT * 10);
            outerBeamMat.opacity = 0.44 * pulse;
            innerBeamMat.opacity = 0.62 * pulse;
            groundDiscMat.opacity = 0.68 * pulse;
            ringMat.opacity = 0.78 * pulse;

            for (let i = 0; i < beamRings.length; i++) {
              const frac = (phaseT * 0.85 + i / beamRings.length) % 1;
              const ry = -beamHeight * (1 - frac);
              const rs = 1.45 - frac * 0.85;
              beamRings[i]!.position.y = ry;
              beamRings[i]!.scale.setScalar(rs);
            }

            const liftT = Math.max(0, Math.min(1, (phaseT - 1.1) / 4.4));
            if (liftT < 1) {
              const ease = liftT * liftT * (3 - 2 * liftT);
              currentAbduction = {
                npcId: abductTarget.id,
                x: abductTarget.x + Math.sin(phaseT * 6) * 0.08 * (1 - ease),
                y: abductTarget.y + ease * (beamHeight - 0.55),
                z: abductTarget.z + Math.cos(phaseT * 6) * 0.08 * (1 - ease),
                spin: phaseT * 5.2,
                scale: liftT > 0.82 ? Math.max(0.05, 1 - (liftT - 0.82) / 0.18) : 1,
              };
            } else {
              // 成功吸進飛碟！先從原地徹底消失（被吸進 UFO 裡），同時通知場景在地圖遠處補滿一位 NPC
              if (currentAbduction) {
                abductedUntil.set(abductTarget.id, simClock + 3.2);
                pendingRespawnNpcId = abductTarget.id;
              }
              currentAbduction = null;
            }
          }
          if (phaseT >= 6.4) startExit();
        }
      } else if (phase === 'airport_land') {
        // 緩緩垂直降落到機場停機坪／跑道旁
        const landY = airportGroundY + 0.88;
        const blend = Math.min(1, step * 3.0);
        velX += ((targetX - posX) * 2.0 - velX) * blend;
        velY += ((landY - posY) * 1.4 - velY) * blend;
        velZ += ((targetZ - posZ) * 2.0 - velZ) * blend;
        posX += velX * step;
        posY += velY * step;
        posZ += velZ * step;
        thrust = 0.32;
        if (Math.abs(posY - landY) < 0.12 && Math.hypot(posX - targetX, posZ - targetZ) < 0.4) {
          posY = landY;
          velX = velY = velZ = 0;
          phase = 'airport_wait';
          phaseT = 0;
        }
      } else if (phase === 'airport_wait') {
        // 停在機場地面短暫休息（約 10~13 秒）
        posY = airportGroundY + 0.88 + Math.sin(phaseT * 1.8) * 0.04;
        thrust = 0.04;
        if (phaseT >= 11) {
          phase = 'airport_takeoff';
          phaseT = 0;
        }
      } else if (phase === 'airport_takeoff') {
        // 點燃噴射器垂直升空到安全高度後高速噴射離場
        velY += (6.5 - velY) * Math.min(1, step * 2.6);
        posY += velY * step;
        thrust = 0.78;
        if (posY >= airportGroundY + 12.5 || phaseT > 3.2) startExit();
      } else if (phase === 'exit') {
        // 高速噴射加速飛向遠方並逐漸縮小消失
        const boost = 14 + Math.pow(phaseT, 1.65) * 18;
        velX = exitDirX * boost;
        velY = 3.2 + phaseT * 2.4;
        velZ = exitDirZ * boost;
        posX += velX * step;
        posY += velY * step;
        posZ += velZ * step;
        thrust = 1.0;
        craftVis = phaseT > 3.2 ? Math.max(0, 1 - (phaseT - 3.2) / 1.4) : 1;
        if (phaseT >= 4.6) {
          phase = 'idle';
          craft.visible = false;
          beamGroup.visible = false;
          currentAbduction = null;
          currentPigAbduction = null;
          cooldown = 30;
          return;
        }
      }

      craft.position.set(posX, posY, posZ);
      craft.scale.setScalar(Math.max(0.01, craftVis));

      // 機身朝向：高速進離場時機頭順著速度方向（雙噴射器在後）；盤旋／降落時平緩自轉
      const hSpd = Math.hypot(velX, velZ);
      if (phase === 'enter' || phase === 'exit') {
        if (hSpd > 0.4) {
          const targetYaw = Math.atan2(velX, velZ);
          const diff = Math.atan2(Math.sin(targetYaw - body.rotation.y), Math.cos(targetYaw - body.rotation.y));
          body.rotation.y += diff * Math.min(1, step * 6.5);
        }
        body.rotation.x = phase === 'exit' ? -0.18 : 0.12;
        body.rotation.z = Math.sin(phaseT * 3) * 0.06;
      } else if (phase === 'airport_wait') {
        body.rotation.y += step * 0.25;
        body.rotation.x *= Math.max(0, 1 - step * 4);
        body.rotation.z *= Math.max(0, 1 - step * 4);
      } else {
        body.rotation.y += step * 0.85;
        body.rotation.x = Math.sin(phaseT * 1.4) * 0.06;
        body.rotation.z = Math.cos(phaseT * 1.2) * 0.07;
      }

      // 更新雙噴射器藍火與尾光煙霧
      const flicker = 0.82 + Math.random() * 0.36;
      for (const fg of flameGroups) {
        fg.visible = thrust > 0.08;
        fg.scale.set(0.65 + thrust * 0.45, 0.65 + thrust * 0.45, (0.3 + thrust * 1.35) * flicker);
      }
      outerFlameMat.opacity = Math.min(0.92, thrust * 0.9);
      innerFlameMat.opacity = Math.min(1, thrust * 1.05);
      glowLight.intensity = (phase === 'abduct' && beamGroup.visible ? 16 : 6 + thrust * 5) * craftVis;
      glowLight.position.set(posX, posY - 0.2 * craftVis, posZ);

      if (thrust > 0.45 && craftVis > 0.15) {
        emitAccum += step * (16 + thrust * 20);
        body.updateMatrixWorld(true);
        while (emitAccum >= 1) {
          emitAccum -= 1;
          emitExhaust(velX, velY, velZ, thrust);
        }
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      root.parent?.remove(root);
      disposeUfoMeshes(root);
    },
  };
}
