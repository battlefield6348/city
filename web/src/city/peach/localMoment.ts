import catalog from './content.json';
import trends from './data/trends.json';
import { assetUrl, canRelease, developmentPreview } from './assets';

export { catalog };
export type Post = { id:number; userId:number|null; npcId:string; name:string; body:string; createdAt:string; likes:number; replies:number; liked:boolean; bookmarked:boolean;
  sourceId?:string; gameStamp?:number; images?:string[]; poll?:string[]; vote?:number; simulated?:boolean; previewOnly?:boolean; reviewNote?:string; trending?:boolean };
type Saved = { posts: Post[]; replies: Record<number, Post[]>; hidden: number[]; following?: string[]; originDay?: number };
const baseImages: Record<string, string[]> = {
  'first-shower': ['hot_spring'], 'first-busy': ['office_desk', 'home_office'],
  'rain-shower': ['rainy_window', 'city_bus']
};
export function localMoment(account: number | null, preview = developmentPreview) {
  // Keep the existing key and numerical legacy IDs, preserving likes/comments/bookmarks.
  const key = `iini.peach.city.moment.2.${account}`;
  let saved: Saved = { posts: [], replies: {}, hidden: [] };
  let currentStamp = 0;
  try {
    const prior = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(prior?.posts) && Array.isArray(prior?.hidden) && prior?.replies) saved = prior;
  } catch { /* 使用空的本機動態 */ }
  function save() { try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* 保留當次操作 */ } }
  const row = (id: number, body: string, npcId = ''): Post => ({
    id, npcId, userId: npcId ? null : account, name: npcId ? '' : '你', body, createdAt: '', gameStamp: currentStamp,
    likes: 0, replies: 0, liked: false, bookmarked: false, simulated: !!npcId
  });
  function allowed(p: Post) {
    if (p.sourceId?.startsWith('TREND-')) {
      const item = trends.posts.find(t => t.id === p.sourceId);
      return !!item && item.id !== 'TREND-031' && canRelease(item, preview) && (!preview || item.enabled_in_preview);
    }
    return !p.previewOnly || preview;
  }
  function feed(minute: number, onlySaved = false, day = 0) {
    currentStamp = Math.floor(day * 1440 + minute);
    const hour = Math.floor(((minute % 1440) + 1440) % 1440 / 60);
    let changed = false;
    if (saved.originDay === undefined) { saved.originDay = Math.floor(currentStamp / 1440); changed = true; }
    catalog.posts.forEach((item, index) => {
      const id = index + 1;
      const eligible = item.window === 'any' || item.window === 'morning' && hour >= 6 && hour < 11 ||
        item.window === 'lunch' && hour >= 11 && hour < 14;
      let post = saved.posts.find(post => post.id === id);
      if (!post && eligible) {
        post = row(id, item.body, item.npc);
        saved.posts.push(post); changed = true;
      }
      if (post && !post.sourceId) { post.sourceId = item.id; changed = true; }
      if (post && item.reply && post.gameStamp !== undefined && currentStamp >= post.gameStamp + 30) {
        const list = saved.replies[id] ??= [];
        if (!list.some(c => c.id === -id)) {
          list.push({ ...row(-id, item.reply.body, item.reply.npc), gameStamp: post.gameStamp + 30 });
          post.replies = list.length; changed = true;
        }
      }
      // Assets without production approval decorate existing posts only in development.
      if (post) post.images = preview ? baseImages[item.id]?.map(n => assetUrl(`base/moment/photos/${n}.webp`)) : undefined;
    });
    trends.posts.forEach((item, index) => {
      // 031 conflicts with the no-real-place requirement. Retain the original, do not rewrite it.
      if (item.id === 'TREND-031' || !canRelease(item, preview) || preview && !item.enabled_in_preview) return;
      const id = 1000 + Number(item.id.slice(-3));
      let post = saved.posts.find(p => p.sourceId === item.id || p.id === id);
      // Deterministic game-clock slots. No calendar, host clock or random timers.
      const at = saved.originDay! * 1440 + index * 30;
      // Earlier previews used epoch day zero. Migrate only their generated timestamps.
      if (post?.gameStamp !== undefined && post.gameStamp < 1440 && saved.originDay! > 0) {
        post.gameStamp = at;
        for (const [i, comment] of (saved.replies[id] ?? []).filter(c => c.npcId).entries()) comment.gameStamp = at + (i + 1) * 30;
        changed = true;
      }
      if (!post && currentStamp >= at) {
        post = { ...row(id, item.game_text, `trend-citizen-${index % 8}`), name: `市民 ${String(index % 8 + 1).padStart(2, '0')}`,
          sourceId: item.id, gameStamp: at, images: [assetUrl(`trends/${item.image}`)], poll: item.poll_options ?? undefined,
          previewOnly: !item.enabled_in_production, trending: item.is_trending, reviewNote: 'image_review_note' in item ? item.image_review_note : undefined };
        saved.posts.push(post); changed = true;
      }
      if (!post) return;
      // Seed replies are simulated NPC actions; start at zero and arrive after publication.
      const seeds = 'seed_comments' in item ? item.seed_comments : undefined;
      seeds?.forEach((seed, i) => {
        if (currentStamp < at + (i + 1) * 30) return;
        const commentId = -(id * 10 + i + 1);
        const list = saved.replies[id] ??= [];
        if (list.some(c => c.id === commentId)) return;
        list.push({ ...row(commentId, seed.text, `trend-citizen-${(index + i + 1) % 8}`), name: `市民 ${String((index + i + 1) % 8 + 1).padStart(2, '0')}`, gameStamp: at + (i + 1) * 30 });
        post!.replies = list.length; changed = true;
      });
    });
    if (changed) save();
    return saved.posts.filter(post => allowed(post) && !saved.hidden.includes(post.id) && (!onlySaved || post.bookmarked)).map(post => ({ ...post }));
  }
  function marker(id: number, kind: 'like' | 'bookmark' | 'hide') {
    const post = saved.posts.find(post => post.id === id && allowed(post));
    if (!post) return;
    if (kind === 'like') { post.liked = !post.liked; post.likes = Number(post.liked); }
    if (kind === 'bookmark') post.bookmarked = !post.bookmarked;
    if (kind === 'hide') saved.hidden = [...new Set([...saved.hidden, id])];
    save();
  }
  function vote(id: number, option: number) {
    const post = saved.posts.find(p => p.id === id && allowed(p));
    if (!post?.poll || !Number.isInteger(option) || option < 0 || option >= post.poll.length) return;
    post.vote = option; save();
  }
  function comments(id: number) {
    if (!saved.posts.some(p => p.id === id && allowed(p))) return [];
    return (saved.replies[id] ?? []).map(comment => ({ ...comment }));
  }
  function comment(id: number, text: string) {
    const post = saved.posts.find(post => post.id === id && allowed(post));
    if (!post || !text.trim()) return;
    const list = saved.replies[id] ?? [];
    const commentId = Math.max(2000, ...Object.values(saved.replies).flat().map(c => c.id)) + 1;
    saved.replies[id] = [row(commentId, text.trim().slice(0, 600)), ...list];
    post.replies = saved.replies[id]!.length; save();
  }
  function removeComment(postId: number, id: number) {
    const post = saved.posts.find(post => post.id === postId && allowed(post));
    if (!post) return;
    const list = saved.replies[postId] ?? [];
    saved.replies[postId] = list.filter(c => c.id !== id || c.npcId || c.userId !== account);
    post.replies = saved.replies[postId]!.length; save();
  }
  function following() { return [...(saved.following ?? [])]; }
  function follow(npcId: string) {
    if (!npcId) return;
    const ids = following();
    saved.following = ids.includes(npcId) ? ids.filter(id => id !== npcId) : [...ids, npcId];
    save();
  }
  return { feed, marker, comments, comment, removeComment, vote, following, follow };
}
