import { describe, expect, it } from 'vitest';
import { canLeave, cityFor, missingLessons, newcomerCity, pullBack } from './newcomer';
import { titanWallFor, WALL_T } from './titanWall';

const teams = [
  { id: 1, theme: 'default' as const },
  { id: 7, theme: 'titan' as const },
  { id: 4, theme: 'titan' as const },
  { id: 2, theme: 'cyberpunk' as const },
];
const rookie = { role: 'newcomer' as const, team_id: 1 };
const vet = { role: 'member' as const, team_id: 1 };
const wall = titanWallFor({ minX: -20, maxX: 20, minZ: -20, maxZ: 20 });

describe('新人村（S247）', () => {
  it('新人村是主題巨人、id 最小的團隊；沒有就 null', () => {
    expect(newcomerCity(teams)).toBe(4);
    expect(newcomerCity([{ id: 1, theme: 'default' }])).toBeNull();
  });

  it('新人結業前一律進新人村；結業後、非新人照想去的城市', () => {
    expect(cityFor(rookie, teams, 1)).toBe(4);
    expect(cityFor(rookie, teams, null)).toBe(4);
    expect(cityFor(vet, teams, 2)).toBe(2);
    expect(cityFor({ role: 'member', team_id: 1 }, teams, 4)).toBe(4); // 老員工可以參觀新人村
    expect(cityFor(rookie, [{ id: 1, theme: 'default' }], 1)).toBe(1); // 沒有新人村就不擋
  });

  it('新人出不了城（城門、驛馬車站、船都問它）；結業後與非新人放行', () => {
    expect(canLeave(rookie)).toBe(false);
    expect(canLeave(vet)).toBe(true);
    expect(canLeave({ role: 'admin' })).toBe(true);
    expect(canLeave(null)).toBe(true);
  });

  it('翻牆：新人站到牆上或牆外被拉回城內；城內不動', () => {
    expect(pullBack(wall, { x: 0, z: 0 })).toBeNull();
    const outside = pullBack(wall, { x: wall.line.maxX + 5, z: 3 });
    expect(outside).not.toBeNull();
    expect(outside!.x).toBeLessThan(wall.line.maxX - WALL_T);
    expect(outside!.z).toBe(3);
    const onTop = pullBack(wall, { x: 2, z: wall.line.minZ }); // 站在北牆上
    expect(onTop).not.toBeNull();
    expect(onTop!.z).toBeGreaterThan(wall.line.minZ + WALL_T);
    expect(pullBack(wall, { x: 1, z: wall.line.maxZ + 0.1 })).not.toBeNull(); // 從南門門洞走出去也算
  });

  it('還差的課照必修順序列出', () => {
    const t = { lessons: [
      { lesson: 'scrum', complete: true },
      { lesson: 'git-rebase', complete: false },
      { lesson: 'http', complete: false },
    ] };
    expect(missingLessons(t)).toEqual(['git-rebase', 'http']);
  });
});
