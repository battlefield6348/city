import { describe, expect, it } from 'vitest';
import { titanWallFor } from './titanWall';
import { createRaid, stepRaid, hitRaidTitan, raidSpawns, packRaid, parseRaid, raidFromView, GATE_HP, GATE_REPAIR, MAX_RAID_TITANS, TITAN_LIFE, WAVE_MAX, WAVE_MIN, type Raid, type RaidEvent, type RaidWorld } from './titanRaid';

const wall = titanWallFor({ minX: -30, maxX: 30, minZ: -20, maxZ: 20 });
const targets = [
  { key: 'A', x: 5, z: 5 },
  { key: 'B', x: -10, z: -8 },
  { key: 'C', x: 20, z: 10 }
];
const world = (smashed = new Set<string>()): RaidWorld => ({ wall, spawns: raidSpawns(wall, 20), targets: targets.filter((t) => !smashed.has(t.key)) });

/** 跑 seconds 秒（每步 0.5），回傳全部事件 */
function run(r: Raid, seconds: number, w: RaidWorld = world()): RaidEvent[] {
  const out: RaidEvent[] = [];
  for (let t = 0; t < seconds; t += 0.5) out.push(...stepRaid(r, 0.5, w));
  return out;
}

describe('巨人攻城（S232）', () => {
  it('每 3～6 分鐘一波、每波 1～3 隻', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = createRaid(seed);
      expect(r.nextWave).toBeGreaterThanOrEqual(WAVE_MIN);
      expect(r.nextWave).toBeLessThanOrEqual(WAVE_MAX);
      const before = r.nextWave;
      const ev = run(r, before + 0.5);
      const wave = ev.filter((e) => e.kind === 'spawn');
      expect(wave.length).toBeGreaterThanOrEqual(1);
      expect(wave.length).toBeLessThanOrEqual(3);
      expect(r.nextWave).toBeGreaterThanOrEqual(WAVE_MIN);
      expect(r.nextWave).toBeLessThanOrEqual(WAVE_MAX);
    }
  });

  it('同時最多 MAX_RAID_TITANS 隻', () => {
    const r = createRaid(7);
    for (let i = 0; i < 6; i++) {
      r.nextWave = 0;
      stepRaid(r, 0.01, world());
      expect(r.titans.filter((t) => t.phase !== 'down').length).toBeLessThanOrEqual(MAX_RAID_TITANS);
    }
  });

  it('出生在森林（牆外），往最近的城門走', () => {
    const r = createRaid(3);
    r.nextWave = 0;
    stepRaid(r, 0.01, world());
    for (const t of r.titans) {
      const l = wall.line;
      expect(t.x < l.minX || t.x > l.maxX || t.z < l.minZ || t.z > l.maxZ).toBe(true);
      const g = wall.gates[t.gate]!;
      const d = Math.hypot(t.x - g.at.x, t.z - g.at.z);
      for (const o of wall.gates) expect(d).toBeLessThanOrEqual(Math.hypot(t.x - o.at.x, t.z - o.at.z) + 1e-9);
      const before = d;
      stepRaid(r, 1, world());
      expect(Math.hypot(t.x - g.at.x, t.z - g.at.z)).toBeLessThan(before);
    }
  });

  it('到城門打城門扣耐久，歸零就破、巨人進城挑工單大樓拆', () => {
    const r = createRaid(5);
    r.nextWave = 0;
    stepRaid(r, 0.01, world());
    const t = r.titans[0]!;
    r.titans = [t];
    r.nextWave = 1e9;
    const gate = r.gates[t.gate]!;
    const ev = run(r, 200);
    expect(ev.some((e) => e.kind === 'gateHit')).toBe(true);
    const broke = ev.find((e) => e.kind === 'gateBroken');
    expect(broke).toBeTruthy();
    expect(gate.broken).not.toBeNull();
    const smash = ev.find((e) => e.kind === 'smash');
    expect(smash && 'key' in smash && targets.some((b) => b.key === smash.key)).toBe(true);
  });

  it('城門破了 GATE_REPAIR 秒後修好', () => {
    const r = createRaid(9);
    const g = r.gates[0]!;
    g.hp = 0;
    g.broken = r.t;
    r.nextWave = 1e9;
    const ev = run(r, GATE_REPAIR + 1);
    expect(ev.some((e) => e.kind === 'gateRepaired' && e.gate === 0)).toBe(true);
    expect(g.broken).toBeNull();
    expect(g.hp).toBe(GATE_HP);
  });

  it('超過 TITAN_LIFE 秒走回城門離場', () => {
    const r = createRaid(11);
    r.nextWave = 0;
    stepRaid(r, 0.01, world());
    r.nextWave = 1e9;
    const ids = r.titans.map((t) => t.id);
    const ev = run(r, TITAN_LIFE + 200);
    for (const id of ids) expect(ev.some((e) => e.kind === 'gone' && e.id === id)).toBe(true);
    expect(r.titans.length).toBe(0);
  });

  it('被砍倒（hitRaidTitan）變 down、之後收掉', () => {
    const r = createRaid(13);
    r.nextWave = 0;
    stepRaid(r, 0.01, world());
    r.nextWave = 1e9;
    const id = r.titans[0]!.id;
    expect(hitRaidTitan(r, id)).toBe(true);
    expect(hitRaidTitan(r, id)).toBe(false); // 倒了再砍不算
    expect(r.titans.find((t) => t.id === id)!.phase).toBe('down');
    run(r, 30);
    expect(r.titans.some((t) => t.id === id)).toBe(false);
  });

  it('同一個種子算出同一個結果', () => {
    const a = createRaid(42);
    const b = createRaid(42);
    const ea = run(a, 900);
    const eb = run(b, 900);
    expect(ea).toEqual(eb);
    expect(a).toEqual(b);
  });

  it('線上格式：打包拆開一樣，壞資料整包不收', () => {
    const r = createRaid(9);
    r.nextWave = 0;
    run(r, 30);
    expect(r.titans.length).toBeGreaterThan(0);
    const v = parseRaid(JSON.parse(JSON.stringify(packRaid(r))), 4)!;
    expect(v.titans.map((t) => [t.id, t.phase])).toEqual(r.titans.map((t) => [t.id, t.phase]));
    expect(v.titans[0]!.x).toBeCloseTo(r.titans[0]!.x, 1);
    expect(parseRaid({ g: [60, 60, 60], s: [] }, 4)).toBeNull(); // 城門數不對
    expect(parseRaid({ g: [60, 60, 60, 60], s: [[1, 0, 0, 0, 9]] }, 4)).toBeNull(); // 階段不認得
    expect(parseRaid({ g: [60, 60, 60, 60], s: [[1, 0, 0, 0, 0], [1, 2, 2, 0, 0]] }, 4)).toBeNull(); // 編號重複
    expect(parseRaid({ g: [60, 60, 60, 99], s: [] }, 4)).toBeNull(); // 耐久超出
  });

  it('換主機照收到的樣子接著算：破的城門照樣會修好、編號接著用', () => {
    const v = { gates: [0, 60, 30, 60], titans: [{ id: 5, x: 0, z: 0, heading: 0, phase: 'inside' as const }] };
    const r = raidFromView(v, 1, wall);
    expect(r.nextId).toBe(6);
    expect(run(r, GATE_REPAIR + 1).some((e) => e.kind === 'gateRepaired' && e.gate === 0)).toBe(true);
  });

  it('換主機：城外的巨人照最近的城門接著打、編號不比看過的小', () => {
    const r0 = createRaid(3, wall.gates.length);
    r0.nextWave = 0;
    run(r0, 60);
    const at = r0.titans.find((t) => t.phase === 'siege' || t.phase === 'march');
    expect(at).toBeDefined();
    const r = raidFromView(parseRaid(packRaid(r0), wall.gates.length)!, 1, wall);
    expect(r.titans.find((t) => t.id === at!.id)!.gate).toBe(at!.gate);
    expect(raidFromView({ gates: [60, 60, 60, 60], titans: [] }, 1, wall, 7).nextId).toBe(8);
  });
});
