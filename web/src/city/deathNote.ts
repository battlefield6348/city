// 死亡筆記（S171，住家筆記本最後一頁的彩蛋）：手寫帳號的辨識與線上格式，純函式。
// 不做通用手寫辨識：筆畫照水平位置分成一個個字母（要分開寫，連筆會被當成一個字），每個字母用 $P 點雲辨識跟字形比，
// 再跟「城裡在線的人的帳號」逐字對齊（編輯距離，替換的代價是字形差多少），最像而且夠像的那個才算寫對。
// 整字一起比（倒角距離）試過：寫對 0.059、只寫一半 0.071、順序寫反 0.069，分不出來。
// shortcut: 字形照瀏覽器的 sans-serif 取樣；連筆、草寫認不出來，'-' 與 '_' 分不出來（位置被正規化掉）。

export type Pt = [number, number];
export const CLOUD_N = 32; // 每個字母取幾個點
const DOT = 0.18; // 一群筆畫比一行字高的這個比例還小，就是句點
export const INDEL = 9; // 少寫、多寫一個字母的代價（跟字形距離同單位）
export const MATCH_LIMIT = 0.5; // 平均每個字母的代價超過這個就不算寫對（瀏覽器量過：寫對 0～0.3，少字、寫成別人的 0.63 以上）

const JOIN = 0.05; // 兩群 x 範圍差不到整行字高的這個比例也算重疊（b 的直線剛好碰到圓圈、i 的點稍微偏旁邊）

/** 筆畫（[x0,y0,x1,y1,…]）照水平位置分群：x 範圍重疊（佔窄的那個三成以上，或差不到 JOIN）的算同一個字母，由左到右。 */
export function letters(strokes: number[][]): Pt[][][] {
  const groups: { x0: number; x1: number; strokes: Pt[][] }[] = [];
  const items = strokes
    .map((s) => {
      const pts: Pt[] = [];
      for (let i = 0; i + 1 < s.length; i += 2) pts.push([s[i]!, s[i + 1]!]);
      const xs = pts.map((p) => p[0]);
      return { x0: Math.min(...xs), x1: Math.max(...xs), pts };
    })
    .filter((s) => s.pts.length)
    .sort((a, b) => a.x0 - b.x0);
  const ys = items.flatMap((s) => s.pts.map((p) => p[1]));
  const slack = JOIN * (Math.max(...ys) - Math.min(...ys));
  for (const s of items) {
    const g = groups.find((g) => Math.min(g.x1, s.x1) - Math.max(g.x0, s.x0) >= Math.min(0.3 * Math.min(g.x1 - g.x0, s.x1 - s.x0), 0) - slack);
    if (g) [g.x0, g.x1, g.strokes] = [Math.min(g.x0, s.x0), Math.max(g.x1, s.x1), [...g.strokes, s.pts]];
    else groups.push({ x0: s.x0, x1: s.x1, strokes: [s.pts] });
  }
  return groups.sort((a, b) => a.x0 - b.x0).map((g) => g.strokes);
}

/** 照筆畫長度平均取 n 點（$P 的 resample：每一筆各自走，筆跟筆之間不連）。 */
export function resample(strokes: Pt[][], n = CLOUD_N): Pt[] {
  const segLen = (s: Pt[]) => s.slice(1).reduce((t, p, i) => t + Math.hypot(p[0] - s[i]![0], p[1] - s[i]![1]), 0);
  const total = strokes.reduce((t, s) => t + segLen(s), 0);
  if (total === 0) return Array.from({ length: n }, () => strokes[0]![0]!);
  const step = total / (n - 1);
  const out: Pt[] = [strokes[0]![0]!];
  let carry = 0;
  for (const s of strokes) {
    let prev = s[0]!;
    for (let i = 1; i < s.length; i++) {
      const cur = s[i]!;
      let d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
      while (carry + d >= step && d > 0) {
        const t = (step - carry) / d;
        prev = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
        out.push(prev);
        d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
        carry = 0;
      }
      carry += d;
      prev = cur;
    }
  }
  while (out.length < n) out.push(out[out.length - 1]!);
  return out.slice(0, n);
}

/** 從一堆點（例如字形的墨點）挑 n 個分散的點（最遠點取樣）。 */
export function spread(points: Pt[], n = CLOUD_N): Pt[] {
  if (!points.length) return [];
  const out: Pt[] = [points[0]!];
  const near = points.map((p) => Math.hypot(p[0] - points[0]![0], p[1] - points[0]![1]));
  while (out.length < n) {
    let k = 0;
    for (let i = 1; i < points.length; i++) if (near[i]! > near[k]!) k = i;
    const p = points[k]!;
    out.push(p);
    for (let i = 0; i < points.length; i++) near[i] = Math.min(near[i]!, Math.hypot(points[i]![0] - p[0], points[i]![1] - p[1]));
  }
  return out;
}

/** 移到重心、照較長那邊縮成 1（$P 的正規化，不轉向：b／d／p／q 才分得開）。 */
export function normalize(pts: Pt[]): Pt[] {
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const cx = xs.reduce((a, b) => a + b, 0) / pts.length;
  const cy = ys.reduce((a, b) => a + b, 0) / pts.length;
  return pts.map((p) => [(p[0] - cx) / size, (p[1] - cy) / size]);
}

function greedy(a: Pt[], b: Pt[], start: number) {
  const n = a.length;
  const used = new Array<boolean>(n).fill(false);
  let sum = 0;
  for (let k = 0; k < n; k++) {
    const p = a[(start + k) % n]!;
    let best = Infinity;
    let idx = 0;
    for (let j = 0; j < n; j++) {
      if (used[j]) continue;
      const d = Math.hypot(p[0] - b[j]![0], p[1] - b[j]![1]);
      if (d < best) [best, idx] = [d, j];
    }
    used[idx] = true;
    sum += (1 - k / n) * best;
  }
  return sum;
}

/** $P 點雲距離（兩邊都已 normalize、同點數）：越小越像。 */
export function cloudDistance(a: Pt[], b: Pt[]): number {
  const step = Math.max(1, Math.floor(Math.sqrt(a.length)));
  let min = Infinity;
  for (let i = 0; i < a.length; i += step) min = Math.min(min, greedy(a, b, i), greedy(b, a, i));
  return min;
}

/** 一個手寫字母（已分好群的筆畫）：句點或點雲。lineH 是整行字的高，判斷句點用。 */
export type Letter = { dot: true } | { dot: false; cloud: Pt[] };
export function toLetter(strokes: Pt[][], lineH: number): Letter {
  const pts = strokes.flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) < DOT * lineH) return { dot: true };
  return { dot: false, cloud: normalize(resample(strokes)) };
}

/** 帳號可能用到的字（全部都要有字形，才算得出「這個手寫字最像哪個字」）。 */
export const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789-_';

/**
 * 手寫的字母串對上帳號的代價（平均每個字母）：編輯距離，少寫多寫＝INDEL，
 * 替換＝這個手寫字跟帳號那個字的距離，扣掉它跟整個 ALPHABET 裡最像那個字的距離（絕對距離寫對寫錯差不多，只有相對的分得開）。
 */
export function nameCost(written: Letter[], name: string, sub: (i: number, ch: string) => number): number {
  const m = written.length;
  const n = name.length;
  let row = Array.from({ length: n + 1 }, (_, j) => j * INDEL);
  for (let i = 1; i <= m; i++) {
    const next = [i * INDEL];
    for (let j = 1; j <= n; j++) next[j] = Math.min(row[j]! + INDEL, next[j - 1]! + INDEL, row[j - 1]! + sub(i - 1, name[j - 1]!));
    row = next;
  }
  return row[n]! / Math.max(m, n);
}

/** 替換代價（見 nameCost），每個手寫字對每個字只算一次。glyphs 要有整個 ALPHABET。 */
export function letterCost(written: Letter[], glyphs: Map<string, Pt[]>) {
  const memo = new Map<string, number>();
  const dist = (i: number, ch: string) => {
    const key = `${i}:${ch}`;
    let d = memo.get(key);
    if (d === undefined) {
      const l = written[i]!;
      const g = glyphs.get(ch);
      d = l.dot || !g?.length ? Infinity : cloudDistance(l.cloud, g);
      memo.set(key, d);
    }
    return d;
  };
  const floor = written.map((l, i) => (l.dot ? 0 : Math.min(...[...ALPHABET].map((ch) => dist(i, ch)))));
  return (i: number, ch: string) => {
    const dot = written[i]!.dot;
    if (ch === '.' || dot) return ch === '.' && dot ? 0 : INDEL;
    return Math.min(INDEL, dist(i, ch) - floor[i]!);
  };
}

/** 手寫最像哪個人的帳號；都不夠像回 null。 */
export function matchName(written: Letter[], candidates: { id: number; username: string }[], glyphs: Map<string, Pt[]>): number | null {
  const sub = letterCost(written, glyphs);
  let best: { id: number; cost: number } | null = null;
  for (const c of candidates) {
    const cost = nameCost(written, c.username, sub);
    if (cost <= MATCH_LIMIT && (!best || cost < best.cost)) best = { id: c.id, cost };
  }
  return best?.id ?? null;
}

/** 線上格式：{ dn: 被寫的人的連線編號 }，跟擊殺通知一樣另外一則。 */
export function packDeathNote(to: number) {
  return { dn: to };
}

/** 別人送的不可信：只收非負整數的連線編號。 */
export function parseDeathNote(data: unknown): number | null {
  const to = (data as { dn?: unknown } | null)?.dn;
  return typeof to === 'number' && Number.isInteger(to) && to >= 0 && to < 2 ** 31 ? to : null;
}

/** 被寫之後幾毫秒死（死神先現身）。 */
export const REAP_DELAY = 2500;
