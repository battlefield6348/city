import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { layoutCity, type CityLayout } from './layout';
import { doorSide, DOOR_DIR } from './model';
import { atOfficeDoor, fromOffice, inOffice, nearOfficeSeat, OFFICE, OFFICE_FLOORS, officeDoorOutside, officeSite, officeWalk, toOffice } from './office';
import { helipadBuilding } from './parachute';
import { blockers, propBlockers, walkBounds, type Box } from './walk';

let n = 0;
function story(parent: string, floors: number): IssueSummary {
  n++;
  return { key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: `單 ${n}`, parent_key: parent, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 5, children_total: floors, children_done: floors, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

// 固定種子的亂數城市：樓層 0～16 都有（有 5～9 層的、也有只有更高的）
function cities(count: number): CityLayout[] {
  let seed = 11;
  const rand = (max: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % max);
  return Array.from({ length: count }, () => {
    n = 0;
    const list: IssueSummary[] = [];
    const epics = 2 + rand(8);
    for (let e = 0; e < epics; e++) list.push({ ...story('', 0), type: 'epic', status: 'in_progress', parent_key: null });
    for (let e = 0; e < epics; e++) for (let i = rand(20); i > 0; i--) list.push(story(`IINI-${e + 1}`, rand(17)));
    return layoutCity(list);
  });
}
const inBox = (p: { x: number; z: number }, b: Box) => p.x > b.minX && p.x < b.maxX && p.z > b.minZ && p.z < b.maxZ;

describe('OFFICE 側門（S162）', () => {
  const layouts = cities(30);
  it('挑 5～9 層的商業大樓、不是停機坪那棟；側門不是正門也不是正門對面', () => {
    let picked = 0;
    for (const layout of layouts) {
      const site = officeSite(layout);
      if (!site) continue;
      picked++;
      const b = layout.buildings.find((x) => x.key === site.key)!;
      expect(b.key).not.toBe(helipadBuilding(layout)?.key);
      const hasFit = layout.buildings.some((x) => x.builtFloors >= OFFICE_FLOORS[0] && x.builtFloors <= OFFICE_FLOORS[1] && x.key !== helipadBuilding(layout)?.key);
      if (hasFit) expect(b.builtFloors).toBeLessThanOrEqual(OFFICE_FLOORS[1]);
      const d = layout.districts.find((x) => x.key === b.districtKey)!;
      const front = DOOR_DIR[doorSide(b, d)];
      expect(Math.abs(site.out.x * front.x + site.out.z * front.z)).toBe(0); // 垂直：側面
    }
    expect(picked).toBeGreaterThan(20);
  });

  it('側門外站得了人（不在建築、路燈、樹、花台裡，在城市範圍內），門前按得到、正門前按不到', () => {
    for (const layout of layouts) {
      const site = officeSite(layout);
      if (!site) continue;
      const out = officeDoorOutside(site);
      for (const k of [...blockers(layout), ...propBlockers(layout)]) expect(inBox(out, k)).toBe(false);
      const wb = walkBounds(layout);
      expect(inBox(out, wb)).toBe(true);
      expect(atOfficeDoor(site, out)).toBe(true);
      const b = layout.buildings.find((x) => x.key === site.key)!;
      const d = layout.districts.find((x) => x.key === b.districtKey)!;
      const f = DOOR_DIR[doorSide(b, d)];
      expect(atOfficeDoor(site, { x: b.x + f.x * (b.size / 2 + 0.2), z: b.z + f.z * (b.size / 2 + 0.2) })).toBe(false);
    }
  });

  it('同一座城每次挑同一棟', () => {
    expect(officeSite(layouts[0]!)).toEqual(officeSite(layouts[0]!));
  });
});

describe('OFFICE 房間（S162）', () => {
  const { bounds, boxes } = officeWalk(0.1);
  const inRoom = (p: { x: number; z: number }) => Math.abs(p.x) < OFFICE.half.x && Math.abs(p.z) < OFFICE.half.z;
  it('出生點、出口、座位都在房間裡、不在擋路的東西裡', () => {
    for (const p of [OFFICE.spawn, OFFICE.door]) {
      expect(inRoom(p)).toBe(true);
      const w = fromOffice(p);
      expect(inBox(w, bounds) || p === OFFICE.door).toBe(true);
      for (const b of boxes) expect(inBox(w, b)).toBe(false);
    }
    for (const f of OFFICE.furniture) expect(inRoom(f.at)).toBe(true);
    for (const s of OFFICE.seats) expect(inRoom(s)).toBe(true);
  });
  it('辦公椅停放處（S163）在房間裡、不壓家具、彼此不疊', () => {
    const { boxes: hard } = officeWalk(0);
    for (const c of OFFICE.chairs) {
      expect(inRoom(c)).toBe(true);
      const w = fromOffice(c);
      for (const b of hard) expect(inBox(w, { minX: b.minX - 0.1, maxX: b.maxX + 0.1, minZ: b.minZ - 0.1, maxZ: b.maxZ + 0.1 })).toBe(false);
    }
    for (let i = 1; i < OFFICE.chairs.length; i++) expect(Math.hypot(OFFICE.chairs[i]!.x - OFFICE.chairs[i - 1]!.x, OFFICE.chairs[i]!.z - OFFICE.chairs[i - 1]!.z)).toBeGreaterThan(0.6);
  });
  it('座標換算來回一樣；房間範圍判斷；座位靠近才坐得下、有人的不行', () => {
    const p = { x: 3, z: -2 };
    expect(toOffice(fromOffice(p))).toEqual(p);
    expect(inOffice(fromOffice(p))).toBe(true);
    expect(inOffice({ x: 0, z: 0 })).toBe(false); // 軍艦砲塔室在原點
    const seat = fromOffice(OFFICE.seats[0]!);
    expect(nearOfficeSeat(seat)).not.toBeNull();
    expect(nearOfficeSeat(seat, [seat])?.x).not.toBe(seat.x);
    expect(nearOfficeSeat(fromOffice(OFFICE.spawn))).toBeNull();
  });
});
