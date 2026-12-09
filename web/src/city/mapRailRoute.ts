import { railPose, type Rail, type Station } from './rail';
import type { Point } from './walk';

export interface MapRailLeg {
  from: Station;
  to: Station;
  line: number;
  points: Point[];
}

function railDistance(rail: Rail, from: Station, to: Station): number {
  return (to.s - from.s + rail.length) % rail.length;
}

export function mapRailRoute(lines: readonly (Rail | null)[], origin: Point, destination: Point): MapRailLeg[] {
  const closest = (point: Point) => lines.flatMap((rail, line) =>
    (rail?.stations ?? []).filter((station) => station.transfer !== 'platform')
      .map((station) => ({ station, line, distance: Math.hypot(point.x - station.entry.x, point.z - station.entry.z) })))
    .reduce<{ station: Station; line: number; distance: number } | null>(
      (best, entry) => !best || entry.distance < best.distance ? entry : best, null);
  const start = closest(origin);
  const end = closest(destination);
  if (!start || !end) return [];

  const leg = (line: number, from: Station, to: Station): MapRailLeg[] => {
    const rail = lines[line]!;
    const distance = railDistance(rail, from, to);
    if (distance <= 0) return [];
    const points = [railPose(rail, from.s)];
    for (const offset of [0, rail.length]) {
      for (let index = 0; index < rail.pts.length; index++) {
        const s = rail.cum[index]! + offset;
        if (s > from.s && s < from.s + distance) points.push(railPose(rail, s));
      }
    }
    points.push(railPose(rail, to.s));
    return [{ from, to, line, points }];
  };
  if (start.line === end.line) return leg(start.line, start.station, end.station);

  const transferOut = lines[start.line]?.stations.find((station) => station.transfer);
  const transferIn = lines[end.line]?.stations.find((station) => station.transfer === (transferOut?.transfer === 'stairs' ? 'platform' : 'stairs'));
  if (!transferOut || !transferIn) return [];
  return [...leg(start.line, start.station, transferOut), ...leg(end.line, transferIn, end.station)];
}
