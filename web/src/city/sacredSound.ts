// 聖地音效（S38-7，使用者決定全用 Web Audio 即時合成、不用音檔，沒有授權問題）
// 路由：每個聲音 → 效果匯流（乾聲）＋送殘響 → 總音量（靜音是 0）→ 壓縮器 → 喇叭；環境音另一條匯流，靠近聖地淡入、離開淡出
// AudioContext 要等使用者互動後才建（瀏覽器的自動播放規定）：CityView 在 pointerdown／keydown 時呼叫 unlockSound
import type { SiteKind } from './suburbs';

export type SacredSound =
  | 'bell' // 寺廟的梵鐘：低沉、長、有嗡嗡的拍頻
  | 'chime' // 磬／鈴：432 Hz 加五個不和諧泛音
  | 'moktak' // 木魚：空心木頭叩一聲
  | 'jiao' // 擲筊：兩片木頭落地彈兩三下
  | 'sticks' // 搖籤筒：一把竹籤嘩啦啦
  | 'fire' // 香爐、金爐的火：嘩的一聲加劈啪
  | 'bead' // 撥念珠：喀嗒
  | 'churchBell' // 教堂鐘：七個泛音加長殘響
  | 'shrineBell' // 神社的鈴（搖鈴）：一串高頻的叮鈴
  | 'clap' // 拍手
  | 'fwLaunch' // 煙火升空（S137）：咻——往上滑的哨音加嘶嘶聲
  | 'fwBoom' // 煙火炸開（S137）：低沉的碰加一串劈哩啪啦
  | 'bikeBell' // 腳踏車鈴（S158）：叮鈴兩聲
  | 'railArrival' | 'railClosing'
  | 'flush'; // 馬桶沖水（S200）：嘩——的水聲由大到小、尾巴咕嚕

export const SACRED_SOUNDS: readonly SacredSound[] = ['bell', 'chime', 'moktak', 'jiao', 'sticks', 'fire', 'bead', 'churchBell', 'shrineBell', 'clap', 'fwLaunch', 'fwBoom', 'bikeBell', 'railArrival', 'railClosing', 'flush'];

const MUTE_KEY = 'iini.city.muted';
const MASTER = 0.5;
const MAX_VOICES = 24; // 同時最多幾個聲音，超過的新聲音不播（連點木魚也不會疊爆）
const REVERB_SECONDS = 3.2; // 殘響長度（程式產生的衰減雜訊）
const FADE_IN = 1; // 環境音淡入、淡出的時間常數（秒；約三倍時間到位）
const FADE_OUT = 0.6;

type Bus = { ctx: AudioContext; master: GainNode; fx: GainNode; send: GainNode; amb: GainNode; noise: AudioBuffer };
const DUCK = 0.15; // 沉船音樂播著時環境音（海浪）剩幾成（2026-12-01 使用者：海浪蓋過音樂）
let ducked = false;
/** 環境音壓低／放回（約 1 秒滑過去）。 */
function duckAmbient(on: boolean) {
  if (on === ducked) return;
  ducked = on;
  if (bus) bus.amb.gain.setTargetAtTime(on ? DUCK : 1, bus.ctx.currentTime, 0.3);
}
let bus: Bus | null = null;
let muted = readMuted();
let night = false;
let voices = 0;
let wantAmbient: SiteKind | null = null;
type AmbientKind = SiteKind | 'beach';
let ambient: { kind: AmbientKind; stop: () => void } | null = null;

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

/** 使用者互動（點擊、按鍵）時呼叫：第一次建 AudioContext，之後被瀏覽器暫停了就叫醒；回傳有沒有聲音可用。 */
export function unlockSound(): boolean {
  if (!bus) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return false;
    bus = makeBus(new Ctx());
    refreshAmbient();
  }
  if (bus.ctx.state === 'suspended') void bus.ctx.resume();
  return true;
}

function makeBus(ctx: AudioContext): Bus {
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 18;
  comp.ratio.value = 3.5;
  comp.attack.value = 0.004;
  comp.release.value = 0.22;
  comp.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER;
  master.connect(comp);
  const fx = ctx.createGain();
  fx.connect(master);
  const amb = ctx.createGain();
  amb.gain.value = ducked ? DUCK : 1;
  amb.connect(master);
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, REVERB_SECONDS, 3);
  const wet = ctx.createBiquadFilter();
  wet.type = 'lowpass';
  wet.frequency.value = 4200;
  const send = ctx.createGain();
  send.connect(reverb).connect(wet).connect(master);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return { ctx, master, fx, send, amb, noise };
}

// 殘響的脈衝響應：兩聲道各自的雜訊、照 (1 − t)^decay 衰減
function impulse(ctx: AudioContext, seconds: number, decay: number) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

/** 靜音開關（存在 localStorage，城市頁面共用）。 */
export function isSoundMuted() {
  return muted;
}
export function setSoundMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    // 無痕模式寫不進去就只在這次有效
  }
  if (bus) bus.master.gain.setTargetAtTime(m ? 0 : MASTER, bus.ctx.currentTime, 0.08);
  refreshAmbient();
  if (m) { stopTitanTheme(); stopTitanicTheme(); }
}

// 整首播放的音樂（HTMLAudioElement，跟城市靜音開關，靜音時停）：play 從頭播（已經在播、沒在淡出就不重來）、fadeOut 淡出 fade 秒再停
function musicTrack(file: string, volume: number, fade: number, onPlaying?: (on: boolean) => void) {
  let el: HTMLAudioElement | null = null;
  let fading: ReturnType<typeof setInterval> | null = null;
  const cancel = () => { if (fading) clearInterval(fading); fading = null; };
  const stop = () => { cancel(); if (el && !el.paused) el.pause(); onPlaying?.(false); };
  return {
    play() {
      if (muted) return;
      el ??= new Audio(import.meta.env.BASE_URL + file);
      if (!el.paused && !fading) return;
      cancel();
      el.currentTime = 0;
      el.volume = volume;
      onPlaying?.(true);
      el.onended = () => onPlaying?.(false);
      void el.play().catch(() => onPlaying?.(false)); // 瀏覽器擋自動播放（還沒點過畫面）、檔案不在就算了
    },
    /** 在播而且還沒開始淡出。 */
    playing: () => !!el && !el.paused && !fading,
    fadeOut() {
      const a = el;
      if (!a || a.paused || fading) return;
      const from = a.volume, start = performance.now();
      onPlaying?.(false); // 一開始淡出就放回環境音
      fading = setInterval(() => {
        const k = Math.min(1, (performance.now() - start) / (fade * 1000));
        a.volume = from * (1 - k);
        if (k >= 1) stop();
      }, 50);
    },
    stop,
  };
}

// 巨人變身的音樂（S188，使用者 2026-11-26 提供的音檔）：城裡有人變成巨人時，在城裡走動的人播一次；
// 已經在播就不重來（淡出中又有人變身就從頭再播）；巨人都消失或被打倒時淡出 TITAN_FADE 秒再停，離開城市直接停
// （場景判斷，見 CityScene 的 titanArrival／updateTitanTheme）
export const TITAN_FADE = 3; // 秒（使用者 2026-11-26）
const titan = musicTrack('sounds/titan/theme.mp3', 0.6, TITAN_FADE);
export const playTitanTheme = titan.play;
export const titanThemePlaying = titan.playing;
export const fadeOutTitanTheme = titan.fadeOut;
export const stopTitanTheme = titan.stop;

// 郵輪沉船的音樂（2026-12-01 使用者：沉船時播鐵達尼號音樂、人死淡出到復活；音檔由使用者提供，沒放就不出聲）
// 場景判斷，見 CityScene 的 updateTitanicTheme
// 播的時候把環境音（海浪）壓到 DUCK，淡出、停掉時放回
const titanic = musicTrack('sounds/titanic/theme.mp3', 0.6, 3, duckAmbient);
export const playTitanicTheme = titanic.play;
export const fadeOutTitanicTheme = titanic.fadeOut;
export const stopTitanicTheme = titanic.stop;

/** 夜晚（深色模式）沒有鳥叫。 */
export function setSoundNight(n: boolean) {
  if (n === night) return;
  night = n;
  if (ambient) {
    ambient.stop();
    ambient = null;
  }
  refreshAmbient();
}

/** 播一個聖地音效；gain 是相對音量（預設 1），duration 只有 fire 用（燒幾秒）。還沒互動過、靜音時不出聲。 */
export function playSacred(name: SacredSound, opts: { gain?: number; duration?: number } = {}) {
  if (!bus || muted) return;
  if (bus.ctx.state === 'suspended') void bus.ctx.resume();
  if (voices >= MAX_VOICES) return;
  const b = bus;
  const t = b.ctx.currentTime + 0.02;
  const out = b.ctx.createGain();
  out.gain.value = opts.gain ?? 1;
  out.connect(b.fx);
  const send = b.ctx.createGain();
  send.gain.value = SEND[name];
  out.connect(send).connect(b.send);
  const end = SYNTH[name](b, out, t, opts.duration ?? 3);
  voices++;
  setTimeout(() => {
    voices = Math.max(0, voices - 1);
    out.disconnect();
    send.disconnect();
  }, (end - b.ctx.currentTime + REVERB_SECONDS) * 1000);
}

/** 腳踏車鈴（S158）：自己的 dist 0；別人的越遠越小聲。 */
export function playBikeBell(dist: number) {
  playSacred('bikeBell', { gain: Math.min(1, Math.max(0.1, 4 / Math.max(4, dist))) });
}

const SOUND_SPEED = 91; // 聲速換成世界單位（343 公尺／秒 ÷ 每單位 3.75 公尺）
/** 海上煙火（S137）：照距離延遲（先看到再聽到）、越遠越小聲。 */
export function playFirework(kind: 'launch' | 'boom', dist: number) {
  const gain = Math.min(1, Math.max(0.06, (kind === 'boom' ? 60 : 30) / Math.max(1, dist)));
  setTimeout(() => playSacred(kind === 'boom' ? 'fwBoom' : 'fwLaunch', { gain }), (dist / SOUND_SPEED) * 1000);
}

// 每種聲音送多少到殘響
const SEND: Record<SacredSound, number> = {
  bell: 0.5,
  chime: 0.4,
  moktak: 0.2,
  jiao: 0.15,
  sticks: 0.15,
  fire: 0.1,
  bead: 0.1,
  churchBell: 0.9,
  shrineBell: 0.35,
  clap: 0.45,
  fwLaunch: 0.2,
  fwBoom: 0.6,
  bikeBell: 0.15,
  railArrival: 0.12,
  railClosing: 0.08,
  flush: 0.2
};

// 一個正弦泛音：5 ms 起音、指數衰減 decay 秒；回傳結束時間
function partial(b: Bus, dest: AudioNode, t: number, freq: number, gain: number, decay: number, type: OscillatorType = 'sine') {
  const o = b.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = b.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + decay + 0.05);
  return t + decay;
}

// 一段濾過的雜訊（打擊、木頭、火）：起音 attack、衰減到 t + decay
function burst(b: Bus, dest: AudioNode, t: number, freq: number, q: number, gain: number, decay: number, attack = 0.002, type: BiquadFilterType = 'bandpass') {
  const s = b.ctx.createBufferSource();
  s.buffer = b.noise;
  const f = b.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = b.ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(gain, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 1.5);
  s.stop(t + attack + decay + 0.05);
  return t + attack + decay;
}

// 木頭碰一下：高頻雜訊加一個很快掉音高的音
function clack(b: Bus, dest: AudioNode, t: number, freq: number, gain: number) {
  burst(b, dest, t, freq, 4, gain, 0.05);
  const o = b.ctx.createOscillator();
  o.frequency.setValueAtTime(freq * 0.5, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.35, t + 0.06);
  const g = b.ctx.createGain();
  g.gain.setValueAtTime(gain * 0.6, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
  o.connect(g).connect(dest);
  o.start(t);
  o.stop(t + 0.1);
  return t + 0.1;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Synth = (b: Bus, out: AudioNode, t: number, duration: number) => number;
const SYNTH: Record<SacredSound, Synth> = {
  railArrival(b, out, t) {
    partial(b, out, t, 523.25, 0.35, 0.28, 'triangle');
    return partial(b, out, t + 0.18, 659.25, 0.28, 0.34, 'triangle');
  },
  railClosing(b, out, t) {
    partial(b, out, t, 760, 0.3, 0.12);
    return partial(b, out, t + 0.19, 760, 0.24, 0.16);
  },
  bell(b, out, t) {
    // 梵鐘：基音和差 0.3 Hz 的另一個疊出嗡嗡的拍頻，敲擊點一聲悶響
    const f = 98;
    burst(b, out, t, 500, 0.7, 0.5, 0.12, 0.002, 'lowpass');
    const parts: [ratio: number, gain: number, decay: number][] = [
      [0.5, 0.3, 9],
      [1, 0.4, 8],
      [1.003, 0.3, 8],
      [2, 0.2, 5],
      [2.76, 0.16, 4],
      [5.4, 0.07, 2],
      [8.9, 0.04, 1.2]
    ];
    return Math.max(...parts.map(([r, g, d]) => partial(b, out, t, f * r, g, d)));
  },
  chime(b, out, t) {
    // 磬：432 Hz，五個泛音高的衰減快（0.75～5.8 秒）
    const f = 432;
    const parts: [number, number, number][] = [
      [1, 0.35, 5.8],
      [2.32, 0.18, 3.2],
      [4.25, 0.1, 2],
      [6.63, 0.06, 1.2],
      [9.38, 0.04, 0.75]
    ];
    return Math.max(...parts.map(([r, g, d]) => partial(b, out, t, f * r, g, d)));
  },
  moktak(b, out, t) {
    const f = 520 * rand(0.96, 1.04);
    burst(b, out, t, 1300, 6, 0.4, 0.04);
    const o = b.ctx.createOscillator();
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.05);
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.8, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.25);
    return t + 0.25;
  },
  jiao(b, out, t) {
    // 兩片筊各自落地、彈兩下，一下比一下小
    let end = t;
    for (const [start, f] of [
      [0, 1800],
      [0.05, 2100]
    ] as const) {
      [0, 0.13, 0.21].forEach((dt, i) => (end = Math.max(end, clack(b, out, t + start + dt * rand(0.9, 1.1), f * rand(0.95, 1.05), 0.5 / (i + 1) ** 1.3))));
    }
    return end;
  },
  sticks(b, out, t) {
    let end = t;
    for (let i = 0; i < 16; i++) end = Math.max(end, clack(b, out, t + rand(0, 1.1), rand(2500, 3500), rand(0.08, 0.2)));
    return Math.max(end, clack(b, out, t + 1.25, 2200, 0.35));
  },
  fire(b, out, t, duration) {
    // 嘩：低通雜訊起音 0.4 秒、燒 duration 秒、收 1 秒；中間隨機劈啪
    const s = b.ctx.createBufferSource();
    s.buffer = b.noise;
    s.loop = true;
    const hp = b.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 250;
    const lp = b.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    const flick = b.ctx.createOscillator();
    flick.frequency.value = 3.3;
    const depth = b.ctx.createGain();
    depth.gain.value = 400;
    flick.connect(depth).connect(lp.frequency);
    const g = b.ctx.createGain();
    const end = t + 0.4 + duration + 1;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.35, t + 0.4);
    g.gain.setValueAtTime(0.3, t + 0.4 + duration);
    g.gain.linearRampToValueAtTime(0, end);
    s.connect(hp).connect(lp).connect(g).connect(out);
    s.start(t);
    s.stop(end + 0.05);
    flick.start(t);
    flick.stop(end + 0.05);
    for (let i = 0, n = Math.round(duration * 6); i < n; i++) burst(b, out, t + rand(0.2, duration), rand(2500, 4500), 2, rand(0.15, 0.4), 0.012);
    return end;
  },
  bead(b, out, t) {
    burst(b, out, t, 2600, 3, 0.35, 0.025);
    return partial(b, out, t, 1400 * rand(0.95, 1.05), 0.1, 0.04);
  },
  churchBell(b, out, t) {
    // 教堂鐘：七個泛音（hum、prime、小三度、五度、八度…），低的衰減 5 秒、高的 1.4 秒
    const f = 196;
    burst(b, out, t, 900, 0.8, 0.3, 0.08, 0.002, 'lowpass');
    const ratios = [0.5, 1, 1.19, 1.56, 2, 2.51, 3.01];
    const gains = [0.3, 0.35, 0.22, 0.16, 0.2, 0.09, 0.07];
    return Math.max(...ratios.map((r, i) => partial(b, out, t, f * r, gains[i]!, 5 - (3.6 * i) / (ratios.length - 1))));
  },
  shrineBell(b, out, t) {
    // 鈴：一串小鈴鐺 0.9 秒內亂響，每顆三個不和諧泛音
    let end = t;
    for (let i = 0; i < 12; i++) {
      const at = t + rand(0, 0.9);
      const f = rand(2400, 3200);
      for (const [r, g] of [
        [1, 0.07],
        [1.47, 0.04],
        [2.09, 0.025]
      ] as const)
        end = Math.max(end, partial(b, out, at, f * r, g, rand(0.25, 0.4)));
    }
    return end;
  },
  flush(b, out, t) {
    // 沖水：帶通雜訊（水聲）0.15 秒衝上去、慢慢收，中心頻率從 900 往 400 滑（越沖越低沉），總長約 2.2 秒
    const s = b.ctx.createBufferSource();
    s.buffer = b.noise;
    s.loop = true;
    const bp = b.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.exponentialRampToValueAtTime(400, t + 2);
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.25, t + 1.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
    s.connect(bp).connect(g).connect(out);
    s.start(t);
    s.stop(t + 2.3);
    return t + 2.3;
  },
  bikeBell(b, out, t) {
    // 腳踏車鈴：小鐘碗被彈兩下（叮鈴），每下一個主音加兩個不和諧泛音、短促衰減
    let end = t;
    for (const at of [t, t + 0.14])
      for (const [r, g, d] of [
        [1, 0.16, 0.6],
        [2.76, 0.07, 0.35],
        [5.4, 0.03, 0.2]
      ] as const)
        end = Math.max(end, partial(b, out, at, 3200 * r, g, d));
    return end;
  },
  clap(b, out, t) {
    // 手掌拍一下：三個很靠近的爆音加一點尾巴
    [0, 0.008, 0.017].forEach((dt) => burst(b, out, t + dt, 1100, 1, 0.6, 0.03));
    return burst(b, out, t + 0.02, 1200, 0.8, 0.25, 0.12);
  },
  fwLaunch(b, out, t) {
    // 咻：正弦哨音從 900 滑到 2400 Hz、越飛越小聲，底下一層高通嘶嘶聲
    const o = b.ctx.createOscillator();
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(2400, t + 1.3);
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.07, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 1.45);
    return Math.max(t + 1.4, burst(b, out, t, 5000, 0.5, 0.08, 1.1, 0.05, 'highpass'));
  },
  fwBoom(b, out, t) {
    // 碰：低通雜訊的爆音加一個往下掉的低頻悶響，之後一串高頻的劈啪
    burst(b, out, t, 700, 0.6, 0.9, 1.1, 0.004, 'lowpass');
    const o = b.ctx.createOscillator();
    o.frequency.setValueAtTime(70, t);
    o.frequency.exponentialRampToValueAtTime(32, t + 0.7);
    const g = b.ctx.createGain();
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.95);
    let end = t + 1.1;
    for (let i = 0; i < 14; i++) end = Math.max(end, burst(b, out, t + rand(0.35, 1.6), rand(2500, 6000), 3, rand(0.05, 0.14), 0.04));
    return end;
  }
};

// 各聖地的環境音：風（強弱、低通）、白天的鳥、偶爾遠遠的一聲
// 每座再疊一層自己的底（S38，使用者要各聖地背景不同）：pad 持續的和弦（波形、頻率、音量、低通），
// noise 濾過的雜訊（中心頻率、Q、音量、起伏多快）：媽祖廟人聲嗡嗡、山寺誦經低吟、教堂管風琴、神社流水、金字塔低鳴
type Pad = { type: OscillatorType; freqs: number[]; gain: number; lp: number };
type Noise = { f: number; q: number; gain: number; rate: number };
type Ambience = { wind: number; lp: number; birds: boolean; toll?: SacredSound; every?: [number, number]; pad?: Pad; noise?: Noise };
const AMBIENCE: Record<AmbientKind, Ambience> = {
  // 使用者要更紓壓：底都用柔和的正弦和弦（五聲音階、低通）、雜訊只留神社很輕的流水，遠處的鐘聲稀一點
  mazu: { wind: 0.35, lp: 650, birds: true, toll: 'chime', every: [30, 60], pad: { type: 'sine', freqs: [196, 293.66, 392, 440], gain: 0.012, lp: 900 } },
  sansa: { wind: 0.6, lp: 650, birds: true, toll: 'bell', every: [50, 90], pad: { type: 'sine', freqs: [98, 146.83, 196], gain: 0.02, lp: 450 } },
  church: { wind: 0.25, lp: 550, birds: false, toll: 'churchBell', every: [80, 150], pad: { type: 'sine', freqs: [130.81, 196, 261.63, 329.63], gain: 0.014, lp: 1000 } },
  shrine: { wind: 0.45, lp: 700, birds: true, toll: 'shrineBell', every: [45, 90], noise: { f: 1800, q: 1.2, gain: 0.12, rate: 0.6 }, pad: { type: 'sine', freqs: [220, 329.63, 440], gain: 0.01, lp: 800 } },
  pyramid: { wind: 0.9, lp: 800, birds: false, pad: { type: 'sine', freqs: [55, 82.41, 110], gain: 0.03, lp: 350 } },
  // 沙灘（S132）：海浪是低頻雜訊，照一波浪的週期（beachModel 的 WAVE_PERIOD 7 秒）起伏
  beach: { wind: 0.5, lp: 600, birds: false, noise: { f: 420, q: 0.45, gain: 0.55, rate: 1 / 7 } }
};
let wantBeach = false;
/** 在沙灘附近（S132）：沒有聖地的環境音時改放海浪。場景的 beach 事件給。 */
export function setBeachAmbient(on: boolean) {
  wantBeach = on;
  refreshAmbient();
}

/** 現在靠近哪座聖地（null 是離開）：換了就淡出舊的、淡入新的。場景的 sanctuary 事件給。 */
export function setSacredAmbient(kind: SiteKind | null) {
  wantAmbient = kind;
  refreshAmbient();
}

function refreshAmbient() {
  const want = muted || !bus ? null : (wantAmbient ?? (wantBeach ? 'beach' : null));
  if (ambient?.kind === want) return;
  ambient?.stop();
  ambient = want && bus ? startAmbient(bus, want) : null;
}

function startAmbient(b: Bus, kind: AmbientKind) {
  const a = AMBIENCE[kind];
  const ctx = b.ctx;
  const now = ctx.currentTime;
  const bed = ctx.createGain();
  bed.gain.setValueAtTime(0, now);
  bed.gain.setTargetAtTime(1, now, FADE_IN);
  bed.connect(b.amb);
  const nodes: AudioScheduledSourceNode[] = [];
  // 風：9.7 秒循環的粉紅雜訊，高通 110、低通在 lp ± 360 慢慢擺，音量也慢慢起伏
  const pink = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 9.7), ctx.sampleRate);
  const d = pink.getChannelData(0);
  let b0 = 0,
    b1 = 0,
    b2 = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
  }
  const src = ctx.createBufferSource();
  src.buffer = pink;
  src.loop = true;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 110;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = a.lp;
  lp.Q.value = 0.42;
  const sway = ctx.createOscillator();
  sway.frequency.value = 0.059;
  const swayDepth = ctx.createGain();
  swayDepth.gain.value = 360;
  sway.connect(swayDepth).connect(lp.frequency);
  const wind = ctx.createGain();
  wind.gain.value = 0.3 * a.wind;
  const gust = ctx.createOscillator();
  gust.frequency.value = 0.037;
  const gustDepth = ctx.createGain();
  gustDepth.gain.value = 0.1 * a.wind;
  gust.connect(gustDepth).connect(wind.gain);
  src.connect(hp).connect(lp).connect(wind).connect(bed);
  for (const n of [src, sway, gust]) {
    n.start(now);
    nodes.push(n);
  }
  // 自己的底：和弦（慢慢起伏）或濾過的雜訊（起伏照 rate）
  const swell = (target: AudioParam, base: number, rate: number, depth: number) => {
    target.value = base;
    const o = ctx.createOscillator();
    o.frequency.value = rate;
    const g = ctx.createGain();
    g.gain.value = base * depth;
    o.connect(g).connect(target);
    o.start(now);
    nodes.push(o);
  };
  if (a.pad) {
    const lpPad = ctx.createBiquadFilter();
    lpPad.type = 'lowpass';
    lpPad.frequency.value = a.pad.lp;
    const g = ctx.createGain();
    swell(g.gain, a.pad.gain, 0.06, 0.3); // 很慢地起伏，像呼吸
    lpPad.connect(g).connect(bed);
    for (const f of a.pad.freqs) {
      const o = ctx.createOscillator();
      o.type = a.pad.type;
      o.frequency.value = f;
      o.detune.value = rand(-6, 6);
      o.connect(lpPad);
      o.start(now);
      nodes.push(o);
    }
  }
  if (a.noise) {
    const n2 = ctx.createBufferSource();
    n2.buffer = pink;
    n2.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = a.noise.f;
    bp.Q.value = a.noise.q;
    const g = ctx.createGain();
    swell(g.gain, a.noise.gain, a.noise.rate, 0.6);
    n2.connect(bp).connect(g).connect(bed);
    n2.start(now);
    nodes.push(n2);
  }
  // 鳥：白天，開始後 3.5～7.5 秒第一聲，之後每 12～26 秒一次，一次兩三聲往下滑再往上揚的啁啾
  const timers: ReturnType<typeof setTimeout>[] = [];
  const later = (sec: number, f: () => void) => timers.push(setTimeout(f, sec * 1000));
  const birds = () => {
    const t = ctx.currentTime + 0.05;
    const pan = ctx.createStereoPanner();
    pan.pan.value = (Math.random() < 0.5 ? -1 : 1) * rand(0.5, 0.85);
    pan.connect(bed);
    const n = Math.random() < 0.5 ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const at = t + i * 0.16;
      const f = rand(2300, 2950);
      const o = ctx.createOscillator();
      o.frequency.setValueAtTime(f, at);
      o.frequency.exponentialRampToValueAtTime(f * 0.8, at + 0.05);
      o.frequency.exponentialRampToValueAtTime(f * 1.1, at + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(0.05, at + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
      o.connect(g).connect(pan);
      o.start(at);
      o.stop(at + 0.15);
    }
    later(rand(12, 26), birds);
  };
  if (a.birds && !night) later(rand(3.5, 7.5), birds);
  const toll = () => {
    if (a.toll) playSacred(a.toll, { gain: 0.2 });
    if (a.every) later(rand(...a.every), toll);
  };
  if (a.every) later(rand(...a.every) / 3, toll);
  return {
    kind,
    stop() {
      timers.forEach(clearTimeout);
      const t = ctx.currentTime;
      bed.gain.cancelScheduledValues(t);
      bed.gain.setValueAtTime(bed.gain.value, t);
      bed.gain.setTargetAtTime(0, t, FADE_OUT);
      for (const n of nodes) n.stop(t + FADE_OUT * 5);
      setTimeout(() => bed.disconnect(), FADE_OUT * 5000 + 100);
    }
  };
}

/** 離開城市頁面：停掉環境音、關掉 AudioContext。 */
export function disposeSound() {
  stopTitanTheme();
  stopTitanicTheme();
  wantAmbient = null;
  wantBeach = false;
  ambient?.stop();
  ambient = null;
  void bus?.ctx.close();
  bus = null;
  voices = 0;
}

/** 給 playwright 看狀態（headless 聽不到）：AudioContext 狀態、環境音是哪座、正在播的聲音數。 */
export function soundState() {
  return { ctx: bus?.ctx.state ?? null, ambient: ambient?.kind ?? null, voices, muted };
}


/** 海戰低頻砲聲與落水聲，共用靜音及音量匯流；不載入音檔。 */
export function playSeaCombat(kind: 'cannon' | 'splash') {
  if (!bus || muted) return;
  const {ctx,fx,noise} = bus;
  const t = ctx.currentTime, duration = kind === 'cannon' ? 0.9 : 1.1;
  const source = ctx.createBufferSource(); source.buffer = noise;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = kind === 'cannon' ? 500 : 2200;
  const gain = ctx.createGain(); gain.gain.setValueAtTime(0.001,t);gain.gain.exponentialRampToValueAtTime(kind === 'cannon' ? 0.65 : 0.3,t+0.02);gain.gain.exponentialRampToValueAtTime(0.001,t+duration);
  source.connect(filter).connect(gain).connect(fx);source.start(t);source.stop(t+duration);
  source.onended = () => {source.disconnect();filter.disconnect();gain.disconnect();};
}


let monsterRoar:Promise<AudioBuffer>|null=null;
/** 海怪預警由振盪器合成警報；浮出時用 CC0 吼叫，利維坦降音高。 */
export function playSeaMonster(kind:'warning'|'roar',monster:'kraken'|'leviathan') {
  const b=bus;if(!b||muted)return;
  const {ctx,fx}=b;
  if(kind==='warning'){
    for(let i=0;i<6;i++){const t=ctx.currentTime+i*0.32,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(i%2?660:440,t);gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(0.12,t+0.03);gain.gain.linearRampToValueAtTime(0,t+0.27);osc.connect(gain).connect(fx);osc.start(t);osc.stop(t+0.3);osc.onended=()=>{osc.disconnect();gain.disconnect();};}
    return;
  }
  monsterRoar??=fetch(import.meta.env.BASE_URL+'sounds/sea/monster-roar.webm').then(r=>{if(!r.ok)throw Error('海怪聲音載入失敗');return r.arrayBuffer();}).then(data=>ctx.decodeAudioData(data));
  void monsterRoar.then(buffer=>{if(bus!==b||muted)return;const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=buffer;source.playbackRate.value=monster==='leviathan'?0.72:0.9;gain.gain.value=0.45;source.connect(gain).connect(fx);source.start();source.onended=()=>{source.disconnect();gain.disconnect();};}).catch(()=>{monsterRoar=null;});
}

// S229 魔杖與魔法衛兵的聲音（2026-12-08 使用者：效果不明顯；不用槍聲）：Web Audio 合成，共用靜音與音量匯流
export type SpellSound = 'cast' | 'zap' | 'push' | 'stun' | 'bolt' | 'blast' | 'star' | 'portal';
/** 魔法音效；gain 是相對音量（照距離由呼叫端算）。 */
export function playSpellSound(kind: SpellSound, gain = 1) {
  const b = bus;
  if (!b || muted || gain < 0.03 || voices >= MAX_VOICES) return;
  if (b.ctx.state === 'suspended') void b.ctx.resume();
  const { ctx, fx, send, noise } = b;
  const t = ctx.currentTime + 0.01;
  const out = ctx.createGain();
  out.gain.value = gain;
  out.connect(fx);
  const wet = ctx.createGain();
  wet.gain.value = 0.35;
  out.connect(wet).connect(send);
  const nodes: AudioNode[] = [out, wet];
  let end = t;
  // 一個音：波形、起訖頻率、音量、長度
  const tone = (type: OscillatorType, f0: number, f1: number, v: number, at: number, dur: number) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(v, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.02);
    nodes.push(o, g);
    end = Math.max(end, at + dur);
  };
  // 一段濾過的雜訊：濾波類型、起訖頻率、音量、長度
  const hiss = (type: BiquadFilterType, f0: number, f1: number, v: number, at: number, dur: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(v, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random());
    s.stop(at + dur + 0.02);
    nodes.push(s, f, g);
    end = Math.max(end, at + dur);
  };
  if (kind === 'cast') { hiss('bandpass', 600, 3200, 0.25, t, 0.35); tone('sine', 520, 1560, 0.12, t, 0.3); }
  else if (kind === 'zap') { tone('triangle', 1400, 380, 0.16, t, 0.16); hiss('highpass', 3000, 6000, 0.05, t, 0.1); }
  else if (kind === 'push') { hiss('bandpass', 1800, 220, 0.5, t, 0.5); tone('sine', 180, 60, 0.3, t, 0.4); }
  else if (kind === 'stun') { for (const [i, f] of [880, 1109, 1319, 1760].entries()) tone('sine', f, f * 0.995, 0.12, t + i * 0.06, 1.1); }
  else if (kind === 'bolt') { hiss('highpass', 5000, 800, 0.7, t, 0.25); hiss('lowpass', 900, 60, 0.6, t + 0.05, 1.4); tone('sawtooth', 90, 40, 0.2, t, 0.8); }
  else if (kind === 'blast') { hiss('lowpass', 1600, 50, 0.9, t, 1.2); tone('sine', 120, 35, 0.5, t, 0.9); for (let i = 0; i < 4; i++) tone('sine', 1800 + i * 400, 2400 + i * 400, 0.05, t + 0.1 + i * 0.07, 0.3); }
  else if (kind === 'star') { for (const [i, f] of [1319, 1568, 1976, 2637, 3136].entries()) tone('sine', f, f, 0.09, t + i * 0.05, 0.45); }
  else { hiss('bandpass', 300, 2600, 0.3, t, 0.7); tone('sine', 220, 880, 0.12, t, 0.7); } // portal：傳送光圈
  voices++;
  setTimeout(() => {
    voices = Math.max(0, voices - 1);
    for (const n of nodes) n.disconnect();
  }, (end - ctx.currentTime + 0.3) * 1000);
}
