import { describe, expect, it, vi } from 'vitest';
import { activateCitySelection } from './citySelection';

describe('activateCitySelection', () => {
  it('opens a building without probing the civic entrance', () => {
    const events = { pick: vi.fn(), civic: vi.fn() };
    const hitsCivic = vi.fn(() => true);
    activateCitySelection('IINI-42', events, hitsCivic);
    expect(events.pick).toHaveBeenCalledExactlyOnceWith('IINI-42');
    expect(hitsCivic).not.toHaveBeenCalled();
    expect(events.civic).not.toHaveBeenCalled();
  });

  it('dispatches the civic event for the entrance and clears the selection for empty ground', () => {
    const events = { pick: vi.fn(), civic: vi.fn() };
    activateCitySelection(null, events, () => true);
    expect(events.civic).toHaveBeenCalledOnce();
    expect(events.pick).not.toHaveBeenCalled();
    activateCitySelection(null, events, () => false);
    expect(events.pick).toHaveBeenCalledExactlyOnceWith(null);
  });

  it('clears the selection without probing when the civic handler is absent', () => {
    const events = { pick: vi.fn() };
    const hitsCivic = vi.fn(() => true);
    activateCitySelection(null, events, hitsCivic);
    expect(events.pick).toHaveBeenCalledExactlyOnceWith(null);
    expect(hitsCivic).not.toHaveBeenCalled();
  });
});
