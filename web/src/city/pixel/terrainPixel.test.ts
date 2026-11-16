import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { layoutCity } from '../layout';
import { highwayFor } from '../highway';
import { HILL, hillY, suburbsFor } from '../suburbs';
import type { IssueSummary } from '@/api/issues';
import { HILL_MIN, hillBand, hillGround, hillLight, hillRect, paintHillTerrain, pixelGroundMeshes } from './terrainPixel';

it('像素海岸取代 3D 沙灘斜坡、海床與海面，保留岸上物件', () => {
  const root = new THREE.Group();
  const coast = ['sand', 'sea-near', 'sea'].map(kind => {
    const mesh = new THREE.Object3D();
    mesh.userData.beach = kind;
    root.add(mesh);
    return mesh;
  });
  root.add(new THREE.Object3D()); // 躺椅、碼頭等仍由各自的像素替代物處理
  expect(pixelGroundMeshes(root, false)).toEqual(coast);
});

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: `E-${n % 12}`, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null } as unknown as IssueSummary;
}

describe('2D 山寺那座山的像素地形（郊外地面第 2 輪）', () => {
  const layout = layoutCity(Array.from({ length: 300 }, (_, i) => issue(i + 1)));
  const s = suburbsFor(layout, highwayFor(layout));
  const h = s.hill!;

  it('分層：平地不畫、每 0.5 一層、山頂另成一層', () => {
    expect(hillBand(0, HILL)).toBe(-1);
    expect(hillBand(HILL_MIN - 0.01, HILL)).toBe(-1);
    expect(hillBand(0.2, HILL)).toBe(0);
    expect(hillBand(0.7, HILL)).toBe(1);
    expect(hillBand(HILL - 0.01, HILL)).toBe(5);
    expect(hillBand(HILL, HILL)).toBe(6);
  });

  it('明暗：朝光源（西北）的坡亮、背光的暗、平的照原色', () => {
    expect(hillLight(0, 0)).toBe(1);
    expect(hillLight(0, 0.2)).toBeGreaterThan(1); // 往南上坡＝坡面朝北
    expect(hillLight(0, -0.2)).toBeLessThan(1);
    expect(hillLight(-0.3, 0)).toBeLessThan(1); // 往西上坡＝坡面朝東
  });

  it('範圍包住整座山與緩坡，左上角對齊 4', () => {
    const r = hillRect(h);
    expect(Math.abs(r.minX % 4)).toBe(0);
    expect(Math.abs(r.minZ % 4)).toBe(0);
    for (const p of h.outline) {
      expect(p.x).toBeGreaterThan(r.minX);
      expect(p.x).toBeLessThan(r.maxX);
      expect(p.z).toBeGreaterThan(r.minZ);
      expect(p.z).toBeLessThan(r.maxZ);
    }
  });

  it('畫出來：平地透明、山上不透明、山頂與山腰顏色不同、沿坡看得到好幾層', () => {
    const r = hillRect(h);
    const px = 2; // 測試用低解析度
    const w = (r.maxX - r.minX) * px;
    const d = (r.maxZ - r.minZ) * px;
    const data = new Uint8ClampedArray(w * d * 4);
    paintHillTerrain(data, w, h, r, px);
    const at = (x: number, z: number) => {
      const k = (Math.floor((z - r.minZ) * px) * w + Math.floor((x - r.minX) * px)) * 4;
      return [data[k]!, data[k + 1]!, data[k + 2]!, data[k + 3]!];
    };
    let opaque = 0;
    let clear = 0;
    for (let j = 0; j < d; j += 3)
      for (let i = 0; i < w; i += 3) {
        const y = hillY(h, { x: r.minX + (i + 0.5) / px, z: r.minZ + (j + 0.5) / px });
        const a = data[(j * w + i) * 4 + 3]!;
        expect(a).toBe(y < HILL_MIN ? 0 : 255);
        if (a) opaque++;
        else clear++;
      }
    expect(opaque).toBeGreaterThan(0);
    expect(clear).toBeGreaterThan(0);
    const top = s.plazas.find((p) => p.kind === 'sansa')!.center;
    const mid = { x: h.origin.x + h.up.x * h.run * 0.5, z: h.origin.z + h.up.z * h.run * 0.5 };
    expect(at(top.x, top.z).slice(0, 3)).not.toEqual(at(mid.x, mid.z).slice(0, 3));
    const seen = new Set<string>();
    for (let t = 0; t < h.run; t += 0.25) seen.add(at(h.origin.x + h.up.x * t, h.origin.z + h.up.z * t).slice(0, 3).join(','));
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it('山上要畫的：山寺平台石板、停車場、上山的路', () => {
    const g = hillGround(s, hillRect(h));
    expect(g.fills.map((f) => f.art ?? 'asphalt')).toEqual(['pave-sansa', 'asphalt']);
    expect(g.strips.some((st) => st.pts.some((p) => hillY(h, p) > HILL - 0.1))).toBe(true);
    expect(g.strips.every((st) => st.kind === 'road')).toBe(true);
  });
});
