// 海邊自行車道的樣子（S158）：路面是一條淺灰水泥鋪面帶子（同郊區公路照中心線鋪帶子，加白色邊線與中間虛線），
// 觀海平台用碼頭那套 ramp 棧板鋪平（flatPlanks）、海那側與兩邊一道護欄（drawGuardRail）、上面兩張長椅（Quaternius Bench，CC0）；
// 租車站一塊 Park Info Board（J-Toastie，CC-BY 3.0，同八卦山傳聞板）。幾何、材質都是這個群組自己的，dropModel 一併釋放。
import * as THREE from 'three';
import { beachWorld, type Beach } from './beach';
import { DECK_HALF, DECK_LEN, DECK_Y, PATH_HALF, pathD, type Bikeway } from './bikeway';
import { flatPlanks } from './boatModel';
import { mergeStatic, partsObject, type ModelPart } from './kitModel';
import type { NaturePart } from './leisureModel';
import { drawGuardRail } from './subRoadModel';

const PATH_Y = 0.012; // 鋪面離草地多高（草地在 −0.02）
const LINE_Y = 0.016;
const PATH_DAY = '#b9b4a8'; // 淺灰水泥鋪面（使用者不要紅色）
const PATH_NIGHT = '#5f5d58';
const LINE = '#f2efe6';
const DASH = 0.5; // 中間虛線一段多長、間隔一樣
export const BENCH_LEN = 0.45; // 長椅全長（約 1.7 公尺）
const BENCH_YAW = Math.PI; // 長椅模型轉多少讓坐的人面向 +z（原本椅背在 +z，S158 使用者實測回報反了）
const RAIL_Y = DECK_Y; // 護欄立在平台面上

/** 路面與標線：畫在郊區群組（placeSuburbs）。 */
export function drawBikewayPath(group: THREE.Object3D, w: Bikeway, beach: Pick<Beach, 'out' | 'sand'>, night: boolean) {
  const n = w.pts.length;
  const us = w.pts.map((p) => p.x * w.lat.x + p.z * w.lat.z);
  // 一條帶子：沿岸每個取樣點兩邊各一個頂點（往 out 偏，車道幾乎跟沿岸平行）
  const strip = (from: number, to: number, y: number, keep?: (i: number) => boolean) => {
    const pos: number[] = [];
    for (let i = 0; i + 1 < n; i++) {
      if (keep && !keep(i)) continue;
      const q = (k: number, off: number) => {
        const p = beachWorld(beach, us[k]!, pathD(beach, us[k]!) + off);
        return [p.x, y, p.z];
      };
      const a0 = q(i, from), a1 = q(i, to), b0 = q(i + 1, from), b1 = q(i + 1, to);
      pos.push(...a0, ...b0, ...b1, ...a0, ...b1, ...a1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    return geo;
  };
  const surface = new THREE.Mesh(strip(-PATH_HALF, PATH_HALF, PATH_Y), new THREE.MeshLambertMaterial({ color: night ? PATH_NIGHT : PATH_DAY, side: THREE.DoubleSide }));
  surface.receiveShadow = true;
  group.add(surface);
  // 邊線兩條、中間虛線（取樣點每 2 一點，虛線照長度每隔一段畫）
  const step = Math.hypot(w.pts[1]!.x - w.pts[0]!.x, w.pts[1]!.z - w.pts[0]!.z) || 2;
  const every = Math.max(1, Math.round(DASH / step));
  const lineMat = new THREE.MeshLambertMaterial({ color: LINE, side: THREE.DoubleSide });
  for (const off of [-PATH_HALF + 0.06, PATH_HALF - 0.06]) group.add(new THREE.Mesh(strip(off - 0.025, off + 0.025, LINE_Y), lineMat));
  group.add(new THREE.Mesh(strip(-0.025, 0.025, LINE_Y, (i) => Math.floor(i / every) % 2 === 0), lineMat));
}

export interface BikewayKit {
  ramp: ModelPart[]; // watercraft-kit 的 ramp（同碼頭）
  bench: ModelPart[]; // 已經 fitBench 過
  board: NaturePart[] | null; // 傳聞板同一塊 Park Info Board（0.8 高）
}

/** 長椅原件轉正：繞 y 轉 BENCH_YAW 讓坐的人面向 +z、長邊（x）縮到 BENCH_LEN、原點在底部中心。 */
export function fitBench(parts: ModelPart[]): ModelPart[] {
  const rot = new THREE.Matrix4().makeRotationY(BENCH_YAW);
  const box = new THREE.Box3();
  for (const p of parts) {
    p.geo.applyMatrix4(rot);
    p.geo.computeBoundingBox();
    box.union(p.geo.boundingBox!);
  }
  const k = BENCH_LEN / Math.max(1e-9, box.max.x - box.min.x);
  const c = box.getCenter(new THREE.Vector3());
  const fix = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z));
  for (const p of parts) p.geo.applyMatrix4(fix);
  return parts;
}

/** 平台、長椅、租車站看板：一個群組，畫在 scene（模型載好才畫，placePier 一起呼叫）。 */
export function drawBikewayProps(kit: BikewayKit, w: Bikeway): THREE.Group {
  const group = new THREE.Group();
  const heading = Math.atan2(w.out.x, w.out.z);
  for (const k of w.decks) {
    const base = beachWorld(w, k.u, k.d0);
    const deck = new THREE.Group();
    deck.position.set(base.x, 0, base.z);
    deck.rotation.y = heading; // +z 往海、+x 是 −lat
    deck.add(flatPlanks(kit.ramp, DECK_HALF * 2, DECK_LEN, DECK_Y));
    group.add(deck);
    // 護欄：海那頭與兩邊（陸地那頭接車道，開著）
    const edge = (u: number, d: number) => ({ ...beachWorld(w, u, d), y: RAIL_Y });
    const rail = [edge(k.u - DECK_HALF + 0.05, k.d0 + 0.2), edge(k.u - DECK_HALF + 0.05, k.d1 - 0.05), edge(k.u, k.d1 - 0.05), edge(k.u + DECK_HALF - 0.05, k.d1 - 0.05), edge(k.u + DECK_HALF - 0.05, k.d0 + 0.2)];
    drawGuardRail(rail, group);
    for (const b of k.benches) {
      const o = partsObject(kit.bench);
      o.position.set(b.x, DECK_Y, b.z);
      o.rotation.y = b.heading;
      group.add(o);
    }
  }
  if (kit.board)
    for (const st of w.stations) {
      for (const p of kit.board) {
        const m = new THREE.Mesh(p.geo.clone(), new THREE.MeshLambertMaterial({ color: p.color }));
        m.position.set(st.at.x, 0, st.at.z);
        m.rotation.y = st.heading + Math.PI; // 看板正面（模型 −z）朝車道
        m.castShadow = true;
        group.add(m);
      }
    }
  mergeStatic(group);
  return group;
}
