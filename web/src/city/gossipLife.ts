import { DOWN_SECONDS, RESPAWN_SECONDS } from './residents';
export const GOSSIP_CROWD_MAX = 10;
const LIFE_MS = (DOWN_SECONDS + RESPAWN_SECONDS) * 1000;
/** 場景群眾的倒地／消失／重生時程；絕對時間同步不會被重複封包延長。 */
export class GossipLife {
  private until = new Map<number, number>();
  phase(id: number, now = Date.now()): 'alive' | 'down' | 'hidden' {
    const end = this.until.get(id);
    if (end === undefined || end <= now) { this.until.delete(id); return 'alive'; }
    return end - now > RESPAWN_SECONDS * 1000 ? 'down' : 'hidden';
  }
  hit(id: number, now = Date.now()): boolean {
    if (!Number.isInteger(id) || id >= 0 || id < -GOSSIP_CROWD_MAX || this.phase(id, now) !== 'alive') return false;
    this.until.set(id, now + LIFE_MS); return true;
  }
  snapshot(now = Date.now()): [number, number][] {
    return [...this.until].filter(([id]) => this.phase(id, now) !== 'alive');
  }
  apply(data: unknown, now = Date.now()) {
    if (!Array.isArray(data) || data.length > GOSSIP_CROWD_MAX) return;
    for (const value of data) {
      if (!Array.isArray(value) || value.length !== 2) continue;
      const [id, until] = value;
      if (!Number.isInteger(id) || id >= 0 || id < -GOSSIP_CROWD_MAX || !Number.isFinite(until) || until <= now || until > now + LIFE_MS + 1000) continue;
      if (until > (this.until.get(id) ?? 0)) this.until.set(id, until);
    }
  }
}
