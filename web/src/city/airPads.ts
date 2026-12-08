import type { Point } from './walk';

export interface AirPad extends Point {
  id: 'city-roof' | 'home-ground';
  label: string;
  y: number;
  size: number;
}

type AirPoint = Point & { y: number };

/** Plan a sampled climb, cruise and descent. Return null when this corridor is unavailable. */
export function planPadFlight(
  from: AirPoint,
  to: AirPoint,
  floor: (point: Point) => number,
  blocked: (point: Point, y: number, heading: number) => boolean,
  maxClearance: number,
): AirPoint[] | null {
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  if (distance < 0.1) return null;
  const heading = Math.atan2(to.x - from.x, to.z - from.z);
  const steps = Math.ceil(distance / 0.5);
  let cruise = Math.max(from.y, to.y) + 2;
  let ceiling = Infinity;
  const points = Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    return { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
  });
  for (const point of points) {
    const level = floor(point);
    cruise = Math.max(cruise, level + 2);
    ceiling = Math.min(ceiling, level + maxClearance);
  }
  const verticalClear = (point: AirPoint, altitude: number) => {
    const count = Math.ceil((altitude - point.y) / 0.25);
    for (let index = 1; index <= count; index++) {
      if (blocked(point, point.y + (altitude - point.y) * index / count, heading)) return false;
    }
    return true;
  };
  for (let altitude = cruise; altitude <= ceiling; altitude += 0.5) {
    if (points.some((point) => blocked(point, altitude, heading))) continue;
    if (!verticalClear(from, altitude) || !verticalClear(to, altitude)) continue;
    return [from, { ...from, y: altitude }, { ...to, y: altitude }, to];
  }
  return null;
}

export interface AirFlightLeg {
  from: AirPoint;
  to: AirPoint;
  seconds: number;
  phase: 'climb' | 'cruise' | 'descent';
}

export function timeAirFlight(points: readonly AirPoint[], horizontalSpeed: number, verticalSpeed: number): AirFlightLeg[] {
  if (!(horizontalSpeed > 0 && verticalSpeed > 0)) return [];
  return points.slice(1).flatMap((to, index) => {
    const from = points[index]!;
    const rise = to.y - from.y;
    const horizontal = Math.hypot(to.x - from.x, to.z - from.z);
    const seconds = Math.max(horizontal / horizontalSpeed, Math.abs(rise) / verticalSpeed);
    if (seconds === 0) return [];
    const phase = rise > 0 ? 'climb' : rise < 0 ? 'descent' : 'cruise';
    return [{ from, to, seconds, phase }];
  });
}

export function airFlightAt(legs: readonly AirFlightLeg[], elapsed: number) {
  let remaining = Math.max(0, elapsed);
  for (const { from, to, seconds, phase } of legs) {
    if (remaining < seconds) {
      const progress = remaining / seconds;
      return {
        x: from.x + (to.x - from.x) * progress,
        y: from.y + (to.y - from.y) * progress,
        z: from.z + (to.z - from.z) * progress,
        phase,
      };
    }
    remaining -= seconds;
  }
  const destination = legs[legs.length - 1]?.to;
  return destination ? { ...destination, phase: 'landed' as const } : null;
}
