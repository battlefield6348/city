import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AVATARS } from '@/city/avatars';
import { NINJA_AVATARS, NINJA_NATURE, NINJA_SHEETS, NINJA_NPCS, ninjaCharacterFor, ninjaCharacterURL, ninjaSpriteOf } from './ninjaAdventure';

const asset = (url: string) => new URL(`../../public${url}`, import.meta.url);
function dimensions(url: string) {
  const png = readFileSync(asset(url));
  return { w: png.readUInt32BE(16), h: png.readUInt32BE(20) };
}
describe('城市與公會共用素材', () => {
  it('十二種帳號角色映射一致，每個角色都有真正的四方向七列素材', () => {
    for (const [id, avatar] of AVATARS.entries()) {
      expect(ninjaCharacterFor({ avatar })).toBe(ninjaSpriteOf({ id, avatar }));
      expect(dimensions(ninjaCharacterURL(NINJA_AVATARS[avatar]))).toEqual({ w: 64, h: 112 });
      expect(ninjaSpriteOf({ id, avatar: null })).toBe(NINJA_AVATARS[avatar]);
    }
  });
  it('有角色職責的 NPC 使用可載入的素材，不把警察、僧人與玩家混成同一人', () => {
    expect(ninjaCharacterFor({ avatar: null, char: 2 })).toBe('Inspector');
    expect(ninjaCharacterFor({ avatar: null, npc: 'sansa', char: 4 })).toBe('Monk');
    expect(ninjaCharacterFor({ avatar: null, miko: true })).toBe('Princess');
    for (const name of Object.values(NINJA_NPCS)) expect(dimensions(ninjaCharacterURL(name))).toEqual({ w: 64, h: 112 });
  });
  it('植栽裁切都落在實際圖內，地表圖與授權檔有隨專案保存', () => {
    const image = dimensions(NINJA_SHEETS.nature);
    for (const r of Object.values(NINJA_NATURE)) {
      expect(r.x * 16 + r.w * 16).toBeLessThanOrEqual(image.w);
      expect(r.y * 16 + r.h * 16).toBeLessThanOrEqual(image.h);
    }
    for (const url of Object.values(NINJA_SHEETS)) expect(existsSync(asset(url))).toBe(true);
    expect(readFileSync(asset('/guild/assets/License.txt'), 'utf8')).toContain('CC0');
  });
});
