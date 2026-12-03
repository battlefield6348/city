import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTO, DEFAULT_VEHICLE, MY_CARS, MY_MOTOS, MY_VEHICLES, parseMyMoto, parseMyVehicle } from './myVehicle';

describe('parseMyVehicle', () => {
  it('認得的車款照存的', () => {
    expect(parseMyVehicle('supercar')).toBe('supercar');
  });
  it('我的車只收四輪、我的機車只收兩輪（S226）', () => {
    expect(parseMyVehicle('nsr250r')).toBe(DEFAULT_VEHICLE);
    expect(parseMyMoto('nsr250r')).toBe('nsr250r');
    expect(parseMyMoto('supercar')).toBe(DEFAULT_MOTO);
    expect(MY_MOTOS.map((v) => v.name)).toEqual(['motorcycle', 'nsr250r', 'scooter125']);
    expect(MY_CARS.length + MY_MOTOS.length).toBe(MY_VEHICLES.length);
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
