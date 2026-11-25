import source from './data/relationships.json';
import episodes from './data/messageEpisodes.json';
import friends from './data/friendEpisodes.json';
import { avatarFor, canRelease, developmentPreview, assetUrl } from './assets';
import { peachTime } from './state';

export { source as relationshipSource };
export type Message = { id: string; text?: string; image?: string; stamp: number; entryId?: string; friendId?: string; historyId?: string };
export type Contact = { id: string; name: string; group: boolean; avatar: string; entries: typeof source.entries };
const regions = ['台北', '台中', '高雄', '東京', '台南'];
const accounts = [...new Set(source.entries.filter(e => e.game_text).map(e => e.source_account))];
export const contacts: Contact[] = [
  ...['媽', '爸', '損友', '家族群組'].map((name, i) => ({ id: `family-${i}`, name, group: i === 3, avatar: avatarFor(`family-${i}`), entries: [] })),
  ...friends.contacts.map(c => ({ ...c, group: true, avatar: avatarFor(c.id), entries: [] })),
  ...accounts.map((account, i) => ({ id: `relationship-${account}`, name: `${regions[i % regions.length]} P${Math.floor(i / regions.length) % 5}${i >= 5 ? `-${String(Math.floor(i / 5)).padStart(2, '0')}` : ''}`, group: false,
    avatar: avatarFor(account), entries: source.entries.filter(e => e.source_account === account && e.game_text) }))
];
type Saved = { origin: number; received: Record<string, Message[]>; read: string[]; playback?: Record<string, number> };
export function messageStore(account: number | null, preview = developmentPreview) {
  const key = `iini.peach.messages.1.${account ?? 'guest'}`;
  let saved: Saved | null = null;
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Number.isFinite(data?.origin) && data.received && Array.isArray(data.read)) saved = data;
  } catch { /* Start without changing other app data. */ }
  const persist = () => { try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* Session remains usable. */ } };
  function sync(day: number, minute: number) {
    const stamp = Math.floor(day * 1440 + minute);
    saved ??= { origin: stamp, received: {}, read: [] };
    let changed = false;
    for (const contact of contacts) {
      const list = saved.received[contact.id] ??= [];
      if (canRelease(episodes, preview)) {
        for (const history of episodes.history.filter(h => h.contact_id === contact.id)) {
          if (!list.some(m => m.id === history.id)) {
            list.push({ id: history.id, historyId: history.id, text: history.lines[history.lines.length - 1]!.text, stamp: saved.origin - history.days_before * 1440 }); changed = true;
          }
        }
      }
      contact.entries.forEach((entry, i) => {
        const at = saved!.origin + i * 90;
        if (!canRelease(entry, preview) || !canRelease(episodes, preview) || stamp < at || list.some(m => m.id === entry.id)) return;
        list.push({ id: entry.id, entryId: entry.id, text: entry.game_text!, stamp: at }); changed = true;
      });
      if (canRelease(friends, preview)) {
        for (const item of friends.episodes.filter(e => e.contact_id === contact.id)) {
          if (!list.some(m => m.id === item.id)) { list.push({ id: item.id, friendId: item.id, text: item.quote, stamp: saved.origin }); changed = true; }
        }
      }
      // Cards are unreviewed assets: development preview only. Early/late cards never cross windows.
      if (preview && contact.id === 'family-0') {
        const t = ((minute % 1440) + 1440) % 1440;
        const slot = t >= 360 && t < 660 ? ['morning', '01', 360] as const : t >= 660 && t < 1020 ? ['afternoon', '02', 660] as const : t >= 1200 && t < 1440 ? ['evening', '03', 1200] as const : null;
        if (slot) {
          const id = `greeting-${day}-${slot[0]}`;
          if (!list.some(m => m.id === id)) { list.push({ id, image: assetUrl(`base/messages/greeting-cards/${slot[1]}.webp`), stamp: day * 1440 + slot[2] }); changed = true; }
        }
      }
    }
    if (changed) persist();
  }
  function messages(id: string) {
    return (saved?.received[id] ?? []).filter(m => m.entryId ? canRelease(episodes, preview) && canRelease(source.entries.find(e => e.id === m.entryId) ?? {}, preview) : m.friendId ? canRelease(friends, preview) : m.historyId ? canRelease(episodes, preview) : preview).sort((a,b) => a.stamp - b.stamp);
  }
  function unread(id: string) { return messages(id).filter(m => !saved?.read.includes(m.id)).length; }
  function read(id: string) { if (!saved) return; saved.read = [...new Set([...saved.read, ...messages(id).map(m => m.id)])]; persist(); }
  function progress(id: string) { return saved?.playback?.[id] ?? 2; }
  function advance(id: string, count: number) {
    if (!saved) return;
    saved.playback ??= {};
    saved.playback[id] = Math.max(saved.playback[id] ?? 2, count);
    persist();
  }
  return { sync, messages, unread, read, progress, advance };
}
export function messageTime(stamp: number, currentDay?: number) {
  const days = currentDay === undefined ? 0 : Math.max(0, Math.floor(currentDay) - Math.floor(stamp / 1440));
  const label = days === 0 ? '今天' : days === 1 ? '昨天' : days === 2 ? '前天' : `${days} 天前`;
  return `${label} ${peachTime(stamp)}`;
}

export function messageLines(message: Message): { speaker: 'player' | 'npc'; text: string; name?: string }[] {
  if (message.historyId) return (episodes.history.find(h => h.id === message.historyId)?.lines ?? []).map(l => ({ speaker: l.speaker as 'npc' | 'player', text: l.text }));
  const episode = message.friendId ? friends.episodes.find(e => e.id === message.friendId) : message.entryId ? episodes.episodes[message.entryId as keyof typeof episodes.episodes] : undefined;
  if (episode && 'lines' in episode && Array.isArray(episode.lines)) return episode.lines.map((l: { speaker: string; text: string; name?: string }) => ({ ...l, speaker: l.speaker as 'npc' | 'player' }));
  if (!episode || !message.text) return message.text ? [{ speaker: 'npc', text: message.text }] : [];
  return [
    { speaker: 'player', text: episode.opening },
    { speaker: 'npc', text: message.text },
    { speaker: 'player', text: episode.player_closing },
    ...(episode.npc_closing ? [{ speaker: 'npc' as const, text: episode.npc_closing }] : [])
  ];
}
