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
export interface UrlPart { text: string; label?: string; note?: string; focus?: boolean; ghost?: boolean } // ghost：網址上看不到但存在（例如 https 預設的 :443）
export interface UrlScene { kind: 'url'; parts: UrlPart[]; mode?: 'split' | 'join'; caption?: string }

/** 資料表：列照 rows 的順序排（換順序會滑過去）；state out＝被濾掉（劃掉）、cut＝被截掉、focus＝結果；hideCols 收起來的欄位、hlCol 標出來的欄位。 */
export interface TableRow { id: string; cells: Record<string, string | number>; state?: 'out' | 'cut' | 'focus' }
export interface TableScene { kind: 'table'; name: string; columns: { key: string; label: string }[]; rows: TableRow[]; hideCols?: string[]; hlCol?: string; badge?: string }

/** Scrum 循環圖：大環＝兩週 Sprint、右邊站會小圈；hot 主色的那一站、tags 各站上方的標籤、carry 從回顧沿環飛回開案的小方塊上的字。 */
export type CycleStop = 'plan' | 'daily' | 'review' | 'retro';
export interface CycleScene { kind: 'cycle'; hot?: CycleStop; tags?: Partial<Record<CycleStop, string>>; carry?: string }

export type AnyScene = Scene | UrlScene | TableScene | CycleScene;
export const isIso = (s: AnyScene): s is Scene => !('kind' in s);
