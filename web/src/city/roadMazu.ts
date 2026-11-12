// 媽祖廟進香大道（S50-4）：牌樓、拱橋與兩側燈籠。座標與碰撞資料都由園區局部座標產生。
import type { CampusCtx, CampusRoad } from './campusRoads';
import type { Box, Point } from './walk';

export interface MazuRoadDecor {
  origin: Point;
  side: Point;
  out: Point;
  width: number;
  gateS: number;
  bridgeS: number;
  bridgeHalf: number;
  bridgeHeight: number;
  pondSide: number;
  pondHalf: number;
  lanterns: number[];
}

export function roadMazu(c: CampusCtx, w: number): CampusRoad {
  const gateS = Math.min(5, c.len * 0.16);
  const bridgeS = c.len * 0.5;
  const bridgeHalf = 3;
  const bridgeHeight = 0.5;
  const pondHalf = 3.8;
  const pondSide = Math.min(6.8, c.halfW - 1);
  const side = { x: c.Q(1, 0).x - c.Q(0, 0).x, z: c.Q(1, 0).z - c.Q(0, 0).z };
  const out = { x: c.Q(0, 1).x - c.Q(0, 0).x, z: c.Q(0, 1).z - c.Q(0, 0).z };
  const box = (u0: number, u1: number, s0: number, s1: number): Box => {
    const a = c.Q(u0, s0);
    const b = c.Q(u1, s1);
    return { minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x), minZ: Math.min(a.z, b.z), maxZ: Math.max(a.z, b.z) };
  };
  const poleU = w / 2 + 1.5;
  const lanterns: number[] = [];
  for (let s = gateS + 3; s < c.len - 1; s += 3.8) {
    if (Math.abs(s - bridgeS) > pondHalf + 0.6) lanterns.push(s);
  }
  const props = [
    box(-w / 2 - 0.9, -w / 2 - 0.45, gateS - 0.28, gateS + 0.28),
    box(w / 2 + 0.45, w / 2 + 0.9, gateS - 0.28, gateS + 0.28),
    box(-pondSide, -w / 2 - 0.2, bridgeS - pondHalf, bridgeS + pondHalf),
    box(w / 2 + 0.2, pondSide, bridgeS - pondHalf, bridgeS + pondHalf),
    ...lanterns.flatMap((s) => [box(-poleU - 0.1, -poleU + 0.1, s - 0.1, s + 0.1), box(poleU - 0.1, poleU + 0.1, s - 0.1, s + 0.1)])
  ];
  // 尖拱的折線斜率在頂點反轉；60 FPS 下速度 6 的垂直慣性會超過 AIR_GAP。
  // 點數取偶數，拱頂（s = len / 2）才一定是取樣點；奇數時漏掉拱頂，最高只到約 0.49、速度 6 跳不起來
  const n = 2 * Math.ceil(c.len * 5);
  const pts = Array.from({ length: n + 1 }, (_, k) => {
    const s = (c.len * k) / n;
    const y = bridgeHeight * Math.max(0, 1 - Math.abs(s - bridgeS) / bridgeHalf);
    return { ...c.Q(0, s), y };
  });
  const decor: MazuRoadDecor = { origin: c.Q(0, 0), side, out, width: w, gateS, bridgeS, bridgeHalf, bridgeHeight, pondSide, pondHalf, lanterns };
  return { pts, w, props, decor: { mazu: decor } };
}
