// 神社的儀式（S38-4）：參拜（淨手、賽錢、搖鈴、二拜二拍手一拜）、御神籤、繪馬。
// 工單只讀：御神籤照抽到的運勢指一張自己的工單、繪馬挑一張自己的工單當本週目標（只存在這台電腦的瀏覽器）。純函式，不碰 Three.js。
import type { IssuePriority, IssueSummary } from '@/api/issues';
import type { Box } from './walk';

// 配置（建築自己的座標：x 左右、z 前後，+z 是正面〔鳥居那邊〕，原點是 siteCenter；1 ≈ 3.75 公尺）。模型與擋人的牆都照這份
export const SHRINE = {
  hall: { x: 2.8, back: -1.6, front: 2.8, wall: 0.15, door: 0.9, h: 1.05, doorH: 0.8 }, // 拜殿（能走進去，正面中間開門）
  honden: { x: 1.4, back: -4.4 }, // 本殿（高床，不能進；接在拜殿後面）
  altar: { x: 1.0, z0: -1.45, z1: -1.0 }, // 拜殿裡靠後的神前（鏡、榊）
  box: { x: 0.55, z0: -0.55, z1: -0.2 }, // 賽錢箱（拜殿裡、神前前面；鈴從天花板吊在它前面）
  torii: { x: 1.3, z: 9, r: 0.09 },
  lantern: { x: 1.6, z: 5, r: 0.15 }, // 參道兩側的石燈籠
  temizuya: { x: -4, z: 5.8 }, // 手水舍
  ema: { x: -4, z: 2.4 }, // 繪馬架
  kuji: { x: 4, z: 3 } // 御神籤架（綁籤的繩）
} as const;

const rect = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
const dot = (x: number, z: number, r: number) => rect(x - r, x + r, z - r, z + r);

/** 擋人的牆（走得進拜殿）與建築外的小東西（鳥居柱、燈籠、手水舍、兩座架子，開車也擋）。 */
export function shrineParts(): { walls: Box[]; props: Box[] } {
  const { hall: h, honden, altar, box, torii, lantern, temizuya, ema, kuji } = SHRINE;
  const t = h.wall;
  return {
    walls: [
      rect(-h.x, h.x, h.back, h.back + t),
      rect(-h.x, -h.x + t, h.back, h.front),
      rect(h.x - t, h.x, h.back, h.front),
      rect(-h.x, -h.door, h.front - t, h.front),
      rect(h.door, h.x, h.front - t, h.front),
      rect(-altar.x, altar.x, altar.z0, altar.z1),
      rect(-box.x, box.x, box.z0, box.z1),
      rect(-honden.x, honden.x, honden.back, h.back)
    ],
    props: [
      dot(-torii.x, torii.z, torii.r),
      dot(torii.x, torii.z, torii.r),
      dot(-lantern.x, lantern.z, lantern.r),
      dot(lantern.x, lantern.z, lantern.r),
      rect(temizuya.x - 0.6, temizuya.x + 0.6, temizuya.z - 0.4, temizuya.z + 0.4),
      rect(ema.x - 0.75, ema.x + 0.75, ema.z - 0.1, ema.z + 0.1),
      dot(kuji.x - 0.6, kuji.z, 0.05),
      dot(kuji.x + 0.6, kuji.z, 0.05)
    ]
  };
}

// 參拜順序：手水舍淨手 → 進拜殿投賽錢 → 搖鈴 → 二拜二拍手一拜
export type BowStep = { button: string; text: string; act?: 'coin' | 'bell' };
export const BOW_STEPS: BowStep[] = [
  { button: '淨手', text: '先到鳥居左手邊的手水舍：右手持柄杓洗左手、換手洗右手，再用左手接水漱口。' },
  { button: '投賽錢', text: '沿參道走進拜殿，站在賽錢箱前，輕輕投入賽錢。', act: 'coin' },
  { button: '搖鈴', text: '搖響鈴鐺，告訴神明你來了。', act: 'bell' },
  { button: '一拜', text: '二拜：背挺直，深深鞠躬九十度。' },
  { button: '二拜', text: '再一次深深鞠躬。' },
  { button: '拍手', text: '二拍手：雙手在胸前合起，右手稍微往下錯開，拍手。' },
  { button: '拍手', text: '再拍一次，雙手合十，心裡默念想祈求的事。' },
  { button: '一拜', text: '最後再深深一拜。' }
];
export const BOW_DONE = '參拜完成。可以抽一支御神籤，或在繪馬寫下這週的目標。';

// 御神籤（IINI City 自編）
export type Luck = '大吉' | '吉' | '中吉' | '小吉' | '末吉' | '凶';
export interface Omikuji {
  luck: Luck;
  words: [string, string];
  plain: string;
  work: string; // 工作運
  wish: string; // 願望
}
export const OMIKUJI: Omikuji[] = [
  { luck: '大吉', words: ['朝日昇山頂', '萬里無雲晴'], plain: '一切順利，想推進的事就趁現在。', work: '卡關的地方會有人幫忙打通。', wish: '會實現，不要猶豫。' },
  { luck: '大吉', words: ['春風渡長橋', '花開滿城道'], plain: '努力開始看到成果，大方分享給夥伴。', work: '收尾的工作特別順。', wish: '比想像中早實現。' },
  { luck: '吉', words: ['細雨潤新苗', '一日長一寸'], plain: '每天前進一點點就好，累積起來很可觀。', work: '穩穩做，不必搶快。', wish: '持續努力會實現。' },
  { luck: '吉', words: ['舟行順水流', '帆滿不須搖'], plain: '照著現在的節奏走，不用硬改方向。', work: '照計畫進行即可。', wish: '時機到了就成。' },
  { luck: '中吉', words: ['雲間見明月', '心定路自明'], plain: '先把想法整理清楚，答案就會浮現。', work: '先釐清需求再動手。', wish: '先定一個小目標。' },
  { luck: '中吉', words: ['兩人同提燈', '夜路也不寒'], plain: '跟夥伴一起做，會比一個人輕鬆得多。', work: '找人結對或請人審查。', wish: '有貴人相助。' },
  { luck: '小吉', words: ['小石鋪成路', '步步皆穩當'], plain: '小事先做完，大事自然有空間。', work: '先清掉幾張小工單。', wish: '慢慢會實現。' },
  { luck: '小吉', words: ['井水雖不深', '日日汲不竭'], plain: '資源不多但夠用，善用手邊的東西。', work: '不要擴大範圍。', wish: '縮小一點就能成。' },
  { luck: '末吉', words: ['冬枝待春芽', '靜候莫心急'], plain: '現在還不是時候，先準備好，等機會。', work: '先補文件、補測試。', wish: '要再等一陣子。' },
  { luck: '末吉', words: ['舊箱積塵灰', '一拂見真章'], plain: '把放很久的事拿出來整理，會有收穫。', work: '回頭看看擱著的工單。', wish: '整理好就有轉機。' },
  { luck: '凶', words: ['急流行小舟', '強划反生憂'], plain: '別硬衝，先停下來確認方向，避免白做工。', work: '動手前先跟人對一下需求。', wish: '換個做法再試。' },
  { luck: '凶', words: ['烏雲壓城低', '先修屋前溝'], plain: '可能有麻煩要來，先把基本的檢查做好。', work: '先處理拖最久的那張。', wish: '先把障礙清掉。' }
];
export const drawOmikuji = (rand: () => number = Math.random) => Math.floor(rand() * OMIKUJI.length);

const PRIORITY_RANK: Record<IssuePriority, number> = { highest: 0, high: 1, medium: 2, low: 3, lowest: 4 };
const openOf = (issues: IssueSummary[], me: number | null) => issues.filter((i) => me !== null && i.assignee_id === me && i.status !== 'done' && !i.deleted_at && i.type !== 'epic');

/** 御神籤指的工單：大吉、吉指快完成的（驗收中、進行中），中吉、小吉指優先度最高的，末吉、凶指最久沒動的；沒有符合的就隨機一張自己的工單。 */
export function omikujiPick(issues: IssueSummary[], me: number | null, luck: Luck, rand: () => number = Math.random): { issue: IssueSummary; why: string } | null {
  const open = openOf(issues, me);
  if (!open.length) return null;
  const any = (list: IssueSummary[]) => list[Math.floor(rand() * list.length)]!;
  if (luck === '大吉' || luck === '吉') {
    const near = open.filter((i) => i.status === 'in_review');
    if (near.length) return { issue: any(near), why: '已經在驗收了，一鼓作氣把它結掉。' };
    const doing = open.filter((i) => i.status === 'in_progress');
    if (doing.length) return { issue: any(doing), why: '正在做的這張，今天很適合推進。' };
  } else if (luck === '中吉' || luck === '小吉') {
    const top = Math.min(...open.map((i) => PRIORITY_RANK[i.priority]));
    return { issue: any(open.filter((i) => PRIORITY_RANK[i.priority] === top)), why: '優先度最高的這張，今天先處理它。' };
  } else {
    const oldest = [...open].sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at))[0]!;
    return { issue: oldest, why: '放最久的這張，小心它變成麻煩，先看一眼。' };
  }
  return { issue: any(open), why: '神明指了這張，今天記得看看它。' };
}

// 繪馬（使用者要求：寫願望＝挑一張自己的工單當本週目標）：先存在這台電腦的瀏覽器（localStorage），跨電腦同步要存資料庫，之後再做
export interface Ema {
  key: string;
  summary: string;
  wish: string;
  at: number; // 掛上去的時間（毫秒）
}
export const EMA_MAX = 5; // 每人每週最多掛幾塊
export const EMA_SLOTS = 16; // 3D 繪馬架上的格數
export const EMA_WISH = 30; // 願望最多幾個字
export const KUJI_SLOTS = 12; // 3D 籤架上綁得下幾張（只在自己畫面，重建就沒了）

/** 這週一 0 點（毫秒）。 */
export function weekStart(now = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime();
}

const emaKey = (me: number) => `iini.city.ema.${me}`;

/** 自己這週掛的繪馬（舊的週次不算）；讀不到、壞掉都當沒有。 */
export function loadEmas(me: number | null, now = new Date()): Ema[] {
  if (me === null) return [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(emaKey(me)) ?? '[]');
    if (!Array.isArray(raw)) return [];
    const from = weekStart(now);
    return raw
      .filter((e): e is Ema => !!e && typeof e.key === 'string' && typeof e.summary === 'string' && typeof e.wish === 'string' && typeof e.at === 'number')
      .filter((e) => e.at >= from)
      .slice(0, EMA_MAX);
  } catch {
    return [];
  }
}

export function saveEmas(me: number | null, emas: Ema[]) {
  if (me === null) return;
  try {
    localStorage.setItem(emaKey(me), JSON.stringify(emas.slice(0, EMA_MAX)));
  } catch {
    // 無痕模式或空間滿了：只是這次不保存
  }
}
