// 實驗室課程（S193）的場景：斜角投影的方塊、連線、標籤、地面區塊（純函式，畫面在 IsoScene.vue）。
// 座標：x 往右下、y 往左下、z 往上，一格 = 一個方塊。投影照參考網站的等角視角。

/** hatch 一面紅色斜線（預設）、plain 素白、accent 整顆主色、ghost 半透明虛線（被濾掉、還沒發生）、dark 深色。 */
export type Tone = 'hatch' | 'plain' | 'accent' | 'ghost' | 'dark';

export interface Block {
  id: string;
  x: number;
  y: number;
  z?: number;
  label?: string; // 寫在左側面上（短字，三個字以內）
  name?: string; // 方塊底下的小字說明
  tone?: Tone;
  small?: boolean; // 小一號（封包、資料）
  from?: string; // 第一次出現時從哪顆方塊的位置飛出來（沒給就從上方落下）
}
export interface Link { id: string; from: string; to: string; dashed?: boolean; flow?: boolean }
/** 方塊上方的標籤框，用細線連到方塊頂。 */
export interface Tag { id: string; at: string; text: string; tone?: 'accent' | 'plain'; up?: number }
/** 地面上一塊範圍（分支的跑道、瀏覽器／伺服器的區域），左上角在 (x, y)。 */
export interface Zone { id: string; x: number; y: number; w: number; d: number; label: string }
export interface Scene { blocks: Block[]; links?: Link[]; tags?: Tag[]; zones?: Zone[] }

export const UNIT = 64; // 一格幾像素（方塊之間留空隙：方塊邊長約 0.72 格）
const COS = Math.cos(Math.PI / 6);

export function project(x: number, y: number, z = 0): { px: number; py: number } {
  return { px: (x - y) * COS * UNIT, py: (x + y) * 0.5 * UNIT - z * UNIT };
}

export const half = (b: Pick<Block, 'small'>) => (b.small ? 0.22 : 0.36);

/** 整課所有步驟的範圍（畫布用同一個，換步驟時鏡頭不跳）。 */
export function sceneBounds(scenes: Scene[], pad = 40): { x: number; y: number; w: number; h: number } {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (x: number, y: number, z: number) => {
    const p = project(x, y, z);
    x0 = Math.min(x0, p.px); x1 = Math.max(x1, p.px);
    y0 = Math.min(y0, p.py); y1 = Math.max(y1, p.py);
  };
  for (const sc of scenes) {
    for (const b of sc.blocks) {
      const h = half(b), z = b.z ?? 0;
      add(b.x - h, b.y - h, z + h * 2 + 1); // 上面留標籤的高度
      add(b.x + h, b.y + h, z - 0.6); // 下面留名字
      add(b.x + h, b.y - h, z);
      add(b.x - h, b.y + h, z);
    }
    for (const zn of sc.zones ?? []) { add(zn.x, zn.y, 0); add(zn.x + zn.w, zn.y + zn.d, 0); add(zn.x + zn.w, zn.y, 0); add(zn.x, zn.y + zn.d, 0); }
  }
  if (!Number.isFinite(x0)) return { x: -100, y: -100, w: 200, h: 200 };
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + pad * 2, h: y1 - y0 + pad * 2 };
}

/** 檢查場景引用的 id 都存在（課程資料的測試用）。回傳找不到的引用。 */
export function brokenRefs(sc: Scene): string[] {
  const ids = new Set(sc.blocks.map((b) => b.id));
  const bad: string[] = [];
  for (const l of sc.links ?? []) for (const r of [l.from, l.to]) if (!ids.has(r)) bad.push(`${l.id}→${r}`);
  for (const t of sc.tags ?? []) if (!ids.has(t.at)) bad.push(`${t.id}→${t.at}`);
  const all = [...sc.blocks.map((b) => b.id), ...(sc.links ?? []).map((l) => l.id), ...(sc.tags ?? []).map((t) => t.id), ...(sc.zones ?? []).map((z) => z.id)];
  for (const id of all) if (all.indexOf(id) !== all.lastIndexOf(id)) bad.push(`重複 ${id}`);
  return [...new Set(bad)];
}

// ---------------------------------------------------------------- 其他呈現方式（S193，使用者 2026-11-26：照情境換，風格與動畫節奏一致）

/** 網址列：一條網址拆成幾塊、底下用括號標名字。split 先完整再拆開；join 先分開再合成一條。 */
export interface UrlPart { text: string; label?: string; note?: string; focus?: boolean; ghost?: boolean; role?: 'proto' | 'host' | 'port' } // ghost：網址上看不到但存在（例如 https 預設的 :443）；role：play 時這塊由 tryUrl 改寫
export interface UrlScene { kind: 'url'; parts: UrlPart[]; mode?: 'split' | 'join'; caption?: string; play?: boolean } // play：底下有協定／主機／埠號可以自己換（使用者 2026-12-01）

/** 網址列互動：照選的協定、主機（網域或 IP）、自己填的埠號，算出每塊要顯示的字、說明與連得上嗎。 */
export const DEMO_IP = '203.0.113.10'; // 文件專用的示範 IP（RFC 5737），不是測試站的真實 IP
export function tryUrl(proto: 'http' | 'https', host: 'domain' | 'ip', portInput: string, domain: string) {
  const def = proto === 'https' ? 443 : 80;
  const raw = portInput.trim();
  const n = raw === '' ? def : Number(raw);
  const valid = Number.isInteger(n) && n >= 1 && n <= 65535;
  const omit = raw === '' || n === def; // 跟預設一樣，網址列上可以省略
  const hostText = host === 'ip' ? DEMO_IP : domain;
  const port = { text: `:${valid ? n : raw}`, ghost: omit,
    note: !valid ? '埠號要是 1～65535 的整數' : omit ? `${proto} 沒寫就是 ${def}，可以省略` : `不是預設埠，網址上一定要寫` };
  const warn = !valid ? '埠號不對，瀏覽器不會送出'
    : proto === 'https' && n === 80 ? '用 https 連 80：那裡講的是 http，通常會連線失敗'
    : proto === 'http' && n === 443 ? '用 http 連 443：那裡等的是加密連線，通常回 400 或直接斷線'
    : proto === 'https' && host === 'ip' ? '用 IP 連 https：憑證上寫的是網域，對不上，會看到 ERR_CERT_COMMON_NAME_INVALID'
    : '';
  return {
    lock: proto === 'https',
    proto: { text: proto, note: proto === 'https' ? '加密連線，網址列有鎖頭' : '明文，路上看得到內容、沒有鎖頭' },
    host: { text: hostText, label: host === 'ip' ? 'IP' : '網域', note: host === 'ip' ? '直接給 IP，不用查 DNS' : 'DNS 會把它換成 IP' },
    port,
    href: `${proto}://${hostText}${omit || !valid ? '' : `:${n}`}/`,
    warn,
  };
}

/** 資料表：列照 rows 的順序排（換順序會滑過去）；state out＝被濾掉（劃掉）、cut＝被截掉、focus＝結果；hideCols 收起來的欄位、hlCol 標出來的欄位。 */
export interface TableRow { id: string; cells: Record<string, string | number>; state?: 'out' | 'cut' | 'focus' }
export interface TableScene { kind: 'table'; name: string; columns: { key: string; label: string }[]; rows: TableRow[]; hideCols?: string[]; hlCol?: string; badge?: string; plain?: boolean } // plain：不是資料庫的表（對照表），不畫資料庫圖示

/** Scrum 循環圖：大環＝兩週 Sprint、右邊站會小圈；hot 主色的那一站、tags 各站上方的標籤、carry 從回顧沿環飛回開案的小方塊上的字。 */
export type CycleStop = 'plan' | 'daily' | 'review' | 'retro';
export interface CycleScene { kind: 'cycle'; hot?: CycleStop; tags?: Partial<Record<CycleStop, string>>; carry?: string }

/** 第六章 AI 技術（S238）：原教材「以醫療案例認識AI技術_探索式解說」第 lesson 課的畫布、第 step 步（AiExplorerScene 照原本的方式畫）。 */
export interface AiScene { kind: 'ai'; lesson: number; step: number }

/** 終端機（S246）：lines 一行一行出現、cmd 指令行打字跑出來（prompt 預設 $）、hl 這步要看的行、dim 不重要的輸出。 */
export interface TermLine { t: string; cmd?: boolean; prompt?: string; hl?: boolean; dim?: boolean }
export interface TermScene { kind: 'term'; title: string; lines: TermLine[] }

/** GitLab pipeline 畫面（S247）：一欄一個階段（stage）、一格一個工作（job）；ref 是分支或 tag；hl 這步要看的那格。
 *  log 給練習用（點那格看 log）；沒有 log 的（略過、手動）練習時顯示 info。 */
export type JobState = 'passed' | 'failed' | 'running' | 'pending' | 'manual' | 'skipped';
export interface PipeJob { id: string; name: string; state: JobState; hl?: boolean; log?: string[]; info?: string }
export interface PipeScene { kind: 'pipe'; ref: string; note?: string; stages: { name: string; jobs: PipeJob[] }[] }

export type AnyScene = Scene | UrlScene | TableScene | CycleScene | AiScene | TermScene | PipeScene;
export const isIso = (s: AnyScene): s is Scene => !('kind' in s);
