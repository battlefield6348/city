// @ts-nocheck — shortcut: 原型 forInterview/iini-pixel-office 的 sfx.js 照原樣搬進來（S130），還沒補型別；要大改這個檔時再補
// 8-bit 音效與背景音樂（WebAudio 即時合成，不需要音檔）

let ctx = null;
let master = null;
// 開關記在這台電腦（S130 改 key 加前綴；隱私模式讀寫會丟例外，照預設）
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 不記也能玩 */ } };
let sfxOn = read('iini.guild.sfx') !== 'off';
let bgmOn = read('iini.guild.bgm') === 'on';
let bgmTimer = null;

function ensure() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.18;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, type = 'square', vol = 1, slideTo = null) {
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.linearRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const N = (n) => 440 * Math.pow(2, (n - 69) / 12);

const SOUNDS = {
  blip: () => tone(N(84), 0, 0.04, 'square', 0.4),
  select: () => { tone(N(76), 0, 0.05); tone(N(83), 0.05, 0.07); },
  open: () => { tone(N(67), 0, 0.06); tone(N(72), 0.06, 0.06); tone(N(79), 0.12, 0.1); },
  close: () => { tone(N(79), 0, 0.06); tone(N(72), 0.06, 0.08); },
  confirm: () => { tone(N(72), 0, 0.07); tone(N(79), 0.07, 0.12); },
  error: () => { tone(N(48), 0, 0.15, 'sawtooth', 0.6); tone(N(44), 0.15, 0.22, 'sawtooth', 0.6); },
  success: () => {
    [72, 76, 79, 84].forEach((n, i) => tone(N(n), i * 0.08, 0.12));
    tone(N(88), 0.34, 0.35, 'square', 0.9);
    tone(N(48), 0, 0.5, 'triangle', 0.9);
  },
  coin: () => { tone(N(83), 0, 0.06); tone(N(88), 0.06, 0.25); },
  talk: () => tone(N(70 + Math.floor(Math.random() * 6)), 0, 0.03, 'square', 0.25),
  step: () => tone(N(40), 0, 0.02, 'triangle', 0.25),
  magic: () => { for (let i = 0; i < 8; i++) tone(N(72 + i * 2), i * 0.04, 0.08, 'triangle', 0.6); },
  thud: () => { tone(N(45), 0, 0.08, 'triangle', 1, N(33)); tone(N(64), 0, 0.03, 'square', 0.25); },
  pickup: () => { tone(N(67), 0, 0.05, 'square', 0.5); tone(N(74), 0.05, 0.05, 'square', 0.5); tone(N(79), 0.1, 0.08, 'square', 0.5); },
  stamp: () => { tone(N(38), 0, 0.12, 'sawtooth', 0.7, N(30)); tone(N(84), 0.1, 0.06, 'square', 0.4); tone(N(91), 0.16, 0.12, 'square', 0.4); },
  chest: () => { [60, 64, 67, 72, 76].forEach((n, i) => tone(N(n), i * 0.06, 0.1, 'square', 0.6)); tone(N(84), 0.32, 0.4, 'triangle', 0.8); },
};

export function play(name) {
  if (!sfxOn) return;
  try { ensure(); SOUNDS[name]?.(); } catch { /* 音效失敗不影響遊戲 */ }
}

// 簡單的 C 大調循環小品：主旋律 + 低音
const MELODY = [
  72, 0, 76, 79, 77, 76, 74, 0, 71, 0, 74, 77, 76, 74, 72, 0,
  69, 0, 72, 76, 74, 72, 71, 0, 72, 74, 76, 74, 72, 0, 0, 0,
];
const BASS = [48, 48, 55, 55, 53, 53, 55, 55, 45, 45, 52, 52, 53, 55, 48, 48];

function startBgm() {
  ensure();
  stopBgm();
  const stepDur = 0.2;
  let step = 0;
  let nextTime = ctx.currentTime + 0.1;
  bgmTimer = setInterval(() => {
    while (nextTime < ctx.currentTime + 0.4) {
      const m = MELODY[step % MELODY.length];
      const offset = nextTime - ctx.currentTime;
      if (m) tone(N(m), offset, stepDur * 0.9, 'square', 0.22);
      if (step % 2 === 0) tone(N(BASS[(step / 2) % BASS.length]), offset, stepDur * 1.8, 'triangle', 0.5);
      if (step % 4 === 2) tone(2000, offset, 0.02, 'square', 0.05);
      step++;
      nextTime += stepDur;
    }
  }, 100);
}

function stopBgm() {
  if (bgmTimer) clearInterval(bgmTimer);
  bgmTimer = null;
}

export function unlock() {
  ensure();
  if (bgmOn) startBgm();
}

export function toggleSfx() {
  sfxOn = !sfxOn;
  write('iini.guild.sfx', sfxOn ? 'on' : 'off');
  return sfxOn;
}

export function toggleBgm() {
  bgmOn = !bgmOn;
  write('iini.guild.bgm', bgmOn ? 'on' : 'off');
  if (bgmOn) startBgm(); else stopBgm();
  return bgmOn;
}

export const isSfxOn = () => sfxOn;
export const isBgmOn = () => bgmOn;

// 關掉公會時停背景音樂（S130；再打開由 unlock 照開關接著放）
export function silence() { stopBgm(); }
