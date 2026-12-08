import { describe, expect, it } from 'vitest';
import { titanWallFor } from './titanWall';
import { createRaid, stepRaid, hitRaidTitan, raidSpawns, packRaid, parseRaid, raidFromView, raidAttackHits, stompedBy, GATE_HP, GATE_REPAIR, MAX_RAID_TITANS, TITAN_LIFE, WAVE_MAX, WAVE_MIN, VENT_WINDUP, VENT_EVERY, STRIKE_WINDUP, type Raid, type RaidEvent, type RaidWorld } from './titanRaid';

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

describe('攻城巨人攻擊玩家（S233）', () => {
  // 一隻走在城外的巨人（其他波次推到很久以後）
  function lone(x = -50, z = 0): Raid {
    const r = createRaid(5, wall.gates.length);
    r.nextWave = 0;
    stepRaid(r, 0.01, world());
    r.titans = r.titans.slice(0, 1);
    Object.assign(r.titans[0]!, { x, z, phase: 'march' });
    r.nextWave = 1e9;
    return r;
  }
  const near = (players: RaidWorld['players']): RaidWorld => ({ ...world(), players });
  const attacks = (ev: RaidEvent[]) => ev.flatMap((e) => (e.kind === 'attack' ? [e.attack] : []));

  it('玩家在旁邊：先蓄力、蓄力中不走，蓄滿蒸氣爆發；冷卻內不再爆發', () => {
    const r = lone();
    const t = r.titans[0]!;
    const w = near([{ x: t.x + 3, z: t.z, y: 0 }]);
    expect(attacks(stepRaid(r, 0.1, w))).toEqual([]);
    expect(t.windup?.kind).toBe('vent');
    const at = { x: t.x, z: t.z };
    const ev: RaidEvent[] = [];
    for (let s = 0.1; s < VENT_WINDUP + 0.05; s += 0.1) ev.push(...stepRaid(r, 0.1, w));
    expect({ x: t.x, z: t.z }).toEqual(at);
    const vent = attacks(ev);
    expect(vent).toHaveLength(1);
    expect(vent[0]).toMatchObject({ kind: 'vent', id: t.id, x: at.x, z: at.z });
    expect(r.attacks.map((a) => a.seq)).toEqual([vent[0]!.seq]);
    const later: RaidEvent[] = [];
    for (let s = 0; s < VENT_EVERY - 1; s += 0.1) later.push(...stepRaid(r, 0.1, w));
    expect(attacks(later).filter((a) => a.kind === 'vent')).toEqual([]);
  });

  it('玩家稍遠：拍打蓄力開始時他站的位置，跑開就打不到', () => {
    const r = lone();
    const t = r.titans[0]!;
    const spot = { x: t.x + 9, z: t.z + 2, y: 0 };
    stepRaid(r, 0.1, near([spot]));
    expect(t.windup).toMatchObject({ kind: 'strike', x: spot.x, z: spot.z });
    const ev: RaidEvent[] = [];
    for (let s = 0.1; s < STRIKE_WINDUP + 0.05; s += 0.1) ev.push(...stepRaid(r, 0.1, near([{ ...spot, x: spot.x + 5 }])));
    const hit = attacks(ev);
    expect(hit).toHaveLength(1);
    expect(hit[0]).toMatchObject({ kind: 'strike', x: spot.x, z: spot.z });
    expect(raidAttackHits(hit[0]!, spot)).toBe(true);
    expect(raidAttackHits(hit[0]!, { ...spot, x: spot.x + 5 })).toBe(false);
  });

  it('沒有玩家就照舊走路，不出手', () => {
    const r = lone();
    const t = r.titans[0]!;
    const x0 = t.x;
    expect(attacks(run(r, 5, near([])))).toEqual([]);
    expect(t.windup).toBeNull();
    expect(t.x).not.toBe(x0);
  });

  it('蒸氣爆發打得到附近、鉤索盪到頸後的人，打不到遠處的', () => {
    const a = { kind: 'vent' as const, id: 1, seq: 1, x: 0, y: 0, z: 0 };
    expect(raidAttackHits(a, { x: 4, z: 0, y: 0 })).toBe(true);
    expect(raidAttackHits(a, { x: 2, z: 1, y: 11 })).toBe(true);
    expect(raidAttackHits(a, { x: 12, z: 0, y: 0 })).toBe(false);
  });

  it('拆樓算一次攻擊（在那棟冒蒸氣）', () => {
    const r = createRaid(3, wall.gates.length);
    r.nextWave = 0;
    r.gates.forEach((g) => (g.hp = 0.1));
    const ev = run(r, 200);
    const smash = ev.find((e) => e.kind === 'smash');
    expect(smash).toBeDefined();
    const b = targets.find((q) => q.key === (smash as { key: string }).key)!;
    expect(attacks(ev).some((a) => a.kind === 'smash' && a.x === b.x && a.z === b.z)).toBe(true);
  });

  it('線上格式帶蓄力（w）與剛出手（a），沒有這兩項的舊格式照收', () => {
    const r = lone();
    const t = r.titans[0]!;
    const w = near([{ x: t.x + 3, z: t.z, y: 0 }]);
    for (let s = 0; s < VENT_WINDUP + 0.3; s += 0.1) stepRaid(r, 0.1, near([{ x: t.x + 9, z: t.z, y: 0 }].concat(s < 0.05 ? w.players! : [])));
    const v = parseRaid(JSON.parse(JSON.stringify(packRaid(r))), 4)!;
    expect(v.attacks.map((a) => [a.seq, a.kind, a.id])).toEqual(r.attacks.map((a) => [a.seq, a.kind, a.id]));
    expect(v.windups.map((q) => [q.id, q.kind])).toEqual(r.titans.filter((q) => q.windup).map((q) => [q.id, q.windup!.kind]));
    const old = parseRaid({ g: [60, 60, 60, 60], s: [[1, 0, 0, 0, 0]] }, 4)!;
    expect(old.windups).toEqual([]);
    expect(old.attacks).toEqual([]);
    expect(parseRaid({ g: [60, 60, 60, 60], s: [], a: [[1, 1, 9, 0, 0, 0]] }, 4)).toBeNull(); // 攻擊種類不認得
  });

  it('換主機：攻擊流水號接在看過的後面', () => {
    const r = raidFromView({ gates: [60, 60, 60, 60], titans: [] }, 1, wall, 0, 41);
    expect(r.nextSeq).toBe(42);
  });

  it('踩踏只算正在走的巨人', () => {
    const me = { x: 1, z: 0 };
    expect(stompedBy([{ id: 1, x: 0, z: 0, phase: 'march' }], me)).toBe(1);
    expect(stompedBy([{ id: 1, x: 0, z: 0, phase: 'siege' }], me)).toBeNull();
    expect(stompedBy([{ id: 1, x: 0, z: 0, phase: 'down' }], me)).toBeNull();
    expect(stompedBy([{ id: 1, x: 6, z: 0, phase: 'leave' }], me)).toBeNull();
  });
});
