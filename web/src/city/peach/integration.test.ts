import { beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { avatarFor, canRelease, matchPhotos } from './assets';
import { contacts, messageStore, relationshipSource, messageLines, messageTime } from './messages';
import { content, firstConversation, nextMatchVariant, availableChoices, reply } from './social';
import { localMoment } from './localMoment';
import trends from './data/trends.json';
import avatars from './data/avatars.json';

beforeEach(() => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string,v: string) => values.set(k,v) });
});
describe('PeachOS canonical integration', () => {
  it('keeps unique canonical IDs and every referenced image exists', () => {
    expect(new Set(trends.posts.map(p => p.id)).size).toBe(40);
    expect(new Set(relationshipSource.entries.map(p => p.id)).size).toBe(32);
    expect(new Set(avatars.avatars.map(p => p.id)).size).toBe(60);
    const paths = [...trends.posts.map(p => `trends/${p.image}`), ...avatars.avatars.map(p => `base/messages/${p.file}`), ...Object.values(matchPhotos).flat().map(p => `base/match/photos/${p}.webp`)];
    paths.forEach(p => expect(existsSync(fileURLToPath(new URL(`../../../public/peach/assets/${p}`, import.meta.url)))).toBe(true));
    const manifest = JSON.parse(readFileSync(new URL('../../../../docs/peachos-assets/trends/manifest.json', import.meta.url), 'utf8'));
    expect(manifest.items.map((x: {id:string;image:string}) => [x.id,x.image])).toEqual(trends.posts.map(p => [p.id,p.image]));
  });
  it('wraps each source quote in its own finished fictional conversation without joining sources', () => {
    const store = messageStore(3, true); store.sync(1, 480);
    const snippets = contacts.flatMap(c => store.messages(c.id)).filter(m => m.entryId);
    for (const message of snippets) {
      const lines = messageLines(message);
      expect(lines.slice(0,3).map(l => l.speaker)).toEqual(['player','npc','player']);
      expect([3,4]).toContain(lines.length);
      expect(lines[1]?.text).toBe(relationshipSource.entries.find(e => e.id === message.entryId)?.game_text);
      expect(lines.every(l => l.text.trim())).toBe(true);
    }
  });
  it('renders epoch-based city days as relative chat dates and anchors trend history to the first game day', () => {
    const day = 1246934;
    expect(messageTime(day * 1440 + 1279, day)).toBe('今天 21:19');
    expect(messageTime((day-1) * 1440 + 480, day)).toBe('昨天 08:00');
    const post = localMoment(8,true).feed(0,false,day).find(p => p.sourceId === 'TREND-001')!;
    expect(post.gameStamp).toBe(day*1440);
    expect(messageTime(post.gameStamp!,day)).toBe('今天 00:00');
  });
  it('provides 12 distinct Match profiles with exclusive photo ownership and retains legacy chat nodes', async () => {
    const profiles = (await content()).profiles;
    expect(profiles).toHaveLength(12);
    expect(new Set(profiles.map(p => p.id)).size).toBe(12);
    const photos = Object.values(matchPhotos).flat();
    expect(photos).toHaveLength(12);
    expect(new Set(photos).size).toBe(12);
    const prior = profiles.find(p => p.id === 'shower')!;
    expect(prior.nodes.hello).toBeDefined();
    const a = firstConversation(prior, 0), b = firstConversation(prior, 1);
    expect(a.log[0]?.text).not.toBe(b.log[0]?.text);
    expect(a.node).toBe('match-hello');
    expect(nextMatchVariant(1)).toBe(0); expect(nextMatchVariant(1)).toBe(1);
    expect(nextMatchVariant(2)).toBe(0);
  });
  it('advances Match stories without returning to an already visited node, including older saves', async () => {
    for (const profile of (await content()).profiles) {
      let chat = firstConversation(profile);
      const visited = new Set([chat.node]);
      let choices = availableChoices(profile,chat);
      let steps = 0;
      while (choices.length) {
        const next = reply(profile,chat,choices[0]!);
        expect(next).not.toBe(chat);
        expect(visited.has(next.node)).toBe(false);
        visited.add(next.node); chat=next; steps++;
        expect(steps).toBeLessThan(20);
        choices=availableChoices(profile,chat);
      }
      expect(chat.node).toMatch(/^match-end-/);
      expect(chat.log.some(l => l.speaker==='story')).toBe(true);
      const { visited: _old, ...legacy } = chat;
      expect(availableChoices(profile,legacy)).toEqual([]);
    }
  });
  it('adds two warm histories for every partner without replacing current quotes and preserves playback progress', () => {
    const store=messageStore(2,true); store.sync(7,480);
    for (const contact of contacts.filter(c=>c.entries.length)) {
      const rows=store.messages(contact.id);
      expect(rows.filter(m=>m.historyId)).toHaveLength(2);
      expect(rows[0]?.historyId).toBeDefined();
      expect(rows.some(m=>m.entryId)).toBe(true);
    }
    expect(store.messages('family-2')[0]?.text).toContain('幹不揪');
    const id=store.messages('family-2')[0]!.id;
    expect(store.progress(id)).toBe(2); store.advance(id,3);
    expect(messageStore(2,true).progress(id)).toBe(3);
    store.advance(id,2); expect(store.progress(id)).toBe(3);
    expect(contacts.filter(c=>c.group).length).toBeGreaterThan(1);
    const group=store.messages('friends-dinner')[0]!;
    expect(messageLines(group).length).toBeGreaterThan(4);
  });
  it('keeps avatars fixed and releases only explicitly approved content', () => {
    expect(avatarFor('fixed-person')).toBe(avatarFor('fixed-person'));
    expect(canRelease({ release_enabled: false }, false)).toBe(false);
    expect(canRelease({ enabled_in_production: false }, true)).toBe(true);
    expect(canRelease({ release_enabled: true }, false)).toBe(true);
  });
  it('uses isolated Messages snippets, no excluded entries, game slots and idempotent imports', () => {
    const store = messageStore(1, true);
    store.sync(4, 480);
    const mom = store.messages('family-0');
    expect(mom.map(m => m.id)).toEqual(['greeting-4-morning']);
    store.sync(4, 480);
    expect(store.messages('family-0')).toHaveLength(1);
    store.sync(4, 720);
    expect(store.messages('family-0')).toHaveLength(2);
    store.sync(5, 10); // midnight never emits a morning greeting
    expect(store.messages('family-0')).toHaveLength(2);
    const snippets = contacts.flatMap(c => store.messages(c.id)).filter(m => m.entryId);
    for (const m of snippets) expect(m.text).toBe(relationshipSource.entries.find(e => e.id === m.entryId)?.game_text);
    const prod = messageStore(1, false); prod.sync(5, 480);
    expect(contacts.flatMap(c => prod.messages(c.id))).toEqual([]);
    expect(contacts.some(c => /主管|寶貝/.test(c.name))).toBe(false);
  });
  it('publishes by game time, deduplicates reopens and filters persisted preview in production', () => {
    const store = localMoment(1, true);
    expect(store.feed(0).filter(p => p.sourceId?.startsWith('TREND-')).map(p => p.sourceId)).toEqual(['TREND-001']);
    vi.spyOn(Date, 'now').mockReturnValue(9999999999999);
    expect(store.feed(0).filter(p => p.sourceId?.startsWith('TREND-'))).toHaveLength(1);
    const all = store.feed(1439);
    expect(all.filter(p => p.sourceId?.startsWith('TREND-'))).toHaveLength(39);
    expect(new Set(all.map(p => p.id)).size).toBe(all.length);
    expect(localMoment(1,true).feed(1439)).toHaveLength(all.length);
    expect(localMoment(1,false).feed(1439).some(p => p.sourceId?.startsWith('TREND-'))).toBe(false);
    vi.restoreAllMocks();
  });
  it('starts new trend interactions at zero and later adds simulated NPC comments without duplication', () => {
    const store = localMoment(1,true);
    const first = store.feed(930).find(p => p.sourceId === 'TREND-032')!;
    expect([first.likes,first.replies,first.vote]).toEqual([0,0,undefined]);
    store.feed(960);
    expect(store.comments(first.id)).toHaveLength(1);
    expect(store.comments(first.id)[0]?.simulated).toBe(true);
    store.feed(960);
    expect(store.comments(first.id)).toHaveLength(1);
    store.comment(first.id,'測試留言');
    const own = store.comments(first.id).find(c => c.userId === 1)!;
    store.removeComment(first.id,own.id);
    expect(store.comments(first.id)).toHaveLength(1);
  });
  it('preserves legacy bookmarks, hidden posts and user replies while adding media', () => {
    localStorage.setItem('iini.peach.city.moment.2.9', JSON.stringify({ posts:[{id:1,npcId:'shower',name:'',body:'舊內容',userId:null,createdAt:'old',likes:1,liked:true,bookmarked:true,replies:1}], replies:{1:[{id:123,userId:9,body:'保留留言'}]},hidden:[2] }));
    const store=localMoment(9,true);
    expect(store.feed(0,true)[0]).toMatchObject({id:1,body:'舊內容',liked:true,bookmarked:true});
    expect(store.comments(1)[0]?.body).toBe('保留留言');
    expect(store.feed(0).some(p => p.id===2)).toBe(false);
  });
  it('preserves follow choices by account and starts legacy NPC replies at zero', () => {
    const store = localMoment(1,true);
    expect(store.feed(0).find(p => p.id === 1)?.replies).toBe(0);
    store.follow('busy');
    expect(localMoment(1,true).following()).toEqual(['busy']);
    expect(localMoment(2,true).following()).toEqual([]);
    store.follow('busy');
    expect(store.following()).toEqual([]);
    expect(store.feed(30).find(p => p.id === 1)?.replies).toBe(1);
    expect(store.comments(1)[0]?.npcId).toBe('busy');
  });
  it('persists a single vote, rejects invalid options and isolates accounts', () => {
    const store=localMoment(1,true);
    const poll=store.feed(1439).find(p=>p.sourceId==='TREND-039')!;
    store.vote(poll.id,1); store.vote(poll.id,999);
    expect(localMoment(1,true).feed(1439).find(p=>p.id===poll.id)?.vote).toBe(1);
    expect(localMoment(2,true).feed(1439).find(p=>p.id===poll.id)?.vote).toBeUndefined();
  });
});
