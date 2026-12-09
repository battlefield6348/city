/**
 * 異世界無重力垃圾場（Void Junkyard）3D 視覺場景：
 * - 純黑深邃宇宙空間（搭配大量藍紫白星點與微弱深空星雲）
 * - 參考圖 2 打造「藍紫螺旋星系黑洞蟲洞」（多層高速旋渦星臂＋中央純黑事件視界＋環繞星流粒子）
 * - 漂浮 360° 失重翻滾的多種垃圾物件（報廢車、太空小豬、漂浮 NPC、動物、沙發、紙箱、礦石、太空殘骸）
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { avatarModelUrl } from './avatars';
import { VOID_PORTAL_R, type FloatingJunk, type JunkKind, type VoidJunkyardState } from './voidJunkyard';

export interface VoidJunkyardView {
  root: THREE.Group;
  update(state: VoidJunkyardState, dt: number): void;
  dispose(): void;
}

/** 繪製參考圖 2 的藍紫螺旋星系蟲洞貼圖（外圍紫紅電藍星臂渦流＋中央深邃純黑視界）。 */
function makeWormholeTexture(): THREE.CanvasTexture {
  const size = 512;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // 外圍紫藍漸層暈光
  const outer = ctx.createRadialGradient(cx, cy, 42, cx, cy, size * 0.5);
  outer.addColorStop(0.0, 'rgba(0, 0, 0, 1)');
  outer.addColorStop(0.22, 'rgba(20, 12, 58, 0.96)');
  outer.addColorStop(0.36, 'rgba(59, 130, 246, 0.85)');
  outer.addColorStop(0.54, 'rgba(168, 85, 247, 0.65)');
  outer.addColorStop(0.76, 'rgba(88, 28, 135, 0.28)');
  outer.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // 螺旋星臂渦流線（多條對數螺線＋亮紫電藍光帶）
  ctx.save();
  ctx.translate(cx, cy);
  for (let arm = 0; arm < 10; arm++) {
    const baseA = (arm * Math.PI * 2) / 10;
    ctx.beginPath();
    for (let s = 0; s <= 90; s++) {
      const t = s / 90;
      const r = 46 + t * 204;
      const ang = baseA + t * 4.4;
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle =
      arm % 3 === 0
        ? 'rgba(232, 121, 249, 0.72)'
        : arm % 3 === 1
          ? 'rgba(96, 165, 250, 0.78)'
          : 'rgba(168, 85, 247, 0.55)';
    ctx.lineWidth = arm % 2 === 0 ? 11 : 6;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  // 沿螺線吸入的密集星光粒子流
  for (let i = 0; i < 420; i++) {
    const t = Math.pow(Math.random(), 0.75);
    const r = 48 + t * 198;
    const arm = i % 5;
    const ang = (arm * Math.PI * 2) / 5 + t * 4.4 + (Math.random() - 0.5) * 0.55;
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    const dotR = 0.8 + (1 - t) * 2.2;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(245, 208, 254, 0.95)' : i % 3 === 0 ? 'rgba(147, 197, 253, 0.9)' : 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, dotR, 0, Math.PI * 2);
    ctx.fill();
  }

  // 內圈電藍亮環（事件視界邊緣光子環）
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(125, 211, 252, 0.95)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // 中央純黑洞核心
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 56);
  core.addColorStop(0.0, 'rgba(0, 0, 0, 1)');
  core.addColorStop(0.76, 'rgba(2, 2, 10, 0.98)');
  core.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildJunkMesh(kind: JunkKind, color: number): THREE.Group {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3, emissive: color, emissiveIntensity: 0.22 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.4 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xc084fc, toneMapped: false });

  if (kind === 'car') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 2.5), mainMat);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 1.25), darkMat);
    cabin.position.set(0, 0.44, -0.1);
    g.add(body, cabin);
    for (const [wx, wz] of [[-0.72, 0.75], [0.72, 0.75], [-0.72, -0.75], [0.72, -0.75]] as const) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10), darkMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, -0.2, wz);
      g.add(w);
    }
  } else if (kind === 'pig') {
    const pink = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.62, emissive: 0x9d174d, emissiveIntensity: 0.25 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.48, 0.95), pink);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.42), pink);
    head.position.set(0, 0.08, 0.56);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.14), mainMat);
    snout.position.set(0, 0.02, 0.8);
    g.add(body, head, snout);
  } else if (kind === 'npc') {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.65 }));
    head.position.y = 0.42;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.28), mainMat);
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.2), darkMat);
    legL.position.set(-0.12, -0.45, 0);
    const legR = legL.clone();
    legR.position.x = 0.12;
    g.add(head, torso, legL, legR);
  } else if (kind === 'animal') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mainMat);
    body.scale.set(1, 0.8, 1.45);
    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 5), mainMat);
    earL.position.set(-0.16, 0.34, 0.32);
    const earR = earL.clone();
    earR.position.x = 0.16;
    g.add(body, earL, earR);
  } else if (kind === 'sofa') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.75), mainMat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.58, 0.2), mainMat);
    back.position.set(0, 0.42, -0.28);
    g.add(base, back);
  } else if (kind === 'ore') {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), darkMat);
    const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), glowMat);
    cry.position.set(0.2, 0.45, 0);
    g.add(rock, cry);
  } else if (kind === 'crate') {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), mainMat);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 1.0), darkMat);
    g.add(box, trim);
  } else {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.12, 8, 16), mainMat);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 8), glowMat);
    g.add(ring, bar);
  }
  return g;
}

export function makeVoidJunkyardView(state: VoidJunkyardState): VoidJunkyardView {
  const root = new THREE.Group();
  root.visible = false;

  // 深黑宇宙空間專用冷光照明（讓漂浮物品在純黑星空中清晰發亮）
  const amb = new THREE.AmbientLight(0xa5b4fc, 1.1);
  const dir = new THREE.DirectionalLight(0xc084fc, 1.8);
  dir.position.set(16, 24, 14);
  const rim = new THREE.DirectionalLight(0x38bdf8, 1.4);
  rim.position.set(-18, -14, -18);
  root.add(amb, dir, rim);

  // 純黑深空滿天繁星（藍、紫、白三色星塵，跟著玩家無縫無限延伸）
  const starCount = 1400;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  const palette = [new THREE.Color(0xffffff), new THREE.Color(0xc084fc), new THREE.Color(0x60a5fa), new THREE.Color(0xe879f9)];
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() * 2 - 1) * 72;
    starPos[i * 3 + 1] = (Math.random() * 2 - 1) * 58;
    starPos[i * 3 + 2] = (Math.random() * 2 - 1) * 72;
    const c = palette[i % palette.length]!;
    starCol[i * 3] = c.r;
    starCol[i * 3 + 1] = c.g;
    starCol[i * 3 + 2] = c.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({ size: 0.34, vertexColors: true, transparent: true, opacity: 0.92, toneMapped: false });
  const stars = new THREE.Points(starGeo, starMat);
  root.add(stars);

  // 圖 2 風格：藍紫螺旋星系黑洞蟲洞（三層立體旋渦面＋高速旋入星塵）
  const portalGroup = new THREE.Group();
  const wormholeTex = makeWormholeTexture();
  const vortexLayers: THREE.Mesh[] = [];
  const layerSpecs = [
    { scale: VOID_PORTAL_R * 4.4, z: 0, opacity: 0.95 },
    { scale: VOID_PORTAL_R * 3.1, z: -0.65, opacity: 0.78 },
    { scale: VOID_PORTAL_R * 2.1, z: -1.3, opacity: 0.92 },
  ];
  for (const sp of layerSpecs) {
    const mat = new THREE.MeshBasicMaterial({
      map: wormholeTex,
      transparent: true,
      opacity: sp.opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(sp.scale, sp.scale), mat);
    plane.position.z = sp.z;
    portalGroup.add(plane);
    vortexLayers.push(plane);
  }
  // 中央純黑洞核心球體（吸收光線）
  const blackCore = new THREE.Mesh(
    new THREE.SphereGeometry(VOID_PORTAL_R * 0.42, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000 })
  );
  portalGroup.add(blackCore);
  portalGroup.position.set(state.portal.x, state.portal.y, state.portal.z);
  root.add(portalGroup);

  // 漂浮垃圾物件表（非同步載入真實 GLB 模型：NPC、車子、海鷗飛鳥、OIIA 貓咪，替換進漂浮群組一起 360° 亂飄）
  const templates = new Map<string, { scene: THREE.Object3D; scale: number; center: THREE.Vector3 }>();
  const meshMap = new Map<number, { group: THREE.Group; kind: JunkKind; upgraded: boolean }>();

  const applyTemplate = (entry: { group: THREE.Group; kind: JunkKind; upgraded: boolean }, id: number) => {
    const npcKeys = ['npc-0', 'npc-1', 'npc-2', 'npc-3', 'npc-4', 'npc-5'];
    const carKeys = ['car-0', 'car-1', 'car-2', 'car-3'];
    const birdKeys = ['bird-0', 'bird-1'];
    const catKeys = ['cat-0', 'cat-1'];
    const key =
      entry.kind === 'npc'
        ? npcKeys[id % npcKeys.length]!
        : entry.kind === 'car'
          ? carKeys[id % carKeys.length]!
          : entry.kind === 'bird'
            ? birdKeys[id % birdKeys.length]!
            : entry.kind === 'cat' || entry.kind === 'animal'
              ? catKeys[id % catKeys.length]!
              : entry.kind;
    const tpl = templates.get(key);
    if (!tpl) return;
    while (entry.group.children.length) entry.group.remove(entry.group.children[0]!);
    const inst = cloneSkeleton(tpl.scene);
    inst.scale.setScalar(tpl.scale);
    inst.position.copy(tpl.center).multiplyScalar(-tpl.scale);
    entry.group.add(inst);
    entry.upgraded = true;
  };

  const base = import.meta.env.BASE_URL;
  const loader = new GLTFLoader();
  const glbJobs: Array<[string, string, number]> = [
    ['npc-0', avatarModelUrl('male-a'), 1.28],
    ['npc-1', avatarModelUrl('female-a'), 1.28],
    ['npc-2', avatarModelUrl('male-b'), 1.28],
    ['npc-3', avatarModelUrl('female-b'), 1.28],
    ['npc-4', avatarModelUrl('male-c'), 1.28],
    ['npc-5', avatarModelUrl('female-c'), 1.28],
    ['car-0', `${base}models/poly-pizza/city-car.glb`, 2.65],
    ['car-1', `${base}models/poly-pizza/ambulance.glb`, 2.95],
    ['car-2', `${base}models/poly-pizza/city-bus.glb`, 3.6],
    ['car-3', `${base}models/car-kit/garbage-truck.glb`, 3.15],
    ['bird-0', `${base}models/wildlife/seagull-flying.glb`, 1.35],
    ['bird-1', `${base}models/wildlife/crow-flying.glb`, 1.25],
    ['cat-0', `${base}models/home/oiia-cat.glb`, 1.2],
    ['cat-1', `${base}models/home/cat.glb`, 1.15],
  ];
  for (const [key, url, targetSize] of glbJobs) {
    void loader.loadAsync(url).then((gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const sz = box.getSize(new THREE.Vector3());
      const maxDim = Math.max(sz.x, sz.y, sz.z, 1e-4);
      const scale = targetSize / maxDim;
      const center = box.getCenter(new THREE.Vector3());
      templates.set(key, { scene: gltf.scene, scale, center });
      for (const [id, entry] of meshMap) {
        if (!entry.upgraded) applyTemplate(entry, id);
      }
    }).catch(() => {});
  }

  const syncMeshes = (items: FloatingJunk[]) => {
    const alive = new Set<number>();
    for (const it of items) {
      alive.add(it.id);
      let entry = meshMap.get(it.id);
      if (!entry) {
        const g = buildJunkMesh(it.kind, it.color);
        g.scale.setScalar(it.scale);
        root.add(g);
        entry = { group: g, kind: it.kind, upgraded: false };
        applyTemplate(entry, it.id);
        meshMap.set(it.id, entry);
      }
      entry.group.position.set(it.x, it.y, it.z);
      entry.group.rotation.set(it.rx, it.ry, it.rz);
    }
    for (const [id, entry] of meshMap) {
      if (!alive.has(id)) {
        entry.group.removeFromParent();
        meshMap.delete(id);
      }
    }
  };
  syncMeshes(state.items);

  return {
    root,
    update(cur: VoidJunkyardState, _dt: number) {
      root.visible = cur.active;
      if (!cur.active) return;
      stars.position.set(cur.player.x, cur.player.y, cur.player.z);
      portalGroup.position.set(cur.portal.x, cur.portal.y, cur.portal.z);
      // 蟲洞永遠正面朝向玩家，並高速旋轉三層星系螺旋臂
      portalGroup.lookAt(cur.player.x, cur.player.y, cur.player.z);
      vortexLayers[0]!.rotation.z = -cur.clock * 1.15;
      vortexLayers[1]!.rotation.z = -cur.clock * 1.85 + 1.1;
      vortexLayers[2]!.rotation.z = -cur.clock * 2.6 + 2.3;
      const pulse = 1 + Math.sin(cur.clock * 3.2) * 0.06;
      blackCore.scale.setScalar(pulse);
      syncMeshes(cur.items);
    },
    dispose() {
      root.removeFromParent();
      wormholeTex.dispose();
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) {
          const obj = o as THREE.Mesh;
          obj.geometry.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((x) => x.dispose());
          else m.dispose();
        }
      });
      meshMap.clear();
    },
  };
}
