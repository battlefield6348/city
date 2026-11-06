/** 蓄力只影響投擲初速；引信在投出後才啟動。 */
export const GRENADE_CHARGE_SECONDS = 1.2;
export function grenadePower(seconds: number): number {
  return Number.isFinite(seconds) ? Math.min(1, Math.max(0, seconds / GRENADE_CHARGE_SECONDS)) : 0;
}
export function grenadeLaunch(power: number) {
  const p = Number.isFinite(power) ? Math.min(1, Math.max(0, power)) : 0;
  return { speed: 3 + p * 5, up: 1.2 + p * 1.3 };
}
