// 公會裡的在線的人（S130-4）：走城市既有的 WebSocket，送另外一則 {guild: …}（同聊天 {chat}，不併進 3D 行走狀態、
// 伺服器只轉送不解讀）。只有此刻開著公會的人會送，所以畫面上就是在線的人；關掉送 {guild: null}，斷線靠伺服器的 left。
import { AVATARS } from '@/city/avatars';
import { PLAY } from '@/play';
import { connectionId, leaveCity, onCity, sendCity, GUILD_ROOM } from '@/realtime';

export type Dir = 'up' | 'down' | 'left' | 'right';
/** 線上格式：公會地圖的像素座標、面向、坐在第幾張椅子（-1 站著）、城市角色、要通知走去布告欄看的帳號（只帶一次）。 */
export interface GuildWire {
  x: number;
  y: number;
  d: Dir;
  s: number;
  a: string | null;
  n?: number[];
}

const DIRS: Dir[] = ['up', 'down', 'left', 'right'];
const SEND_EVERY = 150; // 毫秒；有變才送
const IDLE_EVERY = 1000; // 沒變也每秒送一次，別人才知道你還在
export const STALE_AFTER = 5000;

/**
 * 驗別人送的（不可信）：不是公會訊息回 undefined；{guild: null} 是離開回 null；格式不對整則丟掉也回 undefined。
 * w、h 是地圖像素大小（minY 是上緣，北邊的雕像園在負的座標），seats 是椅子數。
 */
export function parseGuild(data: unknown, w: number, h: number, seats: number, minY = 0): GuildWire | null | undefined {
  if (!data || typeof data !== 'object' || !('guild' in data)) return undefined;
  const g = (data as { guild: unknown }).guild;
  if (g === null) return null;
  if (!g || typeof g !== 'object') return undefined;
  const { x, y, d, s, a, n } = g as Record<string, unknown>;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  if (x < 0 || y < minY || x > w || y > h) return undefined; // minY：北邊的雕像園是負的
  const seat = Number.isInteger(s) && (s as number) >= 0 && (s as number) < seats ? (s as number) : -1;
  const avatar = typeof a === 'string' && (AVATARS as readonly string[]).includes(a) ? a : null;
  const notify = Array.isArray(n) ? n.filter((id): id is number => Number.isSafeInteger(id)).slice(0, 10) : undefined;
  return { x, y, d: DIRS.includes(d as Dir) ? (d as Dir) : 'down', s: seat, a: avatar, ...(notify?.length ? { n: notify } : {}) };
}

export interface PresenceHooks {
  /** 自己現在的狀態（還沒進公會是 null）。 */
  mine(): Omit<GuildWire, 'n'> | null;
  /** 收到別人的：from 連線編號、user 伺服器補的帳號 id。 */
  upsert(from: number, user: number, wire: GuildWire): void;
  remove(from: number): void;
  /** 有人開委託給自己（對方張貼時自己也在公會裡）。 */
  noticed(): void;
  myUserId(): number | null;
  bounds(): { w: number; h: number; seats: number; minY: number };
}

let hooks: PresenceHooks | null = null;
let active = false;
let timer: ReturnType<typeof setInterval> | undefined;
let lastSent = '';
let lastAt = 0;
let pendingNotify: number[] = [];
const seen = new Map<number, number>(); // 連線編號 → 最後收到的時間
// 此刻在城市裡的人（勇者雕像園的「在城市中」）：別人的城市狀態是 {m: 模式, …}，m 是 off 或連線斷了、STALE_AFTER 沒消息就不算
const inCity = new Map<number, { user: number; at: number }>();

/** 此刻在城市裡（不在公會）的帳號。遊玩模式關閉時大家不送城市狀態，這裡是空的。 */
export function cityUserIds(): Set<number> {
  const now = performance.now();
  const ids = new Set<number>();
  for (const [from, c] of inCity) {
    if (now - c.at > STALE_AFTER) inCity.delete(from);
    else ids.add(c.user);
  }
  return ids;
}

/** 註冊收訊息（只做一次；公會收起來時也照樣更新別人，打開時馬上看得到）。 */
export function initPresence(h: PresenceHooks) {
  if (hooks) return;
  hooks = h;
  onCity((e) => {
    if (e.type === 'reset') {
      for (const id of [...seen.keys()]) drop(id);
      inCity.clear();
      return;
    }
    if (e.type === 'left') {
      inCity.delete(e.from);
      return drop(e.from);
    }
    const m = (e.data as { m?: unknown } | null)?.m;
    if (typeof m === 'string') {
      if (m === 'off') inCity.delete(e.from);
      else inCity.set(e.from, { user: e.user, at: performance.now() });
    }
    const { w, h: hh, seats, minY } = h.bounds();
    const wire = parseGuild(e.data, w, hh, seats, minY);
    if (wire === undefined) return;
    if (wire === null) return drop(e.from);
    seen.set(e.from, performance.now());
    h.upsert(e.from, e.user, wire);
    const me = h.myUserId();
    if (active && me !== null && wire.n?.includes(me)) h.noticed();
  });
}

function drop(from: number) {
  seen.delete(from);
  hooks?.remove(from);
}

function tick() {
  const now = performance.now();
  for (const [id, at] of seen) if (now - at > STALE_AFTER) drop(id);
  const me = hooks?.mine();
  if (!me) return;
  const key = JSON.stringify(me);
  if (key === lastSent && now - lastAt < IDLE_EVERY && !pendingNotify.length) return;
  const msg: GuildWire = pendingNotify.length ? { ...me, n: pendingNotify } : me;
  if (sendCity({ guild: msg }, GUILD_ROOM)) {
    lastSent = key;
    lastAt = now;
    pendingNotify = [];
  }
}

/** 進公會：開始送自己的狀態。 */
export function startPresence() {
  active = true;
  lastSent = '';
  clearInterval(timer);
  timer = setInterval(tick, SEND_EVERY);
  tick();
}

/** 離開公會：告訴大家自己走了。遊玩模式關閉時城市頁不會送 city-leave，這裡補送（不然伺服器一直轉城市訊息過來）。 */
export function stopPresence() {
  active = false;
  clearInterval(timer);
  pendingNotify = [];
  sendCity({ guild: null }, GUILD_ROOM);
  if (!PLAY) leaveCity();
}

/** 張貼委託後請被指派的人走去布告欄看（對方自己的畫面動他的角色，大家都看得到）。 */
export function notify(userId: number) {
  if (!active) return; // 張貼後 1.6 秒才通知，這中間關掉公會的話不要留到下次打開才送
  if (!pendingNotify.includes(userId)) pendingNotify.push(userId);
}

export const myConnection = () => connectionId();
