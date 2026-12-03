/**
 * 城市野生動物 3D 模型建構與動畫（100% Poly by Google / Poly Pizza GLB，無手拼動物）。
 * - 貓咪沿用 models/home/cat.glb（4 種毛色微調），狗／鳥／小巷老鼠全數載入 models/wildlife/*.glb。
 * - 四足動物（貓、狗）採網格局部邊界「髖關節鐘擺四腳步態」，dog-extra3 播放內建 trot 骨架動畫。
 * - 鳥類採「雙模型無縫切換」：落地／屋簷停駐時顯示收翅站立 GLB，起飛瞬間切換為內建拍翅動畫的
 *   bird-flying.glb（raven_flyA），透過 AnimationMixer 真實上下拍打翅膀並搭配滑翔傾角。
 */
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { type AnimalSpecies, type AnimalStateKind } from './cityWildlife';

export interface AnimalRig {
  root: THREE.Group;
  body: THREE.Group;
  perchGroup?: THREE.Group;
  flyGroup?: THREE.Group;
  species: AnimalSpecies;
  phase: number;
  mixer?: THREE.AnimationMixer;
  flyMixer?: THREE.AnimationMixer;
  softDeform?: (t: number, moving: boolean) => void;
}

type AnimKind = 'quadruped' | 'dog_anim' | 'bird_perch' | 'bird_fly' | 'mouse';

interface SpeciesAsset {
  url: string;
  flyUrl?: string; // 起飛時切換的展翅拍打動畫 GLB
  flySize?: number;
  flyTint?: number;
  flyTintBlend?: number;
  size: number; // 模型最大邊尺寸（世界單位，人高約 0.47）
  kind: AnimKind;
  yaw?: number;
  tint?: number;
  tintBlend?: number;
  tailExcl?: boolean;
}

const FLY_BIRD_URL = 'models/wildlife/bird-flying.glb';
const FLY_SEAGULL_URL = 'models/wildlife/seagull-flying.glb';

const SPECIES_ASSET: Record<AnimalSpecies, SpeciesAsset> = {
  cat_orange: { url: 'models/home/cat.glb', size: 0.34, kind: 'quadruped', tint: 0xf4a442, tintBlend: 0.55, tailExcl: true },
  cat_tuxedo: { url: 'models/home/cat.glb', size: 0.34, kind: 'quadruped', tint: 0x3b4048, tintBlend: 0.52, tailExcl: true },
  cat_calico: { url: 'models/home/cat.glb', size: 0.34, kind: 'quadruped', tint: 0xe8b878, tintBlend: 0.35, tailExcl: true },
  cat_black: { url: 'models/home/cat.glb', size: 0.34, kind: 'quadruped', tint: 0x1b1d24, tintBlend: 0.78, tailExcl: true },
  bird_crow: { url: 'models/wildlife/crow.glb', flyUrl: FLY_BIRD_URL, size: 0.125, flySize: 0.62, kind: 'bird_perch' },
  bird_raven: { url: 'models/wildlife/raven.glb', flyUrl: FLY_BIRD_URL, size: 0.135, flySize: 0.66, kind: 'bird_perch' },
  bird_crow_fly: { url: FLY_BIRD_URL, flyUrl: FLY_BIRD_URL, size: 0.62, flySize: 0.62, kind: 'bird_fly' },
  // 海鷗：站立約為烏鴉（0.125）的 1.1 倍（0.138），飛行展翅（0.36）呈明亮白色且大於站立比例
  bird_seagull: { url: 'models/wildlife/seagull.glb', flyUrl: FLY_SEAGULL_URL, size: 0.138, flySize: 0.36, flyTint: 0xf8fafc, flyTintBlend: 0.45, kind: 'bird_perch', yaw: Math.PI / 2 },
  bird_seagull_fly: { url: FLY_SEAGULL_URL, flyUrl: FLY_SEAGULL_URL, size: 0.36, flySize: 0.36, flyTint: 0xf8fafc, flyTintBlend: 0.45, kind: 'bird_fly' },
  // 比烏鴉更小的白色小鳥：站立 0.088（約烏鴉 0.7 倍）、飛行 0.24，可在市區建築與高空成群飛翔
  bird_small: { url: 'models/wildlife/seagull.glb', flyUrl: FLY_SEAGULL_URL, size: 0.088, flySize: 0.24, tint: 0xf1f5f9, tintBlend: 0.35, flyTint: 0xffffff, flyTintBlend: 0.65, kind: 'bird_perch', yaw: Math.PI / 2 },
  bird_small_fly: { url: FLY_SEAGULL_URL, flyUrl: FLY_SEAGULL_URL, size: 0.24, flySize: 0.24, flyTint: 0xffffff, flyTintBlend: 0.65, kind: 'bird_fly' },
  mouse: { url: 'models/wildlife/mouse.glb', size: 0.24, kind: 'mouse' },
};

const gltfCache = new Map<string, Promise<GLTF>>();
const loader = new GLTFLoader();

function loadGlb(url: string): Promise<GLTF> {
  const cached = gltfCache.get(url);
  if (cached) return cached;
  const fullUrl = `${import.meta.env.BASE_URL}${url}`;
  const p = new Promise<GLTF>((resolve, reject) => {
    loader.load(fullUrl, resolve, undefined, reject);
  });
  gltfCache.set(url, p);
  return p;
}

function applyMaterialTint(model: THREE.Object3D, tint?: number, blend = 0.5): void {
  const tintColor = tint !== undefined ? new THREE.Color(tint) : null;
  model.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (tintColor && mesh.material) {
      const apply = (m: THREE.Material) => {
        const cloned = m.clone();
        if ('color' in cloned && cloned.color instanceof THREE.Color) {
          cloned.color.lerp(tintColor, blend);
        }
        return cloned;
      };
      mesh.material = Array.isArray(mesh.material)
        ? mesh.material.map(apply)
        : apply(mesh.material);
    }
  });
}

function normalizeModel(model: THREE.Object3D, targetSize: number, centerY: boolean, yaw = 0): void {
  const box = new THREE.Box3().setFromObject(model);
  const sz = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(sz.x, sz.y, sz.z, 1e-4);
  model.scale.setScalar(targetSize / maxDim);
  if (yaw) model.rotation.y = yaw;
  const box2 = new THREE.Box3().setFromObject(model);
  const center = box2.getCenter(new THREE.Vector3());
  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= centerY ? center.y : box2.min.y;
}

/** 髖關節鐘擺四腳步態（直接依網格局部邊界切腿，髖部固定不拉扯、四腳自然前後擺動）。 */
function setupQuadrupedDeform(obj: THREE.Object3D, excludeTail = true): (t: number, moving: boolean) => void {
  const entries: {
    pos: THREE.BufferAttribute;
    base: Float32Array;
    legCutY: number;
    legHeight: number;
    midX: number;
    midZ: number;
    tailZ: number;
    tailY: number;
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
      legCutY: gb.min.y + gSize.y * 0.42,
      legHeight: Math.max(1e-5, gSize.y * 0.42),
      midX: (gb.min.x + gb.max.x) * 0.5,
      midZ: (gb.min.z + gb.max.z) * 0.5,
      tailZ: gb.min.z + gSize.z * 0.16,
      tailY: gb.min.y + gSize.y * 0.18,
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
        const isTail = excludeTail && z0 < e.tailZ && y0 > e.tailY;
        if (y0 < e.legCutY && !isTail && maxAngle > 0) {
          const dy = y0 - e.legCutY;
          const weight = Math.min(1, (-dy) / e.legHeight);
          const isFront = z0 > e.midZ;
          const isLeft = x0 < e.midX;
          const diag = (isFront ? 1 : -1) * (isLeft ? 1 : -1);
          const swing = Math.sin(t + (diag > 0 ? 0 : Math.PI));
          const angle = swing * maxAngle * Math.pow(weight, 0.72);
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const lift = Math.max(0, Math.cos(t + (diag > 0 ? 0 : Math.PI))) * e.legHeight * 0.10 * weight;
          arr[i] = x0;
          arr[i + 1] = e.legCutY + dy * cosA + lift;
          arr[i + 2] = z0 - dy * sinA;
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

/** 依物種建立 100% GLB 動物模型（鳥類雙模型：停駐收翅 ↔ 起飛展翅上下拍打）。 */
export function buildAnimalModel(species: AnimalSpecies): AnimalRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const rig: AnimalRig = {
    root,
    body,
    species,
    phase: Math.random() * Math.PI * 2,
  };

  const spec = SPECIES_ASSET[species];

  if (spec.kind === 'bird_perch' || spec.kind === 'bird_fly') {
    const perchGroup = new THREE.Group();
    const flyGroup = new THREE.Group();
    flyGroup.visible = spec.kind === 'bird_fly';
    perchGroup.visible = spec.kind === 'bird_perch';
    body.add(perchGroup, flyGroup);
    rig.perchGroup = perchGroup;
    rig.flyGroup = flyGroup;

    // 1) 載入展翅拍打飛鳥 GLB（內建 raven_flyA 上下拍翅動畫）
    if (spec.flyUrl) {
      loadGlb(spec.flyUrl)
        .then((gltf) => {
          const flyModel = cloneSkeleton(gltf.scene);
          applyMaterialTint(flyModel, spec.flyTint, spec.flyTintBlend ?? 0.55);
          normalizeModel(flyModel, spec.flySize ?? spec.size, true, 0);
          flyGroup.add(flyModel);
          if (gltf.animations.length > 0) {
            const mixer = new THREE.AnimationMixer(flyModel);
            const action = mixer.clipAction(gltf.animations[0]!);
            action.play();
            // 每隻鳥隨機錯開拍翅相位，鳥群齊飛才自然不機械
            mixer.setTime(Math.random() * 1.2);
            rig.flyMixer = mixer;
          }
        })
        .catch(() => {});
    }

    // 2) 若為停駐鳥種，同時載入站立收翅 GLB
    if (spec.kind === 'bird_perch') {
      loadGlb(spec.url)
        .then((gltf) => {
          const perchModel = gltf.scene.clone(true);
          applyMaterialTint(perchModel, spec.tint, spec.tintBlend ?? 0.5);
          normalizeModel(perchModel, spec.size, false, spec.yaw ?? 0);
          perchGroup.add(perchModel);
        })
        .catch(() => {});
    }
    return rig;
  }

  // 貓、狗、小巷老鼠
  loadGlb(spec.url)
    .then((gltf) => {
      const model = spec.kind === 'dog_anim' ? cloneSkeleton(gltf.scene) : gltf.scene.clone(true);
      applyMaterialTint(model, spec.tint, spec.tintBlend ?? 0.5);
      normalizeModel(model, spec.size, false, spec.yaw ?? 0);
      body.add(model);

      if (spec.kind === 'dog_anim' && gltf.animations.length > 0) {
        const mixer = new THREE.AnimationMixer(model);
        const action = mixer.clipAction(gltf.animations[0]!);
        action.play();
        rig.mixer = mixer;
      } else if (spec.kind === 'quadruped') {
        rig.softDeform = setupQuadrupedDeform(model, spec.tailExcl !== false);
      }
    })
    .catch(() => {});

  return rig;
}

export interface AnimalView {
  root: THREE.Group;
  species: AnimalSpecies;
  update(state: AnimalStateKind, dt: number): void;
  triggerHeart(): void;
  dispose(): void;
}

export function makeAnimalView(species: AnimalSpecies): AnimalView {
  const rig = buildAnimalModel(species);
  return {
    root: rig.root,
    species,
    update(state: AnimalStateKind, dt: number) {
      animateAnimalRig(rig, state, dt);
    },
    triggerHeart() {
      rig.body.position.y = Math.max(rig.body.position.y, 0.08);
    },
    dispose() {
      rig.root.parent?.remove(rig.root);
      rig.root.traverse((c) => {
        const mesh = c as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      });
    },
  };
}

/** 每幀驅動動物的步態、飛行拍翅、跳躍與呼吸動畫。 */
export function animateAnimalRig(rig: AnimalRig, state: AnimalStateKind, dt: number): void {
  const moving = state === 'roam' || state === 'follow';
  const flying = state === 'fly';
  const spec = SPECIES_ASSET[rig.species];
  const speed = flying ? 11 : spec.kind === 'mouse' ? 16 : moving ? 10.5 : 2.1;
  rig.phase += dt * speed;
  const t = rig.phase;

  if (rig.mixer) {
    rig.mixer.update(moving ? dt * 1.45 : dt * 0.15);
  }
  if (rig.softDeform) {
    rig.softDeform(t, moving);
  }

  // 鳥類：起飛時切換展翅模型並驅動內建上下拍翅動畫，落地時切回收翅站立模型
  if (spec.kind === 'bird_fly' || spec.kind === 'bird_perch') {
    const isAirborne = spec.kind === 'bird_fly' || flying;
    if (rig.flyGroup) rig.flyGroup.visible = isAirborne;
    if (rig.perchGroup) rig.perchGroup.visible = !isAirborne;

    if (isAirborne) {
      if (rig.flyMixer) {
        // 搭配最佳化後的自然飛行速度，翅膀拍打節奏俐落從容
        const flapSpeed = spec.kind === 'bird_fly' ? 0.76 : 0.90;
        rig.flyMixer.update(dt * flapSpeed);
      }
      rig.body.position.y = Math.sin(t * 0.7) * 0.04;
      rig.body.rotation.x = 0.06;
      rig.body.rotation.z = Math.sin(t * 0.45) * 0.14;
      rig.body.rotation.y = 0;
      return;
    }

    if (moving) {
      rig.body.position.y = Math.abs(Math.sin(t * 0.9)) * 0.045;
      rig.body.rotation.x = Math.sin(t * 0.9) * 0.08;
      rig.body.rotation.z = 0;
      rig.body.rotation.y = 0;
    } else {
      rig.body.position.y = 0;
      rig.body.rotation.y = Math.sin(t * 0.35) * 0.28;
      rig.body.rotation.x = Math.max(0, Math.sin(t * 0.6)) * 0.12;
      rig.body.rotation.z = 0;
    }
    return;
  }

  if (spec.kind === 'mouse') {
    if (moving) {
      rig.body.position.y = Math.abs(Math.sin(t)) * 0.016;
      rig.body.rotation.z = Math.sin(t) * 0.05;
      rig.body.rotation.x = 0.04;
    } else {
      rig.body.position.y = 0;
      rig.body.rotation.z = 0;
      rig.body.rotation.x = Math.sin(t * 1.2) * 0.04;
    }
    rig.body.rotation.y = 0;
    return;
  }

  // 貓與狗：輕微自然身體起伏與左右微擺
  if (moving) {
    rig.body.position.y = Math.abs(Math.sin(t)) * 0.015;
    rig.body.rotation.z = Math.sin(t) * 0.032;
    rig.body.rotation.x = Math.sin(t * 2) * 0.018;
  } else {
    rig.body.position.y = 0;
    rig.body.rotation.z = 0;
    rig.body.rotation.x = Math.sin(t * 0.5) * 0.015;
  }
  rig.body.rotation.y = 0;
}
