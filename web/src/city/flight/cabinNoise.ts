// 機艙噪音（S205）：Web Audio 即時合成，沒有音檔。棕噪音過低通是機艙風噪，兩個低頻振盪器是發動機嗡聲，
// 一個很小聲的高頻是風扇呼嘯；音量與音色照航程時間變（登機小聲、起飛最大、巡航穩定、降落反推力一陣再安靜）。
import { T_SWITCH2, T_TOUCH } from './route';

const smooth = (v: number) => { const c = Math.min(1, Math.max(0, v)); return c * c * (3 - 2 * c); };

/** 0～1 的推力／噪音大小。 */
export function noiseLevel(t: number): number {
  if (t < 4) return 0.18; // 登機：只有空調與輔助動力
  if (t < 16) return 0.18 + 0.82 * smooth((t - 4) / 3); // 起飛推力
  if (t < 60) return 1 - 0.35 * smooth((t - 30) / 30); // 爬升後收油
  if (t < 220) return 0.65; // 巡航
  if (t < T_TOUCH) return 0.65 - 0.2 * smooth((t - 220) / 30) + 0.08 * smooth((t - T_SWITCH2) / 10); // 下降、進場
  const r = t - T_TOUCH, on = smooth(r / 0.8); // 接地後反推力，再收到地面滑行的音量
  return 0.2 + 0.33 * (1 - on) + 0.75 * on * (1 - smooth((r - 1) / 6));
}

export function cabinNoise() {
  const ctx = new AudioContext();
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; // 棕噪音
    d[i] = last * 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  const master = ctx.createGain();
  master.gain.value = 0;
  src.connect(lp).connect(master);
  const hum = ctx.createGain(), whine = ctx.createGain();
  const oscs = [[62, 'sawtooth', hum], [93, 'triangle', hum], [2150, 'sine', whine]] as const;
  const nodes = oscs.map(([f, type, out]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = f;
    o.connect(out);
    o.start();
    return o;
  });
  const humLp = ctx.createBiquadFilter();
  humLp.type = 'lowpass';
  humLp.frequency.value = 180;
  hum.connect(humLp).connect(master);
  whine.connect(master);
  master.connect(ctx.destination);
  src.start();
  let muted = false;
  return {
    setMuted(m: boolean) { muted = m; },
    update(t: number) {
      const k = noiseLevel(t), now = ctx.currentTime;
      master.gain.setTargetAtTime(muted ? 0 : 0.18 + 0.5 * k, now, 0.3);
      lp.frequency.setTargetAtTime(260 + 900 * k, now, 0.3);
      hum.gain.setTargetAtTime(0.05 + 0.1 * k, now, 0.3);
      whine.gain.setTargetAtTime(0.004 + 0.01 * k, now, 0.3);
      nodes[0]!.frequency.setTargetAtTime(48 + 30 * k, now, 0.5);
      nodes[1]!.frequency.setTargetAtTime(72 + 45 * k, now, 0.5);
      nodes[2]!.frequency.setTargetAtTime(1700 + 900 * k, now, 0.5);
    },
    dispose() { void ctx.close(); }
  };
}
