import catalog from './content.json';

export { catalog };
export type Post = { id:number; userId:number|null; npcId:string; name:string; body:string; createdAt:string; likes:number; replies:number; liked:boolean; bookmarked:boolean };
type Saved = { posts: Post[]; replies: Record<number, Post[]>; hidden: number[] };
export function localMoment(account: number | null) {
  const key = `iini.peach.city.moment.2.${account}`;
  let saved: Saved = { posts: [], replies: {}, hidden: [] };
  try {
    const prior = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(prior?.posts) && Array.isArray(prior?.hidden) && prior?.replies) saved = prior;
  } catch { /* 使用空的本機動態 */ }
  function save() { try { localStorage.setItem(key, JSON.stringify(saved)); } catch { /* 保留當次操作 */ } }
  const row = (id: number, body: string, npcId = ''): Post => ({
    id, npcId, userId: npcId ? null : account, name: npcId ? '' : '你', body, createdAt: new Date().toISOString(),
    likes: 0, replies: 0, liked: false, bookmarked: false
  });
  function feed(minute: number, onlySaved = false) {
    const hour = Math.floor(minute / 60);
    let changed = false;
    catalog.posts.forEach((item, index) => {
      const id = index + 1;
      const eligible = item.window === 'any' || item.window === 'morning' && hour >= 6 && hour < 11 ||
        item.window === 'lunch' && hour >= 11 && hour < 14;
      if (!eligible || saved.posts.some(post => post.id === id)) return;
      const post = row(id, item.body, item.npc);
      if (item.reply) {
        saved.replies[id] = [row(-id, item.reply.body, item.reply.npc)];
        post.replies = 1;
      }
      saved.posts.push(post);
      changed = true;
    });
    if (changed) save();
    return saved.posts.filter(post => !saved.hidden.includes(post.id) && (!onlySaved || post.bookmarked)).map(post => ({ ...post }));
  }
  function marker(id: number, kind: 'like' | 'bookmark' | 'hide') {
    const post = saved.posts.find(post => post.id === id);
    if (!post) return;
    if (kind === 'like') { post.liked = !post.liked; post.likes = Number(post.liked); }
    if (kind === 'bookmark') post.bookmarked = !post.bookmarked;
    if (kind === 'hide') saved.hidden.push(id);
    save();
  }
  function comments(id: number) { return (saved.replies[id] ?? []).map(comment => ({ ...comment })); }
  function comment(id: number, text: string) {
    const post = saved.posts.find(post => post.id === id);
    if (!post) return;
    const list = saved.replies[id] ?? [];
    saved.replies[id] = [row(Math.max(Date.now(), (list[0]?.id ?? 0) + 1), text), ...list];
    post.replies = saved.replies[id]!.length;
    save();
  }
  function removeComment(postId: number, id: number) {
    const post = saved.posts.find(post => post.id === postId);
    if (!post) return;
    const list = saved.replies[postId] ?? [];
    saved.replies[postId] = list.filter(c => c.id !== id || c.npcId || c.userId !== account);
    post.replies = saved.replies[postId]!.length;
    save();
  }
  return { feed, marker, comments, comment, removeComment };
}
