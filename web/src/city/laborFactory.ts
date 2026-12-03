/**
 * AI 城市小型「算力勞改礦場工廠」純邏輯（位置、四面圍牆碰撞、大門開關、挖礦點與勞改進度）。
 * - 僅於 AI 城市（THEME.neon）生成；被 UFO 吸送進來的玩家會直接出生在室內打工勞改。
 * - 需挖滿 LABOR_QUOTA（6 次）即可解鎖大門離開；路過 AI 城的玩家也能直接開門入內參觀或一起挖礦。
 */
import type { Box, Point } from './walk';

export const FACTORY_HALF = { x: 3.4, z: 2.9 }; // 6.8 x 5.8 小型工業廠房
export const FACTORY_H = 3.0;
export const FACTORY_DOOR_HALF_W = 0.72;
export const LABOR_QUOTA = 6;

export interface OreNode {
  id: number;
  x: number; // 相對於 center 的局部座標
  z: number;
  color: number;
}

export const ORE_NODES: readonly OreNode[] = [
  { id: 0, x: -2.15, z: 1.55, color: 0x38bdf8 },
  { id: 1, x: -0.75, z: 1.75, color: 0xf59e0b },
  { id: 2, x: 0.85, z: 1.75, color: 0x38bdf8 },
  { id: 3, x: 2.2, z: 1.45, color: 0x22d3ee },
  { id: 4, x: -2.2, z: -0.35, color: 0xf59e0b },
];

export interface LaborFactoryState {
  center: Point;
  inmateMode: boolean; // true = 被 UFO 抓進來強制勞改中（未達標前鎖門）
  mined: number; // 已挖礦次數
  doorOpen: boolean;
  lastMineNode: number;
  mineFxTimer: number;
}

/** 依照城市外框 bounds 挑選 AI 城外緣一塊不擋路與建築的空地建廠。 */
export function createLaborFactory(bounds?: Box | null): LaborFactoryState {
  const maxX = bounds?.maxX ?? 20;
  const minZ = bounds?.minZ ?? -20;
  const maxZ = bounds?.maxZ ?? 20;
  return {
    center: {
      x: maxX + 6.5,
      z: (minZ + maxZ) * 0.5,
    },
    inmateMode: false,
    mined: 0,
    doorOpen: false,
    lastMineNode: -1,
    mineFxTimer: 0,
  };
}

/** 工廠四面牆體碰撞箱（正面朝北 -Z，中央為可上鎖大門）。 */
export function laborFactoryBoxes(f: LaborFactoryState | null, radius = 0.25): Box[] {
  if (!f) return [];
  const cx = f.center.x;
  const cz = f.center.z;
  const hx = FACTORY_HALF.x;
  const hz = FACTORY_HALF.z;
  const dw = FACTORY_DOOR_HALF_W;
  const wallT = 0.14;
  const boxes: Box[] = [
    // 南牆（後牆）
    { minX: cx - hx - radius, maxX: cx + hx + radius, minZ: cz + hz - wallT - radius, maxZ: cz + hz + wallT + radius },
    // 西牆
    { minX: cx - hx - wallT - radius, maxX: cx - hx + wallT + radius, minZ: cz - hz - radius, maxZ: cz + hz + radius },
    // 東牆
    { minX: cx + hx - wallT - radius, maxX: cx + hx + wallT + radius, minZ: cz - hz - radius, maxZ: cz + hz + radius },
    // 北牆左半
    { minX: cx - hx - radius, maxX: cx - dw + radius, minZ: cz - hz - wallT - radius, maxZ: cz - hz + wallT + radius },
    // 北牆右半
    { minX: cx + dw - radius, maxX: cx + hx + radius, minZ: cz - hz - wallT - radius, maxZ: cz - hz + wallT + radius },
  ];
  if (!f.doorOpen) {
    boxes.push({
      minX: cx - dw - radius,
      maxX: cx + dw + radius,
      minZ: cz - hz - wallT - radius,
      maxZ: cz - hz + wallT + radius,
    });
  }
  return boxes;
}

export function insideLaborFactory(f: LaborFactoryState | null, p: Point): boolean {
  if (!f) return false;
  return (
    Math.abs(p.x - f.center.x) < FACTORY_HALF.x - 0.15 &&
    Math.abs(p.z - f.center.z) < FACTORY_HALF.z - 0.15
  );
}

/** 被抓進廠的出生點（室內中央偏前，面向發光礦石區與其他挖礦苦工）。 */
export function laborSpawnPoint(f: LaborFactoryState): Point {
  return { x: f.center.x, z: f.center.z - 1.1 };
}

export function nearLaborDoor(f: LaborFactoryState | null, p: Point, feetY = 0): boolean {
  if (!f || feetY > FACTORY_H) return false;
  return Math.hypot(p.x - f.center.x, p.z - (f.center.z - FACTORY_HALF.z)) < 1.35;
}

export function nearestOreNode(f: LaborFactoryState | null, p: Point, feetY = 0): OreNode | null {
  if (!f || feetY > FACTORY_H || !insideLaborFactory(f, p)) return null;
  let best: OreNode | null = null;
  let bestD = 1.65;
  for (const n of ORE_NODES) {
    const d = Math.hypot(p.x - (f.center.x + n.x), p.z - (f.center.z + n.z));
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function startInmateSentence(f: LaborFactoryState): void {
  f.inmateMode = true;
  f.mined = 0;
  f.doorOpen = false;
}

export function mineOreOnce(f: LaborFactoryState, nodeId: number): { unlocked: boolean; message: string } {
  f.mined += 1;
  f.lastMineNode = nodeId;
  f.mineFxTimer = 0.55;
  if (f.inmateMode) {
    const left = Math.max(0, LABOR_QUOTA - f.mined);
    if (left === 0) {
      f.inmateMode = false;
      f.doorOpen = true;
      return {
        unlocked: true,
        message: `✅ 勞改達標（${LABOR_QUOTA}/${LABOR_QUOTA}）！工廠大門已自動開啟，隨時可以離開去逛 AI 城市！`,
      };
    }
    return {
      unlocked: false,
      message: `⛏️ 噹！挖到一塊算力礦石（勞改進度 ${f.mined}/${LABOR_QUOTA}，還差 ${left} 塊解鎖大門）`,
    };
  }
  return {
    unlocked: false,
    message: `⛏️ 噹！幫忙苦工們多挖了一塊算力礦石（累計 ${f.mined} 塊）`,
  };
}

export function toggleLaborDoor(f: LaborFactoryState): { ok: boolean; message: string } {
  if (!f.doorOpen && f.inmateMode && f.mined < LABOR_QUOTA) {
    const left = LABOR_QUOTA - f.mined;
    return {
      ok: false,
      message: `🔒 大門已上鎖！還需要再挖 ${left} 塊礦石（${f.mined}/${LABOR_QUOTA}）才能解鎖離開`,
    };
  }
  f.doorOpen = !f.doorOpen;
  return {
    ok: true,
    message: f.doorOpen ? '🚪 已打開勞改工廠大門' : '🚪 已關上勞改工廠大門',
  };
}
