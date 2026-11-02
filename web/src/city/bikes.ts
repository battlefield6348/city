// 摩托車停車點（S43，使用者決定只停在固定地點、不混進車流；純函式）：停在部分路燈旁的人行道上，車頭順著路。
import { lampPosts, type CityLayout } from './layout';
import type { Pose } from './drive';

const BUILDINGS_PER_BIKE = 12; // 每幾棟建築一個停車點
const MIN_BIKES = 3;
const MAX_BIKES = 10;
const FROM_POLE = 0.5; // 離路燈桿多遠（沿路的方向；摩托車半長 0.3，桿子不會插在車上）
export const BIKE_RESPAWN = 30; // 停車點空著幾秒後補一台（主機做）

/** 停車點：路燈依序平均挑，每盞旁邊沿路往前 FROM_POLE 停一台，跟路燈在同一條線上（人行道緣）。同佈局同結果，大家各自算。 */
export function bikeSpots(layout: CityLayout): Pose[] {
  const lamps = lampPosts(layout);
  const want = Math.round(layout.buildings.length / BUILDINGS_PER_BIKE);
  const n = Math.min(lamps.length, Math.max(MIN_BIKES, Math.min(MAX_BIKES, want)));
  const step = lamps.length / (n || 1);
  return Array.from({ length: n }, (_, i) => {
    const l = lamps[Math.floor(i * step)]!;
    // 橫桿 (dx, dz) 指向路中心，路的方向跟它垂直
    const along = { x: Math.abs(l.dz), z: Math.abs(l.dx) };
    return { x: l.x + along.x * FROM_POLE, z: l.z + along.z * FROM_POLE, heading: Math.atan2(along.x, along.z) };
  });
}
