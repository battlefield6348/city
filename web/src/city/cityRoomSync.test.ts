import { describe, expect, it, vi } from 'vitest';
import { applyHostWorld, cityTrafficHost, receiveCityHop, startCityRoomSync } from './cityRoomSync';

const transport = vi.hoisted(() => ({ onCity: vi.fn(), sendCity: vi.fn(), leaveCity: vi.fn() }));
vi.mock('@/realtime', () => transport);

describe('城市房間同步', () => {
  it('遊玩模式才訂閱並啟動送包，離開時停止兩種計時器再退房', () => {
    vi.useFakeTimers();
    const order: string[] = [];
    transport.onCity.mockReturnValue(() => order.push('unsubscribe'));
    transport.sendCity.mockImplementation((packet) => order.push(packet.m));
    transport.leaveCity.mockImplementation(() => order.push('leave'));
    const callbacks = [vi.fn(), vi.fn(), vi.fn()] as const;
    try {
      startCityRoomSync(false, ...callbacks)();
      expect(transport.onCity).not.toHaveBeenCalled();
      const stop = startCityRoomSync(true, ...callbacks);
      expect(transport.onCity).toHaveBeenCalledExactlyOnceWith(callbacks[0]);
      vi.advanceTimersByTime(301);
      const ticks = callbacks.slice(1).map((fn) => fn.mock.calls.length);
      expect(ticks.every((count) => count > 0)).toBe(true);
      expect(ticks[1]).toBeGreaterThan(ticks[0]!);
      stop();
      expect(order).toEqual(['unsubscribe', 'off', 'leave']);
      vi.advanceTimersByTime(301);
      expect(callbacks.slice(1).map((fn) => fn.mock.calls.length)).toEqual(ticks);
    } finally {
      vi.useRealTimers();
    }
  });

  it('背景與搭機不競選主機，重連期間保留本機模擬', () => {
    const peers = new Map([[1, { hidden: true }], [4, { hidden: false }]]);
    expect(cityTrafficHost(peers, 2, false)).toEqual({ host: 2, me: true });
    expect(cityTrafficHost(peers, 2, true)).toEqual({ host: 4, me: false });
    expect(cityTrafficHost(peers, null, false)).toEqual({ host: 4, me: true });
    peers.delete(4);
    expect(cityTrafficHost(peers, 2, false)).toEqual({ host: 2, me: true });
  });

  it('Hop 指令走主機，快照與回覆只接受目前主機，獨立訊息不落入玩家狀態', () => {
    const s = { setTrafficHost: vi.fn(), receiveHopCommand: vi.fn(), applyHop: vi.fn(), receiveHopReply: vi.fn() };
    const reply = { user: 20, nonce: 15, error: null };
    const msg = { from: 4, user: 20, data: { hop: { command: 'command', snapshot: 'rides', reply } } };
    expect(receiveCityHop(msg, s, () => ({ host: 2, me: true }), 2, false)).toBe(true);
    expect(s.setTrafficHost).toHaveBeenCalledWith(true, false, 2, 2);
    expect(s.receiveHopCommand).toHaveBeenCalledOnce();
    expect(s.receiveHopCommand).toHaveBeenCalledWith('command', 20, 4);
    expect(s.applyHop).not.toHaveBeenCalled();
    expect(receiveCityHop(msg, s, () => ({ host: 1, me: false }), 2, false)).toBe(true);
    expect(s.receiveHopReply).not.toHaveBeenCalled();
    expect(receiveCityHop(msg, s, () => ({ host: 4, me: false }), 2, false)).toBe(true);
    expect(s.applyHop).toHaveBeenCalledExactlyOnceWith('rides');
    expect(s.receiveHopReply).toHaveBeenCalledExactlyOnceWith(20, 15, null);
    expect(receiveCityHop({ ...msg, data: { hop: null } }, s, vi.fn(), 2, false)).toBe(true);
    expect(receiveCityHop({ ...msg, data: { m: 'walk' } }, s, vi.fn(), 2, false)).toBe(false);
  });

  it('拒絕舊主機的世界快照，依現任主機同步交通、居民、鳥群和直升機', () => {
    const s = { applyTraffic: vi.fn(), applySnacks: vi.fn(), applyResidents: vi.fn(), applyWildlife: vi.fn(), applyHeli: vi.fn(), applyRaid: vi.fn() };
    const frame = { t: ['cars'], rs: ['residents'], wl: ['birds'], hl: ['heli'] };
    applyHostWorld(s, 5, frame, { host: 4, me: false }, vi.fn(), vi.fn());
    applyHostWorld(s, 4, frame, { host: 4, me: true }, vi.fn(), vi.fn());
    expect(s.applyTraffic).not.toHaveBeenCalled();
    applyHostWorld(s, 4, frame, { host: 4, me: false }, vi.fn(), vi.fn());
    expect(s.applyTraffic).toHaveBeenCalledExactlyOnceWith(['cars']);
    expect(s.applyResidents).toHaveBeenCalledExactlyOnceWith(['residents']);
    expect(s.applyWildlife).toHaveBeenCalledExactlyOnceWith(['birds']);
    expect(s.applyHeli).toHaveBeenCalledExactlyOnceWith(['heli']);
  });
});
