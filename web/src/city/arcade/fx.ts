/** PVFX Foundry 特效（lit／grid 圖集）。`fx/<family>-<name>.png` 與瘦身後的 `.json` 由 web/scripts/arcade-assets.py 匯入。 */
import { ASSET_BASE, imageOf, loadImage } from './sprites';

interface FxData { size: [number, number]; pivot: [number, number]; frames: { x: number; y: number; w: number; h: number; ms: number }[]; total: number }

export type FxName =
  | 'impacts-punch-hit' | 'impacts-block-guard' | 'impacts-hit-spark'
  | 'projectiles-fireball-flight' | 'projectiles-fireball-impact'
  | 'fire-phoenix-burst' | 'ice-ice-cast' | 'ice-frost-nova' | 'ice-frost-armor'
  | 'status-power-up-aura' | 'status-frozen-chill' | 'melee-uppercut' | 'melee-spin-slash'
  | 'fire-fire-cast' | 'wind-whirlwind' | 'smoke-landing-dust' | 'smoke-dash-dust' | 'impacts-ground-slam' | 'impacts-crit-hit'
  | 'impacts-shockwave-ring' | 'impacts-death-poof' | 'status-berserk' | 'fire-flame-ring';

const data = new Map<FxName, FxData>();
const pending = new Map<FxName, Promise<void>>();

export function loadFx(name: FxName): Promise<void> {
  const hit = pending.get(name);
  if (hit) return hit;
  const p = Promise.all([
    loadImage(`fx/${name}.png`),
    fetch(`${ASSET_BASE}fx/${name}.json`).then(r => r.json() as Promise<Omit<FxData, 'total'>>).then(j => {
      data.set(name, { ...j, total: j.frames.reduce((s, f) => s + f.ms, 0) });
    }).catch(() => undefined),
  ]).then(() => undefined);
  pending.set(name, p);
  return p;
}
export const preloadFx = (names: FxName[]) => Promise.all(names.map(loadFx)).then(() => undefined);
export const fxMs = (name: FxName) => data.get(name)?.total ?? 0;

/** 用 tick（60 Hz）算出已播放時間；loop 時循環，否則播完停止。回傳是否仍在播放。 */
export function drawFx(ctx: CanvasRenderingContext2D, name: FxName, ticks: number, x: number, y: number, scale = 1, opts: { loop?: boolean; flip?: boolean; alpha?: number } = {}): boolean {
  const d = data.get(name), img = imageOf(`fx/${name}.png`);
  if (!d || !img) return false;
  let ms = ticks * 1000 / 60;
  if (opts.loop) ms %= d.total; else if (ms >= d.total) return false;
  let acc = 0, f = d.frames[d.frames.length - 1]!;
  for (const fr of d.frames) { acc += fr.ms; if (ms < acc) { f = fr; break; } }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (opts.flip) ctx.scale(-1, 1);
  ctx.drawImage(img, f.x, f.y, f.w, f.h, -d.pivot[0] * scale, -d.pivot[1] * scale, f.w * scale, f.h * scale);
  ctx.restore();
  return true;
}

/** 模擬器要求播放的特效（座標是遊戲座標：y 是景深或 0、z 是離地高度）。畫面層用 `FxPlayer` 播。 */
export interface FxEvent { name: FxName; x: number; y: number; z: number; scale?: number; flip?: boolean }

/** 把模擬器吐出的特效事件排成播放中的清單；播完自動移除，離開機台時整份丟掉就好。 */
export class FxPlayer {
  private live: { ev: FxEvent; t: number }[] = [];
  /** 搬走事件（並清空來源）。 */
  take(events: FxEvent[]) {
    for (const ev of events) this.live.push({ ev, t: 0 });
    events.length = 0;
    if (this.live.length > 40) this.live.splice(0, this.live.length - 40);
  }
  /** 每個模擬格呼叫一次。 */
  tick() {
    for (const e of this.live) e.t++;
    this.live = this.live.filter(e => e.t * 1000 / 60 < (fxMs(e.ev.name) || 1000));
  }
  draw(ctx: CanvasRenderingContext2D, project: (ev: FxEvent) => { x: number; y: number; scale?: number }) {
    for (const { ev, t } of this.live) {
      const p = project(ev);
      drawFx(ctx, ev.name, t, p.x, p.y, (ev.scale ?? 1) * (p.scale ?? 1), { flip: ev.flip });
    }
  }
  clear() { this.live = []; }
}

/** 畫面震動的位移（`shake` 是剩餘格數）；沒有震動回 0。 */
export function shakeOffset(shake: number, frame: number): { x: number; y: number } {
  if (shake <= 0) return { x: 0, y: 0 };
  const amp = Math.min(6, shake * 0.45);
  return { x: Math.round(Math.sin(frame * 12.9898) * amp), y: Math.round(Math.cos(frame * 78.233) * amp * 0.6) };
}
