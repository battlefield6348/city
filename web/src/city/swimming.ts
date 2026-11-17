/** Adventure swimming rules. Timers are simulation seconds, not wall-clock time. */
export const RING_HITS = 3;
export const SWIM_SECONDS = 30;
export const RING_BREAK_SECONDS = 1.2;
export interface SwimStatus { ring: number; stamina: number; drowning: number; deep: boolean }
export interface SwimState { ring: number; stamina: number; drowning: number; breakAge: number }
export const freshSwim = (): SwimState => ({ ring: RING_HITS, stamina: SWIM_SECONDS, drowning: 0, breakAge: RING_BREAK_SECONDS });

export function hitSwimRing(s: SwimState): SwimState {
  if (!s.ring) return s;
  const ring = s.ring - 1;
  return { ...s, ring, breakAge: ring ? RING_BREAK_SECONDS : 0 };
}

export function stepSwimming(s: SwimState, dt: number, deep: boolean, safe: boolean, sprint: boolean): SwimState {
  if (safe) return freshSwim();
  const age = Math.min(RING_BREAK_SECONDS, s.breakAge + dt);
  if (!deep || s.ring > 0) return { ...s, stamina: Math.min(SWIM_SECONDS, s.stamina + dt * 4), drowning: 0, breakAge: age };
  const rate = sprint ? 2 : 1;
  const left = s.stamina - dt * rate;
  const stamina = left < 1e-8 ? 0 : left;
  return { ring: 0, stamina, drowning: stamina <= 0 ? 1 : 0, breakAge: age };
}

export const swimSpeed = (s: SwimState) => s.ring > 0 ? 1 : s.drowning > 0 ? 0.45 : 0.75;
export const swimSink = (s: SwimState) => s.drowning > 0 ? 0.29 : 0;

/** Optional wire data; missing/invalid values use the intact-ring legacy display. */
export interface SwimDisplay { ring: number; breakAge: number; drowning: number }
export function parseSwimDisplay(raw: unknown): SwimDisplay | undefined {
  if (!Array.isArray(raw) || raw.length !== 3) return;
  const [ring, breakAge, drowning] = raw;
  if (!Number.isInteger(ring) || ring < 0 || ring > RING_HITS || !Number.isFinite(breakAge) || breakAge < 0 || breakAge > RING_BREAK_SECONDS || !Number.isFinite(drowning) || drowning < 0 || drowning > 1) return;
  return { ring, breakAge, drowning };
}
