// 媽祖廟的儀式（S38-2，使用者決定）：擲筊、求籤（籤詩自編，不抄傳統六十甲子籤）、金爐、光明燈。
// 工單互動只讀不寫：求籤附一張「今日宜處理」的工單、金爐燒本週結掉的工單；不綁工單也照樣能拜。純函式，不碰 Three.js。
import type { IssuePriority, IssueSummary } from '@/api/issues';
import type { Box } from './walk';

// 擲筊：一平一凸是聖筊（同意），兩平是笑筊（神明笑而不答），兩凸是陰筊（不同意）
export type Jiao = 'holy' | 'laugh' | 'yin';
export const JIAO_LABELS: Record<Jiao, string> = { holy: '聖筊', laugh: '笑筊', yin: '陰筊' };
export const JIAO_MEANING: Record<Jiao, string> = { holy: '媽祖同意', laugh: '媽祖笑而不答，再想想、再問一次', yin: '媽祖不同意，換個問法' };

/** 兩片筊各自平面朝上一半機會；回傳結果與兩片各是不是平面朝上（畫面用）。 */
export function throwJiao(rand: () => number = Math.random): { jiao: Jiao; flat: [boolean, boolean] } {
  const flat: [boolean, boolean] = [rand() < 0.5, rand() < 0.5];
  return { jiao: flat[0] !== flat[1] ? 'holy' : flat[0] ? 'laugh' : 'yin', flat };
}

export const QIAN_CONFIRM = 3; // 抽到籤後最多擲幾次筊確認（沒有聖筊就要重抽）

export interface Qian {
  luck: '上上' | '上吉' | '中吉' | '中平' | '下下';
  poem: [string, string, string, string];
  plain: string; // 白話解釋
}

// 第 i + 1 籤（IINI City 自編，七言四句）
export const QIAN: Qian[] = [
  { luck: '上上', poem: ['東風初起海波平', '一帆直上萬里程', '莫問前途多少事', '天時人和兩相成'], plain: '時機正好、人也幫你，想做的事放手去做，會一路順風。' },
  { luck: '上吉', poem: ['春雨潤田苗自青', '耕耘不必問收成', '日日勤勞功自見', '秋來倉滿笑相迎'], plain: '別急著看成果，每天穩穩做一點，到時候自然看得到收穫。' },
  { luck: '中吉', poem: ['雲遮明月暫無光', '靜待風來散四方', '心定自然知去路', '何須急步走慌忙'], plain: '眼前有點看不清楚，先停一下把事情想清楚，方向就會出來。' },
  { luck: '中平', poem: ['兩條歧路各東西', '一步回頭一步遲', '問過三人方定意', '莫將獨見作良時'], plain: '有兩個選擇拿不定主意時，多問幾個人的意見再決定，比自己硬猜好。' },
  { luck: '上吉', poem: ['燈下修書夜未眠', '一番辛苦有人憐', '貴人自在身邊立', '開口相求莫羞言'], plain: '你的辛苦有人看見，卡住時直接開口請人幫忙，幫手就在旁邊。' },
  { luck: '下下', poem: ['急水行舟浪打頭', '強撐篙櫓反生憂', '不如暫泊灣中歇', '待得潮平再出遊'], plain: '現在硬衝只會更累，先把手邊最急的收好、休息一下，等狀況穩了再動。' },
  { luck: '上上', poem: ['金雞報曉日初紅', '萬事開頭在此中', '一念既生須立做', '拖延半日便成空'], plain: '想到就去做，今天開頭最好；拖到明天，熱度就沒了。' },
  { luck: '中吉', poem: ['小樹扶風漸長成', '枝枝葉葉向陽生', '莫嫌今日身猶弱', '他年亦可蔭千程'], plain: '現在看起來還小、還慢，但方向是對的，持續長下去就會成材。' },
  { luck: '中平', poem: ['山前有路路彎彎', '一步一行莫怕難', '雖然不似平川快', '到底終能過此山'], plain: '這條路會繞一點、慢一點，但一步一步走，一定走得過去。' },
  { luck: '上吉', poem: ['同舟共渡水中央', '你槳我篙兩相幫', '若能齊力同心去', '何愁彼岸路茫茫'], plain: '跟夥伴一起分工合作，比一個人撐著快得多，記得互相支援。' },
  { luck: '下下', poem: ['貪多嚼爛反傷身', '一口難吞萬斛珍', '揀得一件先做好', '餘事明朝再細論'], plain: '手上的事太多了，挑一件先做完，其他的明天再說，不要什麼都想一次吃下。' },
  { luck: '中吉', poem: ['舊帳翻開細細看', '一條一縷理清寬', '昨日雜亂今朝整', '明日行來步步安'], plain: '把積著的舊事整理一下，清掉一些，之後做事會輕鬆很多。' },
  { luck: '上上', poem: ['鵬鳥展翅上青雲', '風送扶搖九萬聞', '此時正是揚名日', '莫把良機讓與君'], plain: '這是你表現的好時機，有想法就大方提出來，不要讓機會溜走。' },
  { luck: '中平', poem: ['井邊汲水莫心焦', '繩短難將深處撈', '換得長繩方見底', '工夫到了自然高'], plain: '現在的方法不夠用，先補足工具或知識，再來處理會順很多。' },
  { luck: '上吉', poem: ['花開花落自有時', '春光不負有心枝', '今朝雖未香盈路', '明日滿園人共知'], plain: '成果還沒被看見沒關係，時候到了大家都會知道你的努力。' },
  { luck: '中吉', poem: ['一盞清茶一卷書', '閒來細想莫躊躇', '心中若有千般結', '說與人聽結自除'], plain: '心裡有放不下的事，找人聊聊說出來，結就解開了。' },
  { luck: '下下', poem: ['烏雲壓頂雨將來', '收拾行囊莫徘徊', '先把屋前溝渠理', '風狂雨驟也無災'], plain: '可能有麻煩要來了，先把基本的檢查、備份做好，真的出事也不怕。' },
  { luck: '中平', poem: ['半途回首望來時', '走過山川已不遲', '前程雖遠休嘆息', '一半功夫已在茲'], plain: '已經走了一半了，別嫌前面還很遠，回頭看看自己完成了多少。' },
  { luck: '上吉', poem: ['橋成兩岸路相通', '往來商旅喜相逢', '昔日阻隔今朝解', '萬事皆從一線中'], plain: '卡了很久的事情會打通，把那一個關鍵處理好，後面就全通了。' },
  { luck: '上上', poem: ['月滿中秋照九州', '團圓好景在心頭', '辛勤一載今收穫', '笑把金樽酒滿甌'], plain: '努力有了成果，好好慶祝一下，跟大家分享這份喜悅。' }
];

export const drawQian = (rand: () => number = Math.random) => Math.floor(rand() * QIAN.length);

const PRIORITY_RANK: Record<IssuePriority, number> = { highest: 0, high: 1, medium: 2, low: 3, lowest: 4 };

/** 今日宜處理：自己負責、還沒結的工單裡優先度最高的那幾張挑一張；沒有回 null。 */
export function todayPick(issues: IssueSummary[], me: number | null, rand: () => number = Math.random): IssueSummary | null {
  const open = issues.filter((i) => me !== null && i.assignee_id === me && i.status !== 'done' && !i.deleted_at);
  if (!open.length) return null;
  const top = Math.min(...open.map((i) => PRIORITY_RANK[i.priority]));
  const best = open.filter((i) => PRIORITY_RANK[i.priority] === top);
  return best[Math.floor(rand() * best.length)] ?? null;
}

/** 這週（週一 0 點起）結掉的工單：自己負責、Done、這週有更新（清單沒有結案時間，用更新時間近似）。 */
export function doneThisWeek(issues: IssueSummary[], me: number | null, now = new Date()): IssueSummary[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime();
  return issues.filter((i) => me !== null && i.assignee_id === me && i.status === 'done' && !i.deleted_at && Date.parse(i.updated_at) >= monday);
}

// 光明燈（使用者決定只在線上同步）：主機收點燈、廣播整份清單，大家都離開城市就熄掉
export const MAX_LAMPS = 30; // 燈架上的格數
export const LAMP_LABEL = 40; // 祈福內容最長幾個字
export const LAMP_LIFE = 8 * 3600; // 點了亮多久（秒，電腦時間）

export interface Lamp {
  user: number; // 誰點的（帳號編號，主機從連線查）
  label: string; // 祈福內容：單號與標題、Sprint 名稱，或空字串（不綁工單）
  until: number;
}

/** 主機廣播的燈 `lm: [[帳號, 內容, until]]`（不可信）；沒帶 lm 回 null。 */
export function parseLamps(data: unknown): Lamp[] | null {
  const lm = (data as { lm?: unknown } | null)?.lm;
  if (!Array.isArray(lm)) return null;
  const out: Lamp[] = [];
  for (const row of lm.slice(0, MAX_LAMPS)) {
    if (!Array.isArray(row)) continue;
    const [user, label, until] = row as unknown[];
    if (!Number.isInteger(user) || typeof label !== 'string' || typeof until !== 'number' || !Number.isFinite(until)) continue;
    out.push({ user: user as number, label: label.slice(0, LAMP_LABEL), until });
  }
  return out;
}

export const packLamps = (lamps: Lamp[]): [number, string, number][] => lamps.map((l) => [l.user, l.label, Math.round(l.until)]);

// 可步入的正殿：建築自身座標，正面 +z、原點在地面中央；純資料供模型與碰撞共用。

export const MAZU_HALL = { w: 7.6, back: -2.7, front: 1.5, wall: 0.2, h: 2.2, doorW: 1.2, doorH: 1.7, floor: 0 };
export const MAZU_ALTAR = { x: 0, z: -1.9, w: 2.2, d: 0.65, h: 0.45 };
const hall = MAZU_HALL;
const altar = MAZU_ALTAR;
export const MAZU_INTERIOR: { walls: Box[]; props: Box[] } = {
  walls: [
    { minX: -hall.w / 2, maxX: -hall.w / 2 + hall.wall, minZ: hall.back, maxZ: hall.front },
    { minX: hall.w / 2 - hall.wall, maxX: hall.w / 2, minZ: hall.back, maxZ: hall.front },
    { minX: -hall.w / 2, maxX: hall.w / 2, minZ: hall.back, maxZ: hall.back + hall.wall },
    { minX: -hall.w / 2, maxX: -hall.doorW / 2, minZ: hall.front - hall.wall, maxZ: hall.front },
    { minX: hall.doorW / 2, maxX: hall.w / 2, minZ: hall.front - hall.wall, maxZ: hall.front }
  ],
  props: [{ minX: altar.x - altar.w / 2, maxX: altar.x + altar.w / 2, minZ: altar.z - altar.d / 2, maxZ: altar.z + altar.d / 2 }]
};
