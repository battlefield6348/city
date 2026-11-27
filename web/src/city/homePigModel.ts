import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { gltfLoader } from './gltfLoader';
import type { HomePig } from './homePig';

export interface HomePigView {
  root: THREE.Group;
  sync: (pig: HomePig) => void;
}

export type PigFormKind = 'pink' | 'gold' | 'black';

export interface PlayerPigView {
  root: THREE.Group;
  setKind: (kind: PigFormKind) => void;
  update: (moving: boolean, running: boolean, dt: number, seated?: boolean) => void;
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

  return posAttr ? { posAttr, legVerts, mats, halfW } : null;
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

/**
 * `/pig` 玩家變身大豬模型（與寵物豬同款 `models/home/pig.glb`，體型比寵物豬更大、支援平滑四腳走路與跑步動畫）。
 */
export function makePlayerPigView(initialKind: PigFormKind = 'pink'): PlayerPigView {
  const root = new THREE.Group();
  const rig = new THREE.Group();
  root.add(rig);

  let soft: SoftRig | null = null;
  let kind: PigFormKind = initialKind;
  let clock = 0;
  let walkPhase = 0;
  let strideAmt = 0;

  // 黃金豬專屬柔和微光暈（CustomBlending 不影響畫布 alpha，不增光源不重編著色器）
  const glowMat = new THREE.MeshBasicMaterial({
    color: '#ffd54f',
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor
  });
  const glowHalo = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), glowMat);
  glowHalo.position.set(0, 0.24, 0);
  glowHalo.visible = kind === 'gold';
  rig.add(glowHalo);

  const applyKind = () => {
    glowHalo.visible = kind === 'gold';
    if (!soft) return;
    for (const m of soft.mats) {
      if (kind === 'gold') {
        m.color.set('#ffd84d');
        m.emissive.set('#ffae19');
        m.emissiveIntensity = 0.42;
        m.metalness = 0.65;
        m.roughness = 0.24;
      } else if (kind === 'black') {
        m.color.set('#1f2228');
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
        m.metalness = 0.15;
        m.roughness = 0.55;
      } else {
        m.color.set('#ffffff');
        m.emissive.set('#000000');
        m.emissiveIntensity = 0;
        m.metalness = 0;
        m.roughness = 0.65;
      }
      m.needsUpdate = true;
    }
  };

  if (typeof window !== 'undefined') {
    const loader = gltfLoader();
    void loader
      .loadAsync(`${import.meta.env.BASE_URL}models/home/pig.glb`)
      .then((gltf) => {
        const model = gltf.scene;
        soft = setupSoftPigMesh(model, PLAYER_PIG_SCALE);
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

  const update = (moving: boolean, running: boolean, dt: number, seated = false) => {
    const step = Math.max(0, Math.min(0.1, dt));
    clock += step;
    if (kind === 'gold') {
      glowMat.opacity = 0.12 + (Math.sin(clock * 3.4) * 0.5 + 0.5) * 0.08;
      glowHalo.scale.setScalar(0.96 + Math.sin(clock * 2.8) * 0.05);
    }
    if (seated) {
      strideAmt = 0;
      rig.position.y = -0.02 + Math.sin(clock * 2.2) * 0.003;
      rig.rotation.set(-0.08, 0, 0);
      rig.scale.set(1.03, 0.92 + Math.sin(clock * 2.2) * 0.012, 1.03);
      applyLegStride(soft, walkPhase, 0, 1);
      return;
    }
    if (moving) {
      walkPhase += step * (running ? 16 : 11);
      const wantStride = running ? 1.25 : 0.95;
      strideAmt += (wantStride - strideAmt) * Math.min(1, step * 10);
      rig.position.y = Math.abs(Math.sin(walkPhase)) * (running ? 0.024 : 0.012);
      rig.rotation.set(Math.sin(walkPhase * 2) * 0.025, 0, Math.sin(walkPhase) * 0.04);
      rig.scale.set(1, 1, 1);
    } else {
      strideAmt *= Math.max(0, 1 - step * 10);
      rig.position.y = Math.sin(clock * 2.4) * 0.003;
      rig.rotation.set(0, Math.sin(clock * 1.3) * 0.03, 0);
      rig.scale.set(1, 1, 1);
    }
    applyLegStride(soft, walkPhase, strideAmt, 0);
  };

  const dispose = () => {
    root.removeFromParent();
    root.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of ms) m.dispose();
    });
  };

  return { root, setKind, update, dispose };
}
