// 住家客廳電視播 YouTube（2026-11-20 使用者：用手機控制投影、真的放 YouTube 直播連結、多人一起看）：純函式。
// 只有人在住家裡才能用手機控制；屋裡的人看到同一支影片、同一個進度。狀態照「最後一次操作的時間 t」取最新的：
// 每個知道狀態的人都把它放進自己的城市狀態（tv）廣播，晚進來的人收到誰的都行。

export interface HomeTvState {
  id: string | null; // YouTube 影片編號；null 是關掉
  playing: boolean;
  base: number; // 播放中：進度 0 秒對應的電腦時間（毫秒）；暫停時不用
  pos: number; // 暫停時停在第幾秒
  t: number; // 最後一次操作的電腦時間（毫秒），比大小用
}

export const TV_OFF: HomeTvState = { id: null, playing: false, base: 0, pos: 0, t: 0 };

const ID = /^[A-Za-z0-9_-]{11}$/;

/** 從各種 YouTube 網址抓出影片編號（watch?v=、youtu.be/、/live/、/shorts/、/embed/，或直接貼 11 碼編號）；認不得回 null。 */
export function parseYouTube(input: string): string | null {
  const s = input.trim();
  if (ID.test(s)) return s;
  let u: URL;
  try {
    u = new URL(s.startsWith('http') ? s : `https://${s}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\.|^m\./, '');
  let id: string | null = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] ?? null;
  else if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v');
    const m = u.pathname.match(/^\/(?:live|shorts|embed)\/([^/?#]+)/);
    if (!id && m) id = m[1]!;
  }
  return id && ID.test(id) ? id : null;
}

/** 現在播到第幾秒。 */
export function tvPosition(s: HomeTvState, nowMs: number): number {
  if (!s.id) return 0;
  return s.playing ? Math.max(0, (nowMs - s.base) / 1000) : s.pos;
}

export function tvPlay(id: string, nowMs: number): HomeTvState {
  return { id, playing: true, base: nowMs, pos: 0, t: nowMs };
}
export function tvPause(s: HomeTvState, nowMs: number): HomeTvState {
  if (!s.id || !s.playing) return s;
  return { ...s, playing: false, pos: tvPosition(s, nowMs), t: nowMs };
}
export function tvResume(s: HomeTvState, nowMs: number): HomeTvState {
  if (!s.id || s.playing) return s;
  return { ...s, playing: true, base: nowMs - s.pos * 1000, t: nowMs };
}
export function tvStop(nowMs: number): HomeTvState {
  return { ...TV_OFF, t: nowMs };
}

/** 線上格式：[id 或空字串, 播放中 1/0, base, pos, t]。 */
export type TvWire = [string, 0 | 1, number, number, number];
export function packTv(s: HomeTvState): TvWire {
  return [s.id ?? '', s.playing ? 1 : 0, Math.round(s.base), +s.pos.toFixed(2), Math.round(s.t)];
}
/** 別人送的不可信：格式不對回 null。 */
export function parseTv(data: unknown): HomeTvState | null {
  if (!Array.isArray(data) || data.length !== 5) return null;
  const [id, p, base, pos, t] = data as unknown[];
  if (typeof id !== 'string' || (id !== '' && !ID.test(id))) return null;
  if (p !== 0 && p !== 1) return null;
  for (const n of [base, pos, t]) if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
  return { id: id || null, playing: p === 1, base: base as number, pos: pos as number, t: t as number };
}

/** 兩份狀態取比較新的那份（t 一樣時保留自己的）。 */
export function newerTv(mine: HomeTvState, theirs: HomeTvState | null): HomeTvState {
  return theirs && theirs.t > mine.t ? theirs : mine;
}

// 客廳舞廳燈的開關（2026-11-23 使用者：開關同步，燈光各自的電腦算）：誰切了大家都切，取時間比較新的
export const DISCO_MODES = ['off', 'edm', 'ballad'] as const;
export type DiscoWire = [number, number];
export interface DiscoState {
  mode: (typeof DISCO_MODES)[number];
  t: number; // 切換的電腦時間（毫秒）；0 是沒人切過
}
export const packDisco = (s: DiscoState): DiscoWire => [DISCO_MODES.indexOf(s.mode), Math.round(s.t)];
/** 別人送的不可信：格式不對回 null。 */
export function parseDisco(data: unknown): DiscoState | null {
  if (!Array.isArray(data) || data.length !== 2) return null;
  const [m, t] = data as unknown[];
  if (typeof m !== 'number' || !Number.isInteger(m) || m < 0 || m >= DISCO_MODES.length) return null;
  if (typeof t !== 'number' || !Number.isFinite(t) || t <= 0) return null;
  return { mode: DISCO_MODES[m]!, t };
}
