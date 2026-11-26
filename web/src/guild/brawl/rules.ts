// 公會地下城橫向闖關（S190）的數值與規則（純函式）：升級、掉落、傷害、倒地、每段敵人、碎嘴。
export const SPECIALS = ['fire', 'thunder', 'whirl', 'shield'] as const;
export type Special = (typeof SPECIALS)[number];
export const UPGRADES = ['hp', 'atk', 'speed', 'special'] as const;
export type Upgrade = (typeof UPGRADES)[number];
/** atk、speed 是倍率；special 是絕招強化比例（範圍、傷害，護盾是持續時間）。 */
export interface Stats { maxHp: number; atk: number; speed: number; special: number }
export const BASE: Stats = { maxHp: 100, atk: 1, speed: 1, special: 0 };
export const STEP: Record<Upgrade, number> = { hp: 0.2, atk: 0.15, speed: 0.1, special: 0.2 };
export const CAP = { speed: 1.5, special: 1 };
export const UPGRADE_LABEL: Record<Upgrade, string> = { hp: '❤️ 體力', atk: '⚔️ 攻擊力', speed: '👟 移動速度', special: '✨ 絕招強化' };
export const SPECIAL_LABEL: Record<Special, string> = { fire: '🔥 火焰', thunder: '⚡ 雷電', whirl: '🌪️ 旋風', shield: '🛡️ 護盾' };
/** 絕招分支（使用者要求）：拿著卷軸按 S 切換。0／1 各是什麼招。 */
export type Variant = 0 | 1;
export const VARIANT_LABEL: Record<Special, [string, string]> = {
  fire: ['豪火球', '爆炎'], thunder: ['雷閃', '落雷'], whirl: ['旋風', '狂風'], shield: ['護盾', '治癒'],
};
/** 招式的打法：ball 射出火球〔碰到人或飛到最遠就爆炸，area 是爆炸半徑〕、line 往前一長條、around 身邊一圈、dash 人衝到停止點並打中間一排、guard 護盾、heal 補血、push 把畫面裡的敵人推向畫面兩邊（左邊的推到左緣、右邊的推到右緣）。 */
export const VARIANT_SHAPE: Record<Special, [Shape, Shape]> = {
  fire: ['ball', 'around'], thunder: ['dash', 'around'], whirl: ['around', 'push'], shield: ['guard', 'heal'],
};
export type Shape = 'ball' | 'line' | 'around' | 'dash' | 'guard' | 'heal' | 'push';

export const FRIENDLY = 0.3;
const VIEW_HALF = 160; // 半個畫面（sim.VIEW_W / 2；rules 不 import sim）
export const DROP = { minion: 0.1, barrel: 0.15, boss: 1 } as const;
export const DOWN_SECONDS = 15;
export const REVIVE_SECONDS = 2;
export const REVIVE_HP = 0.3;
export const RESPAWN_HP = 0.5;
export const DOWNS_TO_GHOST = 3;
export const GHOST_SPEED = 2;
export const PICK_SECONDS = 15;
export const MAX_PLAYERS = 4;
export const CHATTER_GAP = 3;
export const CHATTER = [
  '欸欸欸，打屁喔', '北七喔，我隊友欸', '你很故意捏', '齁～又來', '打那麼大力是在哈囉', '我會記住你的',
  '是在哭喔', '你手是借來的喔', '蛤？', '回公會你就知道', '下班不要走', '我要跟主管講',
];
export type Life = 'up' | 'down' | 'ghost';

export const isBoss = (stage: number) => stage > 0 && stage % 5 === 0;

export function applyUpgrade(s: Stats, u: Upgrade, boss: boolean): Stats {
  const k = boss ? 2 : 1;
  const step = STEP[u] * k;
  switch (u) {
    case 'hp': return { ...s, maxHp: Math.round(s.maxHp + BASE.maxHp * step) };
    case 'atk': return { ...s, atk: s.atk + step };
    case 'speed': return { ...s, speed: Math.min(CAP.speed, s.speed + step) };
    case 'special': return { ...s, special: Math.min(CAP.special, s.special + step) };
  }
}

/** 不重複抽 3 個；已到上限的不抽（不夠 3 個就少給）。 */
export function rollUpgrades(s: Stats, rand: () => number): Upgrade[] {
  const pool = UPGRADES.filter((u) => !(u === 'speed' && s.speed >= CAP.speed) && !(u === 'special' && s.special >= CAP.special));
  const out: Upgrade[] = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length) % pool.length, 1)[0]!);
  return out;
}

export function rollDrop(src: keyof typeof DROP, rand: () => number): Special | null {
  if (rand() >= DROP[src]) return null;
  return SPECIALS[Math.floor(rand() * SPECIALS.length) % SPECIALS.length]!;
}

export function hit(base: number, atk: number, friendly: boolean): number {
  return Math.max(1, Math.round(base * atk * (friendly ? FRIENDLY : 1)));
}

/** 絕招威力：range 像素（dash 是衝多遠）、damage 每次、seconds 持續（護盾的強化加在 seconds）、heal 補最大血量的幾成。 */
export function specialPower(k: Special, bonus: number, v: Variant = 0): { range: number; damage: number; seconds: number; heal: number; area: number } {
  const m = 1 + bonus;
  const p = (range: number, damage: number, seconds = 0.5, heal = 0, area = 0) => ({ range, damage, seconds, heal, area });
  switch (`${k}${v}`) {
    case 'fire0': return p(180 * m, 40 * m, 0.5, 0, 48 * m); // 豪火球：飛 range 遠，爆炸半徑 area
    case 'fire1': return p(56 * m, 45 * m); // 爆炎：範圍小、傷害高
    case 'thunder0': return p(130 * m, 60 * m); // 雷閃：衝過去，中間一排巨量傷害
    case 'thunder1': return p(150 * m, 25 * m); // 落雷：傷害一般、範圍廣
    case 'whirl0': return p(48 * m, 20 * m, 1);
    case 'whirl1': return p(VIEW_HALF, 10 * m, 0.6); // 狂風：整個畫面，傷害低
    case 'shield0': return p(24, 10, 4 * m);
    default: return p(24, 0, 0.5, 0.35 * m); // 治癒
  }
}

/** 血條歸零：downs 是這段已經倒過幾次（不含這次）；第三次直接變幽靈。 */
export const zeroHp = (downs: number): Life => (downs + 1 >= DOWNS_TO_GHOST ? 'ghost' : 'down');
/** 沒有任何站著的人就結算（單人倒地即結算）。 */
export const wiped = (lives: Life[]) => !lives.includes('up');

export type EnemyKind = 'grunt' | 'thrower' | 'brute' | 'boss';
export interface Spawn { kind: EnemyKind; hp: number; dmg: number; speed: number }
const KIND: Record<EnemyKind, Omit<Spawn, 'kind'>> = {
  grunt: { hp: 30, dmg: 8, speed: 38 },
  thrower: { hp: 22, dmg: 6, speed: 32 },
  brute: { hp: 70, dmg: 14, speed: 26 },
  boss: { hp: 450, dmg: 18, speed: 30 },
};

export function stageSpawns(stage: number, players: number, rand: () => number): Spawn[] {
  const extra = Math.max(0, players - 1);
  const count = Math.round(Math.min(12, 3 + Math.floor(stage / 2)) * (1 + 0.5 * extra));
  const scale = 1 + 0.12 * (stage - 1);
  const kinds: EnemyKind[] = ['grunt', ...(stage >= 3 ? ['thrower' as const] : []), ...(stage >= 4 ? ['brute' as const] : [])];
  const make = (kind: EnemyKind): Spawn => {
    const b = KIND[kind];
    return { kind, hp: Math.round(b.hp * scale * (1 + 0.4 * extra)), dmg: Math.round(b.dmg * scale), speed: b.speed };
  };
  const out = Array.from({ length: count }, () => make(kinds[Math.floor(rand() * kinds.length) % kinds.length]!));
  if (isBoss(stage)) out.push(make('boss'));
  return out;
}

export const pickChatter = (rand: () => number) => Math.floor(rand() * CHATTER.length) % CHATTER.length;

/** 固定種子的亂數（主機換手時從快照的 seed 接著用）。 */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
