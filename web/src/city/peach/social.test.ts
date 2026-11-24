import { describe, expect, it } from 'vitest';
import { firstConversation, momentBoost, reply, type Profile } from './social';

describe('PeachOS social', () => {
  it('changes recommended posts with the city weather and time', () => {
    expect(momentBoost('今天下雨', 'rain', 60)).toBe(2);
    expect(momentBoost('今天下雨', 'clear', 60)).toBe(0);
    expect(momentBoost('早安，下雪了', 'snow', 480)).toBe(3);
    expect(momentBoost('早安，下雪了', 'snow', 1300)).toBe(2);
  });

  it('only accepts an offered branch and records story time without changing world time', () => {
    const profile = {
      id: 'resident', name: '居民', handle: '@resident', bio: '', interests: [], color: '#333', start: 'a',
      nodes: {
        a: { say: '你好', choices: [{ text: '下次聊', next: 'b' }] },
        b: { say: '你來了', jump: '三天後', choices: [] }
      }
    } satisfies Profile;
    const chat = firstConversation(profile);
    expect(reply(profile, chat, { text: '跳過驗證', next: 'b' })).toBe(chat);
    const next = reply(profile, chat, profile.nodes.a.choices[0]!);
    expect(next.log.map(line => line.speaker)).toEqual(['npc', 'player', 'story', 'npc']);
    expect(next.node).toBe('b');
  });
});
