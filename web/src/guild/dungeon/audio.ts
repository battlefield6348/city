// 勇者地下城（S190）：8-bit 地下城合成音效與 BGM（共用公會音效／音樂開關）

import * as guildSfx from '../sfx';
import type { DungeonSoundEvent } from './types';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bgmTimer: ReturnType<typeof setInterval> | null = null;

function ensure(): AudioContext {
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = 0.16;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const N = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

function tone(
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType = 'square',
  vol = 0.8,
  slideTo: number | null = null,
): void {
  if (!ctx || !master) return;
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

export function playDungeonSound(evt: DungeonSoundEvent): void {
  if (!guildSfx.isSfxOn()) return;
  try {
    ensure();
    switch (evt) {
      case 'sword':
        tone(N(76), 0, 0.08, 'sawtooth', 0.45, N(58));
        break;
      case 'fireball':
        tone(N(64), 0, 0.12, 'sawtooth', 0.55, N(48));
        tone(N(79), 0.02, 0.07, 'square', 0.35, N(67));
        break;
      case 'crossbow':
        tone(N(52), 0, 0.14, 'sawtooth', 0.75, N(34));
        tone(N(72), 0, 0.06, 'square', 0.5, N(48));
        break;
      case 'thunder':
        tone(N(88), 0, 0.08, 'square', 0.55, N(60));
        tone(N(42), 0.04, 0.25, 'sawtooth', 0.75, N(28));
        break;
      case 'hit':
        tone(N(55), 0, 0.06, 'square', 0.4, N(45));
        break;
      case 'enemyDie':
        tone(N(60), 0, 0.08, 'sawtooth', 0.5, N(40));
        tone(N(44), 0.08, 0.12, 'triangle', 0.5, N(32));
        break;
      case 'eliteDie':
        [69, 72, 76, 81].forEach((n, i) => tone(N(n), i * 0.06, 0.14, 'triangle', 0.65));
        break;
      case 'playerHurt':
        tone(N(45), 0, 0.16, 'sawtooth', 0.8, N(32));
        break;
      case 'door':
        tone(N(48), 0, 0.12, 'triangle', 0.55, N(55));
        break;
      case 'locked':
        tone(N(42), 0, 0.1, 'square', 0.5);
        tone(N(39), 0.1, 0.14, 'square', 0.5);
        break;
      case 'pickup':
        tone(N(76), 0, 0.06, 'square', 0.45);
        tone(N(83), 0.06, 0.1, 'square', 0.5);
        break;
      case 'unlockWeapon':
        [67, 71, 74, 79, 86].forEach((n, i) => tone(N(n), i * 0.06, 0.14, 'square', 0.6));
        break;
      case 'stairs':
        [60, 64, 67, 72].forEach((n, i) => tone(N(n), i * 0.08, 0.12, 'triangle', 0.6));
        break;
      case 'gameOver':
        [60, 57, 55, 50].forEach((n, i) => tone(N(n), i * 0.15, 0.22, 'sawtooth', 0.65));
        break;
    }
  } catch {
    /* 音效失敗不影響遊玩 */
  }
}

// 奇幻地下城 A 小調冒險節奏 BGM
const MELODY = [69, 0, 72, 76, 74, 72, 71, 69, 64, 0, 69, 71, 72, 0, 67, 0, 69, 0, 72, 76, 79, 76, 74, 72, 71, 74, 72, 71, 69, 0, 0, 0];
const BASS = [45, 45, 52, 52, 48, 48, 52, 52, 40, 40, 47, 47, 45, 45, 43, 43];

export function startDungeonBgm(): void {
  if (!guildSfx.isBgmOn()) return;
  stopDungeonBgm();
  try {
    ensure();
    const stepDur = 0.18;
    let step = 0;
    let nextTime = ctx!.currentTime + 0.08;
    bgmTimer = setInterval(() => {
      if (!ctx) return;
      while (nextTime < ctx.currentTime + 0.35) {
        const m = MELODY[step % MELODY.length];
        const offset = nextTime - ctx.currentTime;
        if (m) tone(N(m), offset, stepDur * 0.85, 'square', 0.18);
        const bassNote = BASS[(step / 2) % BASS.length];
        if (step % 2 === 0 && bassNote) tone(N(bassNote), offset, stepDur * 1.7, 'triangle', 0.42);
        if (step % 4 === 2) tone(1800, offset, 0.02, 'square', 0.04);
        step++;
        nextTime += stepDur;
      }
    }, 90);
  } catch {
    /* ignore */
  }
}

export function stopDungeonBgm(): void {
  if (bgmTimer) {
    clearInterval(bgmTimer);
    bgmTimer = null;
  }
}
