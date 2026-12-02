/** S199 擴充：13 種大豬款式、機率抽卡、多人線上編碼與按鍵提示（純邏輯）。 */
export type PigFormKind =
  | 'pink'
  | 'black'
  | 'green'
  | 'fire'
  | 'water'
  | 'wood'
  | 'fighter'
  | 'angel'
  | 'fairy'
  | 'lazy'
  | 'chubby'
  | 'ghost'
  | 'gold';

export type PigSkillKind = 'fire' | 'water' | 'leaf' | 'haunt' | 'venom' | 'cash' | 'standpunch' | 'fairy';
export type PigPostureKind = 'puddle' | 'woodsit' | 'lazysleep' | 'chant' | 'rage' | 'swear' | 'stand' | 'mist';
export type PigWireCode = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

const KIND_TO_WIRE: Record<PigFormKind, PigWireCode> = {
  pink: 1,
  gold: 2,
  black: 3,
  green: 4,
  fire: 5,
  water: 6,
  wood: 7,
  fighter: 8,
  angel: 9,
  fairy: 10,
  lazy: 11,
  chubby: 12,
  ghost: 13
};

const WIRE_TO_KIND: Record<number, PigFormKind> = {
  1: 'pink',
  2: 'gold',
  3: 'black',
  4: 'green',
  5: 'fire',
  6: 'water',
  7: 'wood',
  8: 'fighter',
  9: 'angel',
  10: 'fairy',
  11: 'lazy',
  12: 'chubby',
  13: 'ghost'
};

export function packPigKind(kind: PigFormKind): PigWireCode {
  return KIND_TO_WIRE[kind];
}

export function parsePigKind(v: unknown): PigFormKind | undefined {
  return typeof v === 'number' && Number.isInteger(v) ? WIRE_TO_KIND[v] : undefined;
}

/**
 * 隨機抽取豬種（共 13 款）：
 * - 粉紅豬 31%（大機率）
 * - 黑／綠／火／水／木／格鬥／天使／妖精／懶／肥／幽靈 各 6%（共 66%）
 * - 黃金豬 3%（最稀有）
 */
export function rollPigForm(rng: () => number = Math.random): PigFormKind {
  const r = rng();
  if (r < 0.31) return 'pink';
  if (r < 0.37) return 'black';
  if (r < 0.43) return 'green';
  if (r < 0.49) return 'fire';
  if (r < 0.55) return 'water';
  if (r < 0.61) return 'wood';
  if (r < 0.67) return 'fighter';
  if (r < 0.73) return 'angel';
  if (r < 0.79) return 'fairy';
  if (r < 0.85) return 'lazy';
  if (r < 0.91) return 'chubby';
  if (r < 0.97) return 'ghost';
  return 'gold';
}

export const PIG_FORM_MSG: Record<PigFormKind, string> = {
  pink: '💨 砰！你變身成【粉紅大豬】了！（輸入 /pig 可重抽，/people 變回人類）🐷',
  black: '🖤💨 砰！你變身成帶著灰塵的【暗黑黑豬】了！🐷',
  green: '💚💨 滋滋！你變身成散發毒液微光的【劇毒綠豬】了！移動會留下毒液痕跡 ☠️',
  fire: '🔥💨 轟！你變身成怒氣沖沖的【火焰豬】了！按 X 噴火烤別的豬 🔥',
  water: '💧💨 嘩啦！你變身成【水豬】了！按 X 噴水槍 · 按 Z 腳下生出水窪 💦',
  wood: '🌿💨 沙沙！你變身成草系【木頭豬】了！按 X 飛葉快刀 · 按 Z 坐下長出更多葉子 🍃',
  fighter: '🥊💨 砰！你變身成腳穿拳擊手套的【格鬥豬】了！🥊',
  angel: '😇💨 叮！你變身成頭頂黃金光環的【天使豬】了！✨',
  fairy: '🧚💨 撲閃撲閃！你變身成背著白色翅膀的【妖精豬】了！🪽',
  lazy: '😴💨 哈欠～你變身成穿著睡衣戴睡帽的【懶豬】了… Zzz',
  chubby: '🐷💨 咚！你變身成圓滾滾肉嘟嘟的【肥豬】了！',
  ghost: '👻💨 呼～你變身成飄在半空的半透明【幽靈豬】了！🌫️',
  gold: '✨💨 傳說降臨（3%）！你變身成佛光普照的【黃金大豬】了！！🐷✨'
};

export const PIG_SKILL_HINT: Record<PigFormKind, string> = {
  pink: '🐷 粉紅大豬 · 輸入 /pig 重抽 · /people 變回人類',
  black: '🖤 黑豬 · 按 X 嘴巴飆髒話氣泡（你他媽%^&$@!）· /people 變回人類',
  green: '💚 毒系綠豬 · 長按 X 噴毒液攻擊 · 移動留毒液踩到扣血',
  fire: '🔥 火焰豬 · 長按 X 噴火烤別的豬 · 按 Z 全身發出怒火',
  water: '💧 水豬 · 長按 X 噴水槍攻擊 · 按 Z 生成魚游水窪（移動消失）',
  wood: '🌿 木頭豬 · 長按 X 飛葉快刀 · 按 Z 原地坐下長葉子',
  fighter: '🥊 格鬥豬 · 按 Z 召喚 JOJO 替身酷豬 · 按 X 替身豬腳連打攻擊',
  angel: '😇 天使豬 · 按 X 開關念佛經（旁人聽滿 5 秒直接超度）',
  fairy: '🧚 妖精豬 · 按 X 感染居民與其他豬變妖精豬 · 按 Z 開關白色毒霧（自己與小豬一起發霧中毒）',
  lazy: '😴 懶豬 · 按 Z 趴上枕頭睡覺（移動起身）· /people 變回人類',
  chubby: '🐷 肥豬（肉嘟嘟）· 輸入 /pig 重抽 · /people 變回人類',
  ghost: '👻 幽靈豬 · 空白鍵飛升 / D 下降 · 按 X 索命變幽靈豬（穿牆免傷）',
  gold: '✨ 傳說黃金豬（無敵不死）· 長按 X 噴鈔票砸人 · 被打也會掉錢滿地'
};
