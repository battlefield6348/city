import { describe, expect, it } from 'vitest';

import { approach, CHAT_MAX, motionOf, parseChat, parsePing, pingSlot, packNpcKaiju, parseNpcKaiju, parsePeer, predict, STILL, TELEPORT, type PeerState } from './peers';

describe('parsePeer', () => {
  it('走路、開車、俯瞰的狀態照收', () => {
    expect(parsePeer({ m: 'walk', x: 1.5, z: -2, h: 0.3, j: 0.2, p: 'sprint', a: 'female-b' }, 7)).toEqual({
      mode: 'walk', x: 1.5, z: -2, heading: 0.3, jump: 0.2, pose: 'sprint', variant: 0, avatar: 'female-b', hidden: false, speed: 0, gun: null, ride: null, seat: 0, level: null, lights: false, pitch: 0, roll: 0, rite: null, stars: 0, kaiju: 0, breath: null, claw: null, kaijuHp: 0, titan: false, npc: null, shove: null
    });
    // 開小飛機（S40-3）：仰角、傾斜夾住，只算飛機的
    expect(parsePeer({ m: 'plane', x: 0, z: 0, h: 0, j: 20, pi: 0.3, ro: -9 }, 7)).toMatchObject({ mode: 'plane', jump: 20, pitch: 0.3, roll: -1.2 });
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, pi: 0.3 }, 7)).toMatchObject({ pitch: 0 });
  });

  it('變身（S229 C）：dg 名字、di 變成的玩家連線編號；di 要配 dg、非負整數才收', () => {
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, dg: '小明', di: 3 }, 7)).toMatchObject({ disguise: '小明', disguiseOf: 3 });
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, dg: '', di: 3 }, 7)).toMatchObject({ disguise: '', disguiseOf: 3 });
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, di: 3 }, 7)?.disguiseOf).toBeUndefined();
    for (const di of [-1, 1.5, '3', null]) expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, dg: '小明', di }, 7)?.disguiseOf).toBeUndefined();
    // 鉤索噴瓦斯 og：只收走路時的 1、2
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, og: 2 }, 7)?.gas).toBe(2);
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, og: 5 }, 7)?.gas).toBeUndefined();
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, og: 1 }, 7)?.gas).toBeUndefined();
    // 鉤索釘點 oa：走路時三個有限數字才收
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, oa: [1, 2, 3] }, 7)?.hook).toEqual({ x: 1, y: 2, z: 3 });
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, oa: [1, 'a', 3] }, 7)?.hook).toBeUndefined();
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, lv: 1 }, 7)?.levi).toBe(true);
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, lv: 1 }, 7)?.levi).toBeUndefined();
    // 閃大燈只算開車的
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, lt: 1 }, 7)).toMatchObject({ lights: true });
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, lt: 1 }, 7)).toMatchObject({ lights: false });
    expect(parsePeer({ m: 'drive', x: 3, z: 4, h: -1, v: 6, a: 'male-a' }, 7)).toMatchObject({ mode: 'drive', variant: 6, speed: 0 });
    // 開車的車速（S33：別人用它判斷有沒有被撞死），壞掉或太誇張當 0
    expect(parsePeer({ m: 'drive', x: 3, z: 4, h: -1, s: 8.5 }, 7)).toMatchObject({ speed: 8.5 });
    expect(parsePeer({ m: 'drive', x: 3, z: 4, h: -1, s: 1e6 }, 7)).toMatchObject({ speed: 0 });
    // 開船（S139）：v 是船種（0 郵輪、1 快艇），超出船種當 0；船速照收；沒有座位、仰角
    expect(parsePeer({ m: 'boat', x: 3, z: 4, h: 1, v: 1, s: 7.5, ws: 2 }, 7)).toMatchObject({ mode: 'boat', variant: 1, speed: 7.5, stars: 2, ride: null, pitch: 0 });
    expect(parsePeer({ m: 'boat', x: 3, z: 4, h: 1, v: 1, s: -2 }, 7)).toMatchObject({ mode: 'boat', speed: -2 });
    expect(parsePeer({ m: 'boat', x: 3, z: 4, h: 1, v: 4 }, 7)).toMatchObject({ variant: 4 });
    expect(parsePeer({ m: 'boat', x: 3, z: 4, h: 1, v: 5 }, 7)).toMatchObject({ mode: 'boat', variant: 0 });
    expect(parsePeer({ m: 'boat', x: 3, z: 4, h: 1, v: -1 }, 7)).toMatchObject({ variant: 0 });
    expect(parsePeer({ m: 'boat', x: 'a', z: 4, h: 1 }, 7)).toBeNull();
    expect(parsePeer({ m: 'orbit', a: 'male-a' }, 7)).toMatchObject({ mode: 'orbit' });
    expect(parsePeer({ m: 'off' }, 7)).toMatchObject({ mode: 'off' });
    // 分頁在背景：照樣顯示，只是不當車流主機
    expect(parsePeer({ m: 'orbit', bg: 1 }, 7)).toMatchObject({ hidden: true });
    expect(parsePeer({ m: 'orbit' }, 7)).toMatchObject({ hidden: false });
    // 手上拿的槍（S35），不認得當沒拿
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, g: 'sniper' }, 7)).toMatchObject({ gun: 'sniper' });
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, g: 'bazooka' }, 7)).toMatchObject({ gun: null });
  });

  it('地圖底下的房間裡開車（S222 展廳）：路面高度照收，不夾到地面那層', () => {
    expect(parsePeer({ m: 'drive', x: 600, z: 0, h: 0, j: -399.4, v: 0 }, 30)?.jump).toBe(-399.4);
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, j: -50, v: 0 }, 30)?.jump).toBe(-2);
  });

  it('通緝星星：載具上照收，超出範圍、走路時當 0', () => {
    const car = { m: 'drive', x: 0, z: 0, h: 0 };
    expect(parsePeer({ ...car, ws: 2 }, 5)?.stars).toBe(2);
    expect(parsePeer({ ...car, ws: 9 }, 5)?.stars).toBe(0);
    expect(parsePeer({ ...car, ws: 1.5 }, 5)?.stars).toBe(0);
    expect(parsePeer({ m: 'carride', x: 0, z: 0, h: 0, r: 3, q: 1, ws: 3 }, 5)?.stars).toBe(3);
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, ws: 2 }, 5)?.stars).toBe(2);
  });

  it('別人送的是不可信資料：不認得的值退回預設、壞掉的位置整則不收', () => {
    // 角色、動作不認得就不用它的
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, p: 'dance', a: '<img onerror=x>' }, 7)).toMatchObject({ pose: 'idle', avatar: null, jump: 0 });
    // 車款超出範圍或不是整數
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, v: 7 }, 7)).toMatchObject({ variant: 0 });
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, v: 1.5 }, 7)).toMatchObject({ variant: 0 });
    // 跳太高夾住
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, j: 999 }, 7)).toMatchObject({ jump: 150 });
    // 走路也可以是負的（環狀線機場地下站的月台、車廂），一樣有下限
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, j: -1.35 }, 7)).toMatchObject({ jump: -1.35 });
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, j: -99 }, 7)).toMatchObject({ jump: -2 });
    expect(parsePeer({ m: 'ride', x: 0, z: 0, h: 0, j: -1, r: 3, q: 1 }, 7)).toMatchObject({ jump: 0 });
    for (const bad of [
      null, 5, 'walk', {}, { m: 'fly', x: 0, z: 0, h: 0 },
      { m: 'walk', x: '1', z: 0, h: 0 }, { m: 'walk', x: NaN, z: 0, h: 0 }, { m: 'walk', x: 0, z: 1e9, h: 0 },
      { m: 'drive', x: 0, z: 0 }
    ]) {
      expect(parsePeer(bad, 7)).toBeNull();
    }
  });
});

describe('approach', () => {
  it('每格往目標靠近一部分，不會超過', () => {
    const p = approach({ x: 0, z: 0, heading: 0 }, { x: 3, z: 0, heading: 0 }, 1 / 60);
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(3);
    expect(approach({ x: 0, z: 0, heading: 0 }, { x: 1, z: 0, heading: 0 }, 1).x).toBe(1);
  });

  it('朝向走短的那邊（3.1 到 −3.1 不繞一大圈）', () => {
    const h = approach({ x: 0, z: 0, heading: 3.1 }, { x: 0, z: 0, heading: -3.1 }, 1 / 60).heading;
    expect(Math.abs(h)).toBeGreaterThan(3.1);
  });

  it('離太遠（傳送、剛出現）直接跳過去', () => {
    expect(approach({ x: 0, z: 0, heading: 0 }, { x: TELEPORT + 1, z: 0, heading: 2 }, 1 / 60)).toEqual({ x: TELEPORT + 1, z: 0, heading: 2 });
  });
});

describe('parseChat', () => {
  it('只收文字，去頭尾空白、截長度，空的或不是聊天回 null', () => {
    expect(parseChat({ chat: '  嗨  ' })).toBe('嗨');
    expect(parseChat({ chat: 'a'.repeat(CHAT_MAX + 5) })).toHaveLength(CHAT_MAX);
    expect(parseChat({ chat: '   ' })).toBeNull();
    expect(parseChat({ chat: 1 })).toBeNull();
    expect(parseChat({ x: 1, z: 2 })).toBeNull();
    expect(parseChat(null)).toBeNull();
  });
});

describe('parsePeer 直升機乘客（S35）', () => {
  it('ride 要有駕駛與 1～3 號座位，不然整則不收', () => {
    expect(parsePeer({ m: 'ride', x: 1, z: 2, h: 0, j: 3, r: 5, q: 2 }, 7)).toMatchObject({ mode: 'ride', ride: 5, seat: 2, jump: 3 });
    expect(parsePeer({ m: 'ride', x: 1, z: 2, h: 0, r: 5, q: 4 }, 7)).toBeNull();
    expect(parsePeer({ m: 'ride', x: 1, z: 2, h: 0, q: 1 }, 7)).toBeNull();
    expect(parsePeer({ m: 'heli', x: 1, z: 2, h: 0, j: 8 }, 7)).toMatchObject({ mode: 'heli', ride: null });
    // 駕駛跳機後乘客還在機上：沒人在開是 −1
    expect(parsePeer({ m: 'ride', x: 1, z: 2, h: 0, r: -1, q: 3 }, 7)).toMatchObject({ mode: 'ride', ride: -1, seat: 3 });
    expect(parsePeer({ m: 'carride', x: 1, z: 2, h: 0, r: 9, q: 1 }, 7)).toMatchObject({ mode: 'carride', ride: 9, seat: 1 });
    expect(parsePeer({ m: 'carride', x: 1, z: 2, h: 0, r: -2, q: 1 }, 7)).toBeNull();
    // 搭飛機（S64）：座位 1～PLANE_SEATS（10），直升機、汽車還是只到 HELI_SEATS
    expect(parsePeer({ m: 'planeride', x: 1, z: 2, h: 0, r: 9, q: 10 }, 7)).toMatchObject({ mode: 'planeride', ride: 9, seat: 10 });
    expect(parsePeer({ m: 'planeride', x: 1, z: 2, h: 0, r: 9, q: 11 }, 7)).toBeNull();
    // 郵輪乘客（S221）：座位 1～10；開船的人帶 tt（撞冰山後幾秒），超出劇本範圍或不是開船不收
    expect(parsePeer({ m: 'boatride', x: 1, z: 2, h: 0, r: 9, q: 10 }, 7)).toMatchObject({ mode: 'boatride', ride: 9, seat: 10 });
    expect(parsePeer({ m: 'boatride', x: 1, z: 2, h: 0, r: 9, q: 11 }, 7)).toBeNull();
    expect(parsePeer({ m: 'boat', x: 1, z: 2, h: 0, v: 0, tt: 40 }, 7)?.titanic).toBe(40);
    expect(parsePeer({ m: 'boat', x: 1, z: 2, h: 0, v: 0, tt: 999 }, 7)?.titanic).toBeUndefined();
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, tt: 40 }, 7)?.titanic).toBeUndefined();
    expect(parsePeer({ m: 'carride', x: 1, z: 2, h: 0, r: 9, q: 10 }, 7)).toBeNull();
  });
});

describe('motionOf／predict：兩則之間照速度往前推', () => {
  const at = (x: number, mode: PeerState['mode'] = 'drive') => ({ ...parsePeer({ m: 'walk', x, z: 0, h: 0 }, 7)!, mode });

  it('量出每秒速度，網路抖動的間隔量成送出間隔的倍數', () => {
    expect(motionOf(at(0), at(1), 0.1).x).toBeCloseTo(10);
    expect(motionOf(at(0), at(1), 0.13).x).toBeCloseTo(10);
    expect(motionOf(at(0), at(2), 0.21).x).toBeCloseTo(10);
  });

  it('換模式、瞬移、隔太久當沒在動', () => {
    expect(motionOf(at(0, 'walk'), at(1), 0.1)).toEqual(STILL);
    expect(motionOf(at(0), at(TELEPORT + 1), 0.1)).toEqual(STILL);
    expect(motionOf(at(0), at(1), 1)).toEqual(STILL);
  });

  it('推的秒數有上限，超過就回到收到的位置；高度不推進地裡', () => {
    const v = { x: 10, z: 0, heading: 0, jump: -5 };
    expect(predict(at(0), v, 0.05).x).toBeCloseTo(0.5);
    expect(predict(at(0), v, 1).x).toBe(0);
    expect(predict({ ...at(0), jump: 0.1 }, v, 0.1).jump).toBe(0);
  });
});

describe('parsePing', () => {
  it('問號、前往這裡照收，其他不收', () => {
    expect(parsePing({ ping: { k: 'q', x: 1, y: 0.5, z: -2 } })).toEqual({ kind: 'q', x: 1, y: 0.5, z: -2 });
    expect(parsePing({ ping: { k: 'go', x: 0, y: 0, z: 0 } })).toMatchObject({ kind: 'go' });
    expect(parsePing({ ping: { k: 'danger', x: 0, y: 0, z: 0 } })).toBeNull();
    expect(parsePing({ ping: { k: 'q', x: NaN, y: 0, z: 0 } })).toBeNull();
    expect(parsePing({ ping: { k: 'q', x: 1e9, y: 0, z: 0 } })).toBeNull();
    expect(parsePing({ chat: 'hi' })).toBeNull();
    expect(parsePing(null)).toBeNull();
  });
});

describe('pingSlot', () => {
  it('左問號、右前往這裡，太近不選', () => {
    expect(pingSlot(-40, 5)).toBe('q');
    expect(pingSlot(40, -5)).toBe('go');
    expect(pingSlot(5, 5)).toBeNull();
  });
});

describe('電腦怪獸 nk（S129）', () => {
  it('打包拆開一樣；沒在噴沒有光束', () => {
    const k = { x: 1.5, z: -2, heading: 0.3, left: 120, hp: 3000, breath: { x: 4, y: 5, z: 6 } };
    expect(parseNpcKaiju(packNpcKaiju(k))).toEqual(k);
    expect(parseNpcKaiju(packNpcKaiju({ ...k, breath: null }))?.breath).toBeNull();
  });
  it('壞資料當沒有；不論召喚的人在做什麼都收', () => {
    expect(parseNpcKaiju([1, 2, 3])).toBeNull();
    expect(parseNpcKaiju([1, 2, 0, 0, 100])).toBeNull(); // 時間到
    expect(parseNpcKaiju([1, 'x', 0, 10, 100])).toBeNull();
    expect(parseNpcKaiju([1e9, 2, 0, 10, 100])).toBeNull();
    expect(parseNpcKaiju([1, 2, 0, 9000, 9000])).toMatchObject({ left: 300, hp: 4000 });
    expect(parsePeer({ m: 'orbit', nk: [1, 2, 0, 10, 100] }, 8)?.npc).toMatchObject({ x: 1, z: 2 });
    expect(parsePeer({ m: 'drive', x: 0, z: 0, h: 0, nk: [1, 2, 0, 10, 100] }, 8)?.npc).toMatchObject({ x: 1 });
  });
});

describe('/pig 變身同步 pg（S199）', () => {
  it('病毒豬感染的居民 ih：是豬才收、壞資料整個不收', () => {
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, pg: 4, ih: [3, 7] }, 8)?.horde).toEqual([3, 7]);
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, ih: [3] }, 8)?.horde).toBeUndefined();
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, pg: 4, ih: [3, -1] }, 8)?.horde).toBeUndefined();
    expect(parsePeer({ m: 'walk', x: 0, z: 0, h: 0, pg: 4, ih: Array(61).fill(1) }, 8)?.horde).toBeUndefined();
  });

  it('走路時 pg: 1~7 解析為 7 種大豬，且支援 pp 姿勢與 pa 技能同步', () => {
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 1 }, 8)?.pig).toBe('pink');
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 2 }, 8)?.pig).toBe('gold');
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 3 }, 8)?.pig).toBe('black');
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 4 }, 8)?.pig).toBe('green');
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 5, pa: [1, 3] }, 8)).toMatchObject({ pig: 'fire', pigAct: { kind: 'fire', seq: 3 } });
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 6, pp: 1, pa: [2, 5] }, 8)).toMatchObject({ pig: 'water', pigPose: 'puddle', pigAct: { kind: 'water', seq: 5 } });
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 7, pp: 2, pa: [3, 9] }, 8)).toMatchObject({ pig: 'wood', pigPose: 'woodsit', pigAct: { kind: 'leaf', seq: 9 } });
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 8 }, 8)?.pig).toBe('fighter');
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 9, pp: 4 }, 8)).toMatchObject({ pig: 'angel', pigPose: 'chant' });
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 10 }, 8)?.pig).toBe('fairy');
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 11, pp: 3 }, 8)).toMatchObject({ pig: 'lazy', pigPose: 'lazysleep' });
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 12 }, 8)?.pig).toBe('chubby');
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 13, pa: [4, 7] }, 8)).toMatchObject({ pig: 'ghost', pigAct: { kind: 'haunt', seq: 7 } });
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0 }, 8)?.pig).toBeUndefined();
    expect(parsePeer({ m: 'walk', x: 1, z: 2, h: 0, pg: 14 }, 8)?.pig).toBeUndefined();
    expect(parsePeer({ m: 'drive', x: 1, z: 2, h: 0, pg: 2 }, 8)?.pig).toBeUndefined();
  });
});

describe('合體報到 cb（S207）', () => {
  it('走路時收，壞資料當沒有', () => {
    const base = { m: 'walk', x: 1, z: 2, h: 0 };
    expect(parsePeer({ ...base, cb: [1, 1700000000000] }, 8)!.combiner).toEqual({ role: 'arms', go: 1700000000000 });
    expect(parsePeer({ ...base, cb: [9] }, 8)!.combiner).toBeUndefined();
    expect(parsePeer(base, 8)!.combiner).toBeUndefined();
  });
});

describe('UFO 駕駛同步 uf 與異世界蟲洞漂浮同步 vd', () => {
  it('正確解析 UFO 高度與白藍／紫光柱模式，以及異世界 3D 座標', () => {
    const base = { m: 'walk', x: 10, z: -5, h: 1.2 };
    expect(parsePeer({ ...base, uf: [14.5, 0] }, 8)?.ufo).toEqual({ y: 14.5, beam: 0 });
    expect(parsePeer({ ...base, uf: [18.2, 1] }, 8)?.ufo).toEqual({ y: 18.2, beam: 1 });
    expect(parsePeer({ ...base, uf: [22.0, 2] }, 8)?.ufo).toEqual({ y: 22.0, beam: 2 });
    expect(parsePeer({ ...base, uf: [10, 9] }, 8)?.ufo).toBeUndefined();
    expect(parsePeer({ ...base, vd: [1.5, -2.4, 8.8] }, 8)?.voidPos).toEqual({ x: 1.5, y: -2.4, z: 8.8 });
    expect(parsePeer({ ...base, vd: [NaN, 0, 0] }, 8)?.voidPos).toBeUndefined();
  });
});


describe('轟炸目標點 bt', () => {
  it('收好的、丟壞的', async () => {
    const { parseBarrage } = await import('./peers');
    expect(parseBarrage([3, 1, 0, 2, 4, 0.5, 5])).toEqual({ barrage: { n: 3, pts: [[1, 0, 2], [4, 0.5, 5]] } });
    expect(parseBarrage([3, 1, 0])).toEqual({});
    expect(parseBarrage([3, 1, 0, NaN])).toEqual({});
    expect(parseBarrage('x')).toEqual({});
  });
});

it('轟炸個人色限六位十六進位色碼，無效時保留原有撞點', () => {
  const state = { m: 'walk', x: 1, z: 2, h: 0, bt: [1, 0, 1, 2] };
  expect(parsePeer({ ...state, bc: '#00A1bb' }, 7)?.barrageColor).toBe('#00A1bb');
  expect(parsePeer({ ...state, bp: 0.5 }, 7)?.barragePower).toBe(0.5);
  expect(parsePeer({ ...state, bp: 1.1 }, 7)?.barragePower).toBeUndefined();
  const peer = parsePeer({ ...state, bc: 'bad' }, 7);
  expect(peer?.barrageColor).toBeUndefined();
  expect(peer?.barrage?.n).toBe(1);
});
