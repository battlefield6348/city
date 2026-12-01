import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { gltfLoader } from './gltfLoader';
import type { HomePig } from './homePig';
import type { PigFormKind, PigPostureKind } from './pigForm';

export type { PigFormKind };

export interface HomePigView {
  root: THREE.Group;
  sync: (pig: HomePig) => void;
}

export interface PlayerPigView {
  root: THREE.Group;
  setKind: (kind: PigFormKind) => void;
  setRoasted: (sec: number) => void;
  triggerStandPunch: () => void;
  update: (moving: boolean, running: boolean, dt: number, seated?: boolean, posture?: PigPostureKind | null) => void;
  dispose: () => void;
}

/** 寵物豬體型：原始 0.26 的 1.7 倍 */
export const PET_PIG_SCALE = 0.442;
/** `/pig` 玩家變身大豬體型：比寵物豬更大 */
export const PLAYER_PIG_SCALE = 0.64;

const TINT_NORMAL = new THREE.Color('#ffffff');
const TINT_ANGRY = new THREE.Color('#ff8a98');
const TINT_MUD = new THREE.Color('#6e4a2c'); // S202 滾過泥巴：照 mud 往深褐染
const FOAM_COUNT = 22;

interface LegVert {
  idx: number;
  x0: number;
  y0: number;
  z0: number;
  weight: number;
  leg: 0 | 1 | 2 | 3;
}

interface SoftRig {
  posAttr: THREE.BufferAttribute;
  legVerts: LegVert[];
  mats: THREE.MeshStandardMaterial[];
  halfW: number;
  legCenters: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
}

/**
 * 保留 `pig.glb` 完整連續的單一網格（不切斷三角形、絕不破面或斷腳），
 * 只對四條腿下半部頂點做平滑權重（smoothstep）柔體邁步變形，讓四腳自然交替前進且關節完全無縫。
 */
function setupSoftPigMesh(model: THREE.Object3D, targetSize = PET_PIG_SCALE): SoftRig | null {
  model.updateMatrixWorld(true);
  const fullBox = new THREE.Box3().setFromObject(model);
  const fullSize = fullBox.getSize(new THREE.Vector3());
  const fullCenter = fullBox.getCenter(new THREE.Vector3());
  const scale = targetSize / Math.max(fullSize.x, fullSize.z, 0.001);
  model.scale.multiplyScalar(scale);
  model.position.set(-fullCenter.x * scale, -fullBox.min.y * scale, -fullCenter.z * scale);
  const halfW = (Math.min(fullSize.x, fullSize.z) * scale) / 2;

  const legCutY = fullBox.min.y + fullSize.y * 0.3;
  const legSpan = Math.max(0.001, legCutY - fullBox.min.y);
  let posAttr: THREE.BufferAttribute | null = null;
  const legVerts: LegVert[] = [];
  const mats: THREE.MeshStandardMaterial[] = [];

  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      if (m instanceof THREE.MeshStandardMaterial) {
        m.roughness = Math.max(0.55, m.roughness);
        mats.push(m);
      }
    }
    if (posAttr) return;
    const geo = o.geometry.clone();
    o.geometry = geo;
    const p = geo.getAttribute('position');
    if (!(p instanceof THREE.BufferAttribute)) return;
    posAttr = p;
    for (let i = 0; i < p.count; i++) {
      const x0 = p.getX(i);
      const y0 = p.getY(i);
      const z0 = p.getZ(i);
      if (y0 >= legCutY) continue;
      const t = Math.max(0, Math.min(1, (legCutY - y0) / legSpan));
      const weight = t * t * (3 - 2 * t);
      const isFront = z0 >= fullCenter.z;
      const isLeft = x0 >= fullCenter.x;
      const leg: 0 | 1 | 2 | 3 = isFront ? (isLeft ? 0 : 1) : isLeft ? 2 : 3;
      legVerts.push({ idx: i, x0, y0, z0, weight, leg });
    }
  });

  const legCenters: [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3] = [
    new THREE.Vector3(0.08, 0.04, 0.14),
    new THREE.Vector3(-0.08, 0.04, 0.14),
    new THREE.Vector3(0.08, 0.04, -0.14),
    new THREE.Vector3(-0.08, 0.04, -0.14)
  ];
  if (posAttr) {
    // 直接由模型實際縮放後的腳底頂點算出四隻腳精準座標（給格鬥豬拳套直接套在腳上）
    const sums = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const counts = [0, 0, 0, 0];
    const tmp = new THREE.Vector3();
    let meshRef: THREE.Mesh | null = null;
    model.traverse((o) => { if (!meshRef && o instanceof THREE.Mesh) meshRef = o; });
    if (meshRef) {
      model.updateMatrixWorld(true);
      const mWorld = (meshRef as THREE.Mesh).matrixWorld;
      for (const v of legVerts) {
        if (v.weight < 0.55) continue;
        tmp.set(v.x0, v.y0, v.z0).applyMatrix4(mWorld);
        sums[v.leg]!.add(tmp);
        counts[v.leg]!++;
      }
      for (let k = 0; k < 4; k++) {
        if (counts[k]! > 0) legCenters[k]!.copy(sums[k]!).divideScalar(counts[k]!);
      }
    }
  }

  return posAttr ? { posAttr, legVerts, mats, halfW, legCenters } : null;
}

function applyLegStride(soft: SoftRig | null, phase: number, amount: number, tuck: number) {
  if (!soft) return;
  const { posAttr, legVerts } = soft;
  const strideZ = 14 * amount;
  const liftY = 6 * amount;
  const tuckY = 12 * tuck;
  for (const v of legVerts) {
    const legPhase = v.leg === 0 || v.leg === 3 ? 0 : Math.PI;
    const s = Math.sin(phase + legPhase);
    const lift = Math.max(0, Math.cos(phase + legPhase));
    posAttr.setXYZ(
      v.idx,
      v.x0,
      v.y0 + (lift * liftY + tuckY) * v.weight,
      v.z0 + s * strideZ * v.weight
    );
  }
  posAttr.needsUpdate = true;
}

/**
 * S199／S202／S203：住家粉紅寵物豬 3D 遊戲角色模型（Poly by Google `models/home/pig.glb`，CC-BY 3.0）。
 * - 體型放大 1.7 倍、無縫四腳邁步變形，頭上不掛靜態名牌。
 * - 完整保留 S202 泥巴染色、肥皂泡泡與想出門／洗澡／曬太陽互動泡泡。
 */
export function makeHomePigView(): HomePigView {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  let soft: SoftRig | null = null;
  let lastAnimTime = 0;
  let halfW = 0.095; // 豬身半寬（模型載好再量），側躺時要抬這麼高才不會陷進地板
  let side = 0; // 曬太陽側躺的程度 0～1（慢慢倒下、慢慢起來）
  let walkPhase = 0;
  let strideAmt = 0;

  // S202 肥皂泡：配合 1.7 倍體型調整泡泡位置與大小
  const foam = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.026, 8, 6),
    new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.92 }),
    FOAM_COUNT
  );
  foam.count = 0;
  rig.add(foam);
  const foamAt = Array.from({ length: FOAM_COUNT }, (_, i) => {
    const a = i * 2.39;
    return new THREE.Vector3(Math.cos(a) * 0.11, 0.15 + ((i * 7) % 5) * 0.019, Math.sin(a) * 0.18);
  });
  const foamM = new THREE.Matrix4();

  const mudTint = new THREE.Color();

  // S202／S203 情境泡泡：只在想出門、滾泥巴、等洗澡／洗澡中、洗完或曬太陽時出現
  let bubbleEl: HTMLDivElement | null = null;
  if (typeof document !== 'undefined') {
    const anchor = document.createElement('div');
    anchor.className = 'city-bubble-anchor pig-bubble';
    bubbleEl = document.createElement('div');
    bubbleEl.className = 'city-bubble';
    bubbleEl.hidden = true;
    anchor.append(bubbleEl);
    const bubble = new CSS2DObject(anchor);
    bubble.position.set(0, 0.42, 0);
    root.add(bubble);
  }

  if (typeof window !== 'undefined') {
    const loader = gltfLoader();
    void loader
      .loadAsync(`${import.meta.env.BASE_URL}models/home/pig.glb`)
      .then((gltf) => {
        const model = gltf.scene;
        soft = setupSoftPigMesh(model, PET_PIG_SCALE);
        if (soft) halfW = soft.halfW;
        rig.add(model);
      })
      .catch(() => {
        /* 測試或離線環境略過模型載入 */
      });
  }

  const updateLegs = (phase: number, amount: number, tuck: number) => applyLegStride(soft, phase, amount, tuck);

  const sync = (pig: HomePig) => {
    const t = pig.animTime;
    const dt = Math.max(0, Math.min(0.1, t - lastAnimTime));
    lastAnimTime = t;

    const isCharge = pig.state === 'charge';
    const isAngry = pig.state === 'angry' || isCharge;
    const isFlee = pig.state === 'flee';
    const isLying = pig.state === 'sleep' || ((pig.state === 'watch_tv' || pig.state === 'sunbathe') && !pig.moving);
    const isEating = pig.state === 'eat' && !pig.moving;
    const isPlaying = pig.state === 'play' || pig.state === 'happy' || pig.state === 'washed' || pig.state === 'mud';

    root.position.set(pig.x, 0.04 + pig.lift, pig.z);
    root.rotation.y = pig.heading;

    if (bubbleEl) {
      const say =
        isCharge ||
        pig.state === 'wantout' ||
        pig.state === 'mud' ||
        pig.state === 'yard' ||
        pig.state === 'washed' ||
        (pig.state === 'sunbathe' && !pig.moving)
          ? pig.bubble
          : '';
      if (bubbleEl.textContent !== say) bubbleEl.textContent = say;
      bubbleEl.hidden = !say || !pig.showBubble;
    }

    const targetTint = isCharge ? new THREE.Color('#ef4444') : isAngry ? TINT_ANGRY : mudTint.copy(TINT_NORMAL).lerp(TINT_MUD, pig.mud * 0.85);
    if (soft) {
      for (const m of soft.mats) m.color.lerp(targetTint, Math.min(1, dt * 8 + 0.12));
    }
    foam.count = Math.round(FOAM_COUNT * pig.foam);
    for (let i = 0; i < foam.count; i++) {
      const s = 0.6 + pig.foam * 0.8 + Math.sin(t * 3 + i) * 0.1;
      foamM.makeScale(s, s, s).setPosition(foamAt[i]!);
      foam.setMatrixAt(i, foamM);
    }
    foam.instanceMatrix.needsUpdate = true;

    if (pig.moving) {
      walkPhase += dt * Math.max(7, pig.speed * 16);
      const wantStride = isFlee || isAngry ? 1.25 : 0.95;
      strideAmt += (wantStride - strideAmt) * Math.min(1, dt * 10);
    } else {
      strideAmt *= Math.max(0, 1 - dt * 10);
    }

    // 曬太陽側躺（S203）：整隻繞身體前後軸倒向一邊、腳伸出去，抬起半個身寬貼地，肚子隨呼吸起伏
    side += ((pig.state === 'sunbathe' && !pig.moving ? 1 : 0) - side) * Math.min(1, dt * 3);
    if (isCharge && pig.chargeWindup > 0) {
      // 豬突猛進蓄力：低頭猛刨地板、全身發抖
      rig.position.y = Math.abs(Math.sin(t * 24)) * 0.024;
      rig.rotation.set(0.24, Math.sin(t * 28) * 0.06, Math.sin(t * 28) * 0.05);
      rig.scale.set(1.06, 0.96, 1.08);
      updateLegs(t * 24, 1.1, 0);
    } else if (isCharge) {
      // 豬突猛進衝鋒：壓低頭部全速狂奔
      rig.position.y = Math.abs(Math.sin(walkPhase)) * 0.032;
      rig.rotation.set(0.18, 0, Math.sin(walkPhase) * 0.05);
      rig.scale.set(1.05, 1.0, 1.08);
      updateLegs(walkPhase * 1.35, 1.5, 0);
    } else if (side > 0.01) {
      const roll = 1.45 * side;
      rig.position.y = halfW * Math.sin(roll) - 0.004 * side;
      rig.rotation.set(0, 0, roll);
      rig.scale.set(1 + Math.sin(t * 1.8) * 0.02 * side, 1, 1);
      updateLegs(walkPhase, 0, 0);
    } else if (isLying) {
      rig.position.y = -0.048 + Math.sin(t * 2.0) * 0.004;
      rig.rotation.set(pig.state === 'sleep' ? 0.05 : -0.04, 0, pig.state === 'sleep' ? 0.14 : 0);
      rig.scale.set(1.03, 0.88 + Math.sin(t * 2.0) * 0.015, 1.03);
      updateLegs(walkPhase, 0, 1);
    } else if (isEating) {
      rig.position.y = 0;
      rig.rotation.set(0.22 + Math.sin(t * 10) * 0.055, 0, 0);
      rig.scale.set(1, 1, 1);
      updateLegs(walkPhase, 0, 0);
    } else if (isPlaying) {
      rig.position.y = Math.abs(Math.sin(t * 8)) * 0.055;
      rig.rotation.set(-0.07, 0, Math.sin(t * 8) * 0.08);
      rig.scale.set(1, 1, 1);
      updateLegs(t * 12, 0.7, 0);
    } else if (isAngry && !pig.moving) {
      rig.position.y = Math.abs(Math.sin(t * 15)) * 0.036;
      rig.rotation.set(0.07, Math.sin(t * 20) * 0.08, Math.sin(t * 20) * 0.06);
      rig.scale.set(1.04, 1.04, 1.04);
      updateLegs(t * 16, 0.8, 0);
    } else if (pig.moving) {
      rig.position.y = Math.abs(Math.sin(walkPhase)) * (isFlee ? 0.02 : 0.01);
      rig.rotation.set(Math.sin(walkPhase * 2) * 0.02, 0, Math.sin(walkPhase) * 0.035);
      rig.scale.set(1, 1, 1);
      updateLegs(walkPhase, strideAmt, 0);
    } else {
      rig.position.y = Math.sin(t * 2.2) * 0.002;
      rig.rotation.set(0, Math.sin(t * 1.4) * 0.04, 0);
      rig.scale.set(1, 1, 1);
      updateLegs(walkPhase, strideAmt, 0);
    }
  };

  return { root, sync };
}

let cachedSunburstTex: THREE.CanvasTexture | null = null;
function getGoldSunburstTexture(): THREE.CanvasTexture | null {
  if (cachedSunburstTex) return cachedSunburstTex;
  if (typeof document === 'undefined') return null;
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);

  // 柔和淺金中心微光
  const core = ctx.createRadialGradient(cx, cy, 4, cx, cy, size * 0.34);
  core.addColorStop(0, 'rgba(255, 250, 220, 0.45)');
  core.addColorStop(0.45, 'rgba(255, 242, 180, 0.16)');
  core.addColorStop(1, 'rgba(255, 242, 180, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);

  // 線性發散狀聖光射線（長短交錯、漸層淡出）
  const rays = 18;
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2;
    const len = size * (i % 2 === 0 ? 0.49 : 0.39);
    const halfSpread = i % 2 === 0 ? 0.048 : 0.032;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(0, 0, len, 0);
    grad.addColorStop(0, 'rgba(255, 251, 224, 0.55)');
    grad.addColorStop(0.28, 'rgba(255, 243, 184, 0.32)');
    grad.addColorStop(0.7, 'rgba(255, 238, 165, 0.09)');
    grad.addColorStop(1, 'rgba(255, 238, 165, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(len, -Math.tan(halfSpread) * len);
    ctx.lineTo(len, Math.tan(halfSpread) * len);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSunburstTex = tex;
  return tex;
}

let cachedWoodTex: THREE.CanvasTexture | null = null;
function getWoodGrainTexture(): THREE.CanvasTexture | null {
  if (cachedWoodTex) return cachedWoodTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#a47148';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) {
    const shade = 0.88 + Math.sin(y * 0.14) * 0.12;
    ctx.strokeStyle = `rgba(74, 42, 20, ${(0.22 + (y % 12 === 0 ? 0.18 : 0)) * shade})`;
    ctx.lineWidth = y % 12 === 0 ? 2.4 : 1.1;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wave = Math.sin(x * 0.04 + y * 0.09) * 3.5;
      if (x === 0) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  // 幾個溫潤木結
  for (const [kx, ky, kr] of [[68, 72, 11], [182, 148, 13], [116, 212, 9]] as const) {
    ctx.strokeStyle = 'rgba(66, 36, 16, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(kx, ky, kr * 1.4, kr * 0.65, 0.15, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedWoodTex = tex;
  return tex;
}

let cachedGreenGlowTex: THREE.CanvasTexture | null = null;
function getGreenGlowTexture(): THREE.CanvasTexture | null {
  if (cachedGreenGlowTex) return cachedGreenGlowTex;
  if (typeof document === 'undefined') return null;
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, 'rgba(134, 239, 172, 0.55)');
  g.addColorStop(0.5, 'rgba(74, 222, 128, 0.22)');
  g.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGreenGlowTex = tex;
  return tex;
}

let cachedPajamaTex: THREE.CanvasTexture | null = null;
function getPajamaTexture(): THREE.CanvasTexture | null {
  if (cachedPajamaTex) return cachedPajamaTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#dbeafe';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#93c5fd';
  for (let x = 0; x < 256; x += 24) ctx.fillRect(x, 0, 10, 256);
  ctx.fillStyle = '#fef08a';
  for (const [sx, sy] of [[32, 48], [120, 96], [204, 60], [72, 184], [176, 212]] as const) {
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedPajamaTex = tex;
  return tex;
}

let cachedZzzTex: THREE.CanvasTexture | null = null;
function getZzzTexture(): THREE.CanvasTexture | null {
  if (cachedZzzTex) return cachedZzzTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = 'bold 88px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(30, 58, 138, 0.78)';
  ctx.strokeText('Z', 64, 68);
  ctx.fillStyle = '#e0f2fe';
  ctx.fillText('Z', 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedZzzTex = tex;
  return tex;
}

function makeFishShadow(): THREE.Mesh {
  const s = new THREE.Shape();
  s.moveTo(0, 0.055);
  s.quadraticCurveTo(0.028, 0.015, 0.01, -0.032);
  s.lineTo(0.028, -0.062);
  s.lineTo(0, -0.048);
  s.lineTo(-0.028, -0.062);
  s.lineTo(-0.01, -0.032);
  s.quadraticCurveTo(-0.028, 0.015, 0, 0.055);
  const g = new THREE.ShapeGeometry(s, 8);
  g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({ color: '#0c4a6e', transparent: true, opacity: 0.56, depthWrite: false })
  );
}

const sutraTexCache = new Map<string, THREE.CanvasTexture>();
function getSutraCharTexture(ch: string): THREE.CanvasTexture | null {
  const hit = sutraTexCache.get(ch);
  if (hit) return hit;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 128, 128);
  ctx.font = 'bold 84px "Microsoft JhengHei", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#fef08a';
  ctx.fillText(ch, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sutraTexCache.set(ch, tex);
  return tex;
}

function makeBoxingGlove(side: 1 | -1 = 1): THREE.Group {
  const g = new THREE.Group();
  const red = new THREE.MeshLambertMaterial({ color: '#dc2626' });
  const darkRed = new THREE.MeshLambertMaterial({ color: '#991b1b' });
  const white = new THREE.MeshLambertMaterial({ color: '#f8fafc' });
  // 垂直護腕袖口：直接套在豬腳踝上，讓豬腳「穿進」拳套裡
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.048, 0.058, 12), white);
  cuff.position.set(0, 0.048, 0);
  const lace = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.042, 0.014), darkRed);
  lace.position.set(0, 0.048, 0.045);
  // 紅色厚實拳套主體包覆整個腳掌並往前突出
  const mitt = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), red);
  mitt.scale.set(1.0, 0.82, 1.32);
  mitt.position.set(0, 0.008, 0.026);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), red);
  thumb.position.set(-side * 0.042, 0.014, 0.036);
  g.add(cuff, lace, mitt, thumb);
  return g;
}

const SWEAR_LINES = [
  '你他媽%^&$@!',
  '幹#$@!%?!',
  '靠北&%$#@!',
  '三小*@!#$%',
  '操!%$#&@!'
] as const;

const swearTexCache = new Map<string, THREE.CanvasTexture>();
function getSwearBubbleTexture(text: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const hit = swearTexCache.get(text);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  // 漫畫白底黑框對話框＋指向左下（嘴巴方向）的尖角
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(10, 8, 236, 74, 18);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(42, 80);
  ctx.lineTo(22, 106);
  ctx.lineTo(70, 80);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // 蓋掉三角形接縫
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(42, 74, 28, 10);
  ctx.fillStyle = '#b91c1c';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  swearTexCache.set(text, tex);
  return tex;
}

let cachedRageTex: THREE.CanvasTexture | null = null;
function getRageSunburstTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedRageTex) return cachedRageTex;
  const sz = 256;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const cx = sz / 2;
  const cy = sz / 2;
  const rad = ctx.createRadialGradient(cx, cy, 8, cx, cy, sz / 2);
  rad.addColorStop(0, 'rgba(255, 245, 180, 0.95)');
  rad.addColorStop(0.28, 'rgba(251, 146, 60, 0.72)');
  rad.addColorStop(0.62, 'rgba(239, 68, 68, 0.36)');
  rad.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, sz, sz);
  ctx.save();
  ctx.translate(cx, cy);
  const rays = 14;
  for (let i = 0; i < rays; i++) {
    ctx.rotate((Math.PI * 2) / rays);
    const g = ctx.createLinearGradient(0, 0, sz / 2, 0);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    g.addColorStop(0.5, 'rgba(249, 115, 22, 0.48)');
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -3);
    ctx.lineTo(sz / 2, -14);
    ctx.lineTo(sz / 2, 14);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRageTex = tex;
  return tex;
}

let cachedStandAuraTex: THREE.CanvasTexture | null = null;
function getStandAuraTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedStandAuraTex) return cachedStandAuraTex;
  const sz = 256;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const cx = sz / 2;
  const cy = sz / 2;
  const rad = ctx.createRadialGradient(cx, cy, 10, cx, cy, sz / 2);
  rad.addColorStop(0, 'rgba(245, 208, 254, 0.92)');
  rad.addColorStop(0.35, 'rgba(192, 132, 252, 0.65)');
  rad.addColorStop(0.7, 'rgba(126, 34, 206, 0.3)');
  rad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, sz, sz);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedStandAuraTex = tex;
  return tex;
}

let cachedMenacingTex: THREE.CanvasTexture | null = null;
function getMenacingTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  if (cachedMenacingTex) return cachedMenacingTex;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.font = 'bold 64px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = '#1e1b4b';
  ctx.lineWidth = 8;
  ctx.strokeText('ゴ', 48, 52);
  ctx.fillStyle = '#c026d3';
  ctx.fillText('ゴ', 48, 52);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedMenacingTex = tex;
  return tex;
}

/** 格鬥豬 JOJO 替身「白金豬靈」：半透明紫藍酷炫大豬＋紅色圍巾＋金色護肩＋可往前連打的半透明豬腳！ */
function makeJojoStandPig() {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#c4b5fd',
    emissive: '#7c3aed',
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.56,
    roughness: 0.25,
    depthWrite: false
  });
  const darkHairMat = new THREE.MeshStandardMaterial({
    color: '#312e81',
    emissive: '#4c1d95',
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  const scarfMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#b91c1c',
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f59e0b',
    emissiveIntensity: 0.6,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  const hoofMat = new THREE.MeshStandardMaterial({
    color: '#e9d5ff',
    emissive: '#a855f7',
    emissiveIntensity: 0.85,
    transparent: true,
    opacity: 0.68,
    depthWrite: false
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.95 });

  // 健壯半透明酷豬上半身
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), bodyMat);
  torso.scale.set(1.18, 1.05, 0.92);
  torso.position.set(0, 0.14, 0);
  // 帥氣豬頭＋豬鼻子＋怒視白金雙眼
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 14, 12), bodyMat);
  head.position.set(0, 0.42, 0.04);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.07, 12), hoofMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 0.39, 0.19);
  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.11, 6), bodyMat);
  earL.position.set(0.12, 0.54, 0.03);
  earL.rotation.z = -0.35;
  const earR = earL.clone();
  earR.position.x = -0.12;
  earR.rotation.z = 0.35;
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.016, 0.02), eyeMat);
  eyeL.position.set(0.055, 0.445, 0.17);
  eyeL.rotation.z = -0.22;
  const eyeR = eyeL.clone();
  eyeR.position.x = -0.055;
  eyeR.rotation.z = 0.22;
  // 白金之星風金色頭帶＋狂野刺蝟頭毛
  const headband = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.014, 8, 22), goldMat);
  headband.rotation.x = Math.PI / 2;
  headband.position.set(0, 0.48, 0.04);
  for (let i = 0; i < 6; i++) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.17, 6), darkHairMat);
    const a = -0.9 + (i / 5) * 1.8;
    spike.position.set(Math.sin(a) * 0.1, 0.57 + Math.cos(a) * 0.04, -0.02 - Math.abs(a) * 0.04);
    spike.rotation.set(-0.35, 0, -a * 0.65);
    root.add(spike);
  }
  // 經典紅色飄逸圍巾＋寬厚金色護肩
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.036, 10, 22), scarfMat);
  scarf.rotation.x = Math.PI / 2 + 0.18;
  scarf.position.set(0, 0.31, 0.02);
  const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.15), goldMat);
  pauldronL.position.set(0.26, 0.28, 0);
  pauldronL.rotation.z = -0.2;
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = -0.26;
  pauldronR.rotation.z = 0.2;

  // 兩隻粗壯半透明豬腳（可往前猛擊攻擊人！）
  const makeStandHoof = (side: 1 | -1) => {
    const leg = new THREE.Group();
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.24, 10), bodyMat);
    arm.rotation.x = Math.PI / 2;
    arm.position.set(0, 0, 0.12);
    const hoof = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 8), hoofMat);
    hoof.scale.set(1.0, 0.88, 1.3);
    hoof.position.set(0, 0, 0.25);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.032, 10), goldMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0, 0.17);
    leg.add(arm, hoof, band);
    leg.position.set(side * 0.27, 0.15, 0.06);
    return leg;
  };
  const leftHoof = makeStandHoof(1);
  const rightHoof = makeStandHoof(-1);

  // 紫色 JOJO 替身靈氣光環
  const auraMat = new THREE.SpriteMaterial({
    map: getStandAuraTexture() ?? undefined,
    color: '#e879f9',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendEquation: THREE.AddEquation,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    blendEquationAlpha: THREE.AddEquation
  });
  const aura = new THREE.Sprite(auraMat);
  aura.position.set(0, 0.26, -0.05);
  aura.scale.set(1.15, 1.25, 1);

  // 漂浮「ゴゴゴ」威壓字
  const menTex = getMenacingTexture();
  const menSprites = [0, 1].map((i) => {
    const mat = new THREE.SpriteMaterial({ map: menTex ?? undefined, transparent: true, opacity: 0.85, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(0.16);
    sp.position.set(i === 0 ? 0.36 : -0.36, 0.46 + i * 0.1, -0.04);
    root.add(sp);
    return { sp, mat, idx: i };
  });

  root.add(torso, head, snout, earL, earR, eyeL, eyeR, headband, scarf, pauldronL, pauldronR, leftHoof, rightHoof, aura);
  return { root, leftHoof, rightHoof, aura, auraMat, menSprites };
}

function makeFairyWing(side: 1 | -1): THREE.Group {
  const pivot = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const upperShape = new THREE.Shape();
  upperShape.moveTo(0, 0);
  upperShape.bezierCurveTo(side * 0.14, 0.14, side * 0.28, 0.12, side * 0.24, 0.0);
  upperShape.bezierCurveTo(side * 0.2, -0.06, side * 0.08, -0.05, 0, 0);
  const upper = new THREE.Mesh(new THREE.ShapeGeometry(upperShape, 10), mat);
  upper.position.set(0, 0.02, 0);

  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(0, 0);
  lowerShape.bezierCurveTo(side * 0.1, -0.02, side * 0.18, -0.1, side * 0.12, -0.14);
  lowerShape.bezierCurveTo(side * 0.06, -0.15, side * 0.02, -0.06, 0, 0);
  const lower = new THREE.Mesh(new THREE.ShapeGeometry(lowerShape, 8), mat);
  lower.position.set(0, 0.01, -0.02);

  pivot.add(upper, lower);
  return pivot;
}

function makeLeafCluster(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.006 * scale, 0.008 * scale, 0.06 * scale, 6),
    new THREE.MeshLambertMaterial({ color: '#3f6212' })
  );
  stem.position.y = 0.03 * scale;
  g.add(stem);

  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.quadraticCurveTo(0.048 * scale, 0.045 * scale, 0, 0.125 * scale);
  leafShape.quadraticCurveTo(-0.048 * scale, 0.045 * scale, 0, 0);
  const leafGeo = new THREE.ShapeGeometry(leafShape, 6);
  const leaf = new THREE.Mesh(
    leafGeo,
    new THREE.MeshLambertMaterial({ color: '#4ade80', side: THREE.DoubleSide })
  );
  leaf.position.set(0, 0.055 * scale, 0);
  leaf.rotation.set(0.45, 0, -0.2);
  g.add(leaf);
  return g;
}

/**
 * `/pig` 玩家變身大豬模型（7 種元素款式：粉紅／黑豬灰塵／綠豬微光／火焰豬怒眉火星／水豬水窪／木頭豬木紋葉片／黃金豬聖光）。
 */
export function makePlayerPigView(initialKind: PigFormKind = 'pink'): PlayerPigView {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  let soft: SoftRig | null = null;
  let origMaps: (THREE.Texture | null)[] = [];
  let kind: PigFormKind = initialKind;
  let clock = 0;
  let walkPhase = 0;
  let strideAmt = 0;
  let roastedLeft = 0;
  let extraLeafScale = 0;
  let puddleOpacity = 0;

  // 1) 黃金豬專屬：兩層反向慢轉的線性發散聖光（維持使用者已滿意的設定）
  const rayTex = getGoldSunburstTexture();
  const makeRayMat = (opacity: number) =>
    new THREE.SpriteMaterial({
      map: rayTex,
      color: '#fff6cc',
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor
    });
  const rayMatA = makeRayMat(0.3);
  const rayMatB = makeRayMat(0.2);
  const rayA = new THREE.Sprite(rayMatA);
  const rayB = new THREE.Sprite(rayMatB);
  rayA.position.set(0, 0.22, 0);
  rayB.position.set(0, 0.22, 0);
  rayA.scale.setScalar(0.78);
  rayB.scale.setScalar(0.9);
  rayA.visible = kind === 'gold';
  rayB.visible = kind === 'gold';
  const worldCenter = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  const backOffset = (sprite: THREE.Sprite, dist: number) => {
    sprite.onBeforeRender = (_r, _s, cam) => {
      rig.getWorldPosition(worldCenter);
      worldCenter.y += 0.22;
      camDir.subVectors(worldCenter, cam.position).normalize();
      worldCenter.addScaledVector(camDir, dist);
      rig.worldToLocal(worldCenter);
      sprite.position.copy(worldCenter);
      sprite.updateMatrixWorld();
    };
  };
  backOffset(rayA, 0.32);
  backOffset(rayB, 0.35);
  rig.add(rayA, rayB);

  // 2) 綠豬專屬：柔和淡綠微光背光
  const greenGlowMat = new THREE.SpriteMaterial({
    map: getGreenGlowTexture(),
    color: '#86efac',
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor
  });
  const greenGlow = new THREE.Sprite(greenGlowMat);
  greenGlow.scale.setScalar(0.82);
  greenGlow.visible = kind === 'green';
  backOffset(greenGlow, 0.3);
  rig.add(greenGlow);

  // 3) 共用周圍微粒池：黃金豬淺金星塵／黑豬飄浮灰塵／綠豬淡綠毒氣微粒／火焰豬偶發火星（水豬、木頭豬、粉紅豬不顯示）
  const SPARKLE_COUNT = 22;
  const sparkleSeeds = Array.from({ length: SPARKLE_COUNT }, (_, i) => ({
    angle: (i / SPARKLE_COUNT) * Math.PI * 2 + (i % 5) * 0.41,
    elev: ((i * 37) % 100) / 100,
    phase: (i * 0.6180339887) % 1,
    speed: 0.38 + ((i * 19) % 10) * 0.04,
    twinkle: 6.0 + ((i * 23) % 7) * 1.8,
    baseSize: 0.008 + ((i * 13) % 5) * 0.0025
  }));
  const sparkleGeo = new THREE.OctahedronGeometry(1, 0);
  const sparkleMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor
  });
  const sparkles = new THREE.InstancedMesh(sparkleGeo, sparkleMat, SPARKLE_COUNT);
  sparkles.frustumCulled = false;
  const sparkleObj = new THREE.Object3D();
  rig.add(sparkles);

  const recolorSparkles = () => {
    const palette =
      kind === 'gold'
        ? ['#fffbeb', '#fef3c7', '#fde68a']
        : kind === 'black'
          ? ['#9ca3af', '#6b7280', '#d1d5db']
          : kind === 'green'
            ? ['#86efac', '#4ade80', '#bbf7d0']
            : kind === 'ghost'
              ? ['#c4b5fd', '#a5f3fc', '#e2e8f0']
              : ['#fb923c', '#fde047', '#ef4444'];
    const c = new THREE.Color();
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      c.set(palette[i % palette.length]!);
      sparkles.setColorAt(i, c);
    }
    if (sparkles.instanceColor) sparkles.instanceColor.needsUpdate = true;
    sparkleMat.opacity = kind === 'black' ? 0.48 : kind === 'green' ? 0.55 : kind === 'ghost' ? 0.45 : kind === 'fire' ? 0.78 : 0.65;
  };

  // 4) 火焰豬專屬：生氣倒八字粗眉
  const angryBrows = new THREE.Group();
  const browMat = new THREE.MeshBasicMaterial({ color: '#1c1917' });
  const browGeo = new THREE.BoxGeometry(0.068, 0.016, 0.016);
  const browL = new THREE.Mesh(browGeo, browMat);
  browL.position.set(0.052, 0.34, 0.25);
  browL.rotation.set(0, 0.12, -0.38);
  const browR = new THREE.Mesh(browGeo, browMat);
  browR.position.set(-0.052, 0.34, 0.25);
  browR.rotation.set(0, -0.12, 0.38);
  angryBrows.add(browL, browR);
  angryBrows.visible = kind === 'fire';
  rig.add(angryBrows);

  // 5) 水豬專屬：腳下可隨時生成、移動自動消失的一整灘明顯水窪（多片水花＋雙波紋環）
  const puddleGroup = new THREE.Group();
  const puddleMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const puddleLobeMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  });
  const puddleDisc = new THREE.Mesh(new THREE.CircleGeometry(0.46, 28), puddleMat);
  puddleDisc.rotation.x = -Math.PI / 2;
  puddleDisc.position.y = 0.044;
  puddleDisc.renderOrder = 12;
  puddleGroup.add(puddleDisc);
  for (const [lx, lz, lr] of [[-0.28, 0.2, 0.22], [0.3, -0.15, 0.2], [0.12, 0.34, 0.18], [-0.24, -0.26, 0.17]] as const) {
    const lobe = new THREE.Mesh(new THREE.CircleGeometry(lr, 20), puddleLobeMat);
    lobe.rotation.x = -Math.PI / 2;
    lobe.position.set(lx, 0.045, lz);
    lobe.renderOrder = 12;
    puddleGroup.add(lobe);
  }
  const puddleRingMat = new THREE.MeshBasicMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5
  });
  const puddleRing = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.30, 28), puddleRingMat);
  puddleRing.rotation.x = -Math.PI / 2;
  puddleRing.position.y = 0.049;
  puddleRing.renderOrder = 14;
  const puddleRing2 = new THREE.Mesh(new THREE.RingGeometry(0.14, 0.17, 24), puddleRingMat);
  puddleRing2.rotation.x = -Math.PI / 2;
  puddleRing2.position.y = 0.05;
  puddleRing2.renderOrder = 14;
  // 水窪裡悠游的 3 條小魚陰影
  const puddleFish = Array.from({ length: 3 }, (_, i) => {
    const f = makeFishShadow();
    f.position.y = 0.047;
    f.renderOrder = 13;
    f.scale.setScalar(0.85 + i * 0.16);
    puddleGroup.add(f);
    return { mesh: f, r: 0.18 + i * 0.085, speed: (i % 2 === 0 ? 1 : -1) * (1.1 + i * 0.35), phase: i * 2.1 };
  });
  puddleGroup.add(puddleRing, puddleRing2);
  puddleGroup.visible = false;
  root.add(puddleGroup);

  // 6) 木頭豬專屬：頭頂固定一片綠葉＋坐下時長出的更多茂密葉子
  const headLeaf = makeLeafCluster(1.0);
  headLeaf.position.set(0, 0.39, 0.14);
  headLeaf.visible = kind === 'wood';
  rig.add(headLeaf);

  const extraLeaves = new THREE.Group();
  const extraSpots: [number, number, number, number, number, number][] = [
    [0.08, 0.37, 0.06, 0.25, 0.6, 0.9],
    [-0.08, 0.37, 0.06, 0.25, -0.6, 0.9],
    [0, 0.36, -0.05, -0.2, 0.1, 1.05],
    [0.11, 0.33, -0.11, -0.1, 1.2, 0.85],
    [-0.11, 0.33, -0.11, -0.1, -1.2, 0.85],
    [0, 0.34, -0.2, -0.45, 3.14, 0.9]
  ];
  for (const [lx, ly, lz, rx, ry, sc] of extraSpots) {
    const lf = makeLeafCluster(sc);
    lf.position.set(lx, ly, lz);
    lf.rotation.set(rx, ry, 0);
    extraLeaves.add(lf);
  }
  extraLeaves.scale.setScalar(0.001);
  extraLeaves.visible = false;
  rig.add(extraLeaves);

  // 7) 格鬥豬專屬：四隻腳直接套上紅色拳擊手套（載入模型後自動鎖定到四隻腳掌精準位置）
  const fighterGloves = new THREE.Group();
  const gloveAnchors: { mesh: THREE.Group; x: number; y: number; z: number; leg: 0 | 1 | 2 | 3 }[] = [
    { mesh: makeBoxingGlove(1), x: 0.08, y: 0.05, z: 0.14, leg: 0 },
    { mesh: makeBoxingGlove(-1), x: -0.08, y: 0.05, z: 0.14, leg: 1 },
    { mesh: makeBoxingGlove(1), x: 0.08, y: 0.05, z: -0.14, leg: 2 },
    { mesh: makeBoxingGlove(-1), x: -0.08, y: 0.05, z: -0.14, leg: 3 }
  ];
  for (const g of gloveAnchors) {
    g.mesh.scale.setScalar(0.88);
    g.mesh.position.set(g.x, g.y, g.z);
    fighterGloves.add(g.mesh);
  }
  fighterGloves.visible = kind === 'fighter';
  rig.add(fighterGloves);

  // 8) 天使豬專屬：頭頂發光黃金光環＋參考黃金豬的柔和淺金微光
  const angelGroup = new THREE.Group();
  const haloRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.015, 10, 28),
    new THREE.MeshStandardMaterial({
      color: '#ffe066',
      emissive: '#fbbf24',
      emissiveIntensity: 0.75,
      roughness: 0.25,
      metalness: 0.3
    })
  );
  haloRing.rotation.x = Math.PI / 2;
  const haloGlowMat = makeRayMat(0.32);
  const haloGlow = new THREE.Sprite(haloGlowMat);
  haloGlow.scale.setScalar(0.46);
  angelGroup.add(haloRing, haloGlow);
  angelGroup.position.set(0, 0.50, 0.14);
  angelGroup.visible = kind === 'angel';
  rig.add(angelGroup);

  // 9) 妖精豬專屬：背上左右白色雙層翅膀
  const fairyWings = new THREE.Group();
  const wingL = makeFairyWing(1);
  wingL.position.set(0.08, 0.34, 0.02);
  const wingR = makeFairyWing(-1);
  wingR.position.set(-0.08, 0.34, 0.02);
  fairyWings.add(wingL, wingR);
  fairyWings.visible = kind === 'fairy';
  rig.add(fairyWings);

  // 10) 懶豬專屬：條紋睡帽＋旁邊持續飄出的 Zzz 特效
  const lazyCap = new THREE.Group();
  const capMat = new THREE.MeshLambertMaterial({ color: '#60a5fa', map: getPajamaTexture() });
  const capRim = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.02, 8, 18), new THREE.MeshLambertMaterial({ color: '#f8fafc' }));
  capRim.rotation.x = Math.PI / 2;
  const capCone = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 14), capMat);
  capCone.position.set(0, 0.10, -0.05);
  capCone.rotation.x = -0.58;
  const capPom = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), new THREE.MeshLambertMaterial({ color: '#ffffff' }));
  capPom.position.set(0, 0.19, -0.16);
  lazyCap.add(capRim, capCone, capPom);
  lazyCap.scale.setScalar(0.58);
  lazyCap.position.set(0, 0.39, 0.15);
  lazyCap.visible = kind === 'lazy';
  rig.add(lazyCap);

  const zzzTex = getZzzTexture();
  const zzzSprites = Array.from({ length: 4 }, (_, i) => {
    const mat = new THREE.SpriteMaterial({ map: zzzTex, transparent: true, opacity: 0.9, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.visible = kind === 'lazy';
    rig.add(sp);
    return { sp, mat, phase: i * 0.25 };
  });

  // 懶豬專屬：按 Z 趴下時墊在頭下的澎澎枕頭
  const lazyPillow = new THREE.Group();
  const pillowBody = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 14, 10),
    new THREE.MeshLambertMaterial({ color: '#f8fafc' })
  );
  pillowBody.scale.set(1.28, 0.34, 0.82);
  const pillowTrim = new THREE.Mesh(
    new THREE.TorusGeometry(0.135, 0.012, 8, 22),
    new THREE.MeshLambertMaterial({ color: '#93c5fd' })
  );
  pillowTrim.rotation.x = Math.PI / 2;
  pillowTrim.scale.set(1.22, 0.8, 1);
  lazyPillow.add(pillowBody, pillowTrim);
  lazyPillow.position.set(0, 0.042, 0.22);
  lazyPillow.visible = false;
  root.add(lazyPillow);

  // 天使豬專屬：念佛經超度時的金色佛經字環與範圍光圈
  const sutraGroup = new THREE.Group();
  const sutraRingMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
  const sutraRing = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.68, 48), sutraRingMat);
  sutraRing.rotation.x = -Math.PI / 2;
  sutraRing.position.y = 0.025;
  sutraRing.renderOrder = 5;
  sutraGroup.add(sutraRing);
  const SUTRA_CHARS = ['南', '無', '阿', '彌', '陀', '佛'];
  const sutraSprites = SUTRA_CHARS.map((ch, i) => {
    const mat = new THREE.SpriteMaterial({ map: getSutraCharTexture(ch), transparent: true, opacity: 0.92, depthWrite: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.setScalar(0.16);
    sutraGroup.add(sp);
    return { sp, mat, idx: i };
  });
  sutraGroup.visible = false;
  root.add(sutraGroup);

  // 12) 火焰豬專屬：按 Z 發出怒火光環（參考黃金豬的背後發散光，改為熾熱紅橘怒火）
  const rageTex = getRageSunburstTexture();
  const makeRageMat = (opacity: number) =>
    new THREE.SpriteMaterial({
      map: rageTex ?? undefined,
      color: '#ffedd5',
      transparent: true,
      opacity,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.SrcAlphaFactor,
      blendDst: THREE.OneFactor,
      blendEquation: THREE.AddEquation,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
      blendEquationAlpha: THREE.AddEquation
    });
  const rageMatA = makeRageMat(0.38);
  const rageMatB = makeRageMat(0.28);
  const rageA = new THREE.Sprite(rageMatA);
  const rageB = new THREE.Sprite(rageMatB);
  rageA.position.set(0, 0.24, 0);
  rageB.position.set(0, 0.24, 0);
  rageA.scale.setScalar(0.95);
  rageB.scale.setScalar(1.12);
  backOffset(rageA, 0.34);
  backOffset(rageB, 0.38);
  rageA.visible = false;
  rageB.visible = false;
  rig.add(rageA, rageB);

  // 13) 黑豬專屬：嘴巴旁邊飆髒話漫畫氣泡（你他媽%^&$@! 等亂碼輪播）
  let swearIdx = 0;
  const swearMat = new THREE.SpriteMaterial({
    map: getSwearBubbleTexture(SWEAR_LINES[0]) ?? undefined,
    transparent: true,
    opacity: 0.96,
    depthWrite: false
  });
  const swearSprite = new THREE.Sprite(swearMat);
  swearSprite.position.set(0.24, 0.36, 0.30);
  swearSprite.scale.set(0.56, 0.25, 1);
  swearSprite.visible = false;
  rig.add(swearSprite);

  // 14) 格鬥豬專屬：JOJO 替身「白金豬靈」半透明酷豬（浮在背後，按 X 豬腳往前連打）
  const stand = makeJojoStandPig();
  stand.root.position.set(0, 0.24, -0.34);
  stand.root.visible = false;
  root.add(stand.root);
  let standPunchLeft = 0;

  const applyKind = () => {
    const isGold = kind === 'gold';
    const hasParticles = isGold || kind === 'black' || kind === 'green' || kind === 'fire' || kind === 'ghost';
    rayA.visible = isGold;
    rayB.visible = isGold;
    greenGlow.visible = kind === 'green';
    sparkles.visible = hasParticles;
    if (hasParticles) recolorSparkles();
    angryBrows.visible = kind === 'fire';
    headLeaf.visible = kind === 'wood';
    fighterGloves.visible = kind === 'fighter';
    angelGroup.visible = kind === 'angel';
    fairyWings.visible = kind === 'fairy';
    lazyCap.visible = kind === 'lazy';
    for (const z of zzzSprites) z.sp.visible = kind === 'lazy';
    if (kind !== 'wood') {
      extraLeaves.visible = false;
      extraLeafScale = 0;
    }
    if (kind !== 'water') {
      puddleGroup.visible = false;
      puddleOpacity = 0;
    }
    if (!soft) return;
    const woodTex = kind === 'wood' ? getWoodGrainTexture() : null;
    const pajamaTex = kind === 'lazy' ? getPajamaTexture() : null;
    soft.mats.forEach((m, i) => {
      m.map = kind === 'wood' && woodTex ? woodTex : kind === 'lazy' && pajamaTex ? pajamaTex : origMaps[i] ?? m.map;
      m.transparent = kind === 'ghost';
      m.opacity = kind === 'ghost' ? 0.52 : 1;
      m.depthWrite = kind !== 'ghost';
      if (roastedLeft > 0) {
        m.color.set('#3b2a22');
        m.emissive.set('#7c2d12');
        m.emissiveIntensity = 0.28;
        m.metalness = 0;
        m.roughness = 0.85;
      } else if (kind === 'gold') {
        m.color.set('#ffdf6b');
        m.emissive.set('#f5b82e');
        m.emissiveIntensity = 0.34;
        m.metalness = 0.22;
        m.roughness = 0.38;
      } else if (kind === 'black') {
        m.color.set('#1f2228');
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
        m.metalness = 0.15;
        m.roughness = 0.55;
      } else if (kind === 'green') {
        m.color.set('#34d399');
        m.emissive.set('#16a34a');
        m.emissiveIntensity = 0.24;
        m.metalness = 0.05;
        m.roughness = 0.52;
      } else if (kind === 'fire') {
        m.color.set('#ef4444');
        m.emissive.set('#dc2626');
        m.emissiveIntensity = 0.3;
        m.metalness = 0.08;
        m.roughness = 0.48;
      } else if (kind === 'water') {
        m.color.set('#7dd3fc');
        m.emissive.set('#0284c7');
        m.emissiveIntensity = 0.12;
        m.metalness = 0.1;
        m.roughness = 0.35;
      } else if (kind === 'wood') {
        m.color.set('#d4a373');
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
        m.metalness = 0;
        m.roughness = 0.85;
      } else if (kind === 'lazy') {
        m.color.set('#ffffff');
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
        m.metalness = 0;
        m.roughness = 0.72;
      } else if (kind === 'ghost') {
        m.color.set('#f8fafc');
        m.emissive.set('#cbd5e1');
        m.emissiveIntensity = 0.28;
        m.metalness = 0;
        m.roughness = 0.45;
      } else {
        m.color.set('#ffffff');
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
        m.metalness = 0;
        m.roughness = 0.65;
      }
      m.needsUpdate = true;
    });
  };

  if (typeof window !== 'undefined') {
    const loader = gltfLoader();
    void loader
      .loadAsync(`${import.meta.env.BASE_URL}models/home/pig.glb`)
      .then((gltf) => {
        const model = gltf.scene;
        soft = setupSoftPigMesh(model, PLAYER_PIG_SCALE);
        origMaps = soft ? soft.mats.map((m) => m.map) : [];
        if (soft) {
          for (const g of gloveAnchors) {
            const c = soft.legCenters[g.leg];
            g.x = c.x;
            g.y = Math.max(0.046, c.y + 0.016);
            g.z = c.z;
            g.mesh.position.set(g.x, g.y, g.z);
          }
        }
        rig.add(model);
        applyKind();
      })
      .catch(() => {
        /* 測試或離線環境略過模型載入 */
      });
  }

  const setKind = (next: PigFormKind) => {
    if (kind === next) return;
    kind = next;
    applyKind();
  };

  const setRoasted = (sec: number) => {
    const was = roastedLeft > 0;
    roastedLeft = Math.max(roastedLeft, sec);
    if (!was && roastedLeft > 0) applyKind();
  };

  const triggerStandPunch = () => {
    standPunchLeft = 0.45;
  };

  const update = (moving: boolean, running: boolean, dt: number, seated = false, posture: PigPostureKind | null = null) => {
    const step = Math.max(0, Math.min(0.1, dt));
    clock += step;
    if (roastedLeft > 0) {
      roastedLeft = Math.max(0, roastedLeft - step);
      if (roastedLeft === 0) applyKind();
    }

    if (kind === 'gold') {
      rayMatA.rotation += step * 0.24;
      rayMatB.rotation -= step * 0.17;
      rayMatA.opacity = 0.24 + (Math.sin(clock * 4.2) * 0.5 + 0.5) * 0.14;
      rayMatB.opacity = 0.16 + (Math.sin(clock * 3.1 + 1.4) * 0.5 + 0.5) * 0.12;
      rayA.scale.setScalar(0.76 + Math.sin(clock * 2.6) * 0.04);
      rayB.scale.setScalar(0.88 + Math.cos(clock * 2.1) * 0.05);
    } else if (kind === 'green') {
      greenGlowMat.opacity = 0.28 + (Math.sin(clock * 3.0) * 0.5 + 0.5) * 0.16;
      greenGlow.scale.setScalar(0.78 + Math.sin(clock * 2.3) * 0.05);
    }

    if (sparkles.visible) {
      for (let i = 0; i < SPARKLE_COUNT; i++) {
        const sp = sparkleSeeds[i]!;
        const life = (clock * (kind === 'black' || kind === 'ghost' ? sp.speed * 0.55 : sp.speed) + sp.phase) % 1;
        const r = kind === 'black' ? 0.2 + Math.sin(clock * 0.7 + i) * 0.14 : kind === 'ghost' ? 0.22 + life * 0.24 : 0.16 + life * 0.26;
        const a = sp.angle + clock * (kind === 'black' ? 0.18 : kind === 'ghost' ? 0.55 : 0.3) + life * 0.4;
        const y = kind === 'fire' ? 0.14 + life * 0.42 : kind === 'ghost' ? 0.04 + sp.elev * 0.3 + Math.sin(clock * 2 + i) * 0.08 : 0.08 + sp.elev * 0.24 + life * 0.16;
        const fade = Math.sin(life * Math.PI);
        const twinkle = Math.pow(0.5 + 0.5 * Math.sin(clock * sp.twinkle + sp.phase * 19), 2.2);
        const s = sp.baseSize * fade * (kind === 'ghost' ? 2.4 : kind === 'black' ? 0.9 : 0.25 + 1.15 * twinkle);
        sparkleObj.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        sparkleObj.rotation.set(clock * 2.2 + i, clock * 2.9 + i, 0);
        sparkleObj.scale.setScalar(Math.max(0.0001, s));
        sparkleObj.updateMatrix();
        sparkles.setMatrixAt(i, sparkleObj.matrix);
      }
      sparkles.instanceMatrix.needsUpdate = true;
    }

    // 天使豬光環浮動與微光旋轉
    if (kind === 'angel') {
      angelGroup.position.y = 0.5 + Math.sin(clock * 3.0) * 0.022;
      haloGlowMat.rotation += step * 0.3;
      haloGlowMat.opacity = 0.24 + (Math.sin(clock * 4.0) * 0.5 + 0.5) * 0.14;
    }

    // 妖精豬白色翅膀拍動
    if (kind === 'fairy') {
      const flap = Math.sin(clock * (moving ? 16 : 8)) * (moving ? 0.48 : 0.28);
      wingL.rotation.set(0, -0.25 + flap, 0.18 + flap * 0.4);
      wingR.rotation.set(0, 0.25 - flap, -0.18 - flap * 0.4);
    }

    // 懶豬旁邊持續飄出小巧 Zzz
    if (kind === 'lazy') {
      for (const z of zzzSprites) {
        const life = (clock * 0.48 + z.phase) % 1;
        z.sp.position.set(0.14 + life * 0.12 + Math.sin(clock * 3 + z.phase * 6) * 0.02, 0.36 + life * 0.26, 0.12);
        const sc = 0.036 + life * 0.038;
        z.sp.scale.setScalar(sc);
        z.mat.opacity = Math.sin(life * Math.PI) * 0.92;
      }
    }

    // 肥豬寬厚肉感縮放（不是等比變大，是橫向變肥變圓）
    const sx = kind === 'chubby' ? 1.52 : 1;
    const sy = kind === 'chubby' ? 1.06 : 1;
    const sz = kind === 'chubby' ? 1.04 : 1;

    // 格鬥豬四腳拳套跟著走路擺動
    if (kind === 'fighter') {
      for (const g of gloveAnchors) {
        const legPhase = g.leg === 0 || g.leg === 3 ? 0 : Math.PI;
        const swing = Math.sin(walkPhase + legPhase) * 0.055 * strideAmt;
        const lift = Math.max(0, Math.cos(walkPhase + legPhase)) * 0.024 * strideAmt;
        g.mesh.position.set(g.x, g.y + lift, g.z + swing);
      }
    }

    // 幽靈豬永遠浮在半空中（不踩地）
    if (kind === 'ghost') {
      strideAmt = 0;
      rig.position.y = 0.28 + Math.sin(clock * 2.6) * 0.06;
      rig.rotation.set(moving ? 0.14 : Math.sin(clock * 1.6) * 0.05, 0, Math.sin(clock * 1.9) * 0.07);
      rig.scale.set(sx, sy, sz);
      applyLegStride(soft, clock * 3, 0.2, 0.25);
      return;
    }

    // 水豬水窪淡入／移動自動淡出＋魚影悠游
    if (kind === 'water') {
      const wantPuddle = posture === 'puddle' && !moving ? 1 : 0;
      puddleOpacity += (wantPuddle - puddleOpacity) * Math.min(1, step * 10);
      puddleGroup.visible = puddleOpacity > 0.01;
      if (puddleGroup.visible) {
        puddleMat.opacity = 0.76 * puddleOpacity;
        puddleLobeMat.opacity = 0.65 * puddleOpacity;
        puddleRingMat.opacity = (0.45 + Math.sin(clock * 3.5) * 0.2) * puddleOpacity;
        puddleRing.scale.setScalar(0.88 + ((clock * 0.55) % 0.35));
        puddleRing2.scale.setScalar(0.85 + (((clock * 0.55) + 0.18) % 0.35));
        for (const f of puddleFish) {
          const a = clock * f.speed + f.phase;
          const x = Math.cos(a) * f.r;
          const z = Math.sin(a) * f.r;
          f.mesh.position.set(x, 0.047, z);
          // 魚頭朝向游動切線方向＋微擺尾
          const tangent = f.speed > 0 ? Math.atan2(-Math.sin(a), Math.cos(a)) : Math.atan2(Math.sin(a), -Math.cos(a));
          f.mesh.rotation.y = tangent + Math.sin(clock * 9 + f.phase) * 0.14;
          (f.mesh.material as THREE.MeshBasicMaterial).opacity = 0.56 * puddleOpacity;
        }
      }
    }

    // 懶豬趴在枕頭上
    lazyPillow.visible = kind === 'lazy' && posture === 'lazysleep' && !moving;

    // 火焰豬全身發出怒火（按 Z 開關）
    const raging = kind === 'fire' && posture === 'rage';
    rageA.visible = raging;
    rageB.visible = raging;
    if (raging) {
      rageMatA.rotation += step * 0.55;
      rageMatB.rotation -= step * 0.38;
      rageMatA.opacity = 0.36 + (Math.sin(clock * 8.0) * 0.5 + 0.5) * 0.2;
      rageMatB.opacity = 0.24 + (Math.sin(clock * 6.5 + 1.1) * 0.5 + 0.5) * 0.16;
      rageA.scale.setScalar(0.92 + Math.sin(clock * 7.2) * 0.08);
      rageB.scale.setScalar(1.08 + Math.cos(clock * 5.8) * 0.09);
    }

    // 黑豬嘴巴旁髒話對話框（按 X 開關）
    const swearing = kind === 'black' && posture === 'swear';
    swearSprite.visible = swearing;
    if (swearing) {
      const nextIdx = Math.floor(clock / 1.4) % SWEAR_LINES.length;
      if (nextIdx !== swearIdx) {
        swearIdx = nextIdx;
        const tex = getSwearBubbleTexture(SWEAR_LINES[swearIdx]!);
        if (tex) {
          swearMat.map = tex;
          swearMat.needsUpdate = true;
        }
      }
      swearSprite.position.set(0.24 + Math.sin(clock * 14) * 0.012, 0.36 + Math.sin(clock * 6) * 0.018, 0.30);
    }

    // 格鬥豬 JOJO 替身酷豬（按 Z 召喚；按 X 豬腳往前歐拉歐拉連打）
    if (standPunchLeft > 0) standPunchLeft = Math.max(0, standPunchLeft - step);
    const standOn = kind === 'fighter' && (posture === 'stand' || standPunchLeft > 0);
    stand.root.visible = standOn;
    if (standOn) {
      const punching = standPunchLeft > 0;
      const hoverY = 0.24 + Math.sin(clock * 3.2) * 0.05;
      const lungeZ = punching ? 0.16 : -0.34;
      stand.root.position.set(0, hoverY, lungeZ);
      stand.auraMat.opacity = (punching ? 0.52 : 0.34) + (Math.sin(clock * 7) * 0.5 + 0.5) * 0.18;
      stand.aura.scale.set(1.15 + Math.sin(clock * 5) * 0.08, 1.25 + Math.cos(clock * 5) * 0.08, 1);
      if (punching) {
        // 高速交替出豬腳連打
        const p = clock * 42;
        stand.leftHoof.position.set(0.24 + Math.sin(p) * 0.04, 0.16 + Math.cos(p) * 0.05, 0.18 + Math.max(0, Math.sin(p)) * 0.34);
        stand.rightHoof.position.set(-0.24 + Math.cos(p) * 0.04, 0.16 - Math.cos(p) * 0.05, 0.18 + Math.max(0, -Math.sin(p)) * 0.34);
      } else {
        stand.leftHoof.position.set(0.27, 0.15 + Math.sin(clock * 3) * 0.02, 0.06);
        stand.rightHoof.position.set(-0.27, 0.15 - Math.sin(clock * 3) * 0.02, 0.06);
      }
      for (const m of stand.menSprites) {
        m.sp.position.y = 0.48 + m.idx * 0.1 + Math.sin(clock * 4 + m.idx * 2) * 0.04;
        m.mat.opacity = 0.65 + (Math.sin(clock * 5 + m.idx * 1.7) * 0.5 + 0.5) * 0.3;
      }
    }

    // 天使豬念佛經超度光環與佛經字
    const chanting = kind === 'angel' && posture === 'chant';
    sutraGroup.visible = chanting;
    if (chanting) {
      sutraRingMat.opacity = 0.24 + (Math.sin(clock * 3.2) * 0.5 + 0.5) * 0.18;
      for (const s of sutraSprites) {
        const a = clock * 0.9 + (s.idx / sutraSprites.length) * Math.PI * 2;
        s.sp.position.set(Math.cos(a) * 0.62, 0.34 + Math.sin(clock * 2.4 + s.idx) * 0.07, Math.sin(a) * 0.62);
      }
    }

    // 木頭豬坐下長出更多茂密葉子
    if (kind === 'wood') {
      const wantMore = seated || posture === 'woodsit' ? 1 : 0;
      extraLeafScale += (wantMore - extraLeafScale) * Math.min(1, step * 8);
      extraLeaves.visible = extraLeafScale > 0.02;
      if (extraLeaves.visible) {
        extraLeaves.scale.setScalar(extraLeafScale);
        headLeaf.rotation.z = Math.sin(clock * 2.5) * 0.08;
      }
    }

    if (kind === 'lazy' && posture === 'lazysleep' && !moving) {
      strideAmt = 0;
      rig.position.y = -0.06 + Math.sin(clock * 1.6) * 0.004;
      rig.rotation.set(0.08, 0, 0.12);
      rig.scale.set(1.04 * sx, (0.86 + Math.sin(clock * 1.6) * 0.015) * sy, 1.04 * sz);
      applyLegStride(soft, walkPhase, 0, 1);
      return;
    }

    const isSitting = seated || posture === 'woodsit' || (kind === 'water' && posture === 'puddle' && !moving);
    if (isSitting) {
      strideAmt = 0;
      rig.position.y = (posture === 'puddle' ? -0.055 : -0.02) + Math.sin(clock * 2.2) * 0.003;
      rig.rotation.set(-0.08, 0, 0);
      rig.scale.set(1.03 * sx, (0.92 + Math.sin(clock * 2.2) * 0.012) * sy, 1.03 * sz);
      applyLegStride(soft, walkPhase, 0, 1);
      return;
    }
    if (moving) {
      walkPhase += step * (running ? 16 : 11);
      const wantStride = running ? 1.25 : 0.95;
      strideAmt += (wantStride - strideAmt) * Math.min(1, step * 10);
      rig.position.y = Math.abs(Math.sin(walkPhase)) * (running ? 0.024 : 0.012);
      rig.rotation.set(Math.sin(walkPhase * 2) * 0.025, 0, Math.sin(walkPhase) * 0.04);
      rig.scale.set(sx, sy, sz);
    } else {
      strideAmt *= Math.max(0, 1 - step * 10);
      const angryShake = kind === 'fire' ? Math.sin(clock * 22) * 0.015 : 0;
      rig.position.y = Math.sin(clock * 2.4) * 0.003;
      rig.rotation.set(kind === 'fire' ? 0.04 : 0, Math.sin(clock * 1.3) * 0.03 + angryShake, angryShake);
      rig.scale.set(sx, sy, sz);
    }
    applyLegStride(soft, walkPhase, strideAmt, 0);
  };

  const dispose = () => {
    rayMatA.dispose();
    rayMatB.dispose();
    greenGlowMat.dispose();
    haloGlowMat.dispose();
    for (const z of zzzSprites) z.mat.dispose();
    for (const s of sutraSprites) s.mat.dispose();
    rageMatA.dispose();
    rageMatB.dispose();
    swearMat.dispose();
    stand.auraMat.dispose();
    for (const m of stand.menSprites) m.mat.dispose();
    root.removeFromParent();
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) m.dispose();
    });
  };

  return { root, setKind, setRoasted, triggerStandPunch, update, dispose };
}
