// 舞廳燈跟著音樂（2026-11-23 使用者）：YouTube 是跨網域 iframe，網頁拿不到它的聲音，
// 只能請使用者用瀏覽器的「分享分頁」把這個分頁的音訊交出來，再用 AnalyserNode 抓低音的節拍。

export interface BeatLevel {
  /** 剛打到拍子是 1，之後很快衰減（約 0.15 秒）。 */
  pulse: number;
  /** 整體音量 0～1（平滑過）。 */
  energy: number;
}

export interface BeatState {
  avg: number; // 低音能量的移動平均
  last: number; // 上一拍的時間（秒）
  at: number; // 上一次更新的時間（秒）
  peak: number; // 音量的慢速峰值（音量照它正規化）
  energy: number;
}

export const newBeat = (): BeatState => ({ avg: 0, last: -Infinity, at: 0, peak: 0, energy: 0 });

// 2026-11-23 使用者回報沒跟著閃：原本拿 getByteFrequencyData（分貝刻度）比「大 1.35 倍」，分貝刻度下幾乎不會成立。
// 改成低音濾波後的線性能量（RMS 平方）跟最近一秒的平均比
const BEAT_RATIO = 1.5; // 低音能量比平常大這麼多倍才算一拍
const BEAT_MIN = 2e-4; // 太小聲（RMS 約 0.014 以下）不算
const BEAT_GAP = 0.22; // 兩拍至少隔這麼久（約 270 BPM 以下）

/** 一格：bass 是低音濾波後的能量（RMS²）、rms 是整體音量；回傳新的狀態（純函式）。 */
export function stepBeat(s: BeatState, bass: number, rms: number, now: number): BeatState {
  const dt = Math.min(0.2, Math.max(0, now - s.at));
  const beat = bass > BEAT_MIN && bass > s.avg * BEAT_RATIO && now - s.last > BEAT_GAP;
  const peak = Math.max(rms, s.peak * Math.exp(-dt / 4), 1e-4);
  return {
    avg: s.avg + (bass - s.avg) * (1 - Math.exp(-dt / 1)),
    last: beat ? now : s.last,
    at: now,
    peak,
    energy: s.energy + (rms / peak - s.energy) * (1 - Math.exp(-dt / 0.2))
  };
}

export const levelOf = (s: BeatState, now: number): BeatLevel => ({ pulse: Math.exp(-(now - s.last) / 0.15), energy: s.energy });

export interface TabBeat {
  read: () => BeatLevel;
  stop: () => void;
}

/** 這個網址能不能分享分頁：瀏覽器只在 https 或 localhost 提供 navigator.mediaDevices（正式站內網 http 沒有，2026-11-23 使用者回報 Cannot read properties of undefined）。 */
export const canListenTab = (): boolean => typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getDisplayMedia === 'function';

/** 請使用者分享這個分頁（含音訊）；拒絕或沒勾分享音訊會丟錯。`onEnd` 在使用者從瀏覽器停止分享時呼叫。 */
export async function listenTab(onEnd: () => void): Promise<TabBeat> {
  if (!canListenTab()) throw new Error('這個網址不能分享分頁音訊（瀏覽器只在 https 網址提供），燈光照固定節奏');
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: true, // Chrome 一定要帶畫面；拿到就關掉
    audio: true,
    preferCurrentTab: true,
    selfBrowserSurface: 'include'
  } as DisplayMediaStreamOptions);
  for (const t of stream.getVideoTracks()) t.stop();
  const audio = stream.getAudioTracks()[0];
  if (!audio) {
    for (const t of stream.getTracks()) t.stop();
    throw new Error('沒有分享到聲音：請在分享視窗勾選「同時分享分頁音訊」');
  }
  const ctx = new AudioContext();
  const src = ctx.createMediaStreamSource(stream); // 不接到喇叭，不然聲音放兩次
  const low = ctx.createBiquadFilter();
  low.type = 'lowpass';
  low.frequency.value = 150; // 大鼓、貝斯
  const bassAn = ctx.createAnalyser();
  const fullAn = ctx.createAnalyser();
  bassAn.fftSize = fullAn.fftSize = 1024;
  src.connect(low).connect(bassAn);
  src.connect(fullAn);
  const buf = new Float32Array(1024);
  const meanSquare = (an: AnalyserNode) => {
    an.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    return sum / buf.length;
  };
  let state = newBeat();
  let ended = false;
  const stop = () => {
    if (ended) return;
    ended = true;
    for (const t of stream.getTracks()) t.stop();
    void ctx.close();
  };
  audio.addEventListener('ended', () => {
    stop();
    onEnd();
  });
  return {
    read() {
      const now = performance.now() / 1000;
      state = stepBeat(state, meanSquare(bassAn), Math.sqrt(meanSquare(fullAn)), now);
      return levelOf(state, now);
    },
    stop
  };
}
