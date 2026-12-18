import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { CityScene } from '../CityScene';
import { cityRuntime, setCityTheme } from '../cityRuntime';
import { CITY_THEMES } from '../cityThemes';
import { applyTreeRuin, ruinMatrix } from '../ruinModel';
import { packRuins, parseRuins, type Ruin, type RuinMark } from './ruin';

const center = new THREE.Vector3(1, 1, 2);
const mark: RuinMark = { kind: 'blackHole', x: 1, y: 1, z: 2, r: 8, dir: 0, at: 10 };

it('同步後樓和樹的中心都往黑洞靠近，復原時樹回到原位', () => {
  const ruin: Ruin = { style: 'implode', dir: 0, at: 10, center: [1, 1, 2] };
  const got = parseRuins(packRuins(0, [['tower', ruin]], [mark]), 11, () => true)!;
  expect(got.marks).toEqual([mark]);
  const start = new THREE.Vector3(6, 1, 2);
  const building = (t: number) => start.clone().applyMatrix4(ruinMatrix(got.ruins[0]![1], t, start, 2));
  expect(building(1).distanceTo(center)).toBeCloseTo(2.5);
  expect(building(2).distanceTo(center)).toBeCloseTo(0);
  const tree = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 1);
  tree.setMatrixAt(0, new THREE.Matrix4().makeTranslation(6, 1, 2));
  const now = vi.spyOn(Date, 'now').mockReturnValue(11000);
  try {
    const step = applyTreeRuin([tree], got.marks)!;
    expect(step()).toBe(true);
    const m = new THREE.Matrix4();
    tree.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).distanceTo(center)).toBeCloseTo(2.5);
    now.mockReturnValue(13000);
    expect(step()).toBe(false);
    applyTreeRuin([tree], []);
    tree.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m)).toEqual(start);
  } finally { now.mockRestore(); }
});

it('施法者、居民和魔法兵會被拉近，護盾及範圍外（含建築範圍內但超出傷害範圍）的角色不受力', () => {
  const prev = cityRuntime.theme;
  setCityTheme(CITY_THEMES.magic);
  try {
    const person = () => ({ x: 5, z: 2 });
    const eye = person(), npc = person(), cop = person(), far = { x: 30, z: 2 }, edge = { x: 7, z: 2 };
    const pixel = vi.fn(), spark = vi.fn();
    const city = Object.assign(Object.create(CityScene.prototype), {
      eye, residents: { list: [npc, far, edge] }, police: { cops: [cop] }, spellFx: { pixel, spark },
      world: { groundAt: () => 1, walkBoxes: [] },
      layout: { buildings: [
        { ...person(), key: 'house', builtFloors: 2 }, { ...person(), key: 'gone', builtFloors: 2 },
        { ...person(), key: 'plan', builtFloors: 0 }, { ...far, key: 'far', builtFloors: 3 },
      ] },
      castle: [{ b: { ...person(), key: 'tower', builtFloors: 5 } }],
      streetDecor: [person(), far], collapses: new Map([['gone', {}]]),
      worldGeometry: { walkArea: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 } },
      canFight: () => true, shielded: () => false, feet: () => 1,
    });
    city.vortex('blackHole', center, new THREE.Vector3(), 8, true, 1); // 碎片照全城範圍 8，捲人只到蓄滿的 RADIUS 上限 5
    expect(spark.mock.calls.map(call => call[2])).toEqual([16, 8]); // 房屋和塔各八顆，近處街景八顆
    const step = pixel.mock.calls[0]![4];
    step(new THREE.Vector3(), 0.25, 4);
    for (const p of [eye, npc, cop]) expect(Math.hypot(p.x - 1, p.z - 2)).toBeLessThan(4);
    expect(far).toEqual({ x: 30, z: 2 });
    expect(edge).toEqual({ x: 7, z: 2 }); // 6 遠：在建築範圍裡、超出捲人範圍（2026-12-18 使用者：只有神羅天征能全圖）
    const protectedPos = { ...eye };
    city.shielded = () => true;
    step(new THREE.Vector3(), 0.25, 3.75);
    expect(eye).toEqual(protectedPos);
  } finally { setCityTheme(prev); }
});
