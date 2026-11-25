import catalog from './content.json';
import details from './data/matchProfiles.json';
import dialogues from './data/matchDialogues.json';
import { canRelease } from './assets';

export type Choice = { text: string; next: string };
export type Node = { say: string; alternatives?: string[]; jump?: string; moment?: string; choices: Choice[] };
export type Profile = { id: string; name: string; handle: string; bio: string; interests: string[]; color: string; start: string; nodes: Partial<Record<string, Node>> };
export type Conversation = { node: string; variant?: number; visited?: string[]; log: { speaker: 'npc' | 'player' | 'story'; text: string }[] };
export const content = async (): Promise<{ profiles: Profile[] }> => {
  if (!canRelease(details) || !canRelease(dialogues)) return { profiles: catalog.profiles };
  const profiles = Object.entries(details.profiles).map(([id, extra]) => {
    const prior = catalog.profiles.find(p => p.id === id);
    const story = dialogues.profiles[id as keyof typeof dialogues.profiles];
    return { id, name: extra.name, handle: `@${id}`, bio: extra.intro, interests: extra.interests, color: '#304661',
      start: story.start, nodes: { ...prior?.nodes, ...story.nodes } };
  });
  return { profiles };
};
export function nextMatchVariant(account: number | null) {
  const key = `iini.peach.match.variant.${account ?? 'guest'}`;
  let count = 0;
  try { const value = Number(localStorage.getItem(key)); if (Number.isSafeInteger(value) && value >= 0) count = value; localStorage.setItem(key, String(count + 1)); } catch { /* Session stays playable. */ }
  return count;
}
function say(profile: Profile, id: string, variant = 0) {
  const node = profile.nodes[id]!;
  return node.alternatives?.length ? node.alternatives[(variant + id.length) % node.alternatives.length]! : node.say;
}
export function storyKey(account: number | null) { return `iini.peach.city.match.1.${account ?? 'guest'}`; }
export function readStories(account: number | null): Record<string, Conversation> {
  try { return JSON.parse(localStorage.getItem(storyKey(account)) ?? '{}') ?? {}; } catch { return {}; }
}
export function firstConversation(profile: Profile, variant = 0): Conversation {
  return { node: profile.start, variant, visited: [profile.start], log: [{ speaker: 'npc', text: say(profile, profile.start, variant) }] };
}
export function visitedNodes(profile: Profile, chat: Conversation) {
  const visited = new Set([...(chat.visited ?? []), profile.start, chat.node]);
  // Older saved chats have only the transcript. Recover their choices without deleting progress.
  for (const line of chat.log) {
    if (line.speaker !== 'player') continue;
    for (const node of Object.values(profile.nodes)) for (const choice of node?.choices ?? []) if (choice.text === line.text) visited.add(choice.next);
  }
  return visited;
}
export function availableChoices(profile: Profile, chat: Conversation): Choice[] {
  const visited = visitedNodes(profile, chat);
  return (profile.nodes[chat.node]?.choices ?? []).filter(c => !visited.has(c.next));
}
export function reply(profile: Profile, chat: Conversation, choice: Choice): Conversation {
  const node = profile.nodes[choice.next];
  if (!node || !availableChoices(profile, chat).some(x => x.next === choice.next && x.text === choice.text)) return chat;
  return { node: choice.next, variant: chat.variant, visited: [...visitedNodes(profile, chat), choice.next], log: [
    ...chat.log, { speaker: 'player', text: choice.text },
    ...(node.jump ? [{ speaker: 'story' as const, text: node.jump }] : []),
    { speaker: 'npc', text: say(profile, choice.next, chat.variant) }
  ] };
}

export function momentBoost(body: string, weather: 'rain' | 'snow' | 'clear', minute: number) {
  const hour = Math.floor(minute / 60);
  const weatherRelated = weather === 'rain' && /雨|傘/.test(body) || weather === 'snow' && /雪|手套/.test(body);
  const timeRelated = hour >= 6 && hour < 11 && /早安/.test(body) || hour >= 11 && hour < 14 && /午餐/.test(body);
  return (weatherRelated ? 2 : 0) + (timeRelated ? 1 : 0);
}
