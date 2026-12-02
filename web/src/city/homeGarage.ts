import type { Home } from './costco';
import type { Box, Point } from './walk';

export interface GarageState {
  open: number;
  hold: number;
}
export interface GarageVisitor extends Point {
  y: number;
  radius?: number;
}

// 門朝哪個軸（門板薄的那一邊是門的法線）：S201 門朝北（法線 z），2026-12-01 起改朝西（法線 x）
const normalX = (b: Box) => b.maxX - b.minX < b.maxZ - b.minZ;

/** 門內外的感應區涵蓋車身與門下；二樓、飛行中的人不會觸發。 */
export function nearGarageGate(home: Home, p: GarageVisitor): boolean {
  const b = home.garageGate;
  const r = p.radius ?? 0.15;
  const [ax, az] = normalX(b) ? [1.4, 0.4] : [0.4, 1.4]; // 門內外（法線方向）感應遠一點、門寬方向多一點
  return p.y < 0.65 && p.y > -0.3 && p.x + r > b.minX - ax && p.x - r < b.maxX + ax
    && p.z + r > b.minZ - az && p.z - r < b.maxZ + az;
}

/** 有人靠近立即回升，離開後延時兩秒。線性升降約一秒。 */
export function stepGarage(state: GarageState, occupied: boolean, dt: number): GarageState {
  const elapsed = Math.max(0, dt);
  const hold = occupied ? 2 : Math.max(0, state.hold - elapsed);
  const openingTime = occupied ? elapsed : Math.min(elapsed, state.hold);
  const closingTime = occupied ? 0 : Math.max(0, elapsed - state.hold);
  const open = Math.max(0, Math.min(1, state.open + openingTime) - closingTime);
  return { open, hold };
}

/**
 * 停著的車壓在門洞底下（車身方框碰到門框內外 0.1）：門不能關（S201：車庫裡停的車變成真的車流車之後，
 * 原本「車中心加半徑 0.8 進感應區」會讓停在前排車位、改裝區的車一直把門撐開）。
 */
export function parkedOnGate(home: Home, car: Box): boolean {
  const b = home.garageGate;
  const [px, pz] = normalX(b) ? [0.1, 0] : [0, 0.1];
  return car.maxX > b.minX - px && car.minX < b.maxX + px && car.maxZ > b.minZ - pz && car.minZ < b.maxZ + pz;
}

export function garageGateBoxes(home: Home | null, open: number, radius: number): Box[] {
  if (!home || open >= 0.98) return [];
  const b = home.garageGate;
  return [{ minX: b.minX - radius, maxX: b.maxX + radius, minZ: b.minZ - radius, maxZ: b.maxZ + radius }];
}
