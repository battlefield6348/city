import { describe, expect, it } from 'vitest';
import type { IssueSummary } from '@/api/issues';
import { layoutCity, type CityLayout } from './layout';
import { CLUB } from './cityHall';
import { atClubSwitch, atOfficeDoor, CLUB_SCREEN, CLUB_SWITCH, fromOffice, inOffice, nearOfficeSeat, OFFICE, OFFICE_H, officeDoorOutside, officeSite, officeWalk, toOffice } from './office';
import { blockers, propBlockers, type Box } from './walk';

let n = 0;
function story(parent: string, floors: number): IssueSummary {
  n++;
  return { key: `IINI-${n}`, type: 'story', status: 'done', priority: 'medium', summary: `單 ${n}`, parent_key: parent, assignee_id: null, reporter_id: null, labels: [], due_date: null, sprint_id: null, story_points: 5, children_total: floors, children_done: floors, created_at: '2026-10-01T00:00:00Z', updated_at: '2026-10-01T00:00:00Z', deleted_at: null };
}

// 固定種子的亂數城市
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

describe('夜店的門（S185：市政大樓後方獨立一棟）', () => {
  const layouts = cities(30);
  it('在市政廣場裡、大樓後方（北側），門外站得了人（不在建築、路燈、樹、花台裡），門前按得到', () => {
    for (const layout of layouts) {
      const site = officeSite(layout)!;
      const civic = layout.districts.find((d) => d.civic)!;
      expect(site.at.z).toBeLessThan(civic.z + civic.depth / 2); // 北半邊
      const out = officeDoorOutside(site);
      expect(inBox(out, { minX: civic.x, maxX: civic.x + civic.width, minZ: civic.z, maxZ: civic.z + civic.depth })).toBe(true);
      for (const k of [...blockers(layout), ...propBlockers(layout)]) expect(inBox(out, k)).toBe(false);
      expect(atOfficeDoor(site, out)).toBe(true);
      expect(atOfficeDoor(site, { x: site.at.x, z: site.at.z + 1 })).toBe(false); // 建築裡面（大樓那側）不算
    }
  });
  it('夜店擋人，跟市政大樓之間留得下一條路', () => {
    const layout = layouts[0]!;
    const site = officeSite(layout)!;
    const boxes = blockers(layout);
    expect(boxes.some((b) => inBox({ x: site.at.x, z: site.at.z + 0.5 }, b))).toBe(true);
    const civic = layout.districts.find((d) => d.civic)!;
    const gap = { x: civic.x + civic.width / 2, z: civic.z + civic.depth / 2 + CLUB.z + CLUB.d / 2 + 0.3 };
    expect(boxes.some((b) => inBox(gap, b))).toBe(false);
  });
});

describe('超大銀幕與開關（S185）', () => {
  it('銀幕貼著北牆、在房間裡、不碰天花板與地板；開關前按得到、出生點按不到', () => {
    expect(CLUB_SCREEN.z).toBeGreaterThan(-OFFICE.half.z);
    expect(CLUB_SCREEN.w / 2).toBeLessThan(OFFICE.half.x);
    expect(CLUB_SCREEN.y + CLUB_SCREEN.h / 2).toBeLessThan(OFFICE_H);
    expect(CLUB_SCREEN.y - CLUB_SCREEN.h / 2).toBeGreaterThan(0.3); // 舞台台面上方
    expect(atClubSwitch(fromOffice(CLUB_SWITCH))).toBe(true);
    expect(atClubSwitch(fromOffice(OFFICE.spawn))).toBe(false);
    const { boxes } = officeWalk(0.1);
    for (const b of boxes) expect(inBox(fromOffice(CLUB_SWITCH), b)).toBe(false);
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
