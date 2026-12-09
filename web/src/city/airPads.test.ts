import { expect, it } from 'vitest';
import { airFlightAt, planPadFlight, timeAirFlight } from './airPads';

it('raises the cruise segment over an obstacle and respects the flight ceiling', () => {
  const from = { x: 0, y: 0, z: 0 };
  const to = { x: 10, y: 0, z: 0 };
  const blocked = ({ x }: { x: number }, y: number) => x >= 4 && x <= 6 && y < 6;
  expect(planPadFlight(from, to, () => 0, blocked, 10)?.map(({ y }) => y)).toEqual([0, 6, 6, 0]);
  expect(planPadFlight(from, to, () => 0, blocked, 5)).toBeNull();
  expect(planPadFlight(from, to, () => 0, ({ x }, y) => x === 10 && y < 2, 10)).toBeNull();
});

it('moves through climb, cruise and descent and holds at the arrival pad', () => {
  const points = [
    { x: 0, y: 0, z: 0 }, { x: 0, y: 6, z: 0 },
    { x: 20, y: 6, z: 0 }, { x: 20, y: 3, z: 0 },
  ];
  const legs = timeAirFlight(points, 10, 3);
  expect(legs.map(({ seconds }) => seconds)).toEqual([2, 2, 1]);
  expect(airFlightAt(legs, 1)).toMatchObject({ x: 0, y: 3, phase: 'climb' });
  expect(airFlightAt(legs, 3)).toMatchObject({ x: 10, y: 6, phase: 'cruise' });
  expect(airFlightAt(legs, 4.5)).toMatchObject({ x: 20, y: 4.5, phase: 'descent' });
  expect(airFlightAt(legs, 30)).toEqual({ x: 20, y: 3, z: 0, phase: 'landed' });
});
