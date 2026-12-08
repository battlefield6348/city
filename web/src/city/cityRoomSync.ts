import { leaveCity, onCity, sendCity, type CityEvent } from '@/realtime';
import { SEND_EVERY } from './peers';
import type { CityScene } from './CityScene';
import { parseCandles, type Candle } from './church';
import { parseLamps, type Lamp } from './mazu';
import { parseSnacks } from './snacks';

type RoomMessage = { from: number; user: number; data: unknown };

export function cityTrafficHost(peers: ReadonlyMap<number, { hidden: boolean }>, connection: number | null, away: boolean) {
  let host = connection !== null && !away ? connection : Infinity;
  for (const [id, peer] of peers) if (!peer.hidden && id < host) host = id;
  return { host, me: connection === null || host === connection };
}

type TrafficHost = ReturnType<typeof cityTrafficHost>;
type HopScene = Pick<CityScene, 'setTrafficHost' | 'receiveHopCommand' | 'applyHop' | 'receiveHopReply'>;

export function receiveCityHop(
  message: RoomMessage, scene: HopScene | null, hostFor: () => TrafficHost, connection: number | null, alone: boolean
): boolean {
  const data = message.data;
  if (!data || typeof data !== 'object' || !('hop' in data)) return false;
  const packet = data.hop;
  if (!scene || !packet || typeof packet !== 'object') return true;
  const p = packet as { command?: unknown; snapshot?: unknown; reply?: { user: number; nonce: unknown; error: unknown } };
  const { host, me } = hostFor();
  scene.setTrafficHost(me, alone, connection, host);
  if (me && p.command) scene.receiveHopCommand(p.command, message.user, message.from);
  if (!me && message.from === host) {
    if (p.snapshot) scene.applyHop(p.snapshot);
    if (p.reply) scene.receiveHopReply(p.reply.user, p.reply.nonce, p.reply.error);
  }
  return true;
}

type WorldScene = Pick<CityScene, 'applyTraffic' | 'applySnacks' | 'applyResidents' | 'applyWildlife' | 'applyHeli' | 'applyRaid'>;

/** 快照只由已選出的主機應用；其他玩家的輸入與事件由頁面另行處理。 */
export function applyHostWorld(
  scene: WorldScene | null, from: number, data: unknown, authority: TrafficHost,
  setLamps: (lamps: Lamp[]) => void, setCandles: (candles: Candle[]) => void
) {
  if (!scene || authority.me || from !== authority.host) return;
  const d = data as { t?: unknown; rs?: unknown; wl?: unknown; hl?: unknown; rd?: unknown };
  if (d.t) scene.applyTraffic(d.t);
  const snacks = parseSnacks(data);
  if (snacks) scene.applySnacks(snacks);
  if (d.rs !== undefined) scene.applyResidents(d.rs);
  if (d.wl !== undefined) scene.applyWildlife(d.wl);
  scene.applyRaid(d.rd); // 巨人攻城（S234），沒帶就不動
  const lamps = parseLamps(data);
  if (lamps) setLamps(lamps);
  const candles = parseCandles(data);
  if (candles) setCandles(candles);
  scene.applyHeli(d.hl);
}

/** 城市頁的訂閱與兩種送包頻率跟著頁面一起建立與清理。 */
export function startCityRoomSync(enabled: boolean, receive: (event: CityEvent) => void, presence: () => void, pilot: () => void) {
  if (!enabled) return () => {};
  const unsubscribe = onCity(receive);
  const presenceTimer = setInterval(presence, SEND_EVERY * 1000);
  // 合體駕駛的獨立快速通道每 33 ms 檢查一次。
  const pilotTimer = setInterval(pilot, 33);
  return () => {
    clearInterval(presenceTimer);
    clearInterval(pilotTimer);
    unsubscribe();
    sendCity({ m: 'off' });
    leaveCity();
  };
}
