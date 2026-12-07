import { Color, Group, type BufferGeometry, type InstancedMesh, type Mesh, type MeshBasicMaterial, type MeshLambertMaterial } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { layoutCity } from './layout';
import { mountFutureStreet, streetPlan, STREET_COLORS, walkSignal } from './futureStreet';
import { signalColor } from './traffic';
import type { Region } from './futureLook';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: n % 3 ? 'done' : 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}
const sample = () => layoutCity(Array.from({ length: 120 }, (_, i) => issue(i + 1)));

describe('S228 代表性街區道路規劃', () => {
  const layout = sample();
  const civic = layout.districts.find((d) => d.civic)!;
  const region: Region = { minX: civic.x - 27, minZ: civic.z, maxX: civic.x + civic.width, maxZ: civic.z + 42 };
  const plan = streetPlan(layout, region);

  it('有路段、斑馬線、停止線與行人燈', () => {
    expect(plan.asphalt.length).toBeGreaterThan(0);
    expect(plan.crossings.length).toBeGreaterThan(0);
    expect(plan.stopLines.length).toBe(plan.crossings.length);
    expect(plan.pads.length).toBe(plan.crossings.length * 2);
  });

  it('市政旁的路口用黃黑斑馬線', () => {
    expect(plan.crossings.some((c) => c.style === 'hazard')).toBe(true);
  });

  it('柏油塊互不重疊（重疊會閃）', () => {
    const a = plan.asphalt;
    for (let i = 0; i < a.length; i++)
      for (let j = i + 1; j < a.length; j++) {
        const ov = Math.min(a[i]!.maxX, a[j]!.maxX) - Math.max(a[i]!.minX, a[j]!.minX) > 1e-6 && Math.min(a[i]!.maxZ, a[j]!.maxZ) - Math.max(a[i]!.minZ, a[j]!.minZ) > 1e-6;
        expect(ov, `${i} ${j}`).toBe(false);
      }
  });

  it('行人倒數跟車流號誌同步：車那個方向紅燈才可以走，秒數倒數到換燈', () => {
    for (let t = 0; t < 32; t += 0.5) {
      for (const axis of ['ew', 'ns'] as const) {
        const w = walkSignal(axis, t);
        expect(w.walk, `${axis} ${t}`).toBe(signalColor(axis, t) === 'red');
        expect(walkSignal(axis, t + w.left - 1.01).walk).toBe(w.walk); // 秒數無條件進位
        expect(walkSignal(axis, t + w.left + 0.01).walk).not.toBe(w.walk);
      }
    }
  });

  it('每個斑馬線兩端各一根倒數柱', () => {
    expect(plan.countdowns.length).toBe(plan.crossings.length * 2);
  });

  it('切換步行與俯瞰沿用同一組街道，重新掛載前清掉幾何與貼圖', () => {
    const draw = () => {};
    vi.stubGlobal('document', {
      createElement: () => ({ getContext: () => ({
        arc: draw, beginPath: draw, closePath: draw, fill: draw, fillRect: draw, fillText: draw,
        lineTo: draw, moveTo: draw, stroke: draw, strokeRect: draw
      }) })
    });
    const city = new Group();
    try {
      const street = mountFutureStreet(city, layout, region, null);
      const { root } = street;
      const asphalt = root.getObjectByName('asphalt') as Mesh<BufferGeometry, MeshLambertMaterial>;
      const counter = root.getObjectByName('countdown-ew') as Mesh<BufferGeometry, MeshBasicMaterial>;
      const post = root.getObjectByName('countdown-post') as Mesh<BufferGeometry, MeshLambertMaterial>;
      const pads = root.getObjectByName('walk-pads') as InstancedMesh;
      const asphaltReleased = vi.fn();
      const countdownReleased = vi.fn();
      const padsReleased = vi.fn();
      const postReleased = vi.fn();
      asphalt.material.map!.addEventListener('dispose', asphaltReleased);
      counter.material.map!.addEventListener('dispose', countdownReleased);
      pads.geometry.addEventListener('dispose', padsReleased);
      post.material.addEventListener('dispose', postReleased);
      const map = counter.material.map!;
      const color = new Color();
      const expectPhase = (t: number) => {
        expect(root.visible).toBe(true);
        plan.pads.forEach((pad, i) => {
          pads.getColorAt(i, color);
          const signal = signalColor(pad.carAxis, t);
          expect(color.getHex()).toBe(new Color(STREET_COLORS[signal === 'red' ? 'walk' : signal === 'yellow' ? 'yellow' : 'stop']).getHex());
        });
      };

      expect(root.visible).toBe(false);
      street.update(true, 0);
      expectPhase(0);
      const version = map.version;
      street.update(false, 19);
      expect(root.visible).toBe(false);
      expect(map.version).toBe(version);
      street.update(true, 19);
      expectPhase(19);
      expect(map.version).toBeGreaterThan(version);
      expect(city.children).toEqual([root]);

      street.dispose();
      expect(root.parent).toBeNull();
      expect(asphaltReleased).toHaveBeenCalledOnce();
      expect(countdownReleased).toHaveBeenCalledOnce();
      expect(padsReleased).toHaveBeenCalledOnce();
      expect(postReleased).toHaveBeenCalledOnce();
      const rebuilt = mountFutureStreet(city, layout, region, null);
      expect(city.children).toEqual([rebuilt.root]);
      expect(rebuilt.root).not.toBe(root);
      rebuilt.dispose();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
