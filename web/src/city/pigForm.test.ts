import { describe, expect, it } from 'vitest';
import { packPigKind, parsePigKind, rollPigForm, type PigFormKind } from './pigForm';

describe('pigForm (13 種大豬抽卡與編碼)', () => {
  it('packPigKind / parsePigKind 雙向一致且攔截無效值', () => {
    const all: PigFormKind[] = [
      'pink', 'gold', 'black', 'green', 'fire', 'water', 'wood',
      'fighter', 'angel', 'fairy', 'lazy', 'chubby', 'ghost'
    ];
    for (const k of all) {
      expect(parsePigKind(packPigKind(k))).toBe(k);
    }
    expect(parsePigKind(0)).toBeUndefined();
    expect(parsePigKind(14)).toBeUndefined();
    expect(parsePigKind('gold')).toBeUndefined();
  });

  it('rollPigForm 符合機率分布：粉紅最大機率、黃金最稀有、全部 13 種皆可抽到', () => {
    expect(rollPigForm(() => 0.0)).toBe('pink');
    expect(rollPigForm(() => 0.30)).toBe('pink');
    expect(rollPigForm(() => 0.34)).toBe('black');
    expect(rollPigForm(() => 0.40)).toBe('green');
    expect(rollPigForm(() => 0.46)).toBe('fire');
    expect(rollPigForm(() => 0.52)).toBe('water');
    expect(rollPigForm(() => 0.58)).toBe('wood');
    expect(rollPigForm(() => 0.64)).toBe('fighter');
    expect(rollPigForm(() => 0.70)).toBe('angel');
    expect(rollPigForm(() => 0.76)).toBe('fairy');
    expect(rollPigForm(() => 0.82)).toBe('lazy');
    expect(rollPigForm(() => 0.88)).toBe('chubby');
    expect(rollPigForm(() => 0.94)).toBe('ghost');
    expect(rollPigForm(() => 0.98)).toBe('gold');
  });
});
