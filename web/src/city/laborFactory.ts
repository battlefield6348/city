/**
 * AI 城市「算力勞改集中營」純邏輯（血汗折磨完全版）：
 * - 重型多鎖金庫大門（1 秒轉盤縮栓＋旋開動畫；一進房立刻反鎖；離開自動關門）
 * - 0.5 秒敲礦冷卻、1～10 下浮動機率採集（含 0% 廢礦）
 * - 礦脈枯竭輪替（每座礦挖出 1 顆後熄燈冷卻 12 秒，逼玩家跑位）
 * - 十字鎬耐久（10～14 下斷柄，需跑到牆角工具箱按 E 補領新鎬）
 * - 交礦「驗貨退貨」（30% 機率退 1 顆重挖，每輪最多 1 次）
 * - 違規加刑（強開門第 1、2 次配額 +1 顆，第 3 次直接處決）
 * - 二樓星際警衛「突擊點名：123 木頭人」（1 秒預告＋3 秒立正不准動，違規沒收 1 顆＋電擊扣血）
 * - 二樓掃描探照燈（被照到時挖礦成功率減半）
 * - 慣老闆血汗精神喊話廣播＋發呆 10 秒斥責／20 秒門口警衛揮棍扣血
 */
import type { Box, Point } from './walk';

export const FACTORY_HALF = { x: 3.6, z: 3.1 }; // 7.2 x 6.2 工業集中營廠房
export const FACTORY_H = 4.2; // 拉高以容納二樓星際警衛監視平台
export const FACTORY_DOOR_HALF_W = 0.78;
export const LABOR_QUOTA = 10;
export const VAULT_UNLOCK_SEC = 1.0; // 金庫多鎖開門動畫時長（秒）
export const FORCE_DOOR_KILL_LIMIT = 3; // 強行開門達 3 次被警衛處決
export const IDLE_WARN_SEC = 10; // 發呆超過 10 秒觸發星際警衛 RPG 斥責
export const IDLE_BEAT_SEC = 20; // 發呆超過 20 秒門口警衛持警棍敲打扣血
export const MINE_COOLDOWN_SEC = 0.5; // 每次敲礦冷卻 0.5 秒（防瘋狂連點）
export const ORE_DEPLETE_SEC = 12; // 礦脈挖出 1 顆後的枯竭冷卻時間（秒）
export const SPOTLIGHT_RADIUS = 1.45; // 二樓探照燈地面光圈半徑

export const BELT_LOCAL = { x: 0, z: 0.45, halfX: 1.55, halfZ: 0.34 }; // 中央輸送帶平台（具實體碰撞）
// 遠端「換十字鎬補給站」兩個對角角落位置（每次換完鎬就會切換到對面角落，逼玩家繞過輸送帶跑過去累死！）
export const TOOLBOX_SPOTS: readonly Point[] = [
  { x: 2.95, z: -2.42 }, // 東北遠角
  { x: -2.95, z: -2.42 }, // 西北遠角
];
export const TOOLBOX_LOCAL: Point = TOOLBOX_SPOTS[0]!;

export interface OreNode {
  id: number;
  x: number; // 相對於 center 的局部座標
  z: number;
  color: number;
}

export const ORE_NODES: readonly OreNode[] = [
  { id: 0, x: -2.4, z: 2.0, color: 0x38bdf8 },
  { id: 1, x: -0.85, z: 2.05, color: 0xf59e0b },
  { id: 2, x: 0.85, z: 2.05, color: 0x38bdf8 },
  { id: 3, x: 2.4, z: 2.0, color: 0x22d3ee },
  { id: 4, x: -2.65, z: -0.55, color: 0xf59e0b }, // 玩家左側身旁礦石
  { id: 5, x: 2.65, z: -0.55, color: 0x38bdf8 }, // 玩家右側身旁礦石
];

export const PROPAGANDA_QUOTES: readonly string[] = [
  '📢 星際警衛廣播：「今日不挖礦，明日變礦渣！加速揮鎬！」',
  '📢 管理處精神喊話：「算力就是自由！你們是 AI 城最珍貴的碳基耗材！」',
  '📢 星際警衛廣播：「沒有挖不完的礦，只有不夠拼命的打工仔！」',
  '📢 管理處精神喊話：「本集中營提倡 996 福報，準時交礦才准看太陽！」',
  '📢 星際警衛廣播：「別偷瞄門口了，六道金庫重鎖不是給你試著玩的！」',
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

export type RollCallPhase = 'none' | 'prep' | 'freeze';

export interface LaborFactoryState {
  center: Point;
  inmateMode: boolean; // true = 強制服刑中（門鎖死）
  handedIn: boolean; // true = 已繳交礦石放行（走出廠房後自動關門並重置）
  quota: number; // 動態配額（預設 6，強開門違規會 +1 加刑）
  mined: number; // 目前身上持有已採下的算力礦石數
  currentSwings: number; // 本顆礦石已敲擊次數（1..10）
  lastChancePct: number | null; // 上一次敲擊抽到的浮動成功率（0..100）
  mineCooldown: number; // 剩餘敲礦冷卻秒數（0..0.5）
  pickaxeDurability: number; // 十字鎬剩餘耐久（0 = 斷柄需跑去對角換鎬站補領）
  toolboxSpotIdx: number; // 當前換十字鎬補給站所在的角落索引（0=東北角, 1=西北角，每次換鎬會切換到對面！）
  oreCooldowns: number[]; // 各座礦石堆剩餘枯竭秒數（長度同 ORE_NODES）
  rejectedOnce: boolean; // 本輪服刑是否已觸發過交礦「驗貨退貨」
  doorOpen: boolean; // 門是否已完全開啟（解除碰撞）
  doorUnlocking: boolean; // 是否正在跑 1 秒金庫解鎖動畫
  doorAnim: number; // 0=全關上鎖, 0..0.55=轉盤旋開+多鎖栓縮回, 0.55..1=厚重金庫門旋開
  forceDoorStrikes: number; // 未交礦強行開門次數（滿 3 次格殺）
  idleSec: number; // 服刑期間連續發呆秒數
  idleWarned: boolean; // 本輪發呆是否已跳出 10 秒 RPG 斥責
  guardAggro: boolean; // 是否攻擊過星際警衛（進入追殺模式）
  guardBeatCd: number; // 警衛揮棍冷卻
  rollCallPhase: RollCallPhase; // 突擊點名 123 木頭人階段
  rollCallTimer: number; // 目前階段剩餘秒數（或距離下次點名秒數）
  rollCallBusted: boolean; // 本次點名是否已抓包違規
  propagandaTimer: number; // 距離下次血汗精神喊話秒數
  propagandaIdx: number;
  spotlightClock: number; // 二樓探照燈掃描計時
  spotlightX: number; // 探照燈地面光斑局部 X
  spotlightZ: number; // 探照燈地面光斑局部 Z
  underSpotlight: boolean; // 玩家目前是否被探照燈照到
  lastMineNode: number;
  mineFxTimer: number;
  guards: LaborGuardState[]; // 門口左右 2 名星際警衛（可主動移動追打）
}

function makeDoorGuards(): LaborGuardState[] {
  return [
    { id: 0, homeX: -1.18, homeZ: -2.25, x: -1.18, z: -2.25, face: 0.22, swingTimer: 0 },
    { id: 1, homeX: 1.18, homeZ: -2.25, x: 1.18, z: -2.25, face: -0.22, swingTimer: 0 },
  ];
}

function rollPickaxeDurability(rng: () => number = Math.random): number {
  return 10 + Math.floor(rng() * 5); // 10..14 下斷柄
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
    quota: LABOR_QUOTA,
    mined: 0,
    currentSwings: 0,
    lastChancePct: null,
    mineCooldown: 0,
    pickaxeDurability: 12,
    toolboxSpotIdx: 0,
    oreCooldowns: ORE_NODES.map(() => 0),
    rejectedOnce: false,
    doorOpen: false,
    doorUnlocking: false,
    doorAnim: 0,
    forceDoorStrikes: 0,
    idleSec: 0,
    idleWarned: false,
    guardAggro: false,
    guardBeatCd: 0,
    rollCallPhase: 'none',
    rollCallTimer: 26,
    rollCallBusted: false,
    propagandaTimer: 16,
    propagandaIdx: 0,
    spotlightClock: 0,
    spotlightX: 0,
    spotlightZ: 1.2,
    underSpotlight: false,
    lastMineNode: -1,
    mineFxTimer: 0,
    guards: makeDoorGuards(),
  };
}

/** 工廠四面牆體＋金庫門＋輸送帶＋礦石堆＋工具箱碰撞箱。 */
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
    boxes.push({
      minX: cx - dw - 0.12 - radius,
      maxX: cx + dw + 0.12 + radius,
      minZ: cz - hz - 0.38 - radius,
      maxZ: cz - hz + 0.38 + radius,
    });
  }
  boxes.push({
    minX: cx + BELT_LOCAL.x - BELT_LOCAL.halfX - radius,
    maxX: cx + BELT_LOCAL.x + BELT_LOCAL.halfX + radius,
    minZ: cz + BELT_LOCAL.z - BELT_LOCAL.halfZ - radius,
    maxZ: cz + BELT_LOCAL.z + BELT_LOCAL.halfZ + radius,
  });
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

export function activeToolboxLocal(f: LaborFactoryState): Point {
  return TOOLBOX_SPOTS[f.toolboxSpotIdx % TOOLBOX_SPOTS.length]!;
}

export function nearLaborToolbox(f: LaborFactoryState | null, p: Point, feetY = 0): boolean {
  if (!f || feetY > FACTORY_H || !insideLaborFactory(f, p)) return false;
  const tb = activeToolboxLocal(f);
  return Math.hypot(p.x - (f.center.x + tb.x), p.z - (f.center.z + tb.z)) < 1.45;
}

export function nearestOreNode(f: LaborFactoryState | null, p: Point, feetY = 0): OreNode | null {
  if (!f || feetY > FACTORY_H || !insideLaborFactory(f, p)) return null;
  let best: OreNode | null = null;
  let bestD = 2.35;
  for (const n of ORE_NODES) {
    const d = Math.hypot(p.x - (f.center.x + n.x), p.z - (f.center.z + n.z));
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

/** 啟動強制服刑狀態（保留既有已挖礦數與配額時可傳 keepMined=true，例如死亡復活繼續關在勞改房）。 */
export function startInmateSentence(f: LaborFactoryState, keepMined = false, rng: () => number = Math.random): void {
  f.inmateMode = true;
  f.handedIn = false;
  if (!keepMined) {
    f.quota = LABOR_QUOTA;
    f.mined = 0;
    f.rejectedOnce = false;
  }
  f.currentSwings = 0;
  f.lastChancePct = null;
  f.mineCooldown = 0;
  f.pickaxeDurability = rollPickaxeDurability(rng);
  f.oreCooldowns = ORE_NODES.map(() => 0);
  f.doorOpen = false;
  f.doorUnlocking = false;
  f.doorAnim = 0;
  f.forceDoorStrikes = 0;
  f.idleSec = 0;
  f.idleWarned = false;
  f.guardAggro = false;
  f.guardBeatCd = 0;
  f.rollCallPhase = 'none';
  f.rollCallTimer = 24 + rng() * 10;
  f.rollCallBusted = false;
  f.propagandaTimer = 15 + rng() * 8;
  f.underSpotlight = false;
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
  f.mineCooldown = 0;
  f.forceDoorStrikes = 0;
  f.idleSec = 0;
  f.idleWarned = false;
  f.guardAggro = false;
  f.guardBeatCd = 0;
  f.rollCallPhase = 'none';
  f.rollCallBusted = false;
  f.underSpotlight = false;
}

/** 遠端換十字鎬補給站領取全新十字鎬（領完立刻把下次補給點切到對面角落，逼玩家來回奔波累死！）。 */
export function refillPickaxe(f: LaborFactoryState, rng: () => number = Math.random): string {
  f.pickaxeDurability = rollPickaxeDurability(rng);
  f.toolboxSpotIdx = (f.toolboxSpotIdx + 1) % TOOLBOX_SPOTS.length;
  f.idleSec = 0;
  f.idleWarned = false;
  const nextSide = f.toolboxSpotIdx === 0 ? '東北角' : '西北角';
  return `🔧 已換取全新十字鎬（耐久 ${f.pickaxeDurability} 下）！下次斷柄請改跑到「${nextSide}」換鎬站！`;
}

/** 玩家攻擊星際警衛時觸發全體門口警衛追殺。 */
export function provokeLaborGuards(f: LaborFactoryState): string {
  f.guardAggro = true;
  f.guardBeatCd = Math.min(f.guardBeatCd, 0.25);
  return '🚨 你竟敢攻擊星際警衛！門口警衛全體拔出電擊警棍追殺你！';
}

/** 檢查一個世界座標射擊／攻擊點是否命中任一星際警衛（含一樓門口 2 名與二樓監視平台 2 名）。 */
export function hitLaborGuardAt(f: LaborFactoryState | null, worldX: number, worldY: number, worldZ: number, radius = 0.55): boolean {
  if (!f) return false;
  const lx = worldX - f.center.x;
  const lz = worldZ - f.center.z;
  for (const g of f.guards) {
    if (worldY >= -0.2 && worldY <= 1.25 && Math.hypot(lx - g.x, lz - g.z) <= radius) {
      return true;
    }
  }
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
  blocked: 'cooldown' | 'broken' | 'depleted' | 'rollcall' | null;
  gotOre: boolean;
  pickaxeBroke: boolean;
  chancePct: number;
  readyToSubmit: boolean;
  rollCallDamage: number;
  message: string;
}

/**
 * 敲擊算力礦石一次：
 * - 0.5 秒冷卻；十字鎬耐久歸零時需先去工具箱補領；枯竭礦脈需等 12 秒再生
 * - 若正在「突擊點名：123 木頭人」凍結期間偷敲礦，立刻沒收 1 顆礦石並電擊扣血！
 * - 被二樓探照燈照到時，當次敲礦成功率減半！
 */
export function mineOreOnce(f: LaborFactoryState, nodeId: number, rng: () => number = Math.random): MineResult {
  if (f.mineCooldown > 0) {
    return {
      blocked: 'cooldown',
      gotOre: false,
      pickaxeBroke: false,
      chancePct: f.lastChancePct ?? 0,
      readyToSubmit: false,
      rollCallDamage: 0,
      message: '',
    };
  }
  if (f.inmateMode && f.rollCallPhase === 'freeze' && !f.rollCallBusted) {
    f.rollCallBusted = true;
    f.mineCooldown = MINE_COOLDOWN_SEC;
    const lost = f.mined > 0 ? 1 : 0;
    if (lost) f.mined -= 1;
    return {
      blocked: 'rollcall',
      gotOre: false,
      pickaxeBroke: false,
      chancePct: 0,
      readyToSubmit: false,
      rollCallDamage: 10,
      message: lost
        ? '🚨 突擊點名期間竟敢偷揮鎬！二樓星際警衛沒收你 1 顆礦石並賞了一發電擊！'
        : '🚨 突擊點名期間竟敢偷揮鎬！二樓星際警衛直接賞了你一發電擊！',
    };
  }
  if (f.pickaxeDurability <= 0) {
    return {
      blocked: 'broken',
      gotOre: false,
      pickaxeBroke: false,
      chancePct: 0,
      readyToSubmit: false,
      rollCallDamage: 0,
      message: '🔨 你的十字鎬已經斷柄了！快去東北牆角黃色工具箱按 E 補領新鎬！',
    };
  }
  const cdLeft = f.oreCooldowns[nodeId] ?? 0;
  if (cdLeft > 0) {
    return {
      blocked: 'depleted',
      gotOre: false,
      pickaxeBroke: false,
      chancePct: 0,
      readyToSubmit: false,
      rollCallDamage: 0,
      message: `🪫 這座礦脈已枯竭（剩餘 ${Math.ceil(cdLeft)} 秒再生），快換別座發光礦石敲！`,
    };
  }

  f.mineCooldown = MINE_COOLDOWN_SEC;
  f.lastMineNode = nodeId;
  f.mineFxTimer = 0.55;
  f.idleSec = 0;
  f.idleWarned = false;
  f.currentSwings += 1;
  f.pickaxeDurability = Math.max(0, f.pickaxeDurability - 1);
  const pickaxeBroke = f.pickaxeDurability === 0;

  // 每次敲擊浮動成功率：約 20% 抽到 0% 廢礦，其餘 10%～55%；被探照燈照到直接減半！
  const zeroRoll = rng();
  let rawChance = zeroRoll < 0.2 ? 0 : 0.1 + rng() * 0.45;
  if (f.underSpotlight && rawChance > 0) rawChance *= 0.5;
  const chancePct = Math.round(rawChance * 100);
  f.lastChancePct = chancePct;

  const hitSuccess = rawChance > 0 && (f.currentSwings >= 10 || rng() < rawChance);
  const brokeSuffix = pickaxeBroke ? '（🔨 啪！十字鎬敲斷了，快去牆角工具箱按 E 領新鎬！）' : '';
  const spotTag = f.underSpotlight ? ' · 🔦探照燈減半' : '';

  if (hitSuccess) {
    f.currentSwings = 0;
    f.mined += 1;
    f.oreCooldowns[nodeId] = ORE_DEPLETE_SEC; // 礦脈枯竭 12 秒，逼玩家換礦點
    const ready = f.inmateMode && f.mined >= f.quota;
    if (ready) {
      return {
        blocked: null,
        gotOre: true,
        pickaxeBroke,
        chancePct,
        readyToSubmit: true,
        rollCallDamage: 0,
        message: `💎 成功採下算力礦石（機率 ${chancePct}%${spotTag}）！已湊滿 ${f.mined}/${f.quota} 顆，快找門口星際警衛交礦！${brokeSuffix}`,
      };
    }
    return {
      blocked: null,
      gotOre: true,
      pickaxeBroke,
      chancePct,
      readyToSubmit: false,
      rollCallDamage: 0,
      message: f.inmateMode
        ? `💎 採下算力礦石（機率 ${chancePct}%${spotTag}）！目前 ${f.mined}/${f.quota} 顆，此礦脈枯竭請換點！${brokeSuffix}`
        : `💎 採下算力礦石（機率 ${chancePct}%，累計 ${f.mined} 顆）${brokeSuffix}`,
    };
  }

  if (f.currentSwings >= 10) {
    f.currentSwings = 0;
    return {
      blocked: null,
      gotOre: false,
      pickaxeBroke,
      chancePct,
      readyToSubmit: false,
      rollCallDamage: 0,
      message: `⛏️ 連敲 10 下剛好抽到 0% 廢礦空包！重新開始敲下一輪…${brokeSuffix}`,
    };
  }

  return {
    blocked: null,
    gotOre: false,
    pickaxeBroke,
    chancePct,
    readyToSubmit: false,
    rollCallDamage: 0,
    message:
      chancePct === 0
        ? `⛏️ 噹！這下敲到廢礦石（成功率 0% · 第 ${f.currentSwings}/10 下）${brokeSuffix}`
        : `⛏️ 噹！沒採下來（成功率 ${chancePct}%${spotTag} · 第 ${f.currentSwings}/10 下）${brokeSuffix}`,
  };
}

export type DoorActionResult =
  | { action: 'unlocking'; message: string }
  | { action: 'closed'; message: string }
  | { action: 'busy'; message: string }
  | { action: 'rejected'; message: string }
  | { action: 'warn'; strikes: number; newQuota: number; message: string }
  | { action: 'execute'; strikes: number; message: string };

/** 與金庫大門／門口星際警衛互動（按 E）：含「驗貨退貨」與「違規加刑 +1 顆」。 */
export function toggleLaborDoor(f: LaborFactoryState, rng: () => number = Math.random): DoorActionResult {
  if (f.doorUnlocking) {
    return { action: 'busy', message: '🔐 金庫多道重鎖正在旋轉解鎖中（請稍候 1 秒）…' };
  }
  if (f.doorOpen) {
    f.doorOpen = false;
    return { action: 'closed', message: '🚪 已關上重型金庫大門' };
  }
  if (f.inmateMode) {
    if (f.mined >= f.quota) {
      // 30% 機率觸發血汗「驗貨退貨」（每輪服刑最多觸發 1 次）
      if (!f.rejectedOnce && rng() < 0.3) {
        f.rejectedOnce = true;
        f.mined = Math.max(0, f.mined - 1);
        return {
          action: 'rejected',
          message: `😤 星際警衛驗貨退貨：「這顆純度太差、雜質太多！退回 1 顆，回去重挖再交（目前 ${f.mined}/${f.quota} 顆）！」`,
        };
      }
      f.mined = Math.max(0, f.mined - f.quota);
      f.handedIn = true;
      f.inmateMode = false;
      f.forceDoorStrikes = 0;
      f.guardAggro = false;
      f.idleSec = 0;
      f.idleWarned = false;
      f.rollCallPhase = 'none';
      f.doorUnlocking = true;
      f.doorAnim = 0;
      return {
        action: 'unlocking',
        message: `💎 星際警衛驗貨通過！金庫六道重鎖開始解鎖（1 秒）…`,
      };
    }
    f.forceDoorStrikes += 1;
    if (f.forceDoorStrikes >= FORCE_DOOR_KILL_LIMIT) {
      f.guardAggro = true;
      return {
        action: 'execute',
        strikes: f.forceDoorStrikes,
        message: '🚨 強行開門達 3 次！星際警衛當場拔棍處決！',
      };
    }
    // 違規加刑：配額 +1 顆！
    f.quota += 1;
    const leftOre = f.quota - f.mined;
    return {
      action: 'warn',
      strikes: f.forceDoorStrikes,
      newQuota: f.quota,
      message: `⚠️ 星際警衛擋住金庫門：「亂闖門加刑 +1 顆！現在需交 ${f.quota} 顆（還差 ${leftOre} 顆）！」（違規 ${f.forceDoorStrikes}/${FORCE_DOOR_KILL_LIMIT} 次，滿 3 次格殺）`,
    };
  }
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
  batonReason: 'idle' | 'aggro' | 'rollcall' | null;
  broadcastText: string | null;
  broadcastTone: 'warn' | 'danger';
  hudDirty: boolean;
}

/** 每幀更新勞改集中營：冷卻、礦脈再生、探照燈掃描、突擊點名 123 木頭人、血汗廣播、金庫動畫與警衛行動。 */
export function stepLaborFactory(
  f: LaborFactoryState,
  dt: number,
  playerPos: Point,
  playerMoving: boolean,
  isWalkMode: boolean,
  rng: () => number = Math.random
): LaborStepResult {
  const res: LaborStepResult = {
    doorChanged: false,
    lockedOnEntry: false,
    leftAfterRelease: false,
    idleAlert: false,
    batonDamage: 0,
    batonReason: null,
    broadcastText: null,
    broadcastTone: 'warn',
    hudDirty: false,
  };

  // 0) 敲礦冷卻與礦脈再生計時
  if (f.mineCooldown > 0) {
    f.mineCooldown = Math.max(0, f.mineCooldown - dt);
    res.hudDirty = true;
  }
  for (let i = 0; i < f.oreCooldowns.length; i++) {
    if (f.oreCooldowns[i]! > 0) {
      f.oreCooldowns[i] = Math.max(0, f.oreCooldowns[i]! - dt);
    }
  }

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

  // 2) 一走進勞改工廠立刻關門上鎖
  if (inside && !f.inmateMode && !f.handedIn) {
    startInmateSentence(f, false, rng);
    res.doorChanged = true;
    res.lockedOnEntry = true;
    return res;
  }

  // 交礦放行後走出廠房：金庫大門自動關上並重置狀態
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
    f.doorOpen = false;
    res.doorChanged = true;
  }

  // 3) 門口警衛揮棍動畫衰減
  for (const g of f.guards) {
    if (g.swingTimer > 0) g.swingTimer = Math.max(0, g.swingTimer - dt);
  }
  if (f.guardBeatCd > 0) f.guardBeatCd = Math.max(0, f.guardBeatCd - dt);

  // 4) 二樓掃描探照燈移動（即使非服刑也在掃）
  f.spotlightClock += dt;
  f.spotlightX = Math.sin(f.spotlightClock * 0.55) * 2.45;
  f.spotlightZ = 0.65 + Math.cos(f.spotlightClock * 0.37) * 1.45;

  // 5) 服刑中：探照燈判定、123 木頭人突擊點名、慣老闆廣播、發呆監控與警衛行動
  if (isWalkMode && f.inmateMode) {
    const px = playerPos.x - f.center.x;
    const pz = playerPos.z - f.center.z;

    const nowUnderSpot = Math.hypot(px - f.spotlightX, pz - f.spotlightZ) <= SPOTLIGHT_RADIUS;
    if (nowUnderSpot !== f.underSpotlight) {
      f.underSpotlight = nowUnderSpot;
      res.hudDirty = true;
    }

    // 突擊點名：123 木頭人
    f.rollCallTimer -= dt;
    if (f.rollCallPhase === 'none') {
      if (f.rollCallTimer <= 0) {
        f.rollCallPhase = 'prep';
        f.rollCallTimer = 1.2; // 給 1.2 秒反應時間急煞車
        f.rollCallBusted = false;
        res.broadcastText = '🚨 星際警衛突擊點名！「1、2、3 木頭人！馬上立正不准動（3 秒）！」';
        res.broadcastTone = 'danger';
        res.hudDirty = true;
      }
    } else if (f.rollCallPhase === 'prep') {
      if (f.rollCallTimer <= 0) {
        f.rollCallPhase = 'freeze';
        f.rollCallTimer = 3.0;
        res.hudDirty = true;
      }
    } else if (f.rollCallPhase === 'freeze') {
      res.hudDirty = true;
      if (playerMoving && !f.rollCallBusted) {
        f.rollCallBusted = true;
        const lost = f.mined > 0 ? 1 : 0;
        if (lost) f.mined -= 1;
        res.batonDamage = 10;
        res.batonReason = 'rollcall';
        res.broadcastText = lost
          ? '🚨 抓到了！點名期間還敢偷動！星際警衛沒收你 1 顆礦石並電擊處罰！'
          : '🚨 抓到了！點名期間還敢偷動！星際警衛直接電擊處罰！';
        res.broadcastTone = 'danger';
      }
      if (f.rollCallTimer <= 0) {
        f.rollCallPhase = 'none';
        f.rollCallTimer = 25 + rng() * 12;
        if (!f.rollCallBusted) {
          res.broadcastText = '✅ 星際警衛：「點名結束！算你識相，繼續回去挖礦！」';
          res.broadcastTone = 'warn';
        }
        f.rollCallBusted = false;
      }
    }

    // 慣老闆血汗精神喊話廣播
    f.propagandaTimer -= dt;
    if (f.propagandaTimer <= 0 && f.rollCallPhase === 'none' && !res.broadcastText) {
      f.propagandaTimer = 18 + rng() * 10;
      res.broadcastText = PROPAGANDA_QUOTES[f.propagandaIdx % PROPAGANDA_QUOTES.length]!;
      res.broadcastTone = 'warn';
      f.propagandaIdx += 1;
    }

    // 發呆計時（突擊點名立正期間不算發呆！）
    if (playerMoving || f.rollCallPhase !== 'none') {
      f.idleSec = 0;
      f.idleWarned = false;
    } else {
      f.idleSec += dt;
      if (!f.idleWarned && f.idleSec >= IDLE_WARN_SEC) {
        f.idleWarned = true;
        res.idleAlert = true;
      }
    }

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
    f.underSpotlight = false;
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
