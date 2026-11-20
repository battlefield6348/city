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

/** 門內外的感應區涵蓋車身與門下；二樓、飛行中的人不會觸發。 */
export function nearGarageGate(home: Home, p: GarageVisitor): boolean {
  const b = home.garageGate;
  const r = p.radius ?? 0.15;
  return p.y < 0.65 && p.y > -0.3 && p.x + r > b.minX - 0.4 && p.x - r < b.maxX + 0.4
    && p.z + r > b.minZ - 1.4 && p.z - r < b.maxZ + 1.4;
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

export function garageGateBoxes(home: Home | null, open: number, radius: number): Box[] {
  if (!home || open >= 0.98) return [];
  const b = home.garageGate;
  return [{ minX: b.minX - radius, maxX: b.maxX + radius, minZ: b.minZ - radius, maxZ: b.maxZ + radius }];
}
