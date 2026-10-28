// 城市行走的角色：Kenney Mini Characters（CC0，web/public/models/mini-characters/）。
// 名稱清單跟後端 api/internal/user 的 Avatars 同一批，改一邊要改另一邊

export const AVATARS = [
  'male-a', 'male-b', 'male-c', 'male-d', 'male-e', 'male-f',
  'female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'female-f'
] as const;
export type Avatar = (typeof AVATARS)[number];

const isAvatar = (name: string | null): name is Avatar => AVATARS.includes(name as Avatar);

/** 這個人的角色：選過就用選的，沒選過依帳號 id 輪流（使用者決定：沒選的人彼此也不一樣）。 */
export function avatarOf(user: { id: number; avatar: string | null }): Avatar {
  return isAvatar(user.avatar) ? user.avatar : AVATARS[user.id % AVATARS.length]!;
}

const DIR = `${import.meta.env.BASE_URL}models/mini-characters/`;
export const avatarModelUrl = (a: Avatar) => `${DIR}character-${a}.glb`;
export const avatarPreviewUrl = (a: Avatar) => `${DIR}Previews/character-${a}.png`;
