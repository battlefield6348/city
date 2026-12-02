// 住家客廳電視播 YouTube（2026-11-20 使用者：用手機控制投影、真的放 YouTube 直播連結、多人一起看）：純函式。
// 只有人在住家裡才能用手機控制（S184 起也能播整套歌單，大家同一首同一個進度）；屋裡的人看到同一支影片、同一個進度。狀態照「最後一次操作的時間 t」取最新的：
// 每個知道狀態的人都把它放進自己的城市狀態（tv）廣播，晚進來的人收到誰的都行。

export interface HomeTvState {
  id: string | null; // YouTube 影片編號；只貼歌單時是 null
  list: string | null; // 歌單編號（S184）；null 是單支影片
  idx: number; // 歌單播到第幾首（0 起算）；-1 是從 id 那首開始、還不知道是第幾首（播放器回報後補上）
  playing: boolean;
  base: number; // 播放中：這一首進度 0 秒對應的電腦時間（毫秒）；暫停時不用
  pos: number; // 暫停時停在這一首的第幾秒
  t: number; // 最後一次操作的電腦時間（毫秒），比大小用
  title?: string; // 影片／歌曲名稱（由分享文字或 oEmbed 取得，選填）
}

export const TV_OFF: HomeTvState = { id: null, list: null, idx: -1, playing: false, base: 0, pos: 0, t: 0 };

const ID = /^[A-Za-z0-9_-]{11}$/;
const BILI_BV = /^BV[A-Za-z0-9]{10}$/;
const BILI_AV = /^av\d{1,12}$/i;
const MEDIA_ID = /^(?:[A-Za-z0-9_-]{11}|bili:(?:BV[A-Za-z0-9]{10}|av\d{1,12})|(?:sc|aud):https?:\/\/[^\s<>"']{6,300})$/;
const LIST = /^[A-Za-z0-9_-]{2,64}$/;

export type MediaKind =
  | { kind: 'youtube'; id: string | null }
  | { kind: 'bilibili'; bvid?: string; aid?: string }
  | { kind: 'soundcloud'; url: string }
  | { kind: 'audio'; url: string };

/** 辨識 TvSource.id 屬於哪種播放器（YouTube／Bilibili／SoundCloud／直接音檔）。 */
export function mediaKind(id: string | null): MediaKind {
  if (!id) return { kind: 'youtube', id: null };
  if (id.startsWith('bili:')) {
    const raw = id.slice(5);
    return BILI_BV.test(raw) ? { kind: 'bilibili', bvid: raw } : { kind: 'bilibili', aid: raw.replace(/^av/i, '') };
  }
  if (id.startsWith('sc:')) return { kind: 'soundcloud', url: id.slice(3) };
  if (id.startsWith('aud:')) return { kind: 'audio', url: id.slice(4) };
  return { kind: 'youtube', id };
}

/** 手機貼的連結指到什麼：單支影片（id）、歌單（list，從第 idx 首開始；-1 是從 id 那首開始）。 */
export interface TvSource {
  id: string | null;
  list: string | null;
  idx: number;
  title?: string;
  start?: number;
}

/** 將 HomeTvState / TvSource 還原成可開啟與複製的原始網址。 */
export function mediaUrl(s: { id: string | null; list?: string | null }): string | null {
  if (s.id) {
    const k = mediaKind(s.id);
    if (k.kind === 'bilibili') return `https://www.bilibili.com/video/${k.bvid ?? `av${k.aid}`}`;
    if (k.kind === 'soundcloud' || k.kind === 'audio') return k.url;
    if (k.id) return s.list ? `https://www.youtube.com/watch?v=${k.id}&list=${s.list}` : `https://www.youtube.com/watch?v=${k.id}`;
  }
  if (s.list) return `https://www.youtube.com/playlist?list=${s.list}`;
  return null;
}

/** 尚未取得影片標題時的易讀備援名稱。 */
export function mediaTitleFallback(s: { id: string | null; list?: string | null }): string {
  if (s.id) {
    const k = mediaKind(s.id);
    if (k.kind === 'bilibili') return `Bilibili 影片（${k.bvid ?? `av${k.aid}`}）`;
    if (k.kind === 'soundcloud') {
      const seg = k.url.split('/').filter(Boolean).pop();
      return seg ? decodeURIComponent(seg).replace(/-/g, ' ') : 'SoundCloud 音樂';
    }
    if (k.kind === 'audio') {
      const seg = k.url.split('?')[0]!.split('/').pop();
      return seg ? decodeURIComponent(seg) : '音檔串流';
    }
    return s.list ? 'YouTube 歌單' : 'YouTube 影片';
  }
  return s.list ? 'YouTube 歌單' : '';
}

/** 嘗試透過公開 oEmbed（noembed.com）取得影片標題；失敗或離線時回傳 null，不拋錯。 */
export async function fetchMediaTitle(url: string): Promise<string | null> {
  if (typeof fetch === 'undefined') return null;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 4000) : null;
  try {
    const res = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(url)}`, { signal: ctrl?.signal });
    if (res.ok) {
      const data = (await res.json()) as { title?: unknown };
      if (typeof data.title === 'string' && data.title.trim()) return data.title.trim().slice(0, 120);
    }
  } catch { /* ignore CORS / offline */ } finally {
    if (timer) clearTimeout(timer);
  }
  return null;
}

/** 電視開著沒有（有影片或歌單）。 */
export const tvOn = (s: HomeTvState) => !!(s.id || s.list);
/** 播放器載的是哪一份：歌單換歌不算換片、不用重建 iframe；同一份歌單貼另一支影片的連結算換片（不然只會重播目前那首）。 */
export const tvKey = (s: HomeTvState) => (s.list ? `list:${s.list}:${s.id ?? ''}` : s.id);

/**
 * 從各種 YouTube 網址抓出要播什麼（watch?v=、youtu.be/、/live/、/shorts/、/embed/，或直接貼 11 碼編號）；
 * 帶 list= 的是整套歌單（S184：playlist?list=、watch?v=…&list=…&index=N），認不得回 null。
 */
export function parseYouTube(input: string): TvSource | null {
  const s = input.trim();
  if (ID.test(s)) return { id: s, list: null, idx: -1 };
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
    if (!id && m && m[1] !== 'videoseries') id = m[1]!;
  } else return null;
  if (id && !ID.test(id)) id = null;
  let list = u.searchParams.get('list');
  // 自動合輯（RD）每個人產生的歌不一樣、按讚（LL）和稍後觀看（WL）是私人清單別人嵌不起來：當單支影片播
  if (list && (!LIST.test(list) || /^(RD|LL|WL)/.test(list))) list = null;
  if (!list) return id ? { id, list: null, idx: -1 } : null;
  // 網址上的 index 從 1 算；只貼歌單從第一首開始，帶影片沒帶 index 就從那支開始、等播放器回報是第幾首
  const n = Number(u.searchParams.get('index'));
  const idx = Number.isInteger(n) && n >= 1 ? n - 1 : id ? -1 : 0;
  return { id, list, idx };
}

/**
 * 支援多平台媒體連結：YouTube（影片／直播／Shorts／歌單）、Bilibili（BV／av 號）、SoundCloud 曲目／歌單、以及直接音檔串流（.mp3/.ogg/.wav/.aac/.m4a/.flac）。
 */
export function parseMedia(input: string): TvSource | null {
  const raw = input.trim();
  if (!raw) return null;
  // 支援從分享文字（例如 B 站「【周杰倫-半島鐵盒】 https://www.bilibili.com/video/BV1...」）同時擷取標題與網址
  const urlMatch = raw.match(/https?:\/\/[^\s<>"']+/i);
  const extractedTitle = urlMatch
    ? raw
        .replace(urlMatch[0], '')
        .replace(/^[\s【\[「『]+|[\s】\]」』\-—–:：]+$/g, '')
        .trim()
        .slice(0, 120)
    : '';
  const target = urlMatch ? urlMatch[0] : raw;
  const withTitle = (src: TvSource | null): TvSource | null => (src && extractedTitle ? { ...src, title: extractedTitle } : src);

  const yt = parseYouTube(target);
  if (yt) {
    let start: number | undefined;
    try {
      const u = new URL(target.startsWith('http') ? target : `https://${target}`);
      start = parseTimestamp(u.searchParams.get('t') ?? u.searchParams.get('start') ?? '') ?? undefined;
    } catch { /* ignore */ }
    return withTitle(start ? { ...yt, start } : yt);
  }
  const s = target.trim();
  if (!s) return null;
  // 直接貼 BV 號或 av 號
  if (BILI_BV.test(s)) return withTitle({ id: `bili:${s}`, list: null, idx: -1 });
  if (BILI_AV.test(s)) return withTitle({ id: `bili:${s.toLowerCase()}`, list: null, idx: -1 });
  let u: URL;
  try {
    u = new URL(s.startsWith('http') ? s : `https://${s}`);
  } catch {
    return null;
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^www\.|^m\./, '').toLowerCase();
  // Bilibili（bilibili.com/video/BV... 或 av...）
  if (host === 'bilibili.com' || host.endsWith('.bilibili.com')) {
    const bv = u.pathname.match(/\/video\/(BV[A-Za-z0-9]{10})/)?.[1] ?? u.searchParams.get('bvid');
    if (bv && BILI_BV.test(bv)) return withTitle({ id: `bili:${bv}`, list: null, idx: -1 });
    const av = u.pathname.match(/\/video\/(av\d{1,12})/i)?.[1];
    if (av && BILI_AV.test(av)) return withTitle({ id: `bili:${av.toLowerCase()}`, list: null, idx: -1 });
    return null;
  }
  // SoundCloud（soundcloud.com/...）
  if (host === 'soundcloud.com' || host === 'on.soundcloud.com') {
    const clean = `${u.origin}${u.pathname}`;
    if (clean.length > 300 || u.pathname.length < 3) return null;
    return withTitle({ id: `sc:${clean}`, list: null, idx: -1 });
  }
  // 直接音檔／電台連結
  if (/\.(mp3|ogg|wav|aac|m4a|flac)(?:$|\?)/i.test(u.pathname + u.search) && u.href.length <= 300) {
    return withTitle({ id: `aud:${u.href}`, list: null, idx: -1 });
  }
  return null;
}

/** 解析時間字串為秒數：支援 "90"、"1:30"、"1:02:15"、"2m30s"、"1h2m3s"。 */
export function parseTimestamp(raw: string): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (/^\d+$/.test(s)) return Math.min(86400, Number(s));
  const colon = s.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/);
  if (colon) {
    const a = Number(colon[1]);
    const b = Number(colon[2]);
    const c = colon[3] !== undefined ? Number(colon[3]) : null;
    if (c !== null) return Math.min(86400, a * 3600 + b * 60 + c);
    return Math.min(86400, a * 60 + b);
  }
  const hms = s.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
  if (hms && (hms[1] || hms[2] || hms[3])) {
    return Math.min(86400, Number(hms[1] ?? 0) * 3600 + Number(hms[2] ?? 0) * 60 + Number(hms[3] ?? 0));
  }
  return null;
}

/** 將秒數格式化為 MM:SS 或 H:MM:SS。 */
export function formatTimestamp(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${pad(m)}:${pad(r)}`;
}

/** 現在播到這一首的第幾秒。 */
export function tvPosition(s: HomeTvState, nowMs: number): number {
  if (!tvOn(s)) return 0;
  return s.playing ? Math.max(0, (nowMs - s.base) / 1000) : s.pos;
}

export function tvPlay(src: TvSource, nowMs: number): HomeTvState {
  const start = src.start && src.start > 0 ? Math.floor(src.start) : 0;
  return { id: src.id, list: src.list, idx: src.list ? src.idx : -1, playing: true, base: nowMs - start * 1000, pos: start, t: nowMs, ...(src.title ? { title: src.title.slice(0, 120) } : {}) };
}
export function tvSeek(s: HomeTvState, sec: number, nowMs: number): HomeTvState {
  if (!tvOn(s)) return s;
  const clamped = Math.max(0, Math.floor(sec));
  return s.playing
    ? { ...s, base: nowMs - clamped * 1000, pos: clamped, t: nowMs }
    : { ...s, pos: clamped, t: nowMs };
}
export function tvPause(s: HomeTvState, nowMs: number): HomeTvState {
  if (!tvOn(s) || !s.playing) return s;
  return { ...s, playing: false, pos: tvPosition(s, nowMs), t: nowMs };
}
export function tvResume(s: HomeTvState, nowMs: number): HomeTvState {
  if (!tvOn(s) || s.playing) return s;
  return { ...s, playing: true, base: nowMs - s.pos * 1000, t: nowMs };
}
export function tvStop(nowMs: number): HomeTvState {
  return { ...TV_OFF, t: nowMs };
}

/**
 * 播放器回報歌單播到第 idx 首、這首第 sec 秒（S184）：歌單自己往後換首，或從 id 那首開始時第一次知道是第幾首，
 * 回傳要同步給大家的新狀態；其他情況（同一首、往回、慢半拍的舊回報）不改，免得兩台電腦互相蓋來蓋去。
 */
export function tvAdvance(s: HomeTvState, idx: number, sec: number, nowMs: number): HomeTvState | null {
  if (!s.list || !s.playing || !Number.isInteger(idx) || idx < 0) return null;
  if (s.idx < 0) return { ...s, idx, t: nowMs }; // 只是補上第幾首，進度照舊
  if (idx <= s.idx) return null; // 中間有不能播的影片會一次跳好幾首；往回的是慢半拍的舊回報
  return { ...s, idx, base: nowMs - Math.max(0, sec) * 1000, t: nowMs };
}

/** 線上格式：[id 或空字串, 播放中 1/0, base, pos, t, 歌單或空字串, 第幾首, 影片名稱(選填)]；相容舊版 5／7 格。 */
export type TvWire1 = [string, 0 | 1, number, number, number];
export type TvWire = [...TvWire1, string, number] | [...TvWire1, string, number, string];
export function packTv(s: HomeTvState): TvWire | TvWire1 {
  const one: TvWire1 = [s.id ?? '', s.playing ? 1 : 0, Math.round(s.base), +s.pos.toFixed(2), Math.round(s.t)];
  if (s.title) return [...one, s.list ?? '', s.list ? s.idx : -1, s.title.slice(0, 120)];
  return s.list ? [...one, s.list, s.idx] : one; // 單支影片無標題照舊送 5 格，相容舊分頁
}
/** 別人送的不可信：格式不對回 null。 */
export function parseTv(data: unknown): HomeTvState | null {
  if (!Array.isArray(data) || (data.length !== 5 && data.length !== 7 && data.length !== 8)) return null;
  const [id, p, base, pos, t, list = '', idx = -1, rawTitle] = data as unknown[];
  if (typeof id !== 'string' || (id !== '' && !MEDIA_ID.test(id))) return null;
  if (typeof list !== 'string' || (list !== '' && !LIST.test(list))) return null;
  if (!Number.isInteger(idx) || (idx as number) < -1) return null;
  if (p !== 0 && p !== 1) return null;
  for (const n of [base, pos, t]) if (typeof n !== 'number' || !Number.isFinite(n) || n < 0) return null;
  const title = typeof rawTitle === 'string' && rawTitle.trim() ? rawTitle.trim().slice(0, 120) : undefined;
  return { id: id || null, list: list || null, idx: list ? (idx as number) : -1, playing: p === 1, base: base as number, pos: pos as number, t: t as number, ...(title ? { title } : {}) };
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

// 夜店超大銀幕的開關（S185，2026-11-24 使用者：銀幕太大要能關；關掉只停畫面、歌照放）：同舞廳燈，取時間比較新的
export interface ScreenState {
  on: boolean;
  t: number; // 切換的電腦時間（毫秒）；0 是沒人切過（預設開著）
}
export const SCREEN_DEFAULT: ScreenState = { on: true, t: 0 };
export const packScreen = (s: ScreenState): [0 | 1, number] => [s.on ? 1 : 0, Math.round(s.t)];
export function parseScreen(data: unknown): ScreenState | null {
  if (!Array.isArray(data) || data.length !== 2) return null;
  const [on, t] = data as unknown[];
  if ((on !== 0 && on !== 1) || typeof t !== 'number' || !Number.isFinite(t) || t <= 0) return null;
  return { on: on === 1, t };
}

// 住家室內燈與窗簾同步（全部人同步看到開關窗簾與切換室內燈）：同舞廳燈，取時間比較新的
export const HOME_LIGHT_MODES = ['off', 'warm', 'bright'] as const;
export type HomeLightKind = (typeof HOME_LIGHT_MODES)[number];
export type HomeEnvWire = [number, 0 | 1, number];
export interface HomeEnvState {
  light: HomeLightKind;
  curtains: boolean;
  t: number;
}
export const HOME_ENV_DEFAULT: HomeEnvState = { light: 'warm', curtains: false, t: 0 };
export const packHomeEnv = (s: HomeEnvState): HomeEnvWire => [HOME_LIGHT_MODES.indexOf(s.light), s.curtains ? 1 : 0, Math.round(s.t)];
export function parseHomeEnv(data: unknown): HomeEnvState | null {
  if (!Array.isArray(data) || data.length !== 3) return null;
  const [l, c, t] = data as unknown[];
  if (typeof l !== 'number' || !Number.isInteger(l) || l < 0 || l >= HOME_LIGHT_MODES.length) return null;
  if (c !== 0 && c !== 1) return null;
  if (typeof t !== 'number' || !Number.isFinite(t) || t <= 0) return null;
  return { light: HOME_LIGHT_MODES[l]!, curtains: c === 1, t };
}
