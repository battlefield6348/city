// 城市行走的角色：Kenney Mini Characters（CC0，web/public/models/mini-characters/）。
// 名稱清單跟後端 api/internal/user 的 Avatars 同一批，改一邊要改另一邊

export const AVATARS = [
  'male-a', 'male-b', 'male-c', 'male-d', 'male-e', 'male-f',
  'female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'female-f'
] as const;
export type Avatar = (typeof AVATARS)[number];

const isAvatar = (name: string | null): name is Avatar => AVATARS.includes(name as Avatar);

// 調查兵團（S197，城市裡砍倒過巨人才能選，後端擋）：存成 avatar "scout"，模型用 SCOUT_BASE 再一直穿鉤索兵的衣服與披風
export const SCOUT = 'scout';
export const SCOUT_BASE: Avatar = 'female-e'; // 2026-11-26 使用者挑的（原本 male-a，使用者說不要用那個角色搭披風）
export const isScout = (user: { avatar: string | null } | null | undefined) => user?.avatar === SCOUT;

/** 這個人的角色（模型）：選過就用選的，沒選過依帳號 id 輪流（使用者決定：沒選的人彼此也不一樣）；調查兵團用 SCOUT_BASE。 */
export function avatarOf(user: { id: number; avatar: string | null }): Avatar {
  if (user.avatar === SCOUT) return SCOUT_BASE;
  return isAvatar(user.avatar) ? user.avatar : AVATARS[user.id % AVATARS.length]!;
}

const DIR = `${import.meta.env.BASE_URL}models/mini-characters/`;
export const avatarModelUrl = (a: Avatar) => `${DIR}character-${a}.glb`;
export const avatarPreviewUrl = (a: Avatar) => `${DIR}Previews/character-${a}.png`;
