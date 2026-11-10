import * as THREE from 'three';
import { describe, it, expect } from 'vitest';
import { gossipBoardSpot, GOSSIP_BOARD, gossipPopulation, canInteractLeisure, leisureFor, leisureHeight, mountainRoadDistance, inSpringWater, springBlocked, SPRING } from './leisure';
import { AE86_VARIANT, MOTO_VARIANT, NSR_VARIANT, CAR_MODELS, handlingOf, MOTO, CAR, isMotorcycle } from './drive';
import { mountainVehicle } from './mountainVehicles';
import { mountainGround, mountainMesh, ROAD_LIFT, SUMMIT_Y } from './mountain';
import { parsePeer } from './peers';

describe('郊區休閒與八卦山', () => {
  const base = { minX: -100, maxX: 100, minZ: -80, maxZ: 80 };
  const l = leisureFor(base);
  it('新景點避開既有郊區，山路留在擴充地圖範圍，入口在地面、山頂高於山腳', () => {
    for (const s of l.sites) expect(s.box.minX).toBeGreaterThan(base.maxX);
    for (const p of l.road) {
      expect(p.x).toBeLessThanOrEqual(l.bounds.maxX);
      expect(p.z).toBeGreaterThan(l.bounds.minZ);
      expect(p.z).toBeLessThan(l.bounds.maxZ);
      expect(mountainRoadDistance(l, p)).toBeLessThan(0.001);
    }
    const summit = l.sites.find(s => s.kind === 'gossip')!;
    expect(leisureHeight(l, summit.entry)).toBeLessThan(0.15);
    expect(leisureHeight(l, summit.center)).toBeCloseTo(SUMMIT_Y + ROAD_LIFT, 4);
    // 四個髮夾彎：前進方向反轉四次，不會只生成直上坡。
    let flips = 0, last = 0;
    for (let i = 1; i < l.road.length; i++) {
      const dz = l.road[i]!.z - l.road[i - 1]!.z;
      if (Math.abs(dz) < 0.001) continue;
      const sign = Math.sign(dz); if (last && sign !== last) flips++; last = sign;
    }
    expect(flips).toBeGreaterThanOrEqual(4);
  });
  it('八卦山：渲染網格與物理同一份高度，路面比地形高 ROAD_LIFT', () => {
    const { pos, index } = mountainMesh(l.hill);
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); mesh.updateMatrixWorld();
    const ray = new THREE.Raycaster();
    for (let i = 5; i < l.road.length; i += 23) {
      const q = l.road[i]!;
      const p = { x: q.x + 0.37, z: q.z - 0.21 };
      ray.set(new THREE.Vector3(p.x, 100, p.z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(mesh)[0];
      const g = mountainGround(l.hill, p)!;
      if (hit) expect(Math.abs(hit.point.y - g)).toBeLessThan(1e-3);
      expect(leisureHeight(l, q)! - mountainGround(l.hill, q)!).toBeCloseTo(ROAD_LIFT, 5);
      expect(Math.abs(mountainGround(l.hill, q)! - q.y)).toBeLessThan(0.01);
    }
    geo.dispose(); mesh.material.dispose();
  });
  it('八卦山：山路坡度上限、相鄰取樣連續、整座山在外框內且邊緣是 0、停車場平坦', () => {
    for (let i = 1; i < l.road.length; i++) {
      const a = l.road[i - 1]!, b = l.road[i]!;
      expect(Math.abs(b.y - a.y) / Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThanOrEqual(0.12);
      expect(Math.abs(leisureHeight(l, b)! - leisureHeight(l, a)!)).toBeLessThan(0.08);
    }
    const m = l.mountain;
    expect(m.minX).toBeGreaterThan(base.maxX);
    for (let t = 0; t <= 1; t += 0.01) for (const p of [{ x: m.minX + (m.maxX - m.minX) * t, z: m.minZ }, { x: m.minX + (m.maxX - m.minX) * t, z: m.maxZ }, { x: m.minX, z: m.minZ + (m.maxZ - m.minZ) * t }, { x: m.maxX, z: m.minZ + (m.maxZ - m.minZ) * t }]) {
      expect(mountainGround(l.hill, p)!).toBeLessThan(0.03);
    }
    const lot = l.hill.lot;
    for (let x = lot.minX + 0.2; x < lot.maxX; x += 0.5) for (let z = lot.minZ + 0.2; z < lot.maxZ; z += 0.5) expect(leisureHeight(l, { x, z })!).toBeCloseTo(ROAD_LIFT, 3);
    for (const s of l.hill.slots) expect(s.x > lot.minX && s.x < lot.maxX && s.z > lot.minZ && s.z < lot.maxZ).toBe(true);
    expect(leisureHeight(l, l.hill.gondolaBase)!).toBeLessThan(0.05);
    expect(leisureHeight(l, l.hill.branchStop)!).toBeLessThan(0.05);
  });
  it('山頂兩格備用車都在平坦平台內，車身四角和地面同高', () => {
    expect(l.hill.summitSlots).toHaveLength(2);
    for (const slot of l.hill.summitSlots) for (const x of [-1.1, 1.1]) for (const z of [-0.6, 0.6]) {
      const p = { x: slot.x + x, z: slot.z + z };
      expect(leisureHeight(l, p)).toBeCloseTo(SUMMIT_Y + ROAD_LIFT, 3);
    }
  });
  it('溫泉走得進去：入口通道緩坡上池緣再下到池底，其他方向池緣擋人，池裡只露頭肩', () => {
    const spring = l.sites.find(s => s.kind === 'spring')!;
    // 不再按 E 入池
    expect(canInteractLeisure(spring, { x: spring.center.x + 6.5, z: spring.center.z })).toBe(false);
    const dx = spring.entry.x - spring.center.x, dz = spring.entry.z - spring.center.z, len = Math.hypot(dx, dz);
    const at = (along: number, across = 0) => ({ x: spring.center.x + (dx * along - dz * across) / len, z: spring.center.z + (dz * along + dx * across) / len });
    // 沿入口通道從步道走到池心：每 0.1 的高低差都很小（緩坡，不是一階跳上去）
    let prev = leisureHeight(l, at(10.4))!;
    for (let a = 10.4; a >= 0; a -= 0.1) {
      const h = leisureHeight(l, at(a))!;
      expect(Math.abs(h - prev)).toBeLessThan(0.03);
      expect(springBlocked(l, at(a), 0.15)).toBe(false);
      prev = h;
    }
    expect(leisureHeight(l, spring.center)).toBe(SPRING.floor);
    // 角色高 0.47、頭佔一半：池底到水面要蓋過身體、露出頭
    expect(SPRING.water - SPRING.floor).toBeGreaterThan(0.12);
    expect(SPRING.water - SPRING.floor).toBeLessThan(0.22);
    expect(inSpringWater(l, spring.center)).toBe(true);
    expect(inSpringWater(l, at(6.5))).toBe(false); // 池緣上
    expect(inSpringWater(l, at(10))).toBe(false);
    // 側面、背面的池緣擋人，池裡與池外不擋
    expect(springBlocked(l, at(6.2, 2), 0.15)).toBe(true);
    expect(springBlocked(l, at(-6.2), 0.15)).toBe(true);
    expect(springBlocked(l, at(-3), 0.15)).toBe(false);
    expect(springBlocked(l, at(-9), 0.15)).toBe(false);
  });
  it('走近傳聞板才可互動，平台中央、車旁與山下不能開板', () => {
    const hill = l.sites.find(s => s.kind === 'gossip')!;
    const board = gossipBoardSpot(hill);
    expect(canInteractLeisure(hill, board, SUMMIT_Y + ROAD_LIFT)).toBe(true);
    expect(canInteractLeisure(hill, hill.center, SUMMIT_Y + ROAD_LIFT)).toBe(false);
    expect(canInteractLeisure(hill, { x: board.x, z: board.z - GOSSIP_BOARD.reach - 0.1 })).toBe(false);
    expect(canInteractLeisure(hill, board, 0)).toBe(false);
    const turned = { ...hill, rotY: Math.PI / 2 };
    expect(canInteractLeisure(turned, gossipBoardSpot(turned))).toBe(true);
  });
  it('吃瓜與鬼魂隨留言增長但有上限，空山沒有群眾', () => {
    expect(gossipPopulation(0)).toEqual({ crowd: 0, ghosts: 0 });
    expect(gossipPopulation(1)).toEqual({ crowd: 1, ghosts: 0 });
    expect(gossipPopulation(3)).toEqual({ crowd: 3, ghosts: 1 });
    expect(gossipPopulation(5)).toEqual({ crowd: 5, ghosts: 1 });
    expect(gossipPopulation(10000)).toEqual({ crowd: 10, ghosts: 10 });
    expect(gossipPopulation(NaN)).toEqual({ crowd: 0, ghosts: 0 });
  });
  it('新車不改既有機車編號，NSR 使用機車碰撞與操控', () => {
    expect(MOTO_VARIANT).toBe(CAR_MODELS.length);
    expect(AE86_VARIANT).toBe(MOTO_VARIANT + 1);
    expect(NSR_VARIANT).toBe(MOTO_VARIANT + 2);
    expect(handlingOf(NSR_VARIANT)).toBe(MOTO);
    expect(handlingOf(AE86_VARIANT)).toBe(CAR);
    expect(isMotorcycle(NSR_VARIANT)).toBe(true);
    const source = [{ geo: new THREE.BoxGeometry(1, 1, 2).translate(0, 0.5, 0), map: null, color: new THREE.Color(0.64, 0.26, 0.08), opacity: 1 }];
    const original = source[0]!.geo.getAttribute('position').array.slice();
    for (const kind of ['ae86', 'nsr250r'] as const) {
      const parts = mountainVehicle(source, kind);
      expect(parts.length).toBeGreaterThan(0);
      for (const part of parts) { expect(part.geo).not.toBe(source[0]!.geo); part.geo.dispose(); }
    }
    expect(source[0]!.geo.getAttribute('position').array).toEqual(original);
    source[0]!.geo.dispose();
  });
  it('多人同步只接受泡湯，載具不接受', () => {
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, rest: 'soak' }, 11)?.rest).toBe('soak');
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, rest: 'sunbathe' }, 11)?.rest).toBeUndefined();
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, rest: '<script>' }, 11)?.rest).toBeUndefined();
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, rest: 'soak' }, 11)?.rest).toBeUndefined();
  });
});


describe('八卦山分區落點', () => {
  it('點山頂、山腳、兩座纜車站各有自己的安全落點', async () => {
    const { mountainLanding } = await import('./leisure');
    const { gondolaFor, fenceAt } = await import('./gondola');
    const l = leisureFor({ minX: -100, maxX: 100, minZ: -80, maxZ: 80 });
    const g = gondolaFor(l);
    const summit = mountainLanding(l, l.hill.summit, g.stops);
    expect(summit).toEqual({ x: l.hill.summit.x - 2, z: l.hill.summit.z });
    expect(mountainLanding(l, l.parking, g.stops)).toEqual(l.parking);
    for (const st of g.stops) {
      expect(mountainLanding(l, st, g.stops)).toEqual(st.exit);
      expect(fenceAt(g, st.exit)).toBeNull();
    }
    expect(mountainLanding(l, { x: 0, z: 0 }, g.stops)).toEqual({ x: 0, z: 0 });
    const road = l.hill.road.pts.find(p => p.y > 3 && p.y < 6)!;
    expect(mountainLanding(l, road, g.stops)).toEqual(road);
    for (const p of l.hill.road.pts.filter(p => p.y >= SUMMIT_Y / 2 && g.stops.every(st => Math.hypot(st.x - p.x, st.z - p.z) > 4.5))) {
      expect(mountainLanding(l, p, g.stops)).toEqual(summit);
    }
    const slope = { x: road.x + 4, z: road.z + 3 };
    const landed = mountainLanding(l, slope, g.stops);
    expect(Math.hypot(landed.x - slope.x, landed.z - slope.z)).toBeLessThan(8);

  });
});
