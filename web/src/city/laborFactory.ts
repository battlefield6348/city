/**
 * AI 城市「算力勞改礦場工廠」純邏輯：
 * - 金庫多鎖重金屬大門（開門跑 1 秒多鎖解鎖＋旋開動畫；一進廠房立刻關門上鎖）
 * - 門口 2 名星際衛兵（沒交 6 顆礦石絕不開門；強開門 3 次直接處決；攻擊衛兵被追殺）
 * - 每次敲礦依浮動機率採集（1～10 下不固定、機率可能為 0%）
 * - 二樓監視平台 2 名衛兵盯梢：發呆超過 10 秒出現星際警衛 RPG 斥責對話；超過 20 秒門口衛兵走過來拿棍棒敲打扣血
 * - 唯一跳出條件只有 Q 鍵強制中離（復活仍繼續關在勞改房）
 */
import type { Box, Point } from './walk';

export const FACTORY_HALF = { x: 3.6, z: 3.1 }; // 7.2 x 6.2 工業集中營廠房
export const FACTORY_H = 4.2; // 拉高以容納二樓星際衛兵監視平台
export const FACTORY_DOOR_HALF_W = 0.78;
export const LABOR_QUOTA = 6;
export const VAULT_UNLOCK_SEC = 1.0; // 金庫多鎖開門動畫時長（秒）
export const FORCE_DOOR_KILL_LIMIT = 3; // 強行開門達 3 次被衛兵處決
export const IDLE_WARN_SEC = 10; // 發呆超過 10 秒觸發星際警衛 RPG 斥責
export const IDLE_BEAT_SEC = 20; // 發呆超過 20 秒門口衛兵持警棍敲打扣血

export interface OreNode {
  id: number;
  x: number; // 相對於 center 的局部座標
  z: number;
  color: number;
}

export const BELT_LOCAL = { x: 0, z: 0.45, halfX: 1.55, halfZ: 0.34 }; // 中央輸送帶平台（具實體碰撞，不可穿越）

export const ORE_NODES: readonly OreNode[] = [
  { id: 0, x: -2.4, z: 2.0, color: 0x38bdf8 },
  { id: 1, x: -0.85, z: 2.05, color: 0xf59e0b },
  { id: 2, x: 0.85, z: 2.05, color: 0x38bdf8 },
  { id: 3, x: 2.4, z: 2.0, color: 0x22d3ee },
  { id: 4, x: -2.65, z: -0.55, color: 0xf59e0b }, // 玩家左側身旁礦石
  { id: 5, x: 2.65, z: -0.55, color: 0x38bdf8 }, // 玩家右側身旁礦石
];

export interface LaborGuardState {
  id: number;
  homeX: number; // 相對工廠 center 的站崗局部座標
  homeZ: number;
  x: number;
  z: number;
  face: number;
  swingTimer: number;
}

export interface LaborFactoryState {
  center: Point;
  inmateMode: boolean; // true = 強制服刑中（門鎖死）
  handedIn: boolean; // true = 已繳交 6 顆礦石放行（走出廠房後重置）
  mined: number; // 目前身上持有已採下的算力礦石數
  currentSwings: number; // 本顆礦石已敲擊次數（1..10）
  lastChancePct: number | null; // 上一次敲擊抽到的浮動成功率（0..100）
  doorOpen: boolean; // 門是否已完全開啟（解除碰撞）
  doorUnlocking: boolean; // 是否正在跑 1 秒金庫解鎖動畫
  doorAnim: number; // 0=全關上鎖, 0..0.55=轉盤旋開+多鎖栓縮回, 0.55..1=厚重金庫門旋開
  forceDoorStrikes: number; // 未交礦強行開門次數（滿 3 次格殺）
  idleSec: number; // 服刑期間連續發呆秒數
  idleWarned: boolean; // 本輪發呆是否已跳出 10 秒 RPG 斥責
  guardAggro: boolean; // 是否攻擊過星際衛兵（進入追殺模式）
  guardBeatCd: number; // 衛兵揮棍冷卻
  lastMineNode: number;
  mineFxTimer: number;
  guards: LaborGuardState[]; // 門口左右 2 名星際衛兵（可主動移動追打）
}

function makeDoorGuards(): LaborGuardState[] {
  return [
    { id: 0, homeX: -1.18, homeZ: -2.25, x: -1.18, z: -2.25, face: 0.22, swingTimer: 0 },
    { id: 1, homeX: 1.18, homeZ: -2.25, x: 1.18, z: -2.25, face: -0.22, swingTimer: 0 },
  ];
}

/** 依照整座城市＋郊區外框 bounds 挑選 AI 城遠離所有建築與街道的獨立封閉空地建廠（絕不與城市大樓重疊）。 */
export function createLaborFactory(bounds?: Box | null): LaborFactoryState {
  const maxX = bounds?.maxX ?? 40;
  const minZ = bounds?.minZ ?? -20;
  const maxZ = bounds?.maxZ ?? 20;
  return {
    center: {
      x: maxX + 16,
      z: (minZ + maxZ) * 0.5,
    },
    inmateMode: false,
    handedIn: false,
    mined: 0,
    currentSwings: 0,
    lastChancePct: null,
    doorOpen: false,
    doorUnlocking: false,
    doorAnim: 0,
    forceDoorStrikes: 0,
    idleSec: 0,
    idleWarned: false,
    guardAggro: false,
    guardBeatCd: 0,
    lastMineNode: -1,
    mineFxTimer: 0,
    guards: makeDoorGuards(),
  };
}

/** 工廠四面牆體碰撞箱（正面朝北 -Z，中央為重型金庫門）。 */
export function laborFactoryBoxes(f: LaborFactoryState | null, radius = 0.25): Box[] {
  if (!f) return [];
  const cx = f.center.x;
  const cz = f.center.z;
  const hx = FACTORY_HALF.x;
  const hz = FACTORY_HALF.z;
  const dw = FACTORY_DOOR_HALF_W;
  const wallT = 0.16;
  const boxes: Box[] = [
    { minX: cx - hx - radius, maxX: cx + hx + radius, minZ: cz + hz - wallT - radius, maxZ: cz + hz + wallT + radius },
    { minX: cx - hx - wallT - radius, maxX: cx - hx + wallT + radius, minZ: cz - hz - radius, maxZ: cz + hz + radius },
    { minX: cx + hx - wallT - radius, maxX: cx + hx + wallT + radius, minZ: cz - hz - radius, maxZ: cz + hz + radius },
    { minX: cx - hx - radius, maxX: cx - dw + radius, minZ: cz - hz - wallT - radius, maxZ: cz - hz + wallT + radius },
    { minX: cx + dw - radius, maxX: cx + hx + radius, minZ: cz - hz - wallT - radius, maxZ: cz - hz + wallT + radius },
  ];
  if (!f.doorOpen) {
    // 關閉／上鎖中的厚重金庫門碰撞箱加厚至 ±0.38，徹底杜絕任何穿越漏洞
    boxes.push({
      minX: cx - dw - 0.12 - radius,
      maxX: cx + dw + 0.12 + radius,
      minZ: cz - hz - 0.38 - radius,
      maxZ: cz - hz + 0.38 + radius,
    });
  }
  // 室內中央輸送帶平台碰撞箱（禁止玩家穿越輸送帶）
  boxes.push({
    minX: cx + BELT_LOCAL.x - BELT_LOCAL.halfX - radius,
    maxX: cx + BELT_LOCAL.x + BELT_LOCAL.halfX + radius,
    minZ: cz + BELT_LOCAL.z - BELT_LOCAL.halfZ - radius,
    maxZ: cz + BELT_LOCAL.z + BELT_LOCAL.halfZ + radius,
  });
  // 6 座能量礦石堆實體碰撞箱（禁止玩家穿進石頭）
  for (const n of ORE_NODES) {
    boxes.push({
      minX: cx + n.x - 0.44 - radius,
      maxX: cx + n.x + 0.44 + radius,
      minZ: cz + n.z - 0.44 - radius,
      maxZ: cz + n.z + 0.44 + radius,
    });
  }
  return boxes;
}

export function insideLaborFactory(f: LaborFactoryState | null, p: Point): boolean {
  if (!f) return false;
  return (
    Math.abs(p.x - f.center.x) < FACTORY_HALF.x - 0.18 &&
    Math.abs(p.z - f.center.z) < FACTORY_HALF.z - 0.18
  );
}

/** 被抓進廠或復活的出生點（室內中央偏前，面向礦石區與苦工）。 */
export function laborSpawnPoint(f: LaborFactoryState): Point {
  return { x: f.center.x, z: f.center.z - 0.95 };
}

/** 服刑中把玩家座標安全夾在工廠室內，避免翻牆、穿模或落點校正把人推出廠外。 */
export function clampInsideLaborFactory(f: LaborFactoryState, p: Point): Point {
  const padX = FACTORY_HALF.x - 0.38;
  const padZ = FACTORY_HALF.z - 0.38;
  return {
    x: Math.max(f.center.x - padX, Math.min(f.center.x + padX, p.x)),
    z: Math.max(f.center.z - padZ, Math.min(f.center.z + padZ, p.z)),
  };
}

export function nearLaborDoor(f: LaborFactoryState | null, p: Point, feetY = 0): boolean {
  if (!f || feetY > FACTORY_H) return false;
  return Math.hypot(p.x - f.center.x, p.z - (f.center.z - FACTORY_HALF.z)) < 1.55;
}

export function nearestOreNode(f: LaborFactoryState | null, p: Point, feetY = 0): OreNode | null {
  if (!f || feetY > FACTORY_H || !insideLaborFactory(f, p)) return null;
  let best: OreNode | null = null;
  let bestD = 2.35; // 足夠在礦石碰撞箱外輕鬆按 E 敲礦
  for (const n of ORE_NODES) {
    const d = Math.hypot(p.x - (f.center.x + n.x), p.z - (f.center.z + n.z));
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** 啟動強制服刑狀態（保留既有已挖礦數時可傳 keepMined=true，例如死亡復活繼續關在勞改房）。 */
export function startInmateSentence(f: LaborFactoryState, keepMined = false): void {
  f.inmateMode = true;
  f.handedIn = false;
  if (!keepMined) f.mined = 0;
  f.currentSwings = 0;
  f.lastChancePct = null;
  f.doorOpen = false;
  f.doorUnlocking = false;
  f.doorAnim = 0;
  f.forceDoorStrikes = 0;
  f.idleSec = 0;
  f.idleWarned = false;
  f.guardAggro = false;
  f.guardBeatCd = 0;
  for (const g of f.guards) {
    g.x = g.homeX;
    g.z = g.homeZ;
    g.face = g.homeX < 0 ? 0.22 : -0.22;
    g.swingTimer = 0;
  }
}

/** 唯一跳出條件：按 Q 強制中離（切回上帝視角時解除強制服刑狀態）。 */
export function abortInmateSentence(f: LaborFactoryState): void {
  f.inmateMode = false;
  f.handedIn = false;
  f.currentSwings = 0;
  f.forceDoorStrikes = 0;
  f.idleSec = 0;
  f.idleWarned = false;
  f.guardAggro = false;
  f.guardBeatCd = 0;
}

/** 玩家攻擊星際衛兵時觸發全體門口衛兵追殺。 */
export function provokeLaborGuards(f: LaborFactoryState): string {
  f.guardAggro = true;
  f.guardBeatCd = Math.min(f.guardBeatCd, 0.25);
  return '🚨 你竟敢攻擊星際衛兵！門口衛兵全體拔出電擊警棍追殺你！';
}

/** 檢查一個世界座標射擊／攻擊點是否命中任一星際衛兵（含一樓門口 2 名與二樓監視平台 2 名）。 */
export function hitLaborGuardAt(f: LaborFactoryState | null, worldX: number, worldY: number, worldZ: number, radius = 0.55): boolean {
  if (!f) return false;
  const lx = worldX - f.center.x;
  const lz = worldZ - f.center.z;
  for (const g of f.guards) {
    if (worldY >= -0.2 && worldY <= 1.25 && Math.hypot(lx - g.x, lz - g.z) <= radius) {
      return true;
    }
  }
  // 二樓監視平台 2 名衛兵（高度約 2.35..3.35）
  const upperGuards = [
    { x: -1.35, z: FACTORY_HALF.z - 0.72 },
    { x: 1.35, z: FACTORY_HALF.z - 0.72 },
  ];
  for (const ug of upperGuards) {
    if (worldY >= 2.0 && worldY <= 3.55 && Math.hypot(lx - ug.x, lz - ug.z) <= radius + 0.15) {
      return true;
    }
  }
  return false;
}

export interface MineResult {
  gotOre: boolean;
  chancePct: number;
  readyToSubmit: boolean;
  message: string;
}

/**
 * 敲擊算力礦石一次：
 * - 每次敲擊浮動成功率（可能抽到 0% 廢礦空揮），敲擊 1～10 下不固定出礦。
 * - 敲礦同時重置發呆計時。
 */
export function mineOreOnce(f: LaborFactoryState, nodeId: number, rng: () => number = Math.random): MineResult {
  f.lastMineNode = nodeId;
  f.mineFxTimer = 0.55;
  f.idleSec = 0;
  f.idleWarned = false;
  f.currentSwings += 1;

  // 每次敲擊浮動成功率：約 20% 機率抽到 0%（廢礦／滑手），其餘抽 10%～55%
  const zeroRoll = rng();
  const rawChance = zeroRoll < 0.2 ? 0 : 0.1 + rng() * 0.45;
  const chancePct = Math.round(rawChance * 100);
  f.lastChancePct = chancePct;

  const hitSuccess = rawChance > 0 && (f.currentSwings >= 10 || rng() < rawChance);
  if (hitSuccess) {
    f.currentSwings = 0;
    f.mined += 1;
    const ready = f.inmateMode && f.mined >= LABOR_QUOTA;
    if (ready) {
      return {
        gotOre: true,
        chancePct,
        readyToSubmit: true,
        message: `💎 成功採下算力礦石（本次機率 ${chancePct}%）！已湊滿 ${f.mined}/${LABOR_QUOTA} 顆，快找門口星際衛兵按 E 交礦開鎖！`,
      };
    }
    return {
      gotOre: true,
      chancePct,
      readyToSubmit: false,
      message: f.inmateMode
        ? `💎 成功採下算力礦石（本次機率 ${chancePct}%）！目前 ${f.mined}/${LABOR_QUOTA} 顆`
        : `💎 成功採下算力礦石（本次機率 ${chancePct}%，累計 ${f.mined} 顆）`,
    };
  }

  if (f.currentSwings >= 10) {
    f.currentSwings = 0;
    return {
      gotOre: false,
      chancePct,
      readyToSubmit: false,
      message: `⛏️ 連敲 10 下卻剛好抽到 0% 廢礦空包！重新開始敲下一輪…`,
    };
  }

  return {
    gotOre: false,
    chancePct,
    readyToSubmit: false,
    message:
      chancePct === 0
        ? `⛏️ 噹！這下敲到廢礦石（成功率 0% · 第 ${f.currentSwings}/10 下），繼續敲！`
        : `⛏️ 噹！沒採下來（本次成功率 ${chancePct}% · 第 ${f.currentSwings}/10 下），繼續敲！`,
  };
}

export type DoorActionResult =
  | { action: 'unlocking'; message: string }
  | { action: 'closed'; message: string }
  | { action: 'busy'; message: string }
  | { action: 'warn'; strikes: number; message: string }
  | { action: 'execute'; strikes: number; message: string };

/** 與金庫大門／門口星際衛兵互動（按 E）。 */
export function toggleLaborDoor(f: LaborFactoryState): DoorActionResult {
  if (f.doorUnlocking) {
    return { action: 'busy', message: '🔐 金庫多道重鎖正在旋轉解鎖中（請稍候 1 秒）…' };
  }
  if (f.doorOpen) {
    f.doorOpen = false;
    return { action: 'closed', message: '🚪 已關上重型金庫大門' };
  }
  if (f.inmateMode) {
    if (f.mined >= LABOR_QUOTA) {
      f.mined = Math.max(0, f.mined - LABOR_QUOTA);
      f.handedIn = true;
      f.inmateMode = false;
      f.forceDoorStrikes = 0;
      f.guardAggro = false;
      f.idleSec = 0;
      f.idleWarned = false;
      f.doorUnlocking = true;
      f.doorAnim = 0;
      return {
        action: 'unlocking',
        message: '💎 已向星際衛兵交出 6 顆礦石！金庫六道重鎖開始解鎖（1 秒）…',
      };
    }
    f.forceDoorStrikes += 1;
    const leftOre = LABOR_QUOTA - f.mined;
    if (f.forceDoorStrikes >= FORCE_DOOR_KILL_LIMIT) {
      f.guardAggro = true;
      return {
        action: 'execute',
        strikes: f.forceDoorStrikes,
        message: '🚨 強行開門達 3 次！星際衛兵當場拔棍處決！',
      };
    }
    return {
      action: 'warn',
      strikes: f.forceDoorStrikes,
      message: `⚠️ 星際衛兵擋住金庫門：「還沒交出 ${LABOR_QUOTA} 顆礦石（還差 ${leftOre} 顆）絕不開門！」（違規 ${f.forceDoorStrikes}/${FORCE_DOOR_KILL_LIMIT} 次，滿 3 次即處決）`,
    };
  }
  // 非服刑中（路人從外面想開門進來參觀，一進來就會立刻關門上鎖！）
  f.doorUnlocking = true;
  f.doorAnim = 0;
  return {
    action: 'unlocking',
    message: '🔐 金庫多道重鎖旋轉解鎖中（1 秒）…',
  };
}

export interface LaborStepResult {
  doorChanged: boolean;
  lockedOnEntry: boolean;
  leftAfterRelease: boolean;
  idleAlert: boolean;
  batonDamage: number;
  batonReason: 'idle' | 'aggro' | null;
}

/** 每幀更新勞改工廠：金庫 1 秒開鎖動畫、一進房立刻鎖門、發呆 10/20 秒監控與衛兵追打。 */
export function stepLaborFactory(
  f: LaborFactoryState,
  dt: number,
  playerPos: Point,
  playerMoving: boolean,
  isWalkMode: boolean
): LaborStepResult {
  const res: LaborStepResult = {
    doorChanged: false,
    lockedOnEntry: false,
    leftAfterRelease: false,
    idleAlert: false,
    batonDamage: 0,
    batonReason: null,
  };

  // 1) 金庫多鎖 1 秒解鎖動畫
  if (f.doorUnlocking) {
    f.doorAnim = Math.min(1, f.doorAnim + dt / VAULT_UNLOCK_SEC);
    if (f.doorAnim >= 1) {
      f.doorUnlocking = false;
      f.doorOpen = true;
      res.doorChanged = true;
    }
  } else if (!f.doorOpen && f.doorAnim > 0) {
    f.doorAnim = Math.max(0, f.doorAnim - dt * 3.8);
  }

  const inside = isWalkMode && insideLaborFactory(f, playerPos);

  // 2) 一走進勞改工廠立刻關門上鎖，必須挖礦交差才能再開門
  if (inside && !f.inmateMode && !f.handedIn) {
    startInmateSentence(f, false);
    res.doorChanged = true;
    res.lockedOnEntry = true;
    return res;
  }

  // 已交礦放行後走出廠房（離開門檻 0.55m 以上）：金庫大門自動關上並重置狀態
  const clearOfDoor =
    !inside &&
    (playerPos.z < f.center.z - FACTORY_HALF.z - 0.55 ||
      Math.hypot(playerPos.x - f.center.x, playerPos.z - (f.center.z - FACTORY_HALF.z)) > 2.2);
  if (f.handedIn && clearOfDoor) {
    f.handedIn = false;
    f.doorOpen = false;
    res.doorChanged = true;
    res.leftAfterRelease = true;
  } else if (!f.handedIn && !inside && f.doorOpen && Math.hypot(playerPos.x - f.center.x, playerPos.z - (f.center.z - FACTORY_HALF.z)) > 3.2) {
    // 即使不是服刑放行，離開門口一段距離後金庫大門也會自動關上
    f.doorOpen = false;
    res.doorChanged = true;
  }

  // 3) 門口衛兵揮棍動畫衰減
  for (const g of f.guards) {
    if (g.swingTimer > 0) g.swingTimer = Math.max(0, g.swingTimer - dt);
  }
  if (f.guardBeatCd > 0) f.guardBeatCd = Math.max(0, f.guardBeatCd - dt);

  // 4) 服刑中發呆監控與星際衛兵行動
  if (isWalkMode && f.inmateMode) {
    if (playerMoving) {
      f.idleSec = 0;
      f.idleWarned = false;
    } else {
      f.idleSec += dt;
      if (!f.idleWarned && f.idleSec >= IDLE_WARN_SEC) {
        f.idleWarned = true;
        res.idleAlert = true;
      }
    }

    const px = playerPos.x - f.center.x;
    const pz = playerPos.z - f.center.z;
    const chasing = f.guardAggro;
    const punishingIdle = !chasing && f.idleSec >= IDLE_BEAT_SEC;

    for (let i = 0; i < f.guards.length; i++) {
      const g = f.guards[i]!;
      const active = chasing || (punishingIdle && i === 0);
      const tx = active ? px : g.homeX;
      const tz = active ? pz : g.homeZ;
      const dx = tx - g.x;
      const dz = tz - g.z;
      const dist = Math.hypot(dx, dz);
      const stopDist = active ? 0.68 : 0.04;
      const speed = chasing ? 2.45 : punishingIdle ? 1.65 : 1.5;

      if (dist > stopDist) {
        const step = Math.min(dist - stopDist, speed * dt);
        g.x += (dx / dist) * step;
        g.z += (dz / dist) * step;
        g.face = Math.atan2(dx, dz);
      } else if (active) {
        g.face = Math.atan2(dx, dz);
        if (f.guardBeatCd <= 0) {
          g.swingTimer = 0.45;
          if (chasing) {
            res.batonDamage = 42;
            res.batonReason = 'aggro';
            f.guardBeatCd = 0.85;
          } else {
            res.batonDamage = 12;
            res.batonReason = 'idle';
            f.guardBeatCd = 2.4;
          }
        }
      } else {
        g.face = g.homeX < 0 ? 0.22 : -0.22;
      }
    }
  } else {
    // 非服刑中：衛兵退回門口站崗
    for (const g of f.guards) {
      const dx = g.homeX - g.x;
      const dz = g.homeZ - g.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.04) {
        const step = Math.min(dist, 1.5 * dt);
        g.x += (dx / dist) * step;
        g.z += (dz / dist) * step;
        g.face = Math.atan2(dx, dz);
      } else {
        g.face = g.homeX < 0 ? 0.22 : -0.22;
      }
    }
  }

  return res;
}
