/**
 * IINI Kitchen original procedural audio (Web Audio API).
 * All sound generation happens at runtime: no third-party recording, music, or license dependency.
 * A quiet continuous foley bed plus short distinct one-shots keeps feedback readable without flooding the UI.
 */
export type KitchenSound =
  | 'pickup' | 'place' | 'chop' | 'complete' | 'ui' | 'warning' | 'wash'
  | 'throw' | 'catch' | 'cooked' | 'burnt' | 'wash-complete' | 'order-complete' | 'error'
  | 'plate-clink' | 'assemble';
type LoopName = 'sizzle' | 'water';
interface SoundLoop { source: AudioBufferSourceNode; gain: GainNode; lastLevel: number; lastUpdate: number }

export class KitchenAudio {
  private context?: AudioContext;
  private master?: GainNode;
  private noise?: AudioBuffer;
  private loops = new Map<LoopName, SoundLoop>();
  private enabled = true;
  private volume = .65;
  private variation = 0;
  private eventOutput?: AudioNode;

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(enabled ? this.volume : 0, this.context.currentTime, .025);
    }
    if (!enabled) {
      this.stopLoop('sizzle');
      this.stopLoop('water');
    }
  }

  setVolume(volume: number) {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.master && this.context) this.master.gain.setTargetAtTime(this.enabled ? this.volume : 0, this.context.currentTime, .03);
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined' || typeof AudioContext === 'undefined') return null;
    try {
      if (!this.context) {
        const ctx = new AudioContext();
        this.context = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.volume;
        this.master.connect(ctx.destination);
        // A reusable filtered-noise buffer for non-tonal foley (sizzle, water, wood, cloth).
        const length = Math.ceil(ctx.sampleRate * 2.3);
        this.noise = ctx.createBuffer(1, length, ctx.sampleRate);
        const channel = this.noise.getChannelData(0);
        let seed = 0x15c7ab37;
        for (let i = 0; i < length; i++) {
          seed = (Math.imul(1664525, seed) + 1013904223) | 0;
          channel[i] = ((seed >>> 0) / 2147483648 - 1) * .8;
        }
      }
      if (this.context.state === 'suspended') void this.context.resume();
      return this.context;
    } catch {
      return null; // Sound cannot be allowed to block the game.
    }
  }

  private tone(freq: number, when: number, duration: number, level: number, opts?: {end?:number;wave?:OscillatorType}) {
    const ctx = this.context; if (!ctx || !this.master) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opts?.wave ?? 'sine';
    o.frequency.setValueAtTime(Math.max(50, freq), when);
    o.frequency.exponentialRampToValueAtTime(Math.max(50, opts?.end ?? freq), when + duration);
    g.gain.setValueAtTime(.0001, when);
    g.gain.exponentialRampToValueAtTime(level, when + Math.min(.013, duration / 3));
    g.gain.exponentialRampToValueAtTime(.0001, when + duration);
    o.connect(g); g.connect(this.eventOutput ?? this.master);
    o.start(when); o.stop(when + duration + .015);
  }

  private noiseHit(when: number, duration: number, level: number, frequency: number, filterType: BiquadFilterType = 'bandpass') {
    const ctx = this.context; if (!ctx || !this.noise || !this.master) return;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise;
    src.playbackRate.value = .89 + (this.variation % 5) * .055;
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = filterType === 'bandpass' ? 1.05 : .55;
    g.gain.setValueAtTime(.0001, when);
    g.gain.exponentialRampToValueAtTime(level, when + Math.min(.009, duration / 3));
    g.gain.exponentialRampToValueAtTime(.0001, when + duration);
    src.connect(filter); filter.connect(g); g.connect(this.eventOutput ?? this.master);
    src.start(when, (this.variation * .127) % 1.4); src.stop(when + duration + .01);
  }

  /** Distinct short foley for every interaction; pitched notes are reserved for success/warnings. */
  /** Optional left/right screen pan (-1..1). No remote recordings, original generated foley. */
  play(sound: KitchenSound, pan = 0): void {
    const ctx = this.getContext(); if (!ctx || !this.master) return;
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = Math.max(-.8, Math.min(.8, pan));
    stereo.connect(this.master);
    this.eventOutput = stereo;
    const t = ctx.currentTime + .003;
    const variant = (this.variation++ % 5) - 2;
    switch (sound) {
      case 'plate-clink':
        // Ceramic tap: two short inharmonic modes plus a soft countertop contact.
        this.noiseHit(t, .055, .033, 1400);
        this.tone(925 + variant*9, t, .18, .036, {end:820});
        this.tone(1398, t + .011, .11, .022, {end:1305});
        break;
      case 'assemble':
        // Layered ingredient placement, cloth rustle and a restrained assembly finish chime.
        this.noiseHit(t, .18, .075, 490, 'lowpass');
        this.noiseHit(t + .093, .09, .035, 1700);
        this.tone(440, t + .14, .13, .030, {end:540});
        this.tone(660, t + .20, .20, .036);
        break;
      case 'pickup':
        this.noiseHit(t, .055, .035, 850);
        this.tone(410 + variant * 12, t, .095, .038, {end: 625});
        break;
      case 'place':
        this.noiseHit(t, .11, .080, 430, 'lowpass');
        this.tone(160 + variant * 5, t, .10, .035, {end: 110, wave:'triangle'});
        break;
      case 'chop':
        this.noiseHit(t, .058, .11, 960);
        this.tone(215 + variant * 7, t, .066, .055, {end: 93, wave:'triangle'});
        break;
      case 'throw':
        this.noiseHit(t, .22, .05, 2000);
        this.tone(430, t, .17, .025, {end:250, wave:'triangle'});
        break;
      case 'catch':
        this.tone(310, t, .09, .042, {end:390});
        this.noiseHit(t, .04, .02, 1500);
        break;
      case 'wash':
        this.noiseHit(t, .16, .062, 1050);
        this.tone(550 + variant * 20, t + .028, .075, .019, {end:410});
        break;
      case 'cooked':
        this.tone(660, t, .15, .075, {end:710});
        this.tone(990, t + .085, .22, .055, {end:1080});
        break;
      case 'warning':
        this.tone(430, t, .14, .08, {end:395, wave:'triangle'});
        this.tone(490, t + .17, .14, .075, {end:450, wave:'triangle'});
        break;
      case 'burnt':
        this.noiseHit(t, .23, .055, 530, 'lowpass');
        for (let i = 0; i < 3; i++) this.tone(330, t + i * .14, .12, .065, {end:240, wave:'sawtooth'});
        break;
      case 'wash-complete':
        this.noiseHit(t, .17, .035, 1700);
        this.tone(660, t + .06, .20, .06);
        this.tone(880, t + .16, .25, .06);
        break;
      case 'order-complete':
        for (const [i,f] of [523,659,784,1046].entries()) this.tone(f,t+i*.085,.26,.06,{end:f*1.005});
        break;
      case 'complete':
        this.tone(523, t, .17, .052);
        this.tone(784, t + .10, .19, .060);
        break;
      case 'error':
        this.noiseHit(t, .12, .04, 410, 'lowpass');
        this.tone(310, t, .13, .055, {end:240, wave:'triangle'});
        break;
      case 'ui':
        this.tone(640, t, .067, .023, {end:580});
        break;
    }
    this.eventOutput = undefined;
  }

  private stopLoop(name: LoopName) {
    const loop = this.loops.get(name), ctx = this.context;
    if (!loop || !ctx) return;
    const t = ctx.currentTime;
    loop.gain.gain.cancelScheduledValues(t);
    loop.gain.gain.setValueAtTime(loop.gain.gain.value, t);
    loop.gain.gain.linearRampToValueAtTime(0, t + .18);
    try { loop.source.stop(t + .20); } catch { /* already stopped */ }
    this.loops.delete(name);
  }

  private setLoop(name: LoopName, active: boolean, intensity: number) {
    if (!active || !this.enabled) { this.stopLoop(name); return; }
    // Never construct a new AudioContext in the animation loop; interaction sound unlocks audio first.
    const ctx = this.context; if (!ctx || !this.noise || !this.master) return;
    let loop = this.loops.get(name);
    if (!loop) {
      const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
      source.buffer = this.noise;
      source.loop = true;
      filter.type = name === 'sizzle' ? 'highpass' : 'bandpass';
      filter.frequency.value = name === 'sizzle' ? 1950 : 620;
      filter.Q.value = name === 'sizzle' ? .4 : .8;
      gain.gain.value = 0;
      source.connect(filter); filter.connect(gain); gain.connect(this.master);
      source.start();
      loop = {source, gain, lastLevel:-1, lastUpdate:0};
      this.loops.set(name, loop);
    }
    const t = ctx.currentTime;
    const target = Math.min(1, Math.max(0, intensity)) * (name === 'sizzle' ? .033 : .041);
    if (Math.abs(target - loop.lastLevel) > .003 || t - loop.lastUpdate > .28) {
      loop.gain.gain.setTargetAtTime(target, t, .07);
      loop.lastLevel = target;
      loop.lastUpdate = t;
    }
  }

  setCookingActive(active: boolean, intensity = .7) { this.setLoop('sizzle', active, intensity); }
  setWashingActive(active: boolean) { this.setLoop('water', active, .85); }

  dispose() {
    this.stopLoop('sizzle'); this.stopLoop('water');
    if (this.context) { void this.context.close(); this.context = undefined; }
    this.master = undefined;
    this.noise = undefined;
  }
}
