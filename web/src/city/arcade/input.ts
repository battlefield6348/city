/** Keyboard + fixed-step loop shared by both cabinets. Games never touch the city's input directly. */
export interface Keys {
  held: Set<string>;
  /** Codes that went down since the last `endFrame`. */
  edge: Set<string>;
  endFrame(): void;
  stop(): void;
}

const GAME_KEYS = /^(Arrow|Key[A-Z]$|Digit|Space|Enter|Comma|Period|Slash|Semicolon|Quote|Backspace)/;

/** `onChar` receives printable characters (for the secret code); `null` in demo mode = no listeners at all. */
export function trackKeys(onChar?: (ch: string) => void): Keys {
  const held = new Set<string>();
  const edge = new Set<string>();
  const down = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.code === 'Escape') return;
    e.stopPropagation(); // 城市的快捷鍵（Enter 開聊天、E 互動…）不能收到遊戲的按鍵
    if (GAME_KEYS.test(e.code) || e.key.length === 1) e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    edge.add(e.code);
    if (e.key.length === 1) onChar?.(e.key.toLowerCase());
  };
  const up = (e: KeyboardEvent) => { held.delete(e.code); if (e.code !== 'Escape') e.stopPropagation(); };
  const blur = () => held.clear();
  window.addEventListener('keydown', down, true);
  window.addEventListener('keyup', up, true);
  window.addEventListener('blur', blur);
  return {
    held, edge,
    endFrame: () => edge.clear(),
    stop() {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      window.removeEventListener('blur', blur);
      held.clear(); edge.clear();
    },
  };
}

export const NO_KEYS: Keys = { held: new Set(), edge: new Set(), endFrame() {}, stop() {} };

/** 60 Hz fixed step; draws once per animation frame. Returns the stopper. */
export function runLoop(step: () => void, draw: () => void): () => void {
  let raf = 0, last = performance.now(), acc = 0, alive = true;
  const frame = (now: number) => {
    if (!alive) return;
    acc = Math.min(acc + (now - last), 100);
    last = now;
    while (acc >= 1000 / 60) { step(); acc -= 1000 / 60; }
    draw();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { alive = false; cancelAnimationFrame(raf); };
}

/** Small deterministic random for AI (tests can seed it). */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
