import * as THREE from 'three';
import { gltfLoader } from './gltfLoader';
import { HOME_DECK_Y } from './costco';
import { PIG_MUD, PIG_MUD_R, PIG_REEL, PIG_SPRAYER } from './homePig';

/**
 * S202 後院幫 Zark 洗澡的畫面（住家本地座標，掛在住家 root 底下）：
 * - 泥巴池：泳池西邊那條平台上的木框池，池裡不規則的深褐泥巴（canvas 畫的，深淺斑塊）；住家四周沒有草地
 * - 噴壺：Poly Pizza「噴霧器」（milanesa0639，CC-BY 3.0）立在泥巴池旁，拿起來時藏起來、`held` 是拿在手上那一份
 * - 水管捲盤：Poly Pizza「Reel W/ Hose」（J-Toastie，CC-BY 3.0）靠在平台南緣當擺設
 * - 噴出去的水絲／肥皂泡：`spray(from, to, kind, now)` 每格給起點終點，kind null 收起來
 */
export interface PigWashView {
  root: THREE.Group;
  held: THREE.Group;
  setHeld: (held: boolean) => void;
  spray: (from: THREE.Vector3 | null, to: THREE.Vector3 | null, kind: 'water' | 'soap' | null, now: number) => void;
  dispose: () => void;
}

const SPRAYER_H = 0.17; // 噴壺多高（約 64 公分）
const REEL_H = 0.15;
const STREAKS = 40;

function fit(model: THREE.Object3D, height: number) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const k = height / Math.max(size.y, 0.0001);
  model.scale.multiplyScalar(k);
  const c = box.getCenter(new THREE.Vector3());
  model.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  const g = new THREE.Group();
  g.add(model);
  return g;
}

function mudTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  // 不規則的泥巴輪廓：繞一圈半徑忽大忽小，裡面深淺斑塊
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const r = 50 + Math.sin(a * 3) * 7 + Math.sin(a * 7 + 1) * 4;
    g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = '#5a3d22';
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 26; i++) {
    const x = 20 + ((i * 37) % 88);
    const y = 20 + ((i * 53) % 88);
    g.fillStyle = i % 3 === 0 ? 'rgba(40,26,14,0.7)' : 'rgba(120,86,52,0.45)';
    g.beginPath();
    g.ellipse(x, y, 6 + (i % 5) * 3, 4 + (i % 4) * 2, i, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  return new THREE.CanvasTexture(c);
}

export function makePigWashView(): PigWashView {
  const root = new THREE.Group();
  const held = new THREE.Group();
  held.visible = false;
  const disposables: { dispose: () => void }[] = [];

  // 泥巴池：嵌在泳池西邊那條平台上的方形木框池（住家四周沒有草地），池裡一片不規則的深褐泥巴
  const mudMap = mudTexture();
  const mudMat = new THREE.MeshLambertMaterial({ map: mudMap, transparent: true, depthWrite: false });
  const mud = new THREE.Mesh(new THREE.PlaneGeometry(PIG_MUD_R * 2.1, PIG_MUD_R * 2.1), mudMat);
  mud.rotation.x = -Math.PI / 2;
  mud.position.set(PIG_MUD.x, HOME_DECK_Y + 0.008, PIG_MUD.z);
  mud.receiveShadow = true;
  root.add(mud);
  const rimMat = new THREE.MeshLambertMaterial({ color: '#6b4a2e' });
  const rim = PIG_MUD_R * 1.12;
  for (const [w, d, x, z] of [[rim * 2 + 0.04, 0.04, 0, -rim], [rim * 2 + 0.04, 0.04, 0, rim], [0.04, rim * 2, -rim, 0], [0.04, rim * 2, rim, 0]] as const) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), rimMat);
    plank.position.set(PIG_MUD.x + x, HOME_DECK_Y + 0.015, PIG_MUD.z + z);
    plank.castShadow = true;
    root.add(plank);
    disposables.push(plank.geometry);
  }
  disposables.push(mudMap, mudMat, mud.geometry, rimMat);

  // 噴壺與水管捲盤（非同步載入；載不到就只是沒有擺設，洗澡照樣能玩）
  const stand = new THREE.Group();
  stand.position.set(PIG_SPRAYER.x, HOME_DECK_Y, PIG_SPRAYER.z);
  root.add(stand);
  if (typeof window !== 'undefined') {
    const loader = gltfLoader();
    void loader
      .loadAsync(`${import.meta.env.BASE_URL}models/poly-pizza/sprayer.glb`)
      .then((gltf) => {
        stand.add(fit(gltf.scene, SPRAYER_H));
        const hand = fit(gltf.scene.clone(true), SPRAYER_H * 0.8);
        held.add(hand);
      })
      .catch(() => {});
    void loader
      .loadAsync(`${import.meta.env.BASE_URL}models/poly-pizza/hose-reel.glb`)
      .then((gltf) => {
        const reel = fit(gltf.scene, REEL_H);
        reel.position.set(PIG_REEL.x, HOME_DECK_Y, PIG_REEL.z);
        reel.rotation.y = Math.PI / 2;
        root.add(reel);
      })
      .catch(() => {});
  }

  // 噴出去的東西：水絲（疊加淡藍細線）與肥皂泡（白色點）；在世界座標畫，放在 held 同一層（scene）
  const streakGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(STREAKS * 6), 3));
  const water = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: '#d4f1fb', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  const foamGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(STREAKS * 3), 3));
  const foam = new THREE.Points(foamGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.02, transparent: true, opacity: 0.9, depthWrite: false }));
  for (const o of [water, foam]) {
    o.frustumCulled = false;
    o.visible = false;
  }
  const streams = new THREE.Group();
  streams.add(water, foam);
  disposables.push(streakGeo, water.material, foamGeo, foam.material);

  const tmp = new THREE.Vector3();
  const spray = (from: THREE.Vector3 | null, to: THREE.Vector3 | null, kind: 'water' | 'soap' | null, now: number) => {
    water.visible = kind === 'water' && !!from && !!to;
    foam.visible = kind === 'soap' && !!from && !!to;
    if (!from || !to || !kind) return;
    if (!streams.parent && held.parent) held.parent.add(streams);
    const dir = tmp.subVectors(to, from);
    const len = dir.length();
    if (kind === 'water') {
      const p = streakGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < STREAKS; i++) {
        const k = (now * 2.4 + i * 0.173) % 1;
        const spread = 0.004 + k * 0.03;
        const a = i * 2.39;
        const x = from.x + dir.x * k + Math.cos(a) * spread;
        const y = from.y + dir.y * k + Math.sin(a) * spread - k * k * 0.03; // 越遠越往下垂一點
        const z = from.z + dir.z * k + Math.sin(a * 1.3) * spread;
        p.setXYZ(i * 2, x, y, z);
        const k2 = Math.min(1, k + 0.05 / Math.max(len, 0.05));
        p.setXYZ(i * 2 + 1, from.x + dir.x * k2 + Math.cos(a) * spread, from.y + dir.y * k2 + Math.sin(a) * spread - k2 * k2 * 0.03, from.z + dir.z * k2 + Math.sin(a * 1.3) * spread);
      }
      p.needsUpdate = true;
    } else {
      const p = foamGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < STREAKS; i++) {
        const k = (now * 1.3 + i * 0.137) % 1;
        const spread = 0.01 + k * 0.05;
        const a = i * 2.39;
        p.setXYZ(i, from.x + dir.x * k + Math.cos(a) * spread, from.y + dir.y * k + Math.sin(a) * spread, from.z + dir.z * k + Math.sin(a * 1.7) * spread);
      }
      p.needsUpdate = true;
    }
  };

  return {
    root,
    held,
    setHeld(on: boolean) {
      held.visible = on;
      stand.visible = !on;
      if (!on) spray(null, null, null, 0);
    },
    spray,
    dispose() {
      streams.removeFromParent();
      held.removeFromParent();
      for (const d of disposables) d.dispose();
    },
  };
}
