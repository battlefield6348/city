import type { PadMap } from './keymap';

/** Keyboard + fixed-step loop shared by both cabinets. Games never touch the city's input directly. */
export interface Keys {
  held: Set<string>;
  /** Codes that went down since the last `endFrame`. */
  edge: Set<string>;
  /** 視窗失焦或分頁隱藏後第一個 `endFrame` 之前為 true：遊戲拿來自動暫停。 */
  blurred: boolean;
  endFrame(): void;
  stop(): void;
}

const GAME_KEYS = /^(Arrow|Key[A-Z]$|Digit|Space|Enter|Comma|Period|Slash|Semicolon|Quote|Backspace)/;

/** `onChar` receives printable characters (for the secret code); `null` in demo mode = no listeners at all. */
export function trackKeys(onChar?: (ch: string) => void, pads: readonly PadMap[] = []): Keys {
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
  const api: Keys = {
    held, edge, blurred: false,
    endFrame: () => { edge.clear(); api.blurred = false; },
    stop() {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', hidden);
      held.clear(); edge.clear();
    },
  };
  const blur = () => { held.clear(); api.blurred = true; };
  const hidden = () => { if (document.hidden) blur(); };

  // 手把：每個畫面影格輪詢一次，按下／放開轉成虛擬鍵碼（edge 留到遊戲下一格讀走）
  let alive = true, raf = 0;
  const padHeld = pads.map(() => new Set<string>());
  const pollPads = () => {
    if (!alive) return;
    raf = requestAnimationFrame(pollPads);
    const list = (navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p && p.connected);
    pads.forEach((map, i) => {
      const gp = list[i];
      const now = new Set<string>();
      if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0, b = (n: number) => !!gp.buttons[n]?.pressed;
        if (b(14) || ax < -0.5) now.add(map.dirs[0]);
        if (b(15) || ax > 0.5) now.add(map.dirs[1]);
        if (b(12) || ay < -0.5) now.add(map.dirs[2]);
        if (b(13) || ay > 0.5) now.add(map.dirs[3]);
        for (const [n, code] of Object.entries(map.buttons)) if (b(Number(n))) now.add(code);
      }
      const prev = padHeld[i]!;
      for (const code of now) if (!prev.has(code)) { held.add(code); edge.add(code); }
      for (const code of prev) if (!now.has(code)) held.delete(code);
      padHeld[i] = now;
    });
  };
  window.addEventListener('keydown', down, true);
  window.addEventListener('keyup', up, true);
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', hidden);
  if (pads.length) raf = requestAnimationFrame(pollPads);
  return api;
}

export const NO_KEYS: Keys = { held: new Set(), edge: new Set(), blurred: false, endFrame() {}, stop() {} };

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
