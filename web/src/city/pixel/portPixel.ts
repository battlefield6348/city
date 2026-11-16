// 軍港與軍艦的像素描述（S140，2D 與 3D 一起做；照 worldScenery.ts 基地那套：共用 port.ts 的佈局，程式逐像素畫，不從 3D 模型截圖）。
// 3D 那份標 markScenery(…, 'port')，這裡的圖好了 2D 底層就不畫 3D 那份。
import { CONTAINER, GANG_W, gangY, halfDeck, portGround, SHIP, TOWER_TOP, WATER_Y, type Port } from '../port';
import type { SceneryPart } from './scenerySprites';
import { planks, Shape, slabs } from './siteRaster';
import { rotateShape } from './worldScenery';

const CARGO_COLOR: Record<string, string> = { 'container-a': '#b5483a', 'container-b': '#3f6fa3', 'container-c': '#d29a3a', 'pile-a': '#8a6a48', 'pile-b': '#7a5c3e' };
const HULL = '#7f868e';
const DECK = '#b4a587';
const SUPER = '#a3a9b0';

/** 船殼半寬（模型座標）：船頭尖、中段最寬、後甲板照甲板外緣。 */
function hullHalf(mz: number) {
  if (mz < -17) return 3.5 * Math.max(0, (mz - SHIP.zMin) / (-17 - SHIP.zMin));
  if (mz < SHIP.deckEdge[0][0]) return 3.5;
  return halfDeck(mz);
}

export function portScenery(port: Port): SceneryPart[] {
  const out: SceneryPart[] = [];
  const put = (key: string, shape: Shape, at: { x: number; z: number }, y = 0, ground = false) => out.push({ key, shape, at, y, ground });

  // 圍籬：每段一張（柱子每 0.8 一根、兩道橫桿），照那段兩端中間的地面高度
  port.fenceLines.forEach(({ a, b }, i) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const s = new Shape();
    for (let x = -len / 2; x <= len / 2 + 1e-6; x += 0.8) s.box(x - 0.05, x + 0.05, 0, 0.55, -0.05, 0.05, '#5b6152');
    for (const y of [0.2, 0.45]) s.box(-len / 2, len / 2, y, y + 0.07, -0.03, 0.03, '#7c826f');
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    put(`port-fence-${i}`, rotateShape(s, Math.atan2(-(b.z - a.z), b.x - a.x)), mid, portGround(port, mid));
  });
  // 大門兩扇打開的門
  const into = { x: port.sea.lat.x * port.sea.toBase, z: port.sea.lat.z * port.sea.toBase };
  const gate = port.gate; // 跟基地合併（S146）時沒有軍港自己的大門
  if (gate) [-1, 1].forEach((k) => {
    const half = gate.w / 2;
    const hinge = { x: gate.at.x + gate.along.x * k * half, z: gate.at.z + gate.along.z * k * half };
    const s = new Shape().box(0, half, 0.05, 0.5, -0.04, 0.04, '#6d735f', planks(0.2)).box(-0.08, 0.08, 0, 0.62, -0.08, 0.08, '#a9b0b5');
    put(`port-gate-${k}`, rotateShape(s, Math.atan2(-into.z, into.x)), hinge, portGround(port, hinge));
  });
  // 哨塔：石砌塔座加瞭望台（同 3D 的 Pirate Kit 疊法）
  port.towers.forEach((t, i) => {
    const s = new Shape()
      .box(-0.75, 0.75, 0, TOWER_TOP - 0.5, -0.75, 0.75, '#8d8fa0', slabs(0.35))
      .box(-0.8, 0.8, TOWER_TOP - 0.5, TOWER_TOP + 0.3, -0.8, 0.8, '#9a9caf', slabs(0.35))
      .box(-0.55, 0.55, TOWER_TOP - 0.2, TOWER_TOP + 0.05, 0.8, 0.82, '#3f4250')
      .box(-0.85, 0.85, TOWER_TOP + 0.3, TOWER_TOP + 0.38, -0.85, 0.85, '#6f7282');
    put(`port-tower-${i}`, s, t, portGround(port, t));
  });
  // 貨櫃、散貨
  port.cargo.forEach((c, i) => {
    const pile = c.kind.startsWith('pile');
    const hl = (pile ? 1.4 : CONTAINER.l) / 2;
    const hw = (pile ? 1.2 : CONTAINER.w) / 2;
    const s = pile
      ? new Shape().box(-hw, hw, 0, 0.4, -hl, hl, CARGO_COLOR[c.kind]!, planks(0.25)).box(-hw * 0.6, hw * 0.6, 0.4, 0.75, -hl * 0.5, hl * 0.6, '#9a7b55', planks(0.25))
      : new Shape().box(-hw, hw, 0, CONTAINER.h, -hl, hl, CARGO_COLOR[c.kind]!, planks(0.12));
    put(`port-cargo-${i}`, rotateShape(s, c.heading), c, c.y);
  });
  // 舷梯：木板一段一段跟著高度
  const g = port.gangway;
  for (let t = 0; t < g.hull + 0.4; t += 1) {
    const at = { x: g.root.x + g.dir.x * (t + 0.5), z: g.root.z + g.dir.z * (t + 0.5) };
    const s = new Shape().box(-GANG_W / 2, GANG_W / 2, -0.08, 0, -0.52, 0.52, '#a57c52', planks(0.18));
    put(`port-gang-${t}`, rotateShape(s, Math.atan2(g.dir.x, g.dir.z)), at, gangY(port, t + 0.5));
  }
  // 軍艦：模型座標縮放後照船殼切片疊方塊（灰船殼、木色甲板、艦橋、砲塔），整艘一張，原點同 3D 的模型原點
  const sh = port.ship;
  const k = sh.scale;
  const deck = (SHIP.deckY - SHIP.waterline) * k;
  const s = new Shape();
  for (let mz = SHIP.zMin; mz < SHIP.zMax; mz += 1) {
    const w = Math.max(hullHalf(mz), hullHalf(Math.min(SHIP.zMax, mz + 1))) * k;
    if (w <= 0.05) continue;
    s.box(-w, w, -0.2, deck - 0.05, mz * k, (mz + 1) * k, HULL);
    s.box(-w + 0.05, w - 0.05, deck - 0.05, deck, mz * k, (mz + 1) * k, DECK, slabs(0.6), true);
  }
  const block = (x: number, z0: number, z1: number, y1: number, color: string) => s.box(-x * k, x * k, deck, (y1 - SHIP.waterline) * k, z0 * k, z1 * k, color);
  block(2.76, -3.55, 5.3, 3.52, SUPER); // 後段艦橋
  block(3.1, -16.5, -3.55, 4.6, SUPER); // 前段艦橋
  block(1.6, -12, -6, 7.5, '#9198a0'); // 指揮塔
  block(0.6, -10, -8, 10, '#5d646c'); // 桅杆
  for (const z of [-14.6, -10.9, 3.3]) s.box(-1.1 * k, 1.1 * k, (z < 0 ? 4.6 : 3.52) * k - SHIP.waterline * k, ((z < 0 ? 4.6 : 3.52) + 0.6 - SHIP.waterline) * k, (z - 1.2) * k, (z + 1.2) * k, '#6f767e'); // 砲塔
  put('port-ship', rotateShape(s, sh.heading), sh, WATER_Y);
  return out;
}
