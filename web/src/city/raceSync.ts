// 多人競賽的同步（S88-4，使用者決定：手機發起、大家按加入、發起人按開始；成績只在當場顯示；不發車，2026-11-06 改成自己開車到賽道）：純函式，不碰畫面。
// 發起的人是主持人：狀態帶 rc（報名名單、開始時間、名次），參賽者的狀態帶 rp（報名、跑到第幾圈第幾個檢查點、完成時間）。
// 每個人自己判斷過了哪些檢查點（race.ts），主持人只照大家回報的排名次；內容都不可信，收到先驗。
import { GATES } from './race';
import { GRID_SLOTS } from './raceTrack';

export const MAX_RACERS = GRID_SLOTS; // 起跑格幾格就最多幾個人
export const MAX_LAPS = 5;
export const COUNTDOWN_MS = 4000; // 按開始到起跑：車移到起跑格、倒數 3、2、1
export const FINISH_GRACE_MS = 60000; // 第一名衝線後再等多久，還沒跑完的算未完成

/** 主持人廣播的比賽：i 比賽編號、tr 第幾條賽道、n 幾圈、ph 階段（l 報名中、r 比賽中、d 結束）、c 參賽者的連線編號（照起跑格順序）、
 * g 離起跑還有幾毫秒（比賽中才有；起跑後是負的）、e 離強制結束還有幾毫秒（有人跑完才有）、p 名次。 */
export interface RaceWire {
  i: string;
  tr: number;
  n: number;
  ph: 'l' | 'r' | 'd';
  c: number[];
  g?: number;
  e?: number;
  p?: Standing[];
}
/** 名次的一列：c 連線編號、l 跑完幾圈、g 這圈過了幾個檢查點、f 完成時間（毫秒，沒跑完是 null）。 */
export interface Standing {
  c: number;
  l: number;
  g: number;
  f: number | null;
}
/** 參賽者回報：i 哪場比賽、l 跑完幾圈、g 這圈過了幾個檢查點、f 完成時間（跑完才有）、a 報名中已經開車在賽道上。報名中送 l = g = 0 就是「我要參加」。 */
export interface RacerWire {
  i: string;
  l: number;
  g: number;
  f?: number;
  a?: 1;
}

const int = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const finite = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const id = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 40;
const HOUR = 3600000;

/** 驗主持人的 rc：tracks 是有幾條賽道。不對就 null（整則不理）。 */
export function parseRace(data: unknown, tracks: number): RaceWire | null {
  const r = (data as { rc?: unknown } | null)?.rc as Record<string, unknown> | undefined;
  if (!r || typeof r !== 'object') return null;
  const { i, tr, n, ph, c, g, e, p } = r;
  if (!id(i) || !int(tr, 0, tracks - 1) || !int(n, 1, MAX_LAPS) || (ph !== 'l' && ph !== 'r' && ph !== 'd')) return null;
  if (!Array.isArray(c) || !c.length || c.length > MAX_RACERS || !c.every((x) => int(x, 0, 2 ** 31)) || new Set(c).size !== c.length) return null;
  if (g !== undefined && !finite(g, -HOUR, COUNTDOWN_MS * 2)) return null;
  if (e !== undefined && !finite(e, 0, FINISH_GRACE_MS * 2)) return null;
  let rows: Standing[] | undefined;
  if (p !== undefined) {
    if (!Array.isArray(p) || p.length > MAX_RACERS) return null;
    rows = [];
    for (const row of p) {
      if (!Array.isArray(row) || row.length !== 4) return null;
      const [rc, rl, rg, rf] = row;
      if (!c.includes(rc) || !int(rl, 0, n) || !int(rg, 0, GATES) || !(rf === -1 || finite(rf, 0, HOUR))) return null;
      rows.push({ c: rc as number, l: rl, g: rg, f: rf === -1 ? null : rf });
    }
  }
  return { i, tr, n, ph, c: c as number[], ...(g !== undefined ? { g } : {}), ...(e !== undefined ? { e } : {}), ...(rows ? { p: rows } : {}) };
}

/** 主持人的 rc 打包（名次照 [連線編號, 圈, 檢查點, 完成時間或 -1]）。 */
export function packRace(r: RaceWire) {
  return { ...r, ...(r.p ? { p: r.p.map((s) => [s.c, s.l, s.g, s.f ?? -1]) } : {}) };
}

/** 驗參賽者的 rp。 */
export function parseRacer(data: unknown): RacerWire | null {
  const r = (data as { rp?: unknown } | null)?.rp as Record<string, unknown> | undefined;
  if (!r || typeof r !== 'object') return null;
  const { i, l, g, f, a } = r;
  if (!id(i) || !int(l, 0, MAX_LAPS) || !int(g, 0, GATES)) return null;
  if (f !== undefined && !finite(f, 0, HOUR)) return null;
  return { i, l, g, ...(f !== undefined ? { f } : {}), ...(a === 1 ? { a: 1 as const } : {}) };
}

/** 報名名單：保留原本的順序，走掉的拿掉，新報名的照先來後到接在後面，最多 MAX_RACERS（主持人永遠第一個）。 */
export function lobby(current: number[], host: number, joined: number[]): number[] {
  const keep = current.filter((c) => c === host || joined.includes(c));
  const add = joined.filter((c) => !keep.includes(c));
  return [host, ...keep.filter((c) => c !== host), ...add].slice(0, MAX_RACERS);
}

/** 名次：跑完的照完成時間在前，沒跑完的照圈數、檢查點多的在前，一樣的照起跑格順序。 */
export function standings(entrants: number[], progress: Map<number, RacerWire>): Standing[] {
  const rows = entrants.map((c) => {
    const p = progress.get(c);
    return { c, l: p?.l ?? 0, g: p?.g ?? 0, f: p?.f ?? null };
  });
  return rows.sort((a, b) => {
    if (a.f !== null || b.f !== null) return a.f === null ? 1 : b.f === null ? -1 : a.f - b.f;
    return b.l - a.l || b.g - a.g || entrants.indexOf(a.c) - entrants.indexOf(b.c);
  });
}

/** 主持人這一刻的比賽：endAt 是第一名衝線後的強制結束時間（還沒人跑完是 null）。全部跑完或過了 endAt 就結束。 */
export function hostStep(race: { c: number[]; endAt: number | null }, rows: Standing[], now: number): { endAt: number | null; done: boolean } {
  const finished = rows.filter((r) => r.f !== null).length;
  const endAt = race.endAt ?? (finished ? now + FINISH_GRACE_MS : null);
  return { endAt, done: finished === race.c.length || (endAt !== null && now >= endAt) };
}
