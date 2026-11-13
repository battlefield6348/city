import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import type { IssueSummary } from '@/api/issues';
import { highwayFor } from '../highway';
import { layoutCity } from '../layout';
import { leisureFor } from '../leisure';
import { mountainPlantSpots, springBambooRing, springBambooWorld, springEntrance } from '../leisurePlants';
import { mountainGround } from '../mountain';
import { plantSpots, SITE_GROUND, suburbsFor } from '../suburbs';
import { OBLIQUE } from './grid';
import { markPixelTree, PLANT_ARGS, treeMeshes, treeRect, treeSpots, treeSize, TREE_SPRITES } from './treesPixel';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

describe('城外的像素樹（S125）', () => {
  const layout = layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));
  const s = suburbsFor(layout, highwayFor(layout));
  const l = leisureFor(s.bounds, s.plazas.find((p) => p.kind === 'shrine'), undefined, s);
  const all = treeSpots(s, l);

  it('森林、竹林種在 3D 同一份位置（同參數的 plantSpots），山寺的樹照坡面高度', () => {
    for (const z of s.plazas) {
      const g = SITE_GROUND[z.kind];
      if (g !== 'forest' && g !== 'bamboo') continue;
      const want = plantSpots(s, z, ...PLANT_ARGS[g]);
      const kind = g === 'forest' ? 'conifer' : 'slender';
      const got = all.filter((t) => t.kind === kind && want.some((p) => p.x === t.x && p.z === t.z));
      expect(got.length).toBe(want.length);
      if (z.kind === 'sansa' && s.hill) expect(got.some((t) => t.y > 1)).toBe(true);
    }
  });

  it('教堂行道樹、八卦山松樹與岩石、溫泉竹叢都在', () => {
    const church = s.plazas.find((z) => z.kind === 'church')!;
    expect(all.filter((t) => t.kind === 'round').length).toBe((church.decor.churchTrees as unknown[]).length);
    const { pines, rocks } = mountainPlantSpots(l);
    expect(pines.length).toBeGreaterThan(100);
    expect(all.filter((t) => t.kind === 'tall').length).toBe(pines.length);
    for (const r of rocks) expect(all.some((t) => t.kind === 'rock' && t.x === r.x && t.z === r.z)).toBe(true);
    const spring = l.sites.find((x) => x.kind === 'spring')!;
    expect(all.filter((t) => t.kind === 'slender' && Math.hypot(t.x - spring.center.x, t.z - spring.center.z) < 16).length).toBe(90);
  });

  it('八卦山松樹：同一份結果、在山坡上、彼此隔 2.6 以上', () => {
    const a = mountainPlantSpots(l);
    expect(mountainPlantSpots(l)).toEqual(a);
    for (const p of a.pines) expect(p.y).toBeCloseTo(mountainGround(l.hill, p) ?? 0, 6);
    a.pines.forEach((p, i) => a.pines.slice(i + 1).forEach((q) => expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(2.6)));
  });

  it('溫泉竹叢的世界座標跟 3D 群組（中心、rotY）換算一致', () => {
    const site = { ...l.sites.find((x) => x.kind === 'spring')!, rotY: 0.7 };
    const g = new THREE.Group();
    g.position.set(site.center.x, 0, site.center.z);
    g.rotation.y = site.rotY;
    g.updateMatrixWorld();
    const ring = springBambooRing(springEntrance(site));
    springBambooWorld(site).forEach((p, i) => {
      const w = g.localToWorld(new THREE.Vector3(ring[i]!.x, 0, ring[i]!.z));
      expect(p.x).toBeCloseTo(w.x, 6);
      expect(p.z).toBeCloseTo(w.z, 6);
    });
  });

  it('畫面上蓋住的範圍：樹腳往北 rows 格，高處照斜俯視往北挪', () => {
    expect(treeRect({ x: 3, z: 10, kind: 'tall' }, 0)).toEqual({ minX: 3 - treeSize({ kind: 'tall' }).w / 2, maxX: 3 + treeSize({ kind: 'tall' }).w / 2, minZ: 10 - treeSize({ kind: 'tall' }).h, maxZ: 10 });
    const r = treeRect({ x: 0, z: 0, kind: 'conifer' }, 5);
    expect(r.maxZ).toBeCloseTo(-OBLIQUE * 5);
  });

  it('標了的 3D 樹找得到（含群組裡的）', () => {
    const root = new THREE.Group();
    const a = markPixelTree(new THREE.Group());
    const b = new THREE.Mesh();
    const sub = new THREE.Group();
    sub.add(markPixelTree(b));
    root.add(a, sub, new THREE.Mesh());
    expect(treeMeshes(root)).toEqual([a, b]);
    expect(treeMeshes(null)).toEqual([]);
  });
});
