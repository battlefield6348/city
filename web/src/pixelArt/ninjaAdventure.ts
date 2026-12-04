// 公會與城市共用的 Ninja Adventure 素材入口（CC0，授權檔隨素材保存）。
import { avatarOf, type Avatar } from '@/city/avatars';

export const NINJA_TILE = 16;
export const NINJA_GRASS = '#adbc3a';
const ROOT = import.meta.env.BASE_URL + 'guild/assets';
export const NINJA_SHEETS = {
  floor: `${ROOT}/Backgrounds/Tilesets/TilesetFloor.png`,
  floorDetail: `${ROOT}/Backgrounds/Tilesets/TilesetFloorDetail.png`,
  nature: `${ROOT}/Backgrounds/Tilesets/TilesetNature.png`,
  house: `${ROOT}/Backgrounds/Tilesets/TilesetHouse.png`,
  element: `${ROOT}/Backgrounds/Tilesets/TilesetElement.png`,
  water: `${ROOT}/Backgrounds/Tilesets/TilesetWater.png`,
  ifloor: `${ROOT}/Backgrounds/Tilesets/Interior/TilesetInteriorFloor.png`,
  wall: `${ROOT}/Backgrounds/Tilesets/Interior/TilesetWallSimple.png`
} as const;
export const NINJA_AVATARS: Record<Avatar, string> = {
  'male-a': 'Boy', 'male-b': 'Hunter', 'male-c': 'Knight', 'male-d': 'Monk', 'male-e': 'Samurai', 'male-f': 'Villager',
  'female-a': 'Woman', 'female-b': 'Princess', 'female-c': 'Cavegirl', 'female-d': 'EggGirl', 'female-e': 'NinjaRed', 'female-f': 'Villager2'
};
export const ninjaSpriteOf = (user: Parameters<typeof avatarOf>[0]) => NINJA_AVATARS[avatarOf(user)];
export const ninjaCharacterURL = (name: string) => `${ROOT}/Actor/Characters/${name}/SpriteSheet.png`;
export const NINJA_DIRECTION = { down: 0, up: 1, left: 2, right: 3 } as const;
export const NINJA_NPCS = { mazu: 'OldMan', sansa: 'Monk', church: 'SorcererBlack', pyramid: 'Shaman', miko: 'Princess', police: 'Inspector' } as const;
export function ninjaCharacterFor(c: { avatar: Avatar | null; char?: number; miko?: boolean; npc?: string }) {
  if (c.miko) return NINJA_NPCS.miko;
  if (c.npc && c.npc in NINJA_NPCS) return NINJA_NPCS[c.npc as keyof typeof NINJA_NPCS];
  if (c.avatar === null && c.char === 2) return NINJA_NPCS.police;
  return NINJA_AVATARS[c.avatar ?? 'male-a'];
}

const images = new Map<string, { image: HTMLImageElement; ready: boolean; promise: Promise<HTMLImageElement | null> }>();
export function loadNinjaImage(url: string): Promise<HTMLImageElement | null> {
  const old = images.get(url);
  if (old) return old.promise;
  const image = new Image();
  let finish!: (image: HTMLImageElement | null) => void;
  const entry = { image, ready: false, promise: new Promise<HTMLImageElement | null>(resolve => { finish = resolve; }) };
  images.set(url, entry);
  image.onload = () => { entry.ready = true; finish(image); };
  image.onerror = () => { images.delete(url); finish(null); };
  image.src = url;
  return entry.promise;
}
export function ninjaImage(url: string) {
  const entry = images.get(url);
  if (!entry) { void loadNinjaImage(url); return null; }
  return entry.ready ? entry.image : null;
}

export interface NinjaRegion { x: number; y: number; w: number; h: number }
// 與 guild/world.ts 的種植素材一致；座標以 16px 格為單位。
export const NINJA_NATURE: Record<'conifer' | 'tall' | 'round' | 'rock', NinjaRegion> = {
  conifer: { x: 2, y: 0, w: 2, h: 2 },
  tall: { x: 3, y: 18, w: 3, h: 3 },
  round: { x: 6, y: 0, w: 2, h: 2 },
  rock: { x: 21, y: 14, w: 2, h: 3 }
};
export function ninjaRegionCanvas(image: HTMLImageElement, r: NinjaRegion) {
  const canvas = document.createElement('canvas'); canvas.width = r.w * NINJA_TILE; canvas.height = r.h * NINJA_TILE;
  const g = canvas.getContext('2d')!; g.imageSmoothingEnabled = false;
  g.drawImage(image, r.x * NINJA_TILE, r.y * NINJA_TILE, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}
