// 郊區公路的畫法（S122 從 CityScene.placeSuburbs 抽出來，八卦山山路共用）：柏油帶、兩側邊線、中間虛線、護欄。
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ribbonNormal } from './highway';
import { inRoadBox, roadBox, roadDist, type RoadPt, type SubRoad } from './suburbs';
import type { Point } from './walk';

// 高架、匝道、地下道的配色（S44-2，從 City Kit Roads 的貼圖取：柏油、車道線、路緣頂與側面、橋墩），白天夜晚共用（街道零件的貼圖本來就不分）
export const KR = { asphalt: '#666b80', line: '#9da4c4', curb: '#bdc6ee', side: '#7d829c', pillar: '#767b98', ceiling: '#5d6175' };
export const HIGHWAY_RAIL = '#b9bcc1';
// 郊區公路中間的虛線（每段長、間隔），照真實比例約 1.7、1.7 公尺
export const SUB_DASH = 0.45;
export const SUB_DASH_GAP = 0.45;

export interface PaintOpts {
  /** 路緣那一點的路面高（c 是那一點，y 是中心線的高度）。 */
  ey: (c: Point, y: number) => number;
  /** 柏油帶用的取樣點（沒給用 road.pts；郊區的山寺坡腳那段要切細）。 */
  band?: RoadPt[];
  /** 別條路：標線落在它們路面上的不畫（路口乾淨）。 */
  others: SubRoad[];
  /**
   * 標線沿整條路的累計距離排、每點照前後兩點的法線偏移（八卦山）：彎道上虛線的間距不因取樣點斷掉、
   * 邊線外側也不會一段一段裂開。沒給是郊區原本的畫法（每一段各自從頭排）。
   */
  continuous?: boolean;
}

/** 一條郊區公路：柏油（KR.asphalt）、兩側往內 0.15～0.21 的邊線、中間虛線（賽道不畫）、護欄；polygonOffset 壓在坡面草地上。 */
export function paintSubRoad(g: THREE.Object3D, road: SubRoad, o: PaintOpts) {
  const pts = o.band ?? road.pts;
  // 中心線左邊 a 到 b 那一條（左正），抬高 lift；每個取樣點照前後兩點的方向往兩側展開（彎道外側才不會一格一格裂開）
  const band = (a: number, b: number, lift: number) => {
    const edges = pts.map((p, k) => {
      const { x: nx, z: nz } = ribbonNormal(pts, k);
      const l = { x: p.x + nx * a, z: p.z + nz * a };
      const r = { x: p.x + nx * b, z: p.z + nz * b };
      return [l.x, o.ey(l, p.y) + lift, l.z, r.x, o.ey(r, p.y) + lift, r.z];
    });
    const pos: number[] = [];
    for (let k = 0; k + 1 < edges.length; k++) {
      const [a0, a1] = [edges[k]!.slice(0, 3), edges[k]!.slice(3)];
      const [b0, b1] = [edges[k + 1]!.slice(0, 3), edges[k + 1]!.slice(3)];
      pos.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
    }
    return pos;
  };
  // 跟山坡、草地共面的地方用 polygonOffset 壓在上面，遠看才不會一段一段閃；標線再多壓一點
  const paint = (pos: number[], color: string, offset: number) => {
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: offset, polygonOffsetUnits: offset }));
    m.receiveShadow = true;
    g.add(m);
  };
  // 跟城裡的 Kenney 道路、高架同一套配色（S44-2 的 KR）
  const w = road.w / 2;
  paint(band(w, -w, 0), KR.asphalt, -2);
  // 別條路的外框（往外加路寬一半）：標線的點在外框外面就一定不在那條路上，不用逐段量距離
  const others = o.others.filter((r) => r !== road).map((r) => ({ o: r, ...roadBox(r.pts, r.w / 2) }));
  const onOther = (x: number, z: number) => others.some((b) => inRoadBox(b, x, z) && roadDist(b.o.pts, { x, z }) < b.o.w / 2);
  const marks: number[] = [];
  const lay = o.continuous ? layAlong(road.pts, o.ey, onOther, marks) : laySegments(road.pts, o.ey, onOther, marks);
  lay(w - 0.18, 0.3, 0); // 兩側往內 0.15～0.21 的邊線（同高架）
  lay(-w + 0.18, 0.3, 0);
  if (!road.race) lay(0, SUB_DASH, SUB_DASH_GAP); // 中間雙向分隔的虛線（賽道是單向，不畫）
  paint(marks, KR.line, -4);
  for (const r of road.rails ?? []) drawGuardRail(r, g);
}

type Lay = (offset: number, dash: number, gap: number) => void;
type Ey = PaintOpts['ey'];
// 郊區原本的畫法：標線照每段的長度一小塊一小塊排（直路只有頭尾兩點，不能照取樣點切）
function laySegments(pts: RoadPt[], ey: Ey, onOther: (x: number, z: number) => boolean, marks: number[]): Lay {
  return (offset, dash, gap) => {
    for (let k = 0; k + 1 < pts.length; k++) {
      const p0 = pts[k]!;
      const p1 = pts[k + 1]!;
      const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      if (len < 1e-6) continue;
      const ux = (p1.x - p0.x) / len;
      const uz = (p1.z - p0.z) / len;
      // 正的 offset 在 ribbonNormal 那側 (−uz, ux)，跟 band 一樣
      const at = (t: number, side: number) => {
        const c = { x: p0.x + ux * t - uz * (offset + side), z: p0.z + uz * t + ux * (offset + side) };
        return [c.x, ey(c, p0.y + ((p1.y - p0.y) * t) / len) + 0.004, c.z] as const;
      };
      for (let t = gap / 2; t < len; t += dash + gap) {
        const e = Math.min(t + dash, len);
        const mid = at((t + e) / 2, 0);
        if (onOther(mid[0], mid[2])) continue;
        const [a0, a1, b0, b1] = [at(t, 0.03), at(t, -0.03), at(e, 0.03), at(e, -0.03)];
        marks.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
      }
    }
  };
}

// 八卦山：沿整條路的累計距離排，一塊標線跨過好幾個取樣點時照每點的法線（ribbonNormal，同柏油帶）折過去
function layAlong(pts: RoadPt[], ey: Ey, onOther: (x: number, z: number) => boolean, marks: number[]): Lay {
  const cum = [0];
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1]! + Math.hypot(pts[k]!.x - pts[k - 1]!.x, pts[k]!.z - pts[k - 1]!.z));
  const normals = pts.map((_, k) => ribbonNormal(pts, k));
  const total = cum[cum.length - 1]!;
  // 累計距離 s 那一點往法線偏 off
  let seg = 0;
  const at = (s: number, off: number) => {
    while (seg > 0 && cum[seg]! > s) seg--;
    while (seg + 2 < pts.length && cum[seg + 1]! < s) seg++;
    const a = pts[seg]!, b = pts[seg + 1]!;
    const f = Math.max(0, Math.min(1, (s - cum[seg]!) / (cum[seg + 1]! - cum[seg]! || 1)));
    const na = normals[seg]!, nb = normals[seg + 1]!;
    const nx = na.x + (nb.x - na.x) * f, nz = na.z + (nb.z - na.z) * f;
    const nl = Math.hypot(nx, nz) || 1;
    const c = { x: a.x + (b.x - a.x) * f + (nx / nl) * off, z: a.z + (b.z - a.z) * f + (nz / nl) * off };
    return [c.x, ey(c, a.y + (b.y - a.y) * f) + 0.004, c.z] as const;
  };
  return (offset, dash, gap) => {
    seg = 0;
    for (let t = gap / 2; t < total; t += dash + gap) {
      const e = Math.min(t + dash, total);
      const mid = at((t + e) / 2, offset);
      if (onOther(mid[0], mid[2])) continue;
      // 這塊標線經過的取樣點都切一刀
      const cuts = [t, ...cum.filter((c) => c > t && c < e), e];
      for (let i = 0; i + 1 < cuts.length; i++) {
        const [a0, a1, b0, b1] = [at(cuts[i]!, offset + 0.03), at(cuts[i]!, offset - 0.03), at(cuts[i + 1]!, offset + 0.03), at(cuts[i + 1]!, offset - 0.03)];
        marks.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0);
      }
    }
  };
}

// 山路護欄：每段一條橫桿、每隔一點一支立柱（只是外觀，不擋車）；立柱、橫桿各合併成一個網格（八卦山的護欄有上千段）
export function drawGuardRail(pts: { x: number; z: number; y: number }[], parent: THREE.Object3D) {
  const posts: THREE.BufferGeometry[] = [];
  const bars: THREE.BufferGeometry[] = [];
  const o = new THREE.Object3D();
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k]!;
    if (k % 2 === 0) posts.push(new THREE.BoxGeometry(0.05, 0.22, 0.05).translate(p.x, p.y + 0.11, p.z));
    const q = pts[k + 1];
    if (!q) continue;
    const len = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
    o.position.set((p.x + q.x) / 2, (p.y + q.y) / 2 + 0.18, (p.z + q.z) / 2);
    o.lookAt(q.x, q.y + 0.18, q.z);
    o.updateMatrix();
    bars.push(new THREE.BoxGeometry(0.03, 0.06, len).applyMatrix4(o.matrix));
  }
  for (const [list, color] of [[posts, '#8a8f94'], [bars, HIGHWAY_RAIL]] as const) {
    if (!list.length) continue;
    const geo = mergeGeometries(list);
    list.forEach((b) => b.dispose());
    if (geo) parent.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color })));
  }
}
