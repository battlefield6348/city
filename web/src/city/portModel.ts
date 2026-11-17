// 軍港與軍艦的樣子（S140）：全部用現成模型（使用者原則：城市不要自己拼幾何）——
// 圍籬與大門 Kenney Nature Kit（`fence_simpleHigh`、`fence_gate`，貼圖內嵌）、哨塔 Kenney Pirate Kit（`tower-base` 上疊 `tower-watch`）、
// 貨櫃與散貨、舷梯的斜板 Kenney Watercraft Kit（`cargo-*`、`ramp`），都是 CC0；軍艦 Poly Pizza「low poly battleship」（CC-BY 3.0，作者見 poly-pizza/License.txt）。
// 探照燈的光束是特效（半透明錐、疊加混色），不是設施。模型整頁只載一次，每座軍港 clone 幾何、建自己的材質（dropSuburbs 的 dropModel 一起釋放）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { markScenery } from './pixel/scenerySprites';
import { CONTAINER, CRANE, GANG_W, HQ, portGround, SHIP, SHIP_AA, SHIP_TURRET, TOWER_BASE_H, TOWER_SCALE, WAREHOUSE, WATER_Y, type CargoKind, type Port } from './port';

interface Part {
  geo: THREE.BufferGeometry;
  map: THREE.Texture | null;
  color: THREE.Color;
}
type PortModel = 'fence' | 'gate' | 'towerBase' | 'tower' | 'ramp' | 'ship' | 'warehouse' | 'hq' | 'lamp' | CargoKind;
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
  ship: `poly-pizza/${SHIP.file}`,
  // S146 碼頭美化：倉庫、海軍司令部 Kenney City Kit Industrial（CC0）；碼頭路燈同城裡的 City Kit Roads
  warehouse: 'city-kit-industrial/building-s.glb',
  hq: 'city-kit-industrial/building-a.glb',
  lamp: 'city-kit-roads/light-curved.glb'
};
const FENCE_SCALE = 1.6; // 圍籬一片原本 1.04 長、0.35 高 → 約 1.7 長、0.55 高（約 2 公尺）
const CARGO_SCALE = CONTAINER.l / 2.76; // 貨櫃原本 2.76 長
const RAMP = { w: 2.73, l: 2.81, top: 1.137 }; // 斜板原本的寬、長、高的那端多高
// 圍籬是軍港的：木頭色換成灰綠（同基地的橄欖色系）
const FENCE_TINT: Record<string, string> = { wood: '#7c826f', woodDark: '#5b6152' };

let kit: Promise<Record<PortModel, Part[]> | null> | null = null;
const aaParts = new Map<string, Part[]>(); // 防空砲那幾塊（照節點名稱；砲管、砲口一個節點有兩塊），drawModels 組成會轉的砲座
const AA_NAMES = new Set<string>([...SHIP_AA.left.flatMap((m) => [m.house, m.barrel, m.tip]), ...SHIP_AA.right, ...SHIP_AA.drop]);
function loadKit() {
  kit ??= (async () => {
    const loader = new GLTFLoader();
    const out = {} as Record<PortModel, Part[]>;
    await Promise.all(
      (Object.entries(FILES) as [PortModel, string][]).map(async ([name, file]) => {
        const gltf = await loader.loadAsync(`${BASE}models/${file}`);
        gltf.scene.updateMatrixWorld(true);
        const parts: Part[] = [];
        const turret = new Set<string>([...SHIP_TURRET.house, ...SHIP_TURRET.barrels]); // 後主砲塔由艦砲（seaCombat.ts）自己畫、會轉
        gltf.scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return;
          if (name === 'ship' && turret.has(o.name)) return;
          const mat = o.material as THREE.MeshStandardMaterial;
          // 一個節點只有一塊時網格就叫節點名稱；有好幾塊時網格掛在叫節點名稱的群組底下
          const aaName = name === 'ship' ? [o.name, o.parent?.name ?? ''].find((n) => AA_NAMES.has(n)) : undefined;
          if (aaName) {
            if (!(SHIP_AA.drop as readonly string[]).includes(aaName)) aaParts.set(aaName, [...(aaParts.get(aaName) ?? []), { geo: o.geometry.clone().applyMatrix4(o.matrixWorld), map: mat.map, color: mat.color.clone() }]);
            o.geometry.dispose();
            return;
          }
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
function instanced(g: THREE.Group, parts: Part[], fix: THREE.Matrix4, mats: THREE.Matrix4[], shadow = true, mark = true) {
  if (!mats.length) return;
  for (const p of parts) {
    const m = new THREE.InstancedMesh(p.geo.clone().applyMatrix4(fix), material(p), mats.length);
    mats.forEach((x, i) => m.setMatrixAt(i, x));
    m.computeBoundingSphere();
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(mark ? markScenery(m, 'port') : m); // 標 'port' 的在 2D 換成像素圖；S146 碼頭設施沒有像素圖，不標、2D 照 3D 畫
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

/** 一門防空砲（模型座標、掛在軍艦群組底下）：`mount` 繞 y 轉（0 是模型原本的方向 `rest`）、`pitch` 繞 x 抬（負的往上）、砲口在 pitch 的 (0, 0, len)。 */
export interface AaMount {
  mount: THREE.Group;
  pitch: THREE.Group;
  rest: number; // 模型原本砲管朝哪（模型座標的方位角，atan2(x, z)）
  len: number; // 砲管根部到砲口
  side: -1 | 1; // 左舷 −1、右舷 1（模型 x 的正負）
}

export interface PortView {
  update(t: number, alert?: boolean): void;
  ship: THREE.Object3D | null; // 軍艦（S147 會開：場景每格照 port.ship 擺；模型載好前 null）
  aa: AaMount[]; // 舷側防空砲（模型載好前空的）
  gangway: THREE.Object3D[]; // 舷梯（只在停靠時顯示）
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
  const lampHead = new THREE.MeshBasicMaterial({ color: '#cfd3c8' }); // 碼頭路燈的燈頭：白天灰、夜裡亮黃（S146）
  const dayHead = new THREE.Color('#cfd3c8');
  const nightHead = new THREE.Color('#ffe9a8');
  if (port.quay) drawQuay(g, port, lampHead);
  lit((n) => {
    const on = Math.min(1, Math.max(0, (n - 0.3) / 0.4)); // 同場景的 lampOn
    nightOn = on;
    lampHead.color.copy(dayHead).lerp(nightHead, on);
    beamMat.opacity = BEAM_OPACITY * on;
    for (const l of lamps) l.pivot.visible = on > 0.01;
  });

  const view: PortView = {
    ship: null,
    gangway: [],
    aa: [],
    update(t: number, alert = false) {
      beamMat.color.set(alert ? '#ff2638' : '#fff3c8');
      beamMat.opacity = BEAM_OPACITY * (alert ? 1 : nightOn);
      for (const l of lamps) l.pivot.visible = alert || nightOn > 0.01;
      for (const l of lamps) l.pivot.rotation.y = l.aim + Math.sin(t * 0.35 + l.phase) * BEAM_SWEEP;
    }
  };
  void loadKit().then((k) => {
    if (!k || !g.parent) return; // 載完前郊區已經重建（舊群組已經釋放）
    Object.assign(view, drawModels(g, port, k));
    onReady();
  });
  return view;
}

/**
 * 防空砲（2026-11-17）：砲座繞自己的中心轉（mount）、砲管照模型原本的方向擺好再繞根部抬（holder → pitch），
 * 右舷第 i 門的砲管、砲口是左舷第 i 門鏡射（模型右舷少三根砲管），鏡射的幾何正反面顛倒，材質雙面。
 */
function makeAaMounts(): AaMount[] {
  const out: AaMount[] = [];
  const box = (geos: THREE.BufferGeometry[]) => {
    const b = new THREE.Box3();
    for (const g of geos) { g.computeBoundingBox(); b.union(g.boundingBox!); }
    return b;
  };
  const mesh = (geo: THREE.BufferGeometry, p: Part, side: THREE.Side = THREE.FrontSide) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: p.map, color: p.color, side }));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };
  const mirror = new THREE.Matrix4().makeScale(-1, 1, 1);
  SHIP_AA.left.forEach((names, i) => {
    for (const side of [-1, 1] as const) {
      const house = aaParts.get(side < 0 ? names.house : SHIP_AA.right[i]!);
      const barrel = aaParts.get(names.barrel);
      const tip = aaParts.get(names.tip);
      if (!house || !barrel || !tip) continue;
      const hGeos = house.map((p) => p.geo.clone());
      const bGeos = barrel.map((p) => p.geo.clone());
      const tGeos = tip.map((p) => p.geo.clone());
      if (side > 0) for (const g of [...bGeos, ...tGeos]) g.applyMatrix4(mirror);
      const hb = box(hGeos);
      const hc = hb.getCenter(new THREE.Vector3());
      const tc = box(tGeos).getCenter(new THREE.Vector3());
      const dir = new THREE.Vector3(tc.x - hc.x, 0, tc.z - hc.z).normalize();
      const rest = Math.atan2(dir.x, dir.z);
      // 砲管沿 dir 的範圍：最近那頭是根部、砲口照砲口那塊
      let near = Infinity;
      for (const g of bGeos) {
        const pos = g.getAttribute('position');
        for (let k = 0; k < pos.count; k++) near = Math.min(near, (pos.getX(k) - hc.x) * dir.x + (pos.getZ(k) - hc.z) * dir.z);
      }
      const far = (tc.x - hc.x) * dir.x + (tc.z - hc.z) * dir.z;
      const by = box(bGeos).getCenter(new THREE.Vector3()).y;
      const pivot = new THREE.Vector3(hc.x, hb.min.y, hc.z);
      const root = new THREE.Vector3(hc.x + dir.x * near, by, hc.z + dir.z * near);
      const mount = new THREE.Group();
      mount.position.copy(pivot);
      hGeos.forEach((g, k) => mount.add(mesh(g.translate(-pivot.x, -pivot.y, -pivot.z), house[k]!)));
      const holder = new THREE.Group();
      holder.position.copy(root).sub(pivot);
      holder.rotation.y = rest;
      mount.add(holder);
      const pitch = new THREE.Group();
      holder.add(pitch);
      const toLocal = new THREE.Matrix4().makeRotationY(-rest).multiply(new THREE.Matrix4().makeTranslation(-root.x, -root.y, -root.z));
      const s2 = side > 0 ? THREE.DoubleSide : THREE.FrontSide;
      bGeos.forEach((g, k) => pitch.add(mesh(g.applyMatrix4(toLocal), barrel[k]!, s2)));
      tGeos.forEach((g, k) => pitch.add(mesh(g.applyMatrix4(toLocal), tip[k]!, s2)));
      out.push({ mount, pitch, rest, len: far - near, side });
    }
  });
  return out;
}

function drawModels(g: THREE.Group, port: Port, k: Record<PortModel, Part[]>): Pick<PortView, 'ship' | 'gangway' | 'aa'> {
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

  // 舷梯：Watercraft Kit 的 ramp 是一塊往 +z 升高的斜板（一端貼地、一端高 1.14），拉長成岸上到船舷那段、高度照舷梯兩端；
  // 碼頭（S146）比甲板高：斜板反過來從船舷那頭往碼頭升上去
  const gw = port.gangway;
  const rb = bboxOf(k.ramp);
  const rampFix = new THREE.Matrix4().makeTranslation(-(rb.min.x + rb.max.x) / 2, -rb.min.y, -rb.min.z);
  const up = port.ship.deckY >= gw.y0;
  const lowY = up ? gw.y0 : port.ship.deckY;
  const rise = Math.max(0.05, Math.abs(port.ship.deckY - gw.y0));
  const start = up ? gw.root : { x: gw.root.x + gw.dir.x * gw.hull, z: gw.root.z + gw.dir.z * gw.hull };
  const ry = Math.atan2(up ? gw.dir.x : -gw.dir.x, up ? gw.dir.z : -gw.dir.z);
  const before = g.children.length;
  instanced(g, k.ramp, rampFix, [compose(start.x, lowY - 0.03, start.z, new THREE.Euler(0, ry, 0), GANG_W / RAMP.w, rise / RAMP.top, gw.hull / RAMP.l)]);
  const gangway = g.children.slice(before);

  // 倉庫、海軍司令部（S146）：Kenney 模型長邊（x）沿岸、正面（+z）朝海，縮到 WAREHOUSE／HQ 的長
  for (const [kind, size] of [['warehouse', WAREHOUSE], ['hq', HQ]] as const) {
    const bb = bboxOf(k[kind]);
    const fix = new THREE.Matrix4().makeTranslation(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
    const sc = size.l / (bb.max.x - bb.min.x);
    instanced(g, k[kind], fix, port.buildings.filter((q) => q.kind === kind).map((q) => compose(q.x, Y(q), q.z, new THREE.Euler(0, q.heading, 0), sc)), true, false);
  }
  // 碼頭路燈：燈臂（模型 −z）朝陸地照碼頭面；燈頭另外疊一顆會亮的
  if (port.lamps.length) {
    const lb = bboxOf(k.lamp);
    const fix = new THREE.Matrix4().makeTranslation(-(lb.min.x + lb.max.x) / 2, -lb.min.y, -lb.max.z);
    const sc = LAMP_H / (lb.max.y - lb.min.y);
    instanced(g, k.lamp, fix, port.lamps.map((l) => compose(l.x, Y(l), l.z, new THREE.Euler(0, l.heading, 0), sc)), true, false);
  }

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
  const aa = makeAaMounts();
  for (const m of aa) ship.add(m.mount);
  ship.userData.mover = true; // S147 會開：不進大陰影圖（S135），影子才不會停在原地；也不標 'port'，2D 照 3D 畫（像素軍艦是固定的）
  g.add(ship);
  return { ship, gangway, aa };
}

const LAMP_H = 2; // 碼頭路燈高（同城裡路燈）
const LAMP_REACH = 0.62; // 燈頭離桿子多遠（燈臂長）
const CONCRETE = '#a3a39b';
const QUAY_BOTTOM = WATER_Y - 1.2; // 岸壁往下埋到海面下這麼深（看不到底）

/**
 * 水泥碼頭（S146，使用者要求美化軍港；地面、標線、繫纜樁、門形吊車是方塊拼——地面本來就是自己畫的，吊車找不到 CC0／CC-BY 模型、使用者同意拼）：
 * 碼頭面與岸壁一整塊、岸壁邊黃色警戒線、碼頭中間一條車道線、繫纜樁、橘紅色門形吊車（四腳、橫樑、往海伸的吊臂、吊車座與駕駛室）、旗杆與海軍旗、路燈燈頭。
 */
function drawQuay(g: THREE.Group, port: Port, lampHead: THREE.MeshBasicMaterial) {
  const q = port.quay!;
  const b = port.sea.beach;
  const lat = port.sea.lat;
  const out = b.out;
  const W = (u: number, d: number) => ({ x: lat.x * u + out.x * d, z: lat.z * u + out.z * d });
  const add = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, ry = 0, shadow = true) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = shadow;
    m.receiveShadow = true;
    g.add(m);
    return m;
  };
  // 碼頭面與岸壁（一塊方塊，頂面 q.y、往下埋進海裡）
  for (const r of q.regions) {
    const h = q.y - QUAY_BOTTOM;
    add(new THREE.BoxGeometry(r.maxX - r.minX, h, r.maxZ - r.minZ), CONCRETE, (r.minX + r.maxX) / 2, q.y - h / 2, (r.minZ + r.maxZ) / 2, 0, false);
  }
  // 標線：岸壁邊黃色警戒線、碼頭中間白色車道線（沿岸）
  const line = (d: number, w: number, color: string) => {
    const a = W(port.u0, d);
    const c = W(port.u1, d);
    const len = port.u1 - port.u0;
    const geo = new THREE.BoxGeometry(Math.abs(lat.x) * len + Math.abs(out.x) * w, 0.01, Math.abs(lat.z) * len + Math.abs(out.z) * w);
    add(geo, color, (a.x + c.x) / 2, q.y + 0.006, (a.z + c.z) / 2, 0, false);
  };
  line(q.d - 0.35, 0.12, '#e8c23a');
  line(q.d - 4.2, 0.08, '#e9e7dc');
  // 繫纜樁：岸壁邊每 3 一根
  const bollard = new THREE.CylinderGeometry(0.09, 0.11, 0.18, 8);
  for (let u = port.u0 + 1.5; u < port.u1 - 1; u += 3) {
    const p = W(u, q.d - 0.18);
    add(bollard, '#2f3236', p.x, q.y + 0.09, p.z);
  }
  // 門形吊車：四腳、上面兩根沿岸的橫樑與兩根垂直岸壁的大樑、往海伸出去的吊臂、吊車座、駕駛室
  const ORANGE = '#c9502a';
  for (const c of port.cranes) {
    const crane = new THREE.Group();
    crane.position.set(c.x, q.y, c.z);
    crane.rotation.y = c.heading; // 局部 +z 朝海、x 沿岸
    const part = (w: number, h: number, d: number, x: number, y: number, z: number, color = ORANGE) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      crane.add(m);
    };
    const L = CRANE.leg * 2;
    const gx = CRANE.gauge / 2;
    const sz = CRANE.span / 2;
    for (const x of [-gx, gx]) for (const z of [-sz, sz]) part(L, CRANE.h, L, x, CRANE.h / 2, z);
    for (const z of [-sz, sz]) part(CRANE.gauge + L, 0.3, 0.3, 0, CRANE.h, z); // 沿岸的橫樑
    for (const x of [-gx, gx]) part(0.32, 0.36, CRANE.span + CRANE.boom + 1.2, x, CRANE.h + 0.33, (CRANE.boom - 1.2) / 2); // 大樑：往陸地多 0.6、往海伸出吊臂
    part(CRANE.gauge + 0.3, 0.2, 0.2, 0, CRANE.h + 0.33, sz + CRANE.boom); // 吊臂末端的橫桿
    part(1.1, 0.5, 1.1, 0, CRANE.h + 0.75, -sz - 0.2, '#d8d5cc'); // 機房
    part(0.9, 0.35, 0.7, 0, CRANE.h + 0.08, sz + CRANE.boom * 0.55, '#e3b53a'); // 吊車座（掛在大樑下）
    part(0.04, 1.6, 0.04, 0, CRANE.h - 0.8, sz + CRANE.boom * 0.55, '#2f3236'); // 吊索
    g.add(crane);
  }
  // 旗杆與海軍旗（深藍底，不放國旗）
  if (port.flag) {
    add(new THREE.CylinderGeometry(0.04, 0.05, 3, 8), '#d9dde0', port.flag.x, q.y + 1.5, port.flag.z);
    add(new THREE.BoxGeometry(0.9, 0.55, 0.02), '#1f3a6b', port.flag.x + lat.x * 0.47, q.y + 2.65, port.flag.z + lat.z * 0.47, Math.atan2(out.x, out.z));
  }
  // 路燈燈頭（燈臂末端，往陸地 LAMP_REACH）
  const head = new THREE.SphereGeometry(0.08, 10, 8);
  for (const l of port.lamps) {
    const m = new THREE.Mesh(head, lampHead);
    m.position.set(l.x - out.x * LAMP_REACH, q.y + LAMP_H - 0.08, l.z - out.z * LAMP_REACH);
    g.add(m);
  }
}
