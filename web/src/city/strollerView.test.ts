import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { bikewayOf, onBikeway } from './bikeway';
import { highwayFor } from './highway';
import { layoutCity } from './layout';
import { leisureFor } from './leisure';
import { seaLayout } from './seaLayout';
import { StrollerView } from './strollerView';
import { addBeach, suburbsFor } from './suburbs';

function issue(n: number): IssueSummary {
  return { key: `IINI-${n}`, type: 'story', status: 'todo', priority: 'medium', summary: '', parent_key: null, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 3, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}
function setup() {
  const city = layoutCity(Array.from({ length: 129 }, (_, i) => ({ ...issue(i + 1), parent_key: `E-${i % 12}` })));
  const hw = highwayFor(city);
  const s = suburbsFor(city, hw);
  const leisure = leisureFor(s.bounds, s.plazas.find((z) => z.kind === 'shrine'), hw?.airport?.side, s);
  addBeach(s, [leisure.mountain, ...leisure.sites.map((x) => x.box)]);
  const w = bikewayOf(seaLayout(s))!;
  const scene = new THREE.Object3D();
  const clip = (name: string) => new THREE.AnimationClip(name, 1, []);
  const view = new StrollerView(w, s.beach!, [{ scene, clips: [clip('walk'), clip('idle')], scale: 1 }]);
  return { view, w, b: s.beach! };
}
const run = (view: StrollerView, t0: number, secs: number) => {
  for (let t = 0; t < secs; t += 0.05) view.update(t0 + t, 0.05, () => 0, (_o, _a, d) => d);
};

describe('車道散步的人的反應（S159）', () => {
  it('連按鈴：附近的人讓出車道、轉身面向按鈴的人', () => {
    const { view, w, b } = setup();
    run(view, 100, 1);
    const p = view.positions()[0]!;
    const from = { x: p.x + w.lat.x * 3, z: p.z + w.lat.z * 3 };
    expect(view.startle(from)).toContain(0);
    run(view, 101, 1.5);
    const q = view.positions()[0]! as { x: number; z: number; heading: number };
    expect(onBikeway(w, b, q)).toBe(false);
    const want = Math.atan2(from.x - q.x, from.z - q.z);
    expect(Math.abs(Math.atan2(Math.sin(q.heading - want), Math.cos(q.heading - want)))).toBeLessThan(0.3);
  });
  it('按一下鈴：前方的人讓出車道；後方的不理', () => {
    const { view, w, b } = setup();
    run(view, 200, 1);
    const p = view.positions()[0]!;
    const from = { x: p.x - w.lat.x * 3, z: p.z - w.lat.z * 3, heading: Math.atan2(w.lat.x, w.lat.z) };
    view.dodge(from);
    run(view, 201, 1);
    expect(onBikeway(w, b, view.positions()[0]!)).toBe(false);
  });
  it('被撞開：推到那一點，過一陣子回到車道', () => {
    const { view, w, b } = setup();
    run(view, 300, 0.5);
    const p = view.positions()[0]!;
    const to = { x: p.x + w.out.x, z: p.z + w.out.z };
    view.bump(0, to);
    run(view, 300.5, 0.3);
    expect(Math.hypot(view.positions()[0]!.x - to.x, view.positions()[0]!.z - to.z)).toBeLessThan(0.2);
    run(view, 300.8, 4);
    expect(onBikeway(w, b, view.positions()[0]!)).toBe(true);
  });
  it('被撞倒：原地躺 STUN_SECONDS 再站起來走回排程', async () => {
    const { STUN_SECONDS } = await import('./strollers');
    const { view, w, b } = setup();
    run(view, 400, 0.5);
    const p = { ...view.positions()[0]! };
    view.knock(0);
    run(view, 400.5, STUN_SECONDS * 0.8);
    expect(Math.hypot(view.positions()[0]!.x - p.x, view.positions()[0]!.z - p.z)).toBeLessThan(0.05);
    run(view, 400.5 + STUN_SECONDS * 0.8, 4);
    expect(onBikeway(w, b, view.positions()[0]!)).toBe(true);
  });
});
