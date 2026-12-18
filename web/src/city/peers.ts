import { parseWraiths, type WraithWire } from './shadowWraith';
import { parseShove, type ShoveWire } from './bouncer';
import { parseSwimDisplay, type SwimDisplay } from './swimming';
import type { RestPose } from './leisure';
// 城市多人在線（S32）：自己的狀態怎麼送、別人的狀態怎麼收（純函式，不碰 Three.js）。
// 別人的 data 是另一個分頁送的、伺服器不檢查（只補 from／user），所以這裡要當不可信資料驗過才用。

import { ROOM_Y } from './warshipRooms';
import { AVATARS, type Avatar } from './avatars';
import { GUNS, type Gun, type HeldKind } from './combat';
import { parseRite, type Rite, type RiteWire } from './rites';
import { MAX_STARS } from './wanted';
import { KAIJU_HP, KAIJU_SECONDS } from './kaiju';
import { parseCombiner, type Role } from './combiner';
import { BOAT_FLEET } from './boat';
import { TITANIC_END } from './titanic';
import { parsePigKind, type PigFormKind, type PigPostureKind, type PigSkillKind, type PigWireCode } from './pigForm';

// ride／pillion（S43）騎摩托車、坐後座，照模式畫、不在線上送；knock／getup（S195）被夜店保鏢推倒跌坐、自己爬起來（不是倒地死掉，別人不當成死人）
export const AVATAR_POSES = ['idle', 'walk', 'sprint', 'jump', 'die', 'punch', 'shoot', 'fall', 'chute', 'ride', 'pillion', 'knock', 'getup'] as const;
export type AvatarPose = (typeof AVATAR_POSES)[number];

// off：離開城市頁（別人馬上移掉，不用等逾時）；orbit 只進在線名單，不畫在城裡
// heli：開直升機（S35，j 是離地高度）；ride：坐在直升機上（S35，r 是駕駛的連線編號、−1 是沒人在開，q 是座位 1～3）；
// carride：坐在別人開的車上（S35，r 是駕駛、q 是座位）
// plane：開小飛機（S40-3，j 是離地高度、pi／ro 是機頭仰角與機身傾斜）
// boat：開船（S139，v 是 boat.ts 的 BOAT_FLEET 索引、s 是船速、tt 是撞冰山後幾秒）；boatride：坐在別人開的郵輪上（S221，r 駕駛、q 座位 1～BOAT_SEATS）
export type PeerMode = 'orbit' | 'walk' | 'drive' | 'heli' | 'ride' | 'carride' | 'plane' | 'planeride' | 'boat' | 'boatride' | 'off';
export const HELI_SEATS = 3; // 直升機、汽車除了駕駛最多坐幾個人（使用者要求：加駕駛共四個）
export const PLANE_SEATS = 10; // 小飛機除了駕駛最多坐幾個人（S64 使用者要求）
export const BOAT_SEATS = 10; // 郵輪除了駕駛最多坐幾個人（S221 使用者要求；快艇不載人）

export interface PeerState {
  swim?: SwimDisplay;
  rest?: RestPose | null;
  mode: PeerMode;
  x: number;
  z: number;
  heading: number;
  jump: number; // 跳躍的離地高度
  pose: AvatarPose;
  variant: number; // 開哪款車
  avatar: Avatar | null; // null：用帳號 id 輪流的那個
  scout?: boolean; // 一直穿調查兵團衣服（S197，選了調查兵團角色的人送 sc: 1）
  disguise?: string; // 變身（S229 C）冒用的名字，'' 是變成居民（不畫名牌）
  disguiseOf?: number; // 變成哪位玩家（連線編號，wire `di`）：他講話，這個人頭上也冒同樣的氣泡
  barrageColor?: string;
  barragePower?: number;
  barrage?: { n: number; pts: [number, number, number][] }; // 星光轟炸目標與本發撞點（bt：[輪號, x,y,z…]，最多 4 點）
  wraiths?: WraithWire; // 噬光幽影（S229，wh）：他身邊的幽影在哪、哪一種
  cloud?: boolean;
  shieldRadius?: number;
  charging?: number;
  magic?: number; // 魔法城（S229）：位元 1 絕對防禦開著、2 星光轟炸中（mg）
  combiner?: { role: Role; go: number | null }; // 合體機器人報到（S207，cb）：站哪座出擊平台、出擊時間
  pig?: PigFormKind; // /pig 變身大豬（S199，走路時送 pg: 1~13）
  pigPose?: PigPostureKind; // 水豬水窪（1）／木頭豬坐下長葉（2）
  pigAct?: { kind: PigSkillKind; seq: number }; // 火焰豬噴火(1)／水豬水槍(2)／木頭豬飛葉快刀(3) + 序號
  horde?: number[]; // 病毒豬感染的居民編號（送 ih，2026-12-01）：別人把這些居民藏起來、在他身邊畫豬群
  gas?: 1 | 2; // 鉤索飛行噴瓦斯：1 一般、2 噴氣／收繩噴得多（og）
  hook?: { x: number; y: number; z: number }; // 鉤索釘點（oa），別人畫一條繩子從他腰拉過去
  levi?: boolean; // 鉤索旋轉斬中（lv）
  hidden: boolean; // 分頁在背景：照樣顯示（使用者決定），但不當車流主機（背景分頁不畫也不跑車流）
  speed: number; // 開車的車速（S33：別人用它判斷有沒有被撞死）
  gun: HeldKind | null; // 手上拿的槍或小刀（S35：畫在他手上）
  ride: number | null; // 坐在誰開的直升機（ride，−1 是沒人在開）或車（carride）上
  seat: number; // 第幾個座位（ride、carride 1～HELI_SEATS；planeride 1～PLANE_SEATS；boatride 1～BOAT_SEATS）
  titanic?: number; // 開的郵輪撞冰山後幾秒（S221，tt；別人照它畫沉船、乘客跟著沉）
  level: number | null; // 走路時腳下路面的高度（l；沒送是 null，畫在最高那層）
  lights: boolean; // 開車時閃大燈（lt）
  pitch: number; // 開飛機時機頭仰角（pi）
  roll: number; // 開飛機時機身傾斜（ro）
  rite: Rite | null; // 正在做的參拜動作（S38，rt；照開始時間自己播）
  stars: number; // 通緝幾顆星（ws；沒送是 0）
  kaiju: number; // 變身怪獸剩幾秒（S126，kj；0 是沒在變身）
  breath: { x: number; y: number; z: number } | null; // 變身怪獸噴光束時打到哪（kb）
  claw: { x: number; y: number; z: number; seq: number } | null; // 怪獸近身攻擊（kc）
  kaijuHp: number; // 變身怪獸剩多少血（kh）
  shove: { side: number; age: number } | null; // 正在被夜店保鏢推（S195，ob；哪個保鏢、推了幾秒），別人照它播保鏢動作
  titan: boolean; // 變身的是巨人不是怪獸（S188，kt: 1；kb 是蒸氣爆發的中心）
  npc: NpcKaiju | null; // 他召喚的電腦怪獸（S129，nk；不論他自己在做什麼）
  ufo?: { y: number; beam: 0 | 1 | 2 }; // 正在駕駛 UFO（uf：[世界高度 y, 0=無光柱 / 1=白藍吸人光柱 / 2=PPP 強烈紫光]）
  voidPos?: { x: number; y: number; z: number }; // 正在異世界無重力垃圾場漂浮（vd：[x, y, z]）
}

/** 電腦控制的怪獸（S129）：召喚的人的分頁算好送出來的樣子。 */
export interface NpcKaiju {
  x: number;
  z: number;
  heading: number;
  left: number; // 剩幾秒
  hp: number;
  breath: { x: number; y: number; z: number } | null; // 噴光束時打到哪
  titan?: boolean; // 電腦叫出來的是巨人（S188；線上多一欄 1）
}

// 線上格式：欄位縮短（每秒約 10 則 × 每個人）
export interface PeerWire {
  sw?: [number, number, number];
  sm?: import('./seaEncounter').SeaPacket;
  rest?: RestPose;
  kj?: number; // 變身怪獸剩幾秒（S126，只有走路時送）
  kb?: [number, number, number]; // 噴光束時的終點
  kc?: [number, number, number, number]; // 怪獸近身攻擊打在哪（x, y, z, 第幾下）：自己變的或自己叫的電腦怪獸（S207 合體機器人那台照它扣血）
  kh?: number; // 變身怪獸剩多少血
  kt?: 1; // 變的是巨人（S188）
  tt?: number; // 開的郵輪撞冰山後幾秒（S221）
  nk?: number[]; // 召喚的電腦怪獸（S129）：[x, z, 朝向, 剩幾秒, 血, 光束終點 x, y, z（沒在噴就沒有）]
  av?: number[]; // 開別人軍隊裡的那台（S126）：[編號, x, 離地高度, z, 朝向, 炸了 0/1]，變身的人用 army.ts 的 driveUnit 驗
  m: PeerMode;
  x?: number;
  z?: number;
  h?: number;
  j?: number;
  p?: AvatarPose;
  v?: number;
  a?: Avatar;
  sc?: 1; // 一直穿調查兵團衣服（S197）
  bt?: unknown;
  bc?: string;
  bp?: number;
  wh?: unknown; // 噬光幽影（S229）：[[x, y, z, 種類]…]
  dg?: unknown;
  di?: unknown;
  cloud?: 1;
  shieldRadius?: number;
  charging?: number;
  mg?: number; // 魔法：位元 1 護盾、2 轟炸（S229）
  cb?: number[]; // 合體機器人報到（S207）：[角色 0 頭胸／1 手／2 腳, 出擊時間毫秒]
  pg?: PigWireCode; // /pig 變身大豬（1~13 種款式）
  ih?: number[]; // 病毒豬感染的居民編號（最多 MAX_HORDE）
  pp?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8; // 豬特殊姿勢（1 水窪、2 木頭坐下、3 懶豬趴枕、4 天使念佛、5 火焰怒火、6 黑豬髒話、7 格鬥JOJO替身、8 妖精白色毒霧）
  pa?: [1 | 2 | 3 | 4 | 5 | 6 | 7 | 8, number]; // 豬主動技能：[1 噴火／2 水槍／3 飛葉快刀／4 幽靈索命／5 毒液噴射／6 黃金噴鈔／7 替身豬腳連打／8 妖精感染波, 序號]
  og?: 1 | 2; // 鉤索飛行噴瓦斯（別人照他的位置畫白煙）
  oa?: [number, number, number]; // 鉤索釘點（世界座標）
  lv?: 1; // 鉤索旋轉斬中（比巨人高時出刀，leviSpin.ts）
  bg?: 1; // 分頁在背景
  s?: number; // 開車的車速（絕對值）
  g?: HeldKind; // 手上拿的槍或小刀
  lt?: 1; // 開車時按著閃大燈
  pi?: number; // 開飛機時機頭仰角（S40-3）
  ro?: number; // 開飛機時機身傾斜
  l?: number; // 走路、開飛機時腳下路面的高度（S39：高架下有交流道道路，同一個位置有兩層，別人照它判斷畫在哪一層）
  r?: number; // 坐在誰開的直升機上（連線編號）
  q?: number; // 座位
  rt?: RiteWire; // 參拜動作（S38）：[動作, 開始的電腦時間（毫秒）, 種子, 拜幾拜]，只在走路時送
  ws?: number; // 通緝幾顆星：開車、開飛的、當乘客時才送（同車的人當共犯跟著通緝）
  ob?: ShoveWire; // 被夜店保鏢推（S195）：[哪個保鏢, 推了幾毫秒]，只在走路時送
  uf?: [number, 0 | 1 | 2]; // 駕駛 UFO 多人同步：[世界高度 y, 0=無光柱 / 1=白藍光柱 / 2=PPP 紫光]
  vd?: [number, number, number]; // 異世界無重力垃圾場多人同步：[x, y, z]
}

export const SEND_EVERY = 0.1; // 走路、開車時多久送一次（秒）
export const IDLE_EVERY = 1; // 狀態沒變時多久送一次，讓別人知道還在
export const STALE_AFTER = 5; // 多久沒收到就當離開了（斷線沒發 left、分頁睡著）
// 對方最後一則是分頁在背景（bg: 1）時等比較久：Chrome 把背景分頁的計時器節流到約每分鐘一次，照 5 秒算的話他每分鐘冒出來一次、
// 5 秒後又被移掉，名單一直跳出沒在玩的人（2026-11-25 使用者回報）
export const HIDDEN_STALE_AFTER = 90;
export const TELEPORT = 5; // 一次差這麼遠就直接跳過去（剛出現、「前往」、重新落地）
const MAX_COORD = 10000;
export const MAX_HORDE = 60; // 病毒豬感染的居民最多收幾個（居民 8～30 人，留餘裕）
const MAX_DIP = 2; // 開車時路面最低（地下道約 −0.9）
const MAX_JUMP = 150; // 離地高度上限：跳躍約 0.27，頂樓跳傘（S36）是蓋好層數 × 0.8，直升機再加離屋頂 MAX_ALT 30（2026-11-04 疊樓後 50 層的樓頂起飛到 70，原本 60 會被夾低）
const MAX_TILT = 1.2; // 飛機仰角、傾斜上限（實際最多約 0.6）
const MAX_SPEED = 50; // 車速上限（2026-11-06 起車子沒有極速，但越快加得越慢，直線開兩分鐘約 24），超過當壞資料歸 0

const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < MAX_COORD;

export const CHAT_MAX = 200; // 一則聊天最多幾個字

/** 聊天（不保存，只轉給在城市頁的人）：data 是 `{ chat: 文字 }` 就回去頭尾空白、截到 CHAT_MAX 的文字，不是聊天或空的回 null。 */
export function parseChat(data: unknown): string | null {
  const text = (data as { chat?: unknown } | null)?.chat;
  if (typeof text !== 'string') return null;
  return text.trim().slice(0, CHAT_MAX) || null;
}

export type PingKind = 'q' | 'go'; // 問號、前往這裡
export interface Ping { kind: PingKind; x: number; y: number; z: number }

/** 標記（像 LOL 的 ping，不保存）：data 是 `{ ping: { k, x, y, z } }` 才回，種類不認得、座標壞掉回 null。 */
export function parsePing(data: unknown): Ping | null {
  const p = (data as { ping?: unknown } | null)?.ping as Record<string, unknown> | null | undefined;
  if (typeof p !== 'object' || p === null || (p.k !== 'q' && p.k !== 'go')) return null;
  if (!finite(p.x) || !finite(p.y) || !finite(p.z)) return null;
  return { kind: p.k, x: p.x, y: p.y, z: p.z };
}

const PING_DEAD = 20; // 標記輪盤：滑鼠離中心這麼近（像素）不選

/** 標記輪盤（按住 Alt）：滑鼠累計移動往左是問號、往右是前往這裡，離中心 `PING_DEAD` 內不選。 */
export function pingSlot(dx: number, dy: number): PingKind | null {
  if (Math.hypot(dx, dy) < PING_DEAD) return null;
  return dx < 0 ? 'q' : 'go';
}

/** 驗證別人送來的狀態；位置、朝向壞掉整則不收，角色、動作、車款不認得就用預設。 */
export function parsePeer(data: unknown, variants: number): PeerState | null {
  if (typeof data !== 'object' || data === null) return null;
  const d = data as Record<string, unknown>;
  const avatar = AVATARS.includes(d.a as Avatar) ? (d.a as Avatar) : null;
  const base: PeerState = { mode: 'off', x: 0, z: 0, heading: 0, jump: 0, pose: 'idle', variant: 0, avatar: null, hidden: d.bg === 1, speed: 0, gun: null, ride: null, seat: 0, level: null, lights: false, pitch: 0, roll: 0, rite: null, stars: 0, kaiju: 0, breath: null, claw: null, kaijuHp: 0, titan: false, npc: null, shove: null };
  if (d.m === 'off') return base;
  if (d.m === 'orbit') return { ...base, mode: 'orbit', avatar, npc: parseNpcKaiju(d.nk) };
  if (d.m !== 'walk' && d.m !== 'drive' && d.m !== 'heli' && d.m !== 'ride' && d.m !== 'carride' && d.m !== 'plane' && d.m !== 'planeride' && d.m !== 'boat' && d.m !== 'boatride') return null;
  if (!finite(d.x) || !finite(d.z) || !finite(d.h)) return null;
  const int = (n: unknown, lo: number, hi: number): n is number => typeof n === 'number' && Number.isInteger(n) && n >= lo && n <= hi;
  const riding = d.m === 'ride' || d.m === 'carride' || d.m === 'planeride' || d.m === 'boatride';
  if (riding && (!int(d.r, -1, 2 ** 31) || !int(d.q, 1, d.m === 'planeride' ? PLANE_SEATS : d.m === 'boatride' ? BOAT_SEATS : HELI_SEATS))) return null;
  const v = d.v;
  return {
    ...(d.m === 'walk' && parseSwimDisplay(d.sw) ? { swim: parseSwimDisplay(d.sw) } : {}),
    ...(d.m === 'walk' && d.rest === 'soak' ? { rest: d.rest } : {}),
    kaiju: d.m === 'walk' && finite(d.kj) ? Math.min(Math.max(d.kj, 0), KAIJU_SECONDS) : 0,
    kaijuHp: d.m === 'walk' && finite(d.kh) ? Math.min(Math.max(d.kh, 0), KAIJU_HP) : 0,
    titan: d.m === 'walk' && d.kt === 1,
    ...(d.m === 'walk' && parseCombiner(d.cb) ? { combiner: parseCombiner(d.cb)! } : {}),
    npc: parseNpcKaiju(d.nk),
    claw: d.m === 'walk' && Array.isArray(d.kc) && d.kc.length === 4 && d.kc.every((n) => finite(n) && Math.abs(n) <= MAX_COORD) && Number.isInteger(d.kc[3]) ? { x: d.kc[0], y: d.kc[1], z: d.kc[2], seq: d.kc[3] } : null,
    breath: d.m === 'walk' && Array.isArray(d.kb) && d.kb.length === 3 && d.kb.every((n) => finite(n) && Math.abs(n) <= MAX_COORD) ? { x: d.kb[0], y: d.kb[1], z: d.kb[2] } : null,
    mode: d.m,
    x: d.x,
    z: d.z,
    heading: d.h,
    // 開車時是路面高度（S35：高架是正的、地下道是負的），其他是離地高度
    // 走路也可能是負的：環狀線機場地下站的月台、車廂（約 −1.35）
    jump: finite(d.j) ? (d.m === 'drive' && Math.abs(d.j - ROOM_Y) < 2 ? d.j : Math.min(Math.max(d.j, d.m === 'drive' || d.m === 'walk' ? -MAX_DIP : 0), MAX_JUMP)) : 0, // 地圖底下的房間裡開車（S222 展廳、OFFICE 辦公椅）照收，不然被夾到地面那層
    pose: AVATAR_POSES.includes(d.p as AvatarPose) ? (d.p as AvatarPose) : 'idle',
    variant: typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < (d.m === 'boat' ? BOAT_FLEET.length : variants) ? v : 0, // 開船時是泊位船號
    avatar,
    ...(d.sc === 1 ? { scout: true } : {}),
    ...parseBarrage(d.bt),
    ...(typeof d.bp === 'number' && d.bp >= 0 && d.bp <= 1 ? { barragePower: d.bp } : {}),
    ...(typeof d.bc === 'string' && /^#[0-9a-f]{6}$/i.test(d.bc) ? { barrageColor: d.bc } : {}),
    ...((wh) => (wh ? { wraiths: wh } : {}))(parseWraiths(d.wh)),
    ...(typeof d.dg === 'string' && d.dg.length <= 40 ? { disguise: d.dg } : {}),
    ...(typeof d.dg === 'string' && Number.isInteger(d.di) && (d.di as number) >= 0 ? { disguiseOf: d.di as number } : {}),
    ...(d.cloud === 1 ? { cloud: true } : {}),
    ...(typeof d.shieldRadius === 'number' && d.shieldRadius >= 0.5 && d.shieldRadius <= 1 ? { shieldRadius: d.shieldRadius } : {}),
    ...(typeof d.charging === 'number' && d.charging >= 0 && d.charging <= 1 ? { charging: d.charging } : {}),
    ...(Number.isInteger(d.mg) && (d.mg as number) > 0 && (d.mg as number) < 4 ? { magic: d.mg as number } : {}),
    ...(d.m === 'walk' && parsePigKind(d.pg) ? { pig: parsePigKind(d.pg) } : {}),
    ...(d.m === 'walk' && typeof d.pp === 'number' && d.pp >= 1 && d.pp <= 8 && Number.isInteger(d.pp)
      ? { pigPose: (['puddle', 'woodsit', 'lazysleep', 'chant', 'rage', 'swear', 'stand', 'mist'] as const)[d.pp - 1] }
      : {}),
    ...(d.m === 'walk' && Array.isArray(d.pa) && d.pa.length === 2 && typeof d.pa[0] === 'number' && d.pa[0] >= 1 && d.pa[0] <= 8 && Number.isInteger(d.pa[0]) && typeof d.pa[1] === 'number' && Number.isInteger(d.pa[1]) && d.pa[1] > 0
      ? { pigAct: { kind: (['fire', 'water', 'leaf', 'haunt', 'venom', 'cash', 'standpunch', 'fairy'] as const)[d.pa[0] - 1]!, seq: d.pa[1] } }
      : {}),
    ...(d.m === 'walk' && d.pg !== undefined && Array.isArray(d.ih) && d.ih.length <= MAX_HORDE && d.ih.every((n) => Number.isInteger(n) && n >= 0) ? { horde: d.ih as number[] } : {}),
    ...(d.m === 'walk' && (d.og === 1 || d.og === 2) ? { gas: d.og } : {}),
    ...(d.m === 'walk' && d.lv === 1 ? { levi: true } : {}),
    ...(d.m === 'walk' && Array.isArray(d.oa) && d.oa.length === 3 && d.oa.every((n) => finite(n) && Math.abs(n) <= MAX_COORD) ? { hook: { x: d.oa[0], y: d.oa[1], z: d.oa[2] } } : {}),
    hidden: base.hidden,
    speed: finite(d.s) && (d.m === 'boat' || d.s >= 0) && Math.abs(d.s) < MAX_SPEED ? d.s : 0,
    gun: GUNS.includes(d.g as Gun) || d.g === 'knife' ? (d.g as HeldKind) : null,
    ride: riding ? (d.r as number) : null,
    seat: riding ? (d.q as number) : 0,
    level: finite(d.l) ? (Math.abs(d.l - ROOM_Y) < 1 ? ROOM_Y : Math.min(Math.max(d.l, -MAX_DIP), MAX_JUMP)) : null, // 軍艦的房間在地圖底下（S147）照收
    lights: d.m === 'drive' && d.lt === 1,
    pitch: d.m === 'plane' && finite(d.pi) ? Math.min(Math.max(d.pi, -MAX_TILT), MAX_TILT) : 0,
    roll: d.m === 'plane' && finite(d.ro) ? Math.min(Math.max(d.ro, -MAX_TILT), MAX_TILT) : 0,
    rite: d.m === 'walk' ? parseRite(d.rt) : null,
    shove: d.m === 'walk' ? parseShove(d.ob) : null,
    stars: int(d.ws, 0, MAX_STARS) ? d.ws : 0,
    ...(d.m === 'boat' && finite(d.tt) && d.tt >= 0 && d.tt <= TITANIC_END ? { titanic: d.tt } : {}),
    ...(d.m === 'walk' && Array.isArray(d.uf) && d.uf.length === 2 && finite(d.uf[0]) && (d.uf[1] === 0 || d.uf[1] === 1 || d.uf[1] === 2)
      ? { ufo: { y: Math.min(Math.max(d.uf[0], -10), 220), beam: d.uf[1] as 0 | 1 | 2 } }
      : {}),
    ...(d.m === 'walk' && Array.isArray(d.vd) && d.vd.length === 3 && d.vd.every((n) => finite(n) && Math.abs(n) <= MAX_COORD)
      ? { voidPos: { x: d.vd[0], y: d.vd[1], z: d.vd[2] } }
      : {})
  };
}

interface Pose {
  x: number;
  z: number;
  heading: number;
}

// 每秒的變化量（收到兩則之間量的），讓畫出來的位置在兩則之間繼續往前走，不會走走停停
export interface Motion {
  x: number;
  z: number;
  heading: number;
  jump: number;
}
export const STILL: Motion = { x: 0, z: 0, heading: 0, jump: 0 };
const LEAD_MAX = 0.25; // 最多往前推幾秒：超過就是停了（沒變不重送）或掉封包，回到收到的位置

const turnOf = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** 收到新的一則時量速度；間隔量成 SEND_EVERY 的倍數（移動中每次都會送，抵掉網路抖動），換模式、瞬移、隔太久當沒在動。 */
export function motionOf(prev: PeerState, next: PeerState, gap: number): Motion {
  const dt = Math.max(1, Math.round(gap / SEND_EVERY)) * SEND_EVERY;
  if (prev.mode !== next.mode || dt > 2 * LEAD_MAX || Math.hypot(next.x - prev.x, next.z - prev.z) > TELEPORT) return STILL;
  return { x: (next.x - prev.x) / dt, z: (next.z - prev.z) / dt, heading: turnOf(prev.heading, next.heading) / dt, jump: (next.jump - prev.jump) / dt };
}

/** 收到 age 秒後，照速度往前推的目標；高度不推到比收到的還低於地面（落地那格不鑽進地裡）。 */
export function predict(s: PeerState, v: Motion, age: number): Pose & { jump: number } {
  const t = age > LEAD_MAX ? 0 : Math.max(0, age);
  return { x: s.x + v.x * t, z: s.z + v.z * t, heading: s.heading + v.heading * t, jump: Math.max(Math.min(s.jump, 0), s.jump + v.jump * t) };
}

/** 畫出來的位置每格往收到的位置靠近（約 0.1 秒追上，訊息間隔一樣），朝向走短的那邊；差太遠直接跳過去。 */
export function approach(cur: Pose, target: Pose, dt: number): Pose {
  if (Math.hypot(target.x - cur.x, target.z - cur.z) > TELEPORT) return { ...target };
  const k = Math.min(1, dt * 12);
  const turn = Math.atan2(Math.sin(target.heading - cur.heading), Math.cos(target.heading - cur.heading));
  return { x: cur.x + (target.x - cur.x) * k, z: cur.z + (target.z - cur.z) * k, heading: cur.heading + turn * k };
}

/** 別人召喚的電腦怪獸（S129，nk）：不可信，數字壞掉、超出範圍就當沒有。 */
export function parseNpcKaiju(nk: unknown): NpcKaiju | null {
  if (!Array.isArray(nk) || ![5, 6, 8, 9].includes(nk.length) || !nk.every(finite)) return null;
  const titan = nk.length === 6 || nk.length === 9; // 最後多一欄是巨人（S188）
  if (titan && nk[nk.length - 1] !== 1) return null;
  const [x, z, h, left, hp, bx, by, bz] = (titan ? nk.slice(0, -1) : nk) as number[];
  if (left! <= 0) return null; // finite 已經擋掉超出 MAX_COORD 的
  const breath = bx === undefined ? null : { x: bx, y: by!, z: bz! };
  return { x: x!, z: z!, heading: h!, left: Math.min(left!, KAIJU_SECONDS), hp: Math.min(Math.max(hp!, 0), KAIJU_HP), breath, ...(titan ? { titan } : {}) };
}

export function packNpcKaiju(k: NpcKaiju): number[] {
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const out = [r2(k.x), r2(k.z), r2(k.heading), Math.ceil(k.left), Math.round(k.hp)];
  const all = k.breath ? [...out, r2(k.breath.x), r2(k.breath.y), r2(k.breath.z)] : out;
  return k.titan ? [...all, 1] : all;
}

/** 別人轟炸本發的目標與撞點（S229）：壞掉就當沒有。 */
export function parseBarrage(bt: unknown): { barrage?: { n: number; pts: [number, number, number][] } } {
  if (!Array.isArray(bt) || bt.length < 4 || bt.length > 13 || (bt.length - 1) % 3 !== 0 || !bt.every((v) => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= MAX_COORD)) return {};
  const pts: [number, number, number][] = [];
  for (let i = 1; i < bt.length; i += 3) pts.push([bt[i], bt[i + 1], bt[i + 2]]);
  return { barrage: { n: bt[0], pts } };
}
