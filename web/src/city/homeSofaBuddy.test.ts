import { describe, expect, it } from 'vitest';
import { buddyZone } from './homeSofaBuddy';

// 數字照 sofa-buddy.glb 各零件中心量的（見 buddyZone 註解）
describe('buddyZone', () => {
  it('分得出頭、身體、左右手、左右腳', () => {
    expect(buddyZone(0, 0.75)).toBe('head'); // 頭
    expect(buddyZone(0, 0.68)).toBe('head'); // 臉
    expect(buddyZone(0, 0.53)).toBe('body'); // 項圈
    expect(buddyZone(0, 0.4)).toBe('body'); // 肚子
    expect(buddyZone(0.04, 0.17)).toBe('body'); // 尾巴
    expect(buddyZone(0.77, 0.3)).toBe('handL');
    expect(buddyZone(-0.79, 0.3)).toBe('handR');
    expect(buddyZone(0.4, 0.08)).toBe('footL');
    expect(buddyZone(-0.4, 0.08)).toBe('footR');
  });
});
