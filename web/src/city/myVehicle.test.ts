import { describe, expect, it } from 'vitest';
import { DEFAULT_VEHICLE, MY_VEHICLES, parseMyVehicle } from './myVehicle';

describe('parseMyVehicle', () => {
  it('認得的車款照存的', () => {
    expect(parseMyVehicle('supercar')).toBe('supercar');
    expect(parseMyVehicle('nsr250r')).toBe('nsr250r');
  });
  it('沒存、不認得、警車都用預設', () => {
    expect(parseMyVehicle(null)).toBe(DEFAULT_VEHICLE);
    expect(parseMyVehicle('rocket')).toBe(DEFAULT_VEHICLE);
    expect(parseMyVehicle('police')).toBe(DEFAULT_VEHICLE);
  });
  it('清單不含警車、沒有重複', () => {
    const names = MY_VEHICLES.map((v) => v.name as string);
    expect(names).not.toContain('police');
    expect(new Set(names).size).toBe(names.length);
  });
});
