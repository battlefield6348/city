// 舞廳燈跟著音樂（2026-11-23 使用者）：YouTube 是跨網域 iframe，網頁拿不到它的聲音，
// 只能請使用者用瀏覽器的「分享分頁」把這個分頁的音訊交出來，再用 AnalyserNode 抓低音的節拍。

export interface BeatLevel {
  /** 剛打到拍子是 1，之後很快衰減（約 0.15 秒）。 */
  pulse: number;
  /** 整體音量 0～1（平滑過）。 */
  energy: number;
}

export interface BeatState {
  avg: number; // 低音的移動平均
  last: number; // 上一拍的時間（秒）
  at: number; // 上一次更新的時間（秒）
  energy: number;
}

export const newBeat = (): BeatState => ({ avg: 0, last: -Infinity, at: 0, energy: 0 });

const BEAT_RATIO = 1.35; // 低音比平常大這麼多倍才算一拍
const BEAT_MIN = 0.3; // 太小聲不算
const BEAT_GAP = 0.22; // 兩拍至少隔這麼久（約 270 BPM 以下）

/** 一格：bass、loud 是 0～1 的低音與整體音量；回傳新的狀態（純函式）。 */
export function stepBeat(s: BeatState, bass: number, loud: number, now: number): BeatState {
  const dt = Math.min(0.2, Math.max(0, now - s.at));
  const beat = bass > BEAT_MIN && bass > s.avg * BEAT_RATIO && now - s.last > BEAT_GAP;
  const k = 1 - Math.exp(-dt / 0.8);
  return {
    avg: s.avg + (bass - s.avg) * k,
    last: beat ? now : s.last,
    at: now,
    energy: s.energy + (loud - s.energy) * (1 - Math.exp(-dt / 0.3))
  };
}

export const levelOf = (s: BeatState, now: number): BeatLevel => ({ pulse: Math.exp(-(now - s.last) / 0.15), energy: s.energy });

export interface TabBeat {
  read: () => BeatLevel;
  stop: () => void;
}

/** 請使用者分享這個分頁（含音訊）；拒絕或沒勾分享音訊會丟錯。`onEnd` 在使用者從瀏覽器停止分享時呼叫。 */
export async function listenTab(onEnd: () => void): Promise<TabBeat> {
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
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.5;
  ctx.createMediaStreamSource(stream).connect(analyser); // 不接到喇叭，不然聲音放兩次
  const bins = new Uint8Array(analyser.frequencyBinCount);
  const bassTo = Math.max(1, Math.round(150 / (ctx.sampleRate / analyser.fftSize))); // 150 Hz 以下算低音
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
      analyser.getByteFrequencyData(bins);
      let bass = 0;
      for (let i = 1; i <= bassTo; i++) bass += bins[i]!;
      let all = 0;
      for (const v of bins) all += v;
      state = stepBeat(state, bass / bassTo / 255, all / bins.length / 255, now);
      return levelOf(state, now);
    },
    stop
  };
}
