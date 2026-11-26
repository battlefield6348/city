// 公會地下城（S190）的線上格式：別人送的一律不可信，數字要有限、陣列有上限、枚舉不認得就整則丟掉。
// 兩種管道：城市廣播的 {brawlLobby}（房主每秒一則，公會裡的人看得到有哪些房）、同房的 sendBrawl（伺服器只轉同房）。
import { AVATARS } from '@/city/avatars';
import { MAX_PLAYERS, SPECIALS, type EnemyKind, type Life, type Special } from './rules';
import { ACTS, DEPTH, type Act } from './sim';

export const ENEMY_KINDS: readonly EnemyKind[] = ['grunt', 'thrower', 'brute', 'boss'];
export const PROP_KINDS = ['barrel', 'crate', 'rock'] as const;
/** 掉落：絕招卷軸 0～3（照 SPECIALS），4 是回血的食物。 */
export const FOOD = 4;
export const LIVES: readonly Life[] = ['up', 'down', 'ghost'];
export const PHASES = ['fight', 'pick', 'go', 'over', 'wait'] as const; // wait：開房等待的暖身區（第 0 段）
export type Phase = (typeof PHASES)[number];

/** room：伺服器上的房號（開房的人當時的連線編號；換主機後跟 host 不同）。 */
export interface Lobby { room: number; host: number; open: boolean; n: number }

export interface PlayerWire {
  x: number; y: number; z: number; f: 1 | -1; a: Act; hp: number; mh: number; l: Life;
  av: string | null; sp: Special | null; held: 0 | 1 | 2; // 0 沒拿、1 箱子、2 石頭
  c?: number; // 剛被隊友打到冒的碎嘴（CHATTER 第幾句），只帶一次
  rv?: number; // 救人進度 0～1（大家看得到圈圈）
  sh?: 1; // 護盾生效中
  bm?: [x: number, y: number, r: number]; // 剛爆的豪火球（位置、半徑），只帶一次
  k?: number; // 剛放的絕招（SPECIALS 第幾個＋第二招再加 SPECIALS.length），只帶一次，隊友照它畫特效
  pj?: [number, number, number, number][]; // 自己丟出去還在飛的東西 [x, y, z, 1 箱子／2 罐子／3 飛鏢／4 豪火球，往左飛是負的]（只畫）
}
export interface RoomWire { members: number[]; open: boolean }
export type EnemyWire = [id: number, kind: number, x: number, y: number, z: number, hp: number, maxHp: number, face: number, wind: number];
export type PropWire = [id: number, kind: number, x: number, y: number];
export type DropWire = [id: number, kind: number, x: number, y: number, owner: number];
export interface WorldWire {
  s: number; ph: Phase; cam: number; seed: number; t: number; // t：這個階段還剩幾秒（pick 倒數）
  e: EnemyWire[]; sh: [number, number, number][]; pr: PropWire[]; d: DropWire[];
  hit: [to: number, dmg: number, fromX: number][]; // 敵人打到誰（這一則才有）
  kc: [conn: number, kills: number][];
}
export interface Msg {
  j?: 1; lv?: 1;
  room?: RoomWire; p?: PlayerWire; w?: WorldWire;
  hits?: [enemy: number, dmg: number, knock: number][];
  ff?: [to: number, dmg: number][];
  rv?: number; pick?: number;
  take?: number[]; grab?: number[]; brk?: number[]; // 這 100 毫秒內撿走的掉落、拿起的道具、打破的木桶
  say?: string; // 地下城裡打字說的話（同房的人頭上冒泡泡）
  toss?: [special: number, x: number, y: number]; // 撿新卷軸時拋出的舊卷軸（SPECIALS 第幾個、落點），主機放成誰都能撿的掉落
}

export const SAY_MAX = 30; // 泡泡一行放得下（8px 字、畫面寬 320）
const LIMIT = { e: 60, sh: 30, pr: 40, d: 40, hit: 20, kc: MAX_PLAYERS, hits: 40, ids: 20, ff: 10, pj: 6, members: MAX_PLAYERS };
const num = (v: unknown, lo = -1e7, hi = 1e7): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v: unknown, lo = 0, hi = 1e9): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
const r1 = (v: number) => Math.round(v * 10) / 10;

class Bad extends Error {}
const need = (ok: boolean) => { if (!ok) throw new Bad(); };
function tuples(v: unknown, max: number, len: number, check: (t: unknown[]) => boolean): unknown[][] {
  need(Array.isArray(v) && v.length <= max);
  for (const t of v as unknown[]) need(Array.isArray(t) && t.length === len && check(t));
  return v as unknown[][];
}

export function parseLobby(data: unknown): Lobby | null | undefined {
  if (!data || typeof data !== 'object' || !('brawlLobby' in data)) return undefined;
  const l = (data as { brawlLobby: unknown }).brawlLobby;
  if (l === null) return null;
  if (!l || typeof l !== 'object') return undefined;
  const { room, host, open, n } = l as Record<string, unknown>;
  if (!int(room, 1) || !int(host, 1) || typeof open !== 'boolean' || !int(n, 1, MAX_PLAYERS)) return undefined;
  return { room, host, open, n };
}

function parsePlayer(v: unknown): PlayerWire {
  need(!!v && typeof v === 'object');
  const p = v as Record<string, unknown>;
  need(num(p.x) && num(p.y, -10, 200) && num(p.z, 0, 500) && (p.f === 1 || p.f === -1));
  need(ACTS.includes(p.a as Act) && LIVES.includes(p.l as Life) && num(p.hp, -1000, 100000) && num(p.mh, 1, 100000));
  need(p.sp === null || SPECIALS.includes(p.sp as Special));
  need(p.held === 0 || p.held === 1 || p.held === 2);
  const out: PlayerWire = {
    x: p.x as number, y: p.y as number, z: p.z as number, f: p.f as 1 | -1, a: p.a as Act, hp: p.hp as number, mh: p.mh as number,
    l: p.l as Life, av: typeof p.av === 'string' && (AVATARS as readonly string[]).includes(p.av) ? p.av : null,
    sp: p.sp as Special | null, held: p.held as 0 | 1 | 2,
  };
  if (p.c !== undefined) { need(int(p.c, 0, 99)); out.c = p.c as number; }
  if (p.rv !== undefined) { need(num(p.rv, 0, 1)); out.rv = p.rv as number; }
  if (p.sh === 1) out.sh = 1;
  if (p.bm !== undefined) { need(Array.isArray(p.bm) && p.bm.length === 3 && p.bm.every((x) => num(x)) && num(p.bm[2], 0, 400)); out.bm = p.bm as [number, number, number]; }
  if (p.k !== undefined) { need(int(p.k, 0, SPECIALS.length * 2 - 1)); out.k = p.k as number; }
  if (p.pj !== undefined) out.pj = tuples(p.pj, LIMIT.pj, 4, (t) => num(t[0]) && num(t[1]) && num(t[2]) && int(Math.abs(t[3] as number), 1, 4)) as [number, number, number, number][];
  return out;
}

function parseWorld(v: unknown): WorldWire {
  need(!!v && typeof v === 'object');
  const w = v as Record<string, unknown>;
  need(int(w.s, 0, 100000) && PHASES.includes(w.ph as Phase) && num(w.cam) && int(w.seed, 0, 2 ** 32) && num(w.t, 0, 1000));
  return {
    s: w.s as number, ph: w.ph as Phase, cam: w.cam as number, seed: w.seed as number, t: w.t as number,
    e: tuples(w.e, LIMIT.e, 9, (t) => int(t[0]) && int(t[1], 0, ENEMY_KINDS.length - 1) && t.slice(2).every((x) => num(x))) as EnemyWire[],
    sh: tuples(w.sh, LIMIT.sh, 3, (t) => t.every((x) => num(x))) as [number, number, number][],
    pr: tuples(w.pr, LIMIT.pr, 4, (t) => int(t[0]) && int(t[1], 0, PROP_KINDS.length - 1) && num(t[2]) && num(t[3])) as PropWire[],
    d: tuples(w.d, LIMIT.d, 5, (t) => int(t[0]) && int(t[1], 0, FOOD) && num(t[2]) && num(t[3]) && int(t[4], -1)) as DropWire[],
    hit: tuples(w.hit, LIMIT.hit, 3, (t) => int(t[0], 1) && num(t[1], 0, 10000) && num(t[2])) as WorldWire['hit'],
    kc: tuples(w.kc, LIMIT.kc, 2, (t) => int(t[0], 1) && int(t[1])) as WorldWire['kc'],
  };
}

/** 同房的人送來的；格式不對回 undefined（整則丟掉）。 */
export function parseMsg(data: unknown): Msg | undefined {
  if (!data || typeof data !== 'object') return undefined;
  const m = data as Record<string, unknown>;
  try {
    const out: Msg = {};
    if (m.j === 1) out.j = 1;
    if (m.lv === 1) out.lv = 1;
    if (m.room !== undefined) {
      const r = m.room as Record<string, unknown>;
      need(!!r && typeof r === 'object' && typeof r.open === 'boolean' && Array.isArray(r.members) && r.members.length <= LIMIT.members);
      need((r.members as unknown[]).every((x) => int(x, 1)));
      out.room = { members: r.members as number[], open: r.open as boolean };
    }
    if (m.p !== undefined) out.p = parsePlayer(m.p);
    if (m.w !== undefined) out.w = parseWorld(m.w);
    if (m.hits !== undefined) out.hits = tuples(m.hits, LIMIT.hits, 3, (t) => int(t[0]) && num(t[1], 0, 10000) && num(t[2], -400, 400)) as Msg['hits']; // 擊退：狂風可以推一整個畫面
    if (m.ff !== undefined) out.ff = tuples(m.ff, LIMIT.ff, 2, (t) => int(t[0], 1) && num(t[1], 0, 10000)) as Msg['ff'];
    for (const k of ['rv', 'pick'] as const) {
      if (m[k] !== undefined) { need(int(m[k])); out[k] = m[k] as number; }
    }
    if (m.say !== undefined) { need(typeof m.say === 'string' && m.say.length >= 1 && m.say.length <= SAY_MAX); out.say = (m.say as string).replace(/[\u0000-\u001f]/g, ''); }
    if (m.toss !== undefined) { need(Array.isArray(m.toss) && m.toss.length === 3 && int(m.toss[0], 0, SPECIALS.length - 1) && num(m.toss[1]) && num(m.toss[2], 0, DEPTH)); out.toss = m.toss as Msg['toss']; }
    for (const k of ['take', 'grab', 'brk'] as const) {
      if (m[k] === undefined) continue;
      need(Array.isArray(m[k]) && (m[k] as unknown[]).length <= LIMIT.ids && (m[k] as unknown[]).every((x) => int(x)));
      out[k] = m[k] as number[];
    }
    return out;
  } catch (e) {
    if (e instanceof Bad) return undefined;
    throw e;
  }
}

/** 主機打包世界：數字取到 0.1。 */
export function packWorld(w: WorldWire): WorldWire {
  return {
    ...w, cam: r1(w.cam),
    e: w.e.slice(0, LIMIT.e).map((e) => e.map((v, i) => (i < 2 ? v : r1(v))) as EnemyWire),
    sh: w.sh.slice(0, LIMIT.sh).map((s) => s.map(r1) as [number, number, number]),
    pr: w.pr.slice(0, LIMIT.pr).map(([id, k, x, y]) => [id, k, r1(x), r1(y)]),
    d: w.d.slice(0, LIMIT.d).map(([id, k, x, y, o]) => [id, k, r1(x), r1(y), o]),
    hit: w.hit.slice(0, LIMIT.hit),
    kc: w.kc.slice(0, LIMIT.kc),
  };
}
