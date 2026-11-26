// 勇者地下城（S190）：第一人稱奇幻 2.5D Raycasting 地牢共用型別與常數

export type TileType =
  | 0 // 空地
  | 1 // 石磚牆
  | 2 // 青苔石磚牆
  | 3 // 符文石柱牆
  | 4 // 一般木門
  | 5 // 紅寶石鎖門
  | 6 // 藍寶石鎖門
  | 7 // 黃金鎖門
  | 8; // 傳送門出口牆

export type WeaponId = 'sword' | 'staff' | 'crossbow' | 'grimoire';
export type KeyColor = 'red' | 'blue' | 'gold';
export type EnemyKind = 'slime' | 'goblin' | 'skeleton' | 'gargoyle' | 'fallen_hero';
export type PickupKind =
  | 'hp'
  | 'mp'
  | 'armor'
  | 'key_red'
  | 'key_blue'
  | 'key_gold'
  | 'chest_crossbow'
  | 'chest_grimoire'
  | 'chest_loot';

export interface WeaponDef {
  id: WeaponId;
  slot: 1 | 2 | 3 | 4;
  name: string;
  mpCost: number;
  damage: number;
  range: number;
  cooldown: number;
  pellets: number;
  spread: number;
  splash: number;
  speed: number; // 0 = 近戰即時判定
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  sword: {
    id: 'sword',
    slot: 1,
    name: '勇者短劍',
    mpCost: 0,
    damage: 36,
    range: 1.9,
    cooldown: 0.34,
    pellets: 1,
    spread: 0,
    splash: 0,
    speed: 0,
  },
  staff: {
    id: 'staff',
    slot: 2,
    name: '烈焰法杖',
    mpCost: 2,
    damage: 32,
    range: 16,
    cooldown: 0.32,
    pellets: 1,
    spread: 0,
    splash: 0,
    speed: 11.5,
  },
  crossbow: {
    id: 'crossbow',
    slot: 3,
    name: '秘銀散射弩',
    mpCost: 4,
    damage: 20,
    range: 12,
    cooldown: 0.68,
    pellets: 5,
    spread: 0.24,
    splash: 0,
    speed: 14,
  },
  grimoire: {
    id: 'grimoire',
    slot: 4,
    name: '雷霆魔導書',
    mpCost: 8,
    damage: 78,
    range: 18,
    cooldown: 0.85,
    pellets: 1,
    spread: 0,
    splash: 2.3,
    speed: 10.5,
  },
};

export const WEAPON_ORDER: WeaponId[] = ['sword', 'staff', 'crossbow', 'grimoire'];

export interface FormerHero {
  id: number;
  name: string;
  sprite: string;
}

export interface DoorState {
  x: number;
  y: number;
  tile: 4 | 5 | 6 | 7;
  open: number; // 0 關閉 ~ 1 全開
  opening: boolean;
  unlocked: boolean;
  closeTimer: number;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  name: string;
  sprite?: string; // fallen_hero 使用勇者雕像園的角色精靈
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackRange: number;
  ranged: boolean;
  attackCooldown: number;
  hurtTimer: number;
  animT: number;
  alert: boolean;
  dead: boolean;
  deathTimer: number;
  elite: boolean;
}

export interface PickupState {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  collected: boolean;
}

export interface ProjectileState {
  id: number;
  fromPlayer: boolean;
  kind: 'fireball' | 'bolt' | 'thunder' | 'enemy_orb' | 'ghost_orb';
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  splash: number;
  life: number;
}

export interface SparkFx {
  x: number;
  y: number;
  kind: 'spark' | 'smoke' | 'ghost';
  age: number;
  duration: number;
}

export interface TorchPos {
  x: number;
  y: number;
}

export interface RoomRect {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

export interface FloorMap {
  floor: number;
  width: number;
  height: number;
  grid: TileType[][];
  explored: boolean[][];
  doors: DoorState[];
  torches: TorchPos[];
  rooms: RoomRect[];
  spawn: { x: number; y: number; angle: number };
  exit: { x: number; y: number };
  enemies: EnemyState[];
  pickups: PickupState[];
}

export interface PlayerState {
  x: number;
  y: number;
  angle: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  armor: number;
  maxArmor: number;
  weapon: WeaponId;
  unlockedWeapons: Record<WeaponId, boolean>;
  keys: Record<KeyColor, boolean>;
  attackTimer: number;
  attackAnim: number; // 0..1 揮動或施法動畫
  hurtFlash: number;
  pickupFlash: number;
  bobPhase: number;
  bobAmount: number;
  dead: boolean;
}

export interface DungeonMessage {
  text: string;
  color: string;
  ttl: number;
}

export type DungeonSoundEvent =
  | 'sword'
  | 'fireball'
  | 'crossbow'
  | 'thunder'
  | 'hit'
  | 'enemyDie'
  | 'eliteDie'
  | 'playerHurt'
  | 'door'
  | 'locked'
  | 'pickup'
  | 'unlockWeapon'
  | 'stairs'
  | 'gameOver';

export interface DungeonRunEntry {
  playerName: string;
  floor: number;
  kills: number;
  durationSec: number;
  outcome: 'died' | 'retreat';
  at: string;
}

export interface DungeonRecord {
  bestFloor: number;
  bestKills: number;
  totalRuns?: number;
  history?: DungeonRunEntry[];
}

export interface DungeonInput {
  forward: number; // -1..1
  strafe: number; // -1..1
  turn: number; // 鍵盤或滑鼠轉向弧度增量
  attack: boolean;
  interact: boolean;
  selectWeapon: WeaponId | null;
}

export interface DungeonRun {
  seed: number;
  floor: number;
  kills: number;
  time: number;
  map: FloorMap;
  player: PlayerState;
  projectiles: ProjectileState[];
  effects: SparkFx[];
  messages: DungeonMessage[];
  sounds: DungeonSoundEvent[];
  formerHeroes: FormerHero[];
  nextId: number;
  floorTransition: number; // >0 時顯示換層淡出淡入
  record: DungeonRecord;
}

export const MAX_HP = 100;
export const MAX_MP = 80;
export const MAX_ARMOR = 100;
export const PLAYER_RADIUS = 0.28;

export const isWallTile = (t: TileType): boolean => t === 1 || t === 2 || t === 3 || t === 8;
export const isDoorTile = (t: TileType): t is 4 | 5 | 6 | 7 => t === 4 || t === 5 || t === 6 || t === 7;

export function doorKeyColor(tile: 4 | 5 | 6 | 7): KeyColor | null {
  if (tile === 5) return 'red';
  if (tile === 6) return 'blue';
  if (tile === 7) return 'gold';
  return null;
}

export const KEY_LABELS: Record<KeyColor, string> = {
  red: '紅寶石鑰匙',
  blue: '藍寶石鑰匙',
  gold: '黃金鑰匙',
};
