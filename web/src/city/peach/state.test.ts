import { describe, expect, it } from 'vitest';
import { createPeachSession, defaults, peachApps, peachTime, readPreferences } from './state';

describe('PeachOS', () => {
  it('displays the city clock across midnight', () => {
    expect(peachTime(1104)).toBe('18:24');
    expect(peachTime(1440)).toBe('00:00');
    expect(peachTime(-1)).toBe('23:59');
  });

  it('uses defaults for corrupt or incompatible saved settings', () => {
    expect(readPreferences('{')).toEqual(defaults);
    expect(readPreferences('{"version":2,"theme":"dark"}')).toEqual(defaults);
    expect(readPreferences('{"version":1,"theme":"dark","brightness":70,"motion":false,"size":"fake"}'))
      .toEqual({ ...defaults, theme: 'dark', brightness: 70, motion: false });
  });

  it('starts with a unique Dock seeded from implemented apps and isolated per session', () => {
    const first = createPeachSession();
    const second = createPeachSession();
    expect(first.locked).toBe(true);
    expect(new Set(first.dock).size).toBe(4);
    expect(first.dock.every(id => peachApps.some(a => a.id === id))).toBe(true);
    first.dock.pop();
    expect(second.dock).toHaveLength(4);
  });
});
