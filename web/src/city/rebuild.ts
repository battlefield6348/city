// 大樓擺盪重蓋（S189，純函式）：擺盪、落點判定、完美度、伺服器資料驗證。
// 錯開量一律是占地寬（BUILDING_SIZE）的比例，[dx, dz] 是世界座標方向。

// 跟後端 api/internal/rebuild 同一組：單層、累積錯開量的上限；改一邊要改另一邊
export const SNAP = 0.05; // 這以內吸附對齊、算「完美！」
export const MAX_STEP = 0.3;
export const MAX_LEAN = 0.5;
export const GRAND = 0.95; // 完美度到這裡是華麗版
export const MIN_FLOORS = 6; // 五層以下不能重蓋（2026-11-25 使用者：不然探照燈太多）；跟後端 minFloors 同一個數

export type Offset = [number, number];
export interface Rebuild {
  key: string;
  offsets: Offset[]; // 每層相對下一層
  builder: string;
  updatedAt: number; // 毫秒
}

// 第 n 層（0 起）在 t 秒時往擺盪軸偏多少；越高擺得越快、越寬
export function swingAt(n: number, t: number): number {
  const amp = Math.min(0.55, 0.25 + n * 0.03);
  const hz = Math.min(1.1, 0.35 + n * 0.05);
  return amp * Math.sin(t * hz * Math.PI * 2);
}

// 放下：below 是下面那層離地基中心的位置、at 是這層落下的位置；回這層最後的位置，太歪回 null（掉下去重丟）
export function land(below: Offset, at: Offset): { pos: Offset; perfect: boolean } | null {
  const step = Math.hypot(at[0] - below[0], at[1] - below[1]);
  if (step <= SNAP) return { pos: [below[0], below[1]], perfect: true };
  if (step > MAX_STEP || Math.hypot(at[0], at[1]) > MAX_LEAN) return null;
  return { pos: [at[0], at[1]], perfect: false };
}

// 單層分數：5% 以內滿分、30% 為 0
export const floorScore = (o: Offset) => Math.max(0, 1 - Math.max(0, Math.hypot(o[0], o[1]) - SNAP) / (MAX_STEP - SNAP));
export const perfection = (offsets: Offset[]) => (offsets.length ? offsets.reduce((s, o) => s + floorScore(o), 0) / offsets.length : 0);
export const isGrand = (offsets: Offset[]) => perfection(offsets) >= GRAND;

// 每層相對下一層 → 每層離地基中心的位置
export function cumulative(offsets: Offset[]): Offset[] {
  let x = 0;
  let z = 0;
  return offsets.map(([dx, dz]) => [(x += dx), (z += dz)] as Offset);
}

// 每層離地基中心的位置 → 每層相對下一層（送伺服器用）
export function relative(positions: Offset[]): Offset[] {
  return positions.map(([x, z], i) => [x - (positions[i - 1]?.[0] ?? 0), z - (positions[i - 1]?.[1] ?? 0)] as Offset);
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

// 伺服器回的列表：格式壞掉的那筆略過
export function parseRebuilds(data: unknown): Map<string, Rebuild> {
  const out = new Map<string, Rebuild>();
  if (!Array.isArray(data)) return out;
  for (const r of data as Record<string, unknown>[]) {
    if (!r || typeof r.key !== 'string' || !Array.isArray(r.offsets)) continue;
    const offsets = r.offsets as unknown[];
    if (!offsets.every((o) => Array.isArray(o) && o.length === 2 && finite(o[0]) && finite(o[1]))) continue;
    const at = Date.parse(String(r.updated_at));
    out.set(r.key, { key: r.key, offsets: offsets as Offset[], builder: typeof r.builder === 'string' ? r.builder : '', updatedAt: Number.isFinite(at) ? at : 0 });
  }
  return out;
}
