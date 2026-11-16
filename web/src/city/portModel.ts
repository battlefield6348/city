// 軍港與軍艦的樣子（S140）：全部用現成模型（使用者原則：城市不要自己拼幾何）——
// 圍籬與大門 Kenney Nature Kit（`fence_simpleHigh`、`fence_gate`，貼圖內嵌）、哨塔 Kenney Pirate Kit（`tower-base` 上疊 `tower-watch`）、
// 貨櫃與散貨、舷梯的斜板 Kenney Watercraft Kit（`cargo-*`、`ramp`），都是 CC0；軍艦 Poly Pizza「low poly battleship」（CC-BY 3.0，作者見 poly-pizza/License.txt）。
// 探照燈的光束是特效（半透明錐、疊加混色），不是設施。模型整頁只載一次，每座軍港 clone 幾何、建自己的材質（dropSuburbs 的 dropModel 一起釋放）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { markScenery } from './pixel/scenerySprites';
import { CONTAINER, GANG_W, portGround, SHIP, TOWER_BASE_H, TOWER_SCALE, type CargoKind, type Port } from './port';

interface Part {
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null;
  color: THREE.Color;
}
type PortModel = 'fence' | 'gate' | 'towerBase' | 'tower' | 'ramp' | 'ship' | CargoKind;
const BASE = import.meta.env.BASE_URL;
const FILES: Record<PortModel, string> = {
  fence: 'nature-kit/fence_simpleHigh.glb',
  gate: 'nature-kit/fence_gate.glb',
  towerBase: 'pirate-kit/tower-base.glb',
  tower: 'pirate-kit/tower-watch.glb',
  ramp: 'watercraft-kit/ramp.glb',
  'container-a': 'watercraft-kit/cargo-container-a.glb',
  'container-b': 'watercraft-kit/cargo-container-b.glb',
  'container-c': 'watercraft-kit/cargo-container-c.glb',
  'pile-a': 'watercraft-kit/cargo-pile-a.glb',
  'pile-b': 'watercraft-kit/cargo-pile-b.glb',
  ship: `poly-pizza/${SHIP.file}`
};
const FENCE_SCALE = 1.6; // 圍籬一片原本 1.04 長、0.35 高 → 約 1.7 長、0.55 高（約 2 公尺）
const CARGO_SCALE = CONTAINER.l / 2.76; // 貨櫃原本 2.76 長
const RAMP = { w: 2.73, l: 2.81, top: 1.137 }; // 斜板原本的寬、長、高的那端多高
// 圍籬是軍港的：木頭色換成灰綠（同基地的橄欖色系）
const FENCE_TINT: Record<string, string> = { wood: '#7c826f', woodDark: '#5b6152' };

let kit: Promise<Record<PortModel, Part[]> | null> | null = null;
function loadKit() {
  kit ??= (async () => {
    const loader = new GLTFLoader();
    const out = {} as Record<PortModel, Part[]>;
    await Promise.all(
      (Object.entries(FILES) as [PortModel, string][]).map(async ([name, file]) => {
        const gltf = await loader.loadAsync(`${BASE}models/${file}`);
        gltf.scene.updateMatrixWorld(true);
        const parts: Part[] = [];
        gltf.scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          const mat = o.material as THREE.MeshStandardMaterial;
          const tint = name === 'fence' || name === 'gate' ? FENCE_TINT[mat.name] : undefined;
          parts.push({ geo: o.geometry.clone().applyMatrix4(o.matrixWorld), map: mat.map, color: tint ? new THREE.Color(tint) : mat.color.clone() });
          o.geometry.dispose();
        });
        // 軍艦 80 塊照顏色合併成幾塊（每格少七十幾次繪製）
        out[name] = name === 'ship' ? mergeByColor(parts) : parts;
      })
    );
    return out;
  })().catch(() => null);
  return kit;
}

function mergeByColor(parts: Part[]): Part[] {
  const groups = new Map<string, Part[]>();
  for (const p of parts) {
    const key = p.color.getHexString();
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  return [...groups.values()].map((ps) => {
    const geos = ps.map((p) => {
      const g = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
      if (!g.getAttribute('normal')) g.computeVertexNormals();
      return g;
    });
    return { geo: mergeGeometries(geos)!, map: null, color: ps[0]!.color };
  });
}

const material = (p: Part) => new THREE.MeshLambertMaterial({ map: p.map, color: p.color });

/** 同一種模型擺很多個：每塊一組 InstancedMesh（幾何先套 fix 轉正對齊）。 */
function instanced(g: THREE.Group, parts: Part[], fix: THREE.Matrix4, mats: THREE.Matrix4[], shadow = true) {
  if (!mats.length) return;
  for (const p of parts) {
    const m = new THREE.InstancedMesh(p.geo.clone().applyMatrix4(fix), material(p), mats.length);
    mats.forEach((x, i) => m.setMatrixAt(i, x));
    m.computeBoundingSphere();
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(markScenery(m, 'port'));
  }
}

const bboxOf = (parts: Part[]) => {
  const b = new THREE.Box3();
  for (const p of parts) {
    p.geo.computeBoundingBox();
    b.union(p.geo.boundingBox!);
  }
  return b;
};
const compose = (x: number, y: number, z: number, e: THREE.Euler, sx: number, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(sx, sy, sz));

export interface PortView {
  update(t: number, alert?: boolean): void;
}

// 探照燈光束的貼圖：沿長邊從燈那頭亮到遠處淡掉（整頁共用一張）
let beamTex: THREE.Texture | null = null;
function beamTexture() {
  if (beamTex || typeof document === 'undefined') return beamTex;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,1)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 4, 64);
  beamTex = new THREE.CanvasTexture(c);
  return beamTex;
}

const BEAM_LEN = 11;
const BEAM_R = 1.5; // 光束末端半徑
const BEAM_DIP = 0.2; // 往下壓多少（弧度）：照到十公尺外的地面與水面
const BEAM_SWEEP = 0.7; // 左右掃多大（弧度）
const BEAM_OPACITY = 0.32;

/**
 * 畫軍港：圍籬（照沙灘坡一片一片擺）、大門兩扇打開的門、四座哨塔、貨櫃場、舷梯、軍艦（模型非同步載入，好了才放），
 * 與四盞探照燈（光束建立時就放；`lit` 把夜色更新登記進場景的 `nightFx`：天黑才亮、白天不畫）。回傳 `update(秒)` 讓光束來回掃。
 */
export function drawPort(g: THREE.Group, port: Port, lit: (apply: (night: number) => void) => void, onReady: () => void): PortView {
  // 探照燈
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff3c8', map: beamTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const beamGeo = new THREE.ConeGeometry(BEAM_R, BEAM_LEN, 20, 1, true).translate(0, -BEAM_LEN / 2, 0).rotateX(-Math.PI / 2); // 尖端在原點、往 +z 張開
  const lamps = port.lights.map((l, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(l.x, l.y, l.z);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.userData.portLight = true;
    beam.rotation.x = BEAM_DIP;
    pivot.add(beam);
    g.add(markScenery(pivot, 'port'));
    return { pivot, aim: l.aim, phase: i * 1.7 };
  });
  let nightOn = 0;
  lit((n) => {
    const on = Math.min(1, Math.max(0, (n - 0.3) / 0.4)); // 同場景的 lampOn
    nightOn = on;
    beamMat.opacity = BEAM_OPACITY * on;
    for (const l of lamps) l.pivot.visible = on > 0.01;
  });

  void loadKit().then((k) => {
    if (!k || !g.parent) return; // 載完前郊區已經重建（舊群組已經釋放）
    drawModels(g, port, k);
    onReady();
  });

  return {
    update(t: number, alert = false) {
      beamMat.color.set(alert ? '#ff2638' : '#fff3c8');
      beamMat.opacity = BEAM_OPACITY * (alert ? 1 : nightOn);
      for (const l of lamps) l.pivot.visible = alert || nightOn > 0.01;
      for (const l of lamps) l.pivot.rotation.y = l.aim + Math.sin(t * 0.35 + l.phase) * BEAM_SWEEP;
    }
  };
}

function drawModels(g: THREE.Group, port: Port, k: Record<PortModel, Part[]>) {
  const Y = (p: { x: number; z: number }) => portGround(port, p);
  // 圍籬：模型沿 x、偏在格子一邊，先移到中心；每段照長度平均分幾片、稍微拉長接起來
  const fb = bboxOf(k.fence);
  const fenceFix = new THREE.Matrix4().makeTranslation(-(fb.min.x + fb.max.x) / 2, -fb.min.y, -(fb.min.z + fb.max.z) / 2);
  const fenceLen = (fb.max.x - fb.min.x) * FENCE_SCALE;
  const fences: THREE.Matrix4[] = [];
  for (const { a, b } of port.fenceLines) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.round(len / fenceLen));
    const ry = Math.atan2(-(b.z - a.z), b.x - a.x); // 模型 +x 沿這段
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const p = { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
      fences.push(compose(p.x, Y(p), p.z, new THREE.Euler(0, ry, 0), (len / n / fenceLen) * FENCE_SCALE, FENCE_SCALE, FENCE_SCALE));
    }
  }
  instanced(g, k.fence, fenceFix, fences);

  // 大門：開口兩邊各一扇門（fence_gate），往軍港裡面打開（門軸在開口邊上）
  const gate = port.gate; // 跟基地合併（S146）時沒有軍港自己的大門
  if (gate) {
  const gb = bboxOf(k.gate);
  const gateFix = new THREE.Matrix4().makeTranslation(-gb.min.x, -gb.min.y, -(gb.min.z + gb.max.z) / 2);
  const leaf = gate.w / 2;
  const gs = leaf / (gb.max.x - gb.min.x);
  const into = port.sea.toBase;
  const inward = { x: port.sea.lat.x * into, z: port.sea.lat.z * into };
  const leafRy = Math.atan2(-inward.z, inward.x);
  const leaves = [-1, 1].map((k2) => {
    const p = { x: gate.at.x + gate.along.x * k2 * leaf, z: gate.at.z + gate.along.z * k2 * leaf };
    return compose(p.x, Y(p), p.z, new THREE.Euler(0, leafRy, 0), gs, FENCE_SCALE, gs);
  });
  instanced(g, k.gate, gateFix, leaves);
  }

  // 哨塔：塔座（tower-base）上面疊瞭望台（tower-watch）
  for (const [part, lift] of [['towerBase', 0], ['tower', TOWER_BASE_H * TOWER_SCALE]] as const) {
    const tb = bboxOf(k[part]);
    const fix = new THREE.Matrix4().makeTranslation(-(tb.min.x + tb.max.x) / 2, -tb.min.y, -(tb.min.z + tb.max.z) / 2);
    instanced(g, k[part], fix, port.towers.map((t) => compose(t.x, Y(t) + lift, t.z, new THREE.Euler(0, t.heading, 0), TOWER_SCALE)));
  }

  // 貨櫃、散貨：長邊（模型 z）沿岸，順著沙灘坡往海那邊斜（繞長邊轉）
  const out = port.sea.beach.out;
  for (const kind of ['container-a', 'container-b', 'container-c', 'pile-a', 'pile-b'] as const) {
    const cb = bboxOf(k[kind]);
    const fix = new THREE.Matrix4().makeTranslation(-(cb.min.x + cb.max.x) / 2, -cb.min.y, -(cb.min.z + cb.max.z) / 2);
    const mats = port.cargo
      .filter((c) => c.kind === kind)
      .map((c) => {
        const seaward = Math.cos(c.heading) * out.x - Math.sin(c.heading) * out.z; // 模型 +x 朝海是正
        return compose(c.x, c.y, c.z, new THREE.Euler(0, c.heading, -Math.sign(seaward) * c.pitch, 'XYZ'), CARGO_SCALE);
      });
    instanced(g, k[kind], fix, mats);
  }

  // 舷梯：Watercraft Kit 的 ramp 是一塊往 +z 升高的斜板（一端貼地、一端高 1.14），拉長成岸上到船舷那段、高度照舷梯兩端
  const gw = port.gangway;
  const rb = bboxOf(k.ramp);
  const rampFix = new THREE.Matrix4().makeTranslation(-(rb.min.x + rb.max.x) / 2, -rb.min.y, -rb.min.z);
  const rise = Math.max(0.05, port.ship.deckY - gw.y0);
  const ramp = compose(gw.root.x, gw.y0 - 0.03, gw.root.z, new THREE.Euler(0, Math.atan2(gw.dir.x, gw.dir.z), 0), GANG_W / RAMP.w, rise / RAMP.top, gw.hull / RAMP.l);
  instanced(g, k.ramp, rampFix, [ramp]);

  // 軍艦：模型原始座標照 Ship 擺（原點、朝向、縮放），照顏色合併過的幾塊
  const s = port.ship;
  const ship = new THREE.Group();
  ship.position.set(s.x, s.y, s.z);
  ship.rotation.y = s.heading;
  ship.scale.setScalar(s.scale);
  for (const p of k.ship) {
    const m = new THREE.Mesh(p.geo.clone(), material(p));
    m.castShadow = true;
    m.receiveShadow = true;
    ship.add(m);
  }
  g.add(markScenery(ship, 'port'));
}
