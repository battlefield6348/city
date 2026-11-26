// 聖地參拜的角色動作（S38，純函式，不碰 Three.js）：拜、跪拜、合掌、持香三拜、擲筊。
// 同步只送「哪個動作、什麼時候開始（電腦時間）、種子」，別人照同一套公式自己播，晚進來的人從進行中的位置接著播；
// 擲筊的結果由種子決定（先決定結果再播動畫），面板顯示的跟大家看到落地的一樣。
// 角度都相對於模型的綁定姿勢（Kenney 角色只有 torso、head、arm-left／right、leg-left／right 整隻，沒有膝肘）。
import { throwJiao, type Jiao } from './mazu';
import { SACRED_SPOTS } from './sacredSpots';
import type { SiteKind } from './suburbs';

// bow 站著合掌鞠躬；kneel 跪下拜（山寺）；palms 合掌致意；incense 持香拜（媽祖廟）；jiao 擲筊；
// sit 盤坐在地上（金字塔打坐）、pew 坐在長椅上合掌（教堂祈禱）、moktak 盤坐敲木魚、beads 盤坐撥念珠（山寺）：一直坐到起身（scene.stopRite）或移動
// pray 站著合掌低頭祈禱、pewpray 坐在長椅上合掌祈禱（S38 使用者要祈禱跟坐長椅分開）；pew 是坐著、手放腿上
// lie 躺在沙灘躺椅上看海（S132）：上半身往後仰 LIE_RECLINE、腿往前伸，一直躺到起身
export const RITE_KINDS = ['bow', 'kneel', 'palms', 'incense', 'jiao', 'sit', 'pew', 'moktak', 'beads', 'pray', 'pewpray', 'paper', 'sweep', 'lie', 'cushion', 'bed', 'bench', 'shower'] as const;
// sweep 拿掃帚掃地（S50-7 打掃消通緝）：一直掃到這堆掃完或移動
// paper 燒金紙：雙手捧一疊金紙舉到胸前、往前送進金爐口（PAPER_RELEASE 離手），再收回
export type RiteKind = (typeof RITE_KINDS)[number];
export const MAX_BOWS = 9; // 一次最多連拜幾拜（別人送的 n 夾到這裡）

export interface Rite {
  kind: RiteKind;
  at: number; // 開始時間（電腦時間，秒）
  seed: number; // 擲筊的結果與拋法
  n: number; // 拜幾拜（kneel、incense）
}

// 線上格式：[動作, 開始時間（毫秒）, 種子, 拜幾拜]
export type RiteWire = [RiteKind, number, number, number];
export const packRite = (r: Rite): RiteWire => [r.kind, Math.round(r.at * 1000), r.seed, r.n];

/** 別人送的 rt（不可信）：動作不認得、時間或種子不是數字整個不收（null），拜數夾到 1～MAX_BOWS。 */
export function parseRite(data: unknown): Rite | null {
  if (!Array.isArray(data)) return null;
  const [kind, at, seed, n] = data as unknown[];
  if (!RITE_KINDS.includes(kind as RiteKind) || typeof at !== 'number' || !Number.isFinite(at) || at <= 0) return null;
  if (!Number.isInteger(seed) || (seed as number) < 0 || (seed as number) >= 2 ** 32) return null;
  const bows = Number.isInteger(n) ? Math.min(Math.max(n as number, 1), MAX_BOWS) : 1;
  return { kind: kind as RiteKind, at: at / 1000, seed: seed as number, n: bows };
}

// 時間軸（秒）
const BOW_SECONDS = 2.2;
const PALMS_SECONDS = 3.1;
const INCENSE_BOW = 1.25; // 持香每拜
const INCENSE_EDGE = 0.2; // 持香前後合手、放手
const KNEEL_BOW = 7; // 跪拜一拜：0.9 秒開始俯身、3 秒到底、停到 4.15 秒、6.2 秒回正
const KNEEL_REST = 0.7; // 兩拜之間停一下
const KNEEL_IN = 0.8; // 跪下、站起來各幾秒
export const SWEEP_PERIOD = 1.2; // 掃一下（掃過去再收回來）幾秒
const SWEEP_PUSH = 0.62; // 一下裡面掃過去（掃帚頭貼地）佔幾成，其餘是抬起來收回去

/**
 * 掃地的一下（使用者回報左右擺不像真的掃地）：真的掃地是一下一下往同一邊掃——掃帚頭貼地從右前方掃到左前方，
 * 抬起來一點再收回右邊。回傳 side（+1 右邊、−1 左邊，掃帚頭與腰扭到哪）與 lift（0 貼地、1 抬最高）。
 */
export function sweepStroke(t: number) {
  const u = (((t % SWEEP_PERIOD) + SWEEP_PERIOD) % SWEEP_PERIOD) / SWEEP_PERIOD;
  if (u < SWEEP_PUSH) return { side: 1 - 2 * nr(u / SWEEP_PUSH), lift: 0 };
  const k = (u - SWEEP_PUSH) / (1 - SWEEP_PUSH);
  return { side: -1 + 2 * nr(k), lift: Math.sin(k * Math.PI) };
}
const SIT_SECONDS = 3600; // 坐著：最多一小時，平常由起身結束
const SIT_IN = 0.8; // 坐下、站起來幾秒
// 盤坐時身體下沉幾成腿長：胯要留在拜墊（約 0.035 高）上面、腿有厚度——0.95 時腿和屁股都埋進地板（使用者回報被地板吃掉）
const SIT_SEAT = 0.6;
export const LIE_RECLINE = 1.05; // 躺椅上半身往後仰幾弧度（離垂直）
const LIE_SEAT = 0.55; // 躺椅坐下沉幾成腿長（屁股落在椅面 beachModel 的 LOUNGE_SEAT_Y 附近）
const JIAO_SECONDS = 6;
// 燒金紙（使用者要手上一疊、一張一張飛進去、最後手上才空）：PAPER_RELEASE 開始送第一張，之後每 PAPER_STAGGER 秒送一張，
// 每張飛 PAPER_FLY 秒進爐口；第一張進爐（PAPER_IN）火冒起來，最後一張進爐（PAPER_LAST）手上空了、手放下
export const PAPER_SHEETS = 16;
export const PAPER_RELEASE = 1.0;
export const PAPER_STAGGER = 0.17;
export const PAPER_FLY = 0.55;
export const PAPER_IN = PAPER_RELEASE + PAPER_FLY;
export const PAPER_LAST = PAPER_RELEASE + (PAPER_SHEETS - 1) * PAPER_STAGGER + PAPER_FLY;
const PAPER_SECONDS = PAPER_LAST + 0.8; // 擲筊：筊在地上停到這時候才收
const JIAO_BODY = 2.3; // 擲筊的手勢做完
export const JIAO_RELEASE = 1.25; // 筊離手
const JIAO_ROLL = 0.35; // 落地後翻滾、停穩
export const JIAO_LANDED = 2.3; // 兩片都停穩了（離手後約 0.7 秒落地再翻滾 0.35 秒），頭上冒結果

export function riteSeconds(r: Pick<Rite, 'kind' | 'n'>): number {
  switch (r.kind) {
    case 'bow':
      return BOW_SECONDS;
    case 'palms':
      return PALMS_SECONDS;
    case 'incense':
      return r.n * INCENSE_BOW + 2 * INCENSE_EDGE;
    case 'kneel':
      return 2 * KNEEL_IN + r.n * KNEEL_BOW + (r.n - 1) * KNEEL_REST;
    case 'jiao':
      return JIAO_SECONDS;
    case 'paper':
      return PAPER_SECONDS;
    case 'sit':
    case 'pew':
    case 'moktak':
    case 'beads':
    case 'pray':
    case 'pewpray':
    case 'sweep':
    case 'lie':
    case 'cushion':
    case 'bed':
    case 'bench':
    case 'shower':
      return SIT_SECONDS;
  }
}

/** 已經播完了（或時間在未來太遠：別人的電腦時間差太多，當沒在做）。 */
export const riteOver = (r: Rite, now: number) => now - r.at >= riteSeconds(r) || now - r.at < -2;

// 0～1 平滑（smootherstep），超出範圍夾住
const nr = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

// 某一刻的姿勢：上半身與手臂的角度、跪下的程度；weight 是蓋過原本動畫（idle）的比例
export interface RitePose {
  torso: number; // 往前彎（弧度）
  head: number; // 低頭
  armX: number; // 雙臂往前抬（負的是往前往上：−π/2 平舉）
  armIn: number; // 雙臂往身體中間合（合掌）
  kneel: number; // 0 站著、1 跪坐（身體下沉、腿往後折）
  sit: number; // 0 站著、1 坐著（腿往前伸）
  seat: number; // 坐下時身體下沉幾成腿長（地上盤坐比長椅低）
  weight: number;
  incense: boolean; // 手上拿香
}

const REST: RitePose = { torso: 0, head: 0, armX: 0, armIn: 0, kneel: 0, sit: 0, seat: 0, weight: 0, incense: false };
// 頭尾淡入淡出（從 idle 換過來不跳）
const edge = (t: number, d: number, w = 0.25) => Math.min(1, Math.max(0, t / w), Math.max(0, (d - t) / w));

// 跪拜一拜的深度（sansatemple 的時間軸）：u 是這一拜開始後幾秒
function kneelDepth(u: number) {
  if (u < 0.9 || u >= 6.2) return 0;
  if (u < 3) return nr((u - 0.9) / 2.1);
  if (u < 4.15) return 1;
  return 1 - nr((u - 4.15) / 2.05);
}

/** r 開始後 t 秒的姿勢；播完回到 weight 0。 */
export function ritePose(r: Pick<Rite, 'kind' | 'n'>, t: number): RitePose {
  const d = riteSeconds(r);
  if (t < 0 || t >= d) return REST;
  switch (r.kind) {
    case 'sit':
    case 'pew':
    case 'moktak':
    case 'beads':
    case 'pray':
    case 'pewpray': {
      // 坐下、雙手合在腿上（長椅上是胸前合掌；念珠捧在胸前；木魚左手扶著、右手的槌子由 riteModel 照敲的時間擺），微微低頭
      const k = nr(t / SIT_IN);
      const arm = { sit: -0.55, pew: -0.55, moktak: -0.75, beads: -0.95, pray: -1.0, pewpray: -1.0 }[r.kind];
      const inward = { sit: 0.35, pew: 0.35, moktak: 0.2, beads: 0.5, pray: 0.5, pewpray: 0.5 }[r.kind];
      const seated = r.kind !== 'pray';
      const onPew = r.kind === 'pew' || r.kind === 'pewpray';
      return { ...REST, head: (r.kind === 'pray' || r.kind === 'pewpray' ? 0.35 : 0.2) * k, armX: arm * k, armIn: inward * k, sit: seated ? k : 0, seat: onPew ? 0.45 : SIT_SEAT, weight: 1 };
    }
    case 'bench':
      // 觀海平台的長椅（S158）：坐法同教堂長椅（椅面一樣高）、手放腿上，頭不低（看海）
      return { ...REST, armX: -0.55 * nr(t / SIT_IN), armIn: 0.35 * nr(t / SIT_IN), sit: nr(t / SIT_IN), seat: 0.45, weight: 1 };
    case 'cushion':
      // 咖啡廳階梯座位的坐墊（S133）：坐在那一階邊上、腳伸出去、手放腿上，頭不低（看海）
      return { ...REST, armX: -0.55 * nr(t / SIT_IN), armIn: 0.35 * nr(t / SIT_IN), sit: nr(t / SIT_IN), seat: LIE_SEAT, weight: 1 };
    case 'lie': {
      // 躺椅（S132）：坐上去再往後仰到椅背（beachModel 的 BACK_TILT 同角度），手放身體兩側，頭抬一點看海
      const k = nr(t / SIT_IN);
      return { ...REST, torso: -LIE_RECLINE * k, head: 0.55 * k, armX: -0.2 * k, sit: k, seat: LIE_SEAT, weight: 1 };
    }
    case 'shower': {
      // 住家淋浴（S200）：站在蓮蓬頭下、雙手舉到頭上搓洗頭髮，頭微仰讓水沖下來，手前後搓
      const k = nr(t / 0.5);
      const rub = Math.sin(t * 7) * 0.22;
      // Kenney 角色的手臂不轉時是往兩側平舉、繞 x 只會自己扭：往上舉要靠 armIn 往負的轉（−π/2 直直往上，再多是往頭頂內收）
      return { ...REST, head: -0.2 * k, armX: 0, armIn: (-2.2 + rub) * k, weight: 1 };
    }
    case 'bed': {
      // 住家的床：上半身放平、腿伸直，貼在床墊上
      const k = nr(t / SIT_IN);
      return { ...REST, torso: -1.5 * k, head: 0.2 * k, armX: 0.2 * k, sit: 1.2 * k, seat: 0.02, weight: 1 };
    }
    case 'bow': {
      // 合掌、彎腰約 45 度再起來
      const hands = nr(t / 0.35) * (1 - nr((t - 1.85) / 0.35));
      const w = nr((t - 0.35) / 0.6) * (1 - nr((t - 1.2) / 0.6));
      return { torso: 0.75 * w, head: 0.15 * w, armX: -1.15 * hands, armIn: 0.5 * hands, kneel: 0, sit: 0, seat: 0, weight: edge(t, d), incense: false };
    }
    case 'sweep': {
      // 彎腰、雙手往前下方握掃帚；腰的扭轉與兩手一前一後由 riteModel 照 sweepStroke 擺
      const k = nr(t / 0.4);
      return { ...REST, torso: 0.22 * k, head: 0.3 * k, armX: -0.55 * k, armIn: 0.35 * k, weight: 1 };
    }
    case 'paper': {
      // 0～0.6 秒捧起來、往前伸到爐口前；送紙時每送一張手腕往前輕輕一推；最後一張進爐後手放下
      const lift = nr(t / 0.6);
      const reach = nr((t - 0.4) / 0.6);
      const k = (t - PAPER_RELEASE) / PAPER_STAGGER;
      const flick = t >= PAPER_RELEASE && t < PAPER_LAST - PAPER_FLY + PAPER_STAGGER ? Math.max(0, Math.sin((k % 1) * Math.PI)) * 0.15 : 0;
      const down = nr((t - PAPER_LAST) / 0.6);
      return { ...REST, torso: 0.2 * reach * (1 - down), armX: (-0.9 - 0.45 * reach - flick) * lift * (1 - down), armIn: 0.45 * lift * (1 - down), weight: edge(t, d) };
    }
    case 'palms': {
      // 0～0.55 秒合掌、0.7～2.3 秒微微鞠躬、2.45～3.1 秒放下
      const hands = nr(t / 0.55) * (1 - nr((t - 2.45) / 0.65));
      const w = nr((t - 0.7) / 0.65) * (1 - nr((t - 1.65) / 0.65));
      return { torso: 0.45 * w, head: 0.12 * w, armX: -1.2 * hands, armIn: 0.55 * hands, kneel: 0, sit: 0, seat: 0, weight: edge(t, d), incense: false };
    }
    case 'incense': {
      // 每拜 sin 一下彎下再起來，手從胸前舉到額頭
      const pray = Math.min(1, t / INCENSE_EDGE, (d - t) / INCENSE_EDGE);
      const u = t - INCENSE_EDGE;
      const bow = u > 0 && u < r.n * INCENSE_BOW ? Math.sin(((u % INCENSE_BOW) / INCENSE_BOW) * Math.PI) : 0;
      return { torso: 0.35 * bow, head: 0.1 * bow, armX: -(1.0 + 0.85 * bow) * pray, armIn: 0.5 * pray, kneel: 0, sit: 0, seat: 0, weight: Math.max(0, pray), incense: true };
    }
    case 'kneel': {
      // 跪下合掌，每拜俯身約 75 度、雙手往前撐地
      const k = nr(t / KNEEL_IN) * (1 - nr((t - (d - KNEEL_IN)) / KNEEL_IN));
      const u = t - KNEEL_IN;
      const i = Math.min(r.n - 1, Math.max(0, Math.floor(u / (KNEEL_BOW + KNEEL_REST))));
      const p = u < 0 ? 0 : kneelDepth(u - i * (KNEEL_BOW + KNEEL_REST));
      return { torso: 1.31 * p, head: -0.1 * p, armX: k * lerp(-1.2, -2.5, p), armIn: k * lerp(0.55, 0.12, p), kneel: k, sit: 0, seat: 0, weight: edge(t, d, 0.3), incense: false };
    }
    case 'jiao': {
      // 雙手捧筊舉到額頭、輕輕一拜，往前拋出去，手放下
      if (t >= JIAO_BODY) return REST;
      const lift = nr(t / 0.45);
      const w = nr((t - 0.45) / 0.3) * (1 - nr((t - 0.9) / 0.3));
      const toss = nr((t - 1.0) / 0.25);
      const down = nr((t - 1.4) / 0.8);
      const armX = lerp(lerp(-0.6, -1.9, lift), -1.1, toss) * (1 - down);
      return { torso: 0.3 * w, head: 0.1 * w, armX, armIn: 0.5 * (1 - down) * (1 - toss * 0.4), kneel: 0, sit: 0, seat: 0, weight: edge(t, JIAO_BODY, 0.3), incense: false };
    }
  }
}

// 種子亂數（mulberry32）：擲筊的結果與拋法每個人算出來一樣
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = (rand: () => number = Math.random) => Math.floor(rand() * 2 ** 32);

/** 這個種子擲出來是什麼（第一次取亂數就是 mazu.ts 的 throwJiao，面板和動畫共用）。 */
export const jiaoOf = (seed: number): { jiao: Jiao; flat: [boolean, boolean] } => throwJiao(seeded(seed));

// 一片筊某一刻在哪（角色本地座標：+z 是面前、y 從腳底算，單位同場景）：
// tumble 是空中翻轉的角度（x、y、z 各轉幾弧度），settle 0～1 是落地後轉到最後那一面的程度；
// flat 是最後平面朝上，yaw 是落地後的方向；held 是還在手上（位置由場景照手的位置放）
export interface CupPose {
  x: number;
  y: number;
  z: number;
  tumble: [number, number, number];
  settle: number;
  flat: boolean;
  yaw: number;
  held: boolean;
}

export const CUP_GRAVITY = 2.6; // 9.8 m/s² 換成場景單位（1 ≈ 3.75 公尺）
const CUP_HAND = { y: 0.3, z: 0.08 }; // 離手的位置（大約胸口前）
const CUP_REST = 0.012; // 平面朝上時（凸面著地）筊中心離地多高

/** 擲筊兩片筊在 t 秒時的位置；seed 決定結果與拋法。 */
export function jiaoCups(seed: number, t: number): [CupPose, CupPose] {
  const rand = seeded(seed);
  const { flat } = throwJiao(rand);
  const cups = [0, 1].map((i) => {
    const side = i === 0 ? 1 : -1;
    const up = lerp(0.45, 0.6, rand());
    const fwd = lerp(0.22, 0.32, rand());
    const sideways = side * lerp(0.06, 0.12, rand());
    const spin: [number, number, number] = [lerp(8, 14, rand()), lerp(-4, 4, rand()), lerp(-6, 6, rand())];
    const yaw = lerp(-0.6, 0.6, rand());
    const x0 = side * 0.02;
    const rest = flat[i] ? CUP_REST : 0;
    const u = t - JIAO_RELEASE;
    if (u <= 0) return { x: x0, y: CUP_HAND.y, z: CUP_HAND.z, tumble: [0, 0, 0], settle: 0, flat: flat[i]!, yaw, held: true };
    // 落地時間：y0 + up·u − g/2·u² = rest
    const g = CUP_GRAVITY;
    const land = (up + Math.sqrt(up * up + 2 * g * (CUP_HAND.y - rest))) / g;
    const fly = Math.min(u, land);
    // 落地後順著原本的方向滑一小段（速度線性減到 0），一邊轉到最後那一面
    const roll = Math.min(Math.max(u - land, 0), JIAO_ROLL);
    const slide = roll - (roll * roll) / (2 * JIAO_ROLL);
    const y = u < land ? CUP_HAND.y + up * u - (g / 2) * u * u : rest;
    const tumble: [number, number, number] = [spin[0] * (fly + slide), spin[1] * (fly + slide), spin[2] * (fly + slide)];
    return { x: x0 + sideways * (fly + slide), y, z: CUP_HAND.z + fwd * (fly + slide), tumble, settle: nr(roll / JIAO_ROLL), flat: flat[i]!, yaw, held: false };
  });
  return cups as [CupPose, CupPose];
}

// 定點（聖地建築本地座標：正面朝 +z，原點在建築地面中央，跟 sacredModel 一樣）：走過去按 E 做對應的動作。
// 建築占地是 SITE_SIZE 的範圍（深 6，前緣在 z = 3），定點都在外面
export type SpotId = 'censer' | 'jiao' | 'mat';
export interface RiteSpot {
  id: SpotId;
  x: number;
  z: number;
  kind: RiteKind;
  n: number;
}
export const SPOT_RANGE = 0.35; // 離定點這麼近才算站在上面
// 座標直接用 sacredSpots.ts 的點位（面板走過去的點跟按 E 的定點同一份，審查抓到原本各寫一份）
const xz = (p: { x: number; z: number }) => ({ x: p.x, z: p.z });
export const RITE_SPOTS: Partial<Record<SiteKind, RiteSpot[]>> = {
  // 媽祖廟：天公爐（爐在 z = 4.4）前面持香三拜、拜完插香；台階右邊的拜墊擲筊
  mazu: [
    { id: 'censer', ...xz(SACRED_SPOTS.mazu.censer!), kind: 'incense', n: 3 },
    { id: 'jiao', ...xz(SACRED_SPOTS.mazu.jiao!), kind: 'jiao', n: 1 }
  ],
  // 山寺：殿前台階下的拜墊跪拜三拜
  sansa: [{ id: 'mat', ...xz(SACRED_SPOTS.sansa.mat!), kind: 'kneel', n: 3 }]
};

/** 定點的世界座標與面向（面向建築）；center、rotY 是聖地建築的中心與朝向（同 siteCenter、Plaza.rotY）。 */
export function spotWorld(s: RiteSpot, center: { x: number; z: number }, rotY: number) {
  const c = Math.cos(rotY);
  const sn = Math.sin(rotY);
  return { x: center.x + s.x * c + s.z * sn, z: center.z - s.x * sn + s.z * c, heading: rotY + Math.PI };
}
