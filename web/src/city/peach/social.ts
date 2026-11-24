import catalog from './content.json';

export type Choice = { text: string; next: string };
export type Node = { say: string; jump?: string; moment?: string; choices: Choice[] };
export type Profile = { id: string; name: string; handle: string; bio: string; interests: string[]; color: string; start: string; nodes: Partial<Record<string, Node>> };
export type Conversation = { node: string; log: { speaker: 'npc' | 'player' | 'story'; text: string }[] };
export const content = async (): Promise<{ profiles: Profile[] }> => ({ profiles: catalog.profiles });
export function storyKey(account: number | null) { return `iini.peach.city.match.1.${account ?? 'guest'}`; }
export function readStories(account: number | null): Record<string, Conversation> {
  try { return JSON.parse(localStorage.getItem(storyKey(account)) ?? '{}') ?? {}; } catch { return {}; }
}
export function firstConversation(profile: Profile): Conversation {
  return { node: profile.start, log: [{ speaker: 'npc', text: profile.nodes[profile.start]!.say }] };
}
export function reply(profile: Profile, chat: Conversation, choice: Choice): Conversation {
  const node = profile.nodes[choice.next];
  if (!node || !profile.nodes[chat.node]?.choices.some(x => x.next === choice.next && x.text === choice.text)) return chat;
  return { node: choice.next, log: [
    ...chat.log, { speaker: 'player', text: choice.text },
    ...(node.jump ? [{ speaker: 'story' as const, text: node.jump }] : []),
    { speaker: 'npc', text: node.say }
  ] };
}

export function momentBoost(body: string, weather: 'rain' | 'snow' | 'clear', minute: number) {
  const hour = Math.floor(minute / 60);
  const weatherRelated = weather === 'rain' && /雨|傘/.test(body) || weather === 'snow' && /雪|手套/.test(body);
  const timeRelated = hour >= 6 && hour < 11 && /早安/.test(body) || hour >= 11 && hour < 14 && /午餐/.test(body);
  return (weatherRelated ? 2 : 0) + (timeRelated ? 1 : 0);
}
