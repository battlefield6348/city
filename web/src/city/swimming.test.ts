import { describe, expect, it } from 'vitest';
import { freshSwim, hitSwimRing, parseSwimDisplay, stepSwimming, SWIM_SECONDS } from './swimming';

describe('adventure swimming', () => {
  const broken = () => hitSwimRing(hitSwimRing(hitSwimRing(freshSwim())));
  it('absorbs exactly three monster hits; the last hit starts the burst effect', () => {
    expect(hitSwimRing(freshSwim()).ring).toBe(2);
    expect(broken()).toMatchObject({ ring: 0, breakAge: 0, stamina: SWIM_SECONDS, drowning: 0 });
    expect(hitSwimRing(broken())).toEqual(broken());
  });
  it('an intact ring always floats safely, however long the player waits', () => {
    expect(stepSwimming(freshSwim(), 10000, true, false, false).drowning).toBe(0);
  });
  it('drowns immediately when swimming stamina runs out, without a grace countdown', () => {
    const state = stepSwimming(broken(), SWIM_SECONDS, true, false, false);
    expect(state).toMatchObject({ ring: 0, stamina: 0, drowning: 1 });
    const chunks = Array.from({ length: 300 }, () => 0).reduce(s => stepSwimming(s, 0.1, true, false, false), broken());
    expect(chunks.drowning).toBe(1);
  });
  it('sprinting exhausts stamina twice as quickly; pausing freezes the timer', () => {
    const state = stepSwimming(broken(), SWIM_SECONDS/2, true, false, true);
    expect(state.stamina).toBe(0);
    expect(state.drowning).toBe(1);
    expect(stepSwimming(state, 0, true, false, false)).toEqual(state);
  });
  it('shallow water stops drowning and restores stamina without repairing the ring', () => {
    const drowning = stepSwimming(broken(), 35, true, false, false);
    expect(stepSwimming(drowning, 2, false, false, false)).toMatchObject({ ring: 0, stamina: 8, drowning: 0 });
    expect(stepSwimming(drowning, 1, false, true, false)).toEqual(freshSwim());
  });
  it('validates remote burst and drowning data without accepting invalid values', () => {
    expect(parseSwimDisplay([0, 0.5, 1])).toEqual({ ring: 0, breakAge: 0.5, drowning: 1 });
    for (const raw of [null, [4, 0, 0], [-1, 0, 0], [1, NaN, 0], [0, 0, 99], [0, 0], [0, -1, 0]]) expect(parseSwimDisplay(raw)).toBeUndefined();
  });
});
