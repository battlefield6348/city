/**
 * 街機音效、語音與音樂（全部 CC0，來源見 OFFICIAL_ASSETS.md；轉檔與名稱對照在 scripts/arcade-audio.py）。
 *
 * - 一種音效可以有好幾個版本（`sfx.json` 記版本數），每次隨機挑一個並微調音高，連段不會像機關槍。
 * - 報幕（`an-` 開頭）排隊播：一句講完才講下一句，不會互相蓋掉。
 * - 角色叫聲（`vo-聲線-台詞`）由 `voice()` 取名；沒有那句台詞的聲線（男聲沒有喊招）改用出招聲。
 *
 * - 只有「玩家正在玩」才出聲：待機示範（demo）給靜音版，機台旁不會一直吵。
 * - 一台遊戲一個 `ArcadeAudio`，`mount` 的 stopper 一定要呼叫 `stop()`：音樂停掉、節點拆掉、
 *   沒有任何遊戲在用時把共用的 `AudioContext` 暫停，離開機台後不會殘留聲音或資源。
 * - 音效檔第一次用到才抓、抓過就快取（只會抓到場上角色的聲線）；音樂只抓正在玩的那一首。
 * - M 切換靜音，記在 localStorage；城市本身的靜音（`isSoundMuted`）一樣有效。
 */
import { ASSET_BASE } from './sprites';
import { isSoundMuted } from '../sacredSound';
import { variants, type SfxName } from './sounds';

export { voice, type SfxName, type VoiceId, type VoiceLine } from './sounds';
export type MusicName = 'duel' | 'brawl';

export interface ArcadeAudio {
  sfx(name: SfxName, opts?: { gain?: number; rate?: number }): void;
  /** 把模擬器吐出來的音效事件全部播掉並清空。 */
  flush(events: SfxName[]): void;
  /** 先把這些音效的每個版本抓下來解碼好（開打前呼叫，第一下才不會慢半拍）。 */
  preload(names: SfxName[]): void;
  toggleMute(): boolean;
  readonly muted: boolean;
  stop(): void;
}

const MUTE_KEY = 'iini-city:arcade:muted';
const SFX_GAIN = 0.7;
const MUSIC_GAIN = 0.2;
/** 同一種音效兩次之間至少隔這麼久（秒），群架時不會疊成一團爆音。 */
const GAP: Partial<Record<SfxName, number>> = { hit: 0.05, 'hit-kick': 0.05, 'hit-heavy': 0.05, guard: 0.06, swing: 0.06, 'swing-heavy': 0.06, jump: 0.1, land: 0.1, fall: 0.1 };
const DEFAULT_GAP = 0.03;
/** 角色叫聲比較長，同一個聲線講話時不再疊下一句。 */
const VOICE_GAP = 0.28;
const VOICE_GAIN = 0.85;

export const NO_AUDIO: ArcadeAudio = { sfx() {}, flush(events) { events.length = 0; }, preload() {}, toggleMute: () => false, muted: true, stop() {} };

let context: AudioContext | null = null;
let users = 0;
const buffers = new Map<string, Promise<AudioBuffer | null>>();

function ensureContext(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  context ??= new AudioContext();
  if (context.state === 'suspended') void context.resume();
  return context;
}

function bufferOf(ctx: AudioContext, path: string): Promise<AudioBuffer | null> {
  let p = buffers.get(path);
  if (!p) {
    p = fetch(ASSET_BASE + 'audio/' + path)
      .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then(data => ctx.decodeAudioData(data))
      .catch(() => null);
    buffers.set(path, p);
  }
  return p;
}

function storedMute(): boolean {
  try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; }
}

/** `live` 為 false（待機示範）回靜音版，什麼都不載入。 */
export function createAudio(live: boolean, music: MusicName): ArcadeAudio {
  if (!live) return NO_AUDIO;
  const ctx = ensureContext();
  if (!ctx) return NO_AUDIO;
  users++;
  const master = ctx.createGain();
  master.connect(ctx.destination);
  let userMuted = storedMute();
  let stopped = false;
  let song: AudioBufferSourceNode | null = null;
  const last = new Map<string, number>();
  let announcerFree = 0;
  let announcerChain: Promise<AudioBuffer | null> = Promise.resolve(null);
  const silent = () => userMuted || isSoundMuted();
  const apply = () => master.gain.setTargetAtTime(silent() ? 0 : 1, ctx.currentTime, 0.02);
  apply();

  void bufferOf(ctx, `music/${music}.ogg`).then(buffer => {
    if (!buffer || stopped) return;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer; source.loop = true;
    gain.gain.value = MUSIC_GAIN;
    source.connect(gain).connect(master);
    source.start();
    song = source;
  });

  const api: ArcadeAudio = {
    sfx(name, opts = {}) {
      if (stopped || silent()) return;
      const now = ctx.currentTime;
      const announcer = name.startsWith('an-'), spoken = name.startsWith('vo-');
      // 同一個聲線共用一個間隔，不同台詞也不會疊在一起
      const key = spoken ? name.split('-').slice(0, 2).join('-') : name;
      if (!announcer && now - (last.get(key) ?? -1) < (spoken ? VOICE_GAP : GAP[name] ?? DEFAULT_GAP)) return;
      last.set(key, now);
      const n = variants[name], file = n > 1 ? `${name}-${Math.floor(Math.random() * n)}` : name;
      const load = bufferOf(ctx, `sfx/${file}.ogg`);
      const ready = announcer ? (announcerChain = announcerChain.then(() => load)) : load;
      void ready.then(buffer => {
        if (!buffer || stopped) return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        source.playbackRate.value = (opts.rate ?? 1) * (announcer ? 1 : 0.95 + Math.random() * 0.1);
        gain.gain.value = (announcer || spoken ? VOICE_GAIN : SFX_GAIN) * (opts.gain ?? 1);
        source.connect(gain).connect(master);
        const at = announcer ? Math.max(ctx.currentTime, announcerFree) : 0;
        if (announcer) announcerFree = at + buffer.duration + 0.08;
        source.start(at);
      });
    },
    preload(names) {
      for (const name of names) {
        const n = variants[name];
        for (let i = 0; i < n; i++) void bufferOf(ctx, `sfx/${n > 1 ? `${name}-${i}` : name}.ogg`);
      }
    },
    flush(events) {
      for (const name of events) api.sfx(name);
      events.length = 0;
    },
    toggleMute() {
      userMuted = !userMuted;
      try { localStorage.setItem(MUTE_KEY, userMuted ? '1' : '0'); } catch { /* 無痕模式只在這次有效 */ }
      apply();
      return userMuted;
    },
    get muted() { return silent(); },
    stop() {
      if (stopped) return;
      stopped = true;
      try { song?.stop(); } catch { /* 已經停了 */ }
      song?.disconnect(); song = null;
      master.disconnect();
      if (--users <= 0 && context) { users = 0; void context.suspend(); }
    },
  };
  return api;
}
