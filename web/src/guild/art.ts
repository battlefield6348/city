// @ts-nocheck — shortcut: 原型 forInterview/iini-pixel-office 的 art.js 照原樣搬進來（S130），還沒補型別；要大改這個檔時再補
// 素材載入與角色繪製（Ninja Adventure 素材包，CC0）

import { avatarOf } from '@/city/avatars';

export const T = 16;
const A = import.meta.env.BASE_URL + 'guild/assets'; // web/public/guild/assets（S130）

export const SHEETS = {
  floor: `${A}/Backgrounds/Tilesets/TilesetFloor.png`,
  floorDetail: `${A}/Backgrounds/Tilesets/TilesetFloorDetail.png`,
  nature: `${A}/Backgrounds/Tilesets/TilesetNature.png`,
  house: `${A}/Backgrounds/Tilesets/TilesetHouse.png`,
  element: `${A}/Backgrounds/Tilesets/TilesetElement.png`,
  ifloor: `${A}/Backgrounds/Tilesets/Interior/TilesetInteriorFloor.png`,
  wall: `${A}/Backgrounds/Tilesets/Interior/TilesetWallSimple.png`,
  cat: `${A}/Actor/Animals/Cat/SpriteSheet.png`,
  dog: `${A}/Actor/Animals/Dog/SpriteSheet.png`,
  smoke: `${A}/FX/Smoke/Smoke/SpriteSheet.png`,
  spark: `${A}/FX/Magic/Spark/SpriteSheet.png`,
  circle: `${A}/FX/Magic/Circle/SpriteSheetSpark.png`,
  scroll: `${A}/Items/Scroll/ScrollEmpty.png`,
  scrollFire: `${A}/Items/Scroll/ScrollFire.png`,
  scrollIce: `${A}/Items/Scroll/ScrollIce.png`,
  scrollPlant: `${A}/Items/Scroll/ScrollPlant.png`,
  scrollThunder: `${A}/Items/Scroll/ScrollThunder.png`,
  letter: `${A}/Items/Other/Letter.png`,
  stamp: `${A}/Items/Other/Stamp.png`,
  coin: `${A}/Items/Treasure/GoldCoin.png`,
  cup: `${A}/Items/Treasure/GoldCup.png`,
  chest: `${A}/Items/Treasure/LittleTreasureChest.png`,
  bigChest: `${A}/Items/Treasure/BigTreasureChest.png`,
  potion: `${A}/Items/Potion/LifePot.png`,
  milk: `${A}/Items/Potion/MilkPot.png`,
  tea: `${A}/Items/Food/TeaLeaf.png`,
};

export const CHARACTERS = [
  'Boy', 'Cavegirl', 'Child', 'EggBoy', 'EggGirl', 'Eskimo', 'FighterRed', 'FighterWhite', 'GladiatorBlue', 'Hunter',
  'Inspector', 'Knight', 'KnightGold', 'MaskRacoon', 'Master', 'Monk', 'Monk2', 'NinjaBlue', 'NinjaDark', 'NinjaGray',
  'NinjaGreen', 'NinjaMageBlack', 'NinjaMageOrange', 'NinjaMasked', 'NinjaRed', 'NinjaYellow', 'Noble', 'OldMan',
  'OldMan2', 'OldWoman', 'Princess', 'RedGladiator', 'Samurai', 'SamuraiBlue', 'Shaman', 'SorcererBlack',
  'SorcererOrange', 'Sultan', 'Tengu', 'Vampire', 'Villager', 'Villager2', 'Villager3', 'Villager4', 'Villager5', 'Woman',
];

const images = new Map();

function load(url) {
  if (images.has(url)) return images.get(url).promise;
  const img = new Image();
  const entry = { img, ok: false };
  entry.promise = new Promise((resolve) => {
    img.onload = () => { entry.ok = true; resolve(img); };
    img.onerror = () => resolve(null);
  });
  img.src = url;
  images.set(url, entry);
  return entry.promise;
}

export function image(url) {
  const e = images.get(url);
  if (!e) { load(url); return null; }
  return e.ok ? e.img : null;
}

export const sheet = (name) => image(SHEETS[name]);
export const charUrl = (name) => `${A}/Actor/Characters/${name}/SpriteSheet.png`;
export const faceUrl = (name) => `${A}/Actor/Characters/${name}/Faceset.png`;
export const emoteUrl = (n) => `${A}/Ui/Emote/emote${n}.png`;

export async function preload(charNames = []) {
  const urls = [...Object.values(SHEETS), ...charNames.map(charUrl), ...charNames.map(faceUrl)];
  for (let i = 1; i <= 30; i++) urls.push(emoteUrl(i));
  await Promise.all(urls.map(load));
}

export function hashStr(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function pickCharacter(seed, taken = new Set()) {
  const start = hashStr(seed) % CHARACTERS.length;
  for (let i = 0; i < CHARACTERS.length; i++) {
    const c = CHARACTERS[(start + i) % CHARACTERS.length];
    if (!taken.has(c)) return c;
  }
  return CHARACTERS[start];
}

// 角色 SpriteSheet：4 欄（下/上/左/右）× 7 列（0~3 走路、4 出手、5~6 特殊姿勢）
const DIR_COL = { down: 0, up: 1, left: 2, right: 3 };

export function drawCharacter(ctx, name, dir, row, x, y) {
  const img = image(charUrl(name));
  if (!img) return;
  ctx.drawImage(img, DIR_COL[dir] * 16, row * 16, 16, 16, Math.round(x - 8), Math.round(y - 15), 16, 16);
}

// 共用 emote 編號
export const EMOTE = { exclaim: 22, question: 25, dots: 20, heart: 27, happy: 6, wink: 7, smile: 18, plus: 30, cloud: 29, bang: 21 };

export function drawEmote(ctx, n, x, y) {
  const img = image(emoteUrl(n));
  if (img) ctx.drawImage(img, Math.round(x - 7), Math.round(y - 13));
}

// 特效：橫向條帶 sprite sheet
export const FX = {
  smoke: { sheet: 'smoke', fw: 32, fh: 32, frames: 6, fps: 14 },
  spark: { sheet: 'spark', fw: 32, fh: 32, frames: 5, fps: 14 },
  circle: { sheet: 'circle', fw: 32, fh: 32, frames: 6, fps: 12 },
};

export function drawFx(ctx, kind, t, x, y) {
  const fx = FX[kind];
  const img = sheet(fx.sheet);
  if (!img) return true;
  const f = Math.floor(t * fx.fps);
  if (f >= fx.frames) return false;
  ctx.drawImage(img, f * fx.fw, 0, fx.fw, fx.fh, Math.round(x - fx.fw / 2), Math.round(y - fx.fh / 2), fx.fw, fx.fh);
  return true;
}

export function drawItem(ctx, name, x, y, frame = null, fw = null) {
  const img = sheet(name);
  if (!img) return;
  if (frame != null) ctx.drawImage(img, frame * fw, 0, fw, img.height, Math.round(x - fw / 2), Math.round(y - img.height), fw, img.height);
  else ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height));
}

export function drawCat(ctx, kind, frame, flip, x, y) {
  const img = sheet(kind);
  if (!img) return;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y - 14));
  if (flip) { ctx.scale(-1, 1); ctx.translate(-16, 0); }
  ctx.drawImage(img, frame * 16, 0, 16, 16, 0, 0, 16, 16);
  ctx.restore();
}

// HUD / 對話框頭像：把 Faceset 畫到 canvas 上
export function paintFace(canvas, name) {
  const c = canvas.getContext('2d');
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, canvas.width, canvas.height);
  const draw = (img) => img && c.drawImage(img, 0, 0, canvas.width, canvas.height);
  const img = image(faceUrl(name));
  if (img) draw(img); else load(faceUrl(name)).then(draw);
}

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = false;
  return [c, g];
}

// 城市角色（avatars.ts 的 12 種）對到像素角色（S130）：自己選過的照選的，沒選過照帳號 id 輪流（avatarOf），同一人每次一樣
const AVATAR_SPRITE = {
  'male-a': 'Boy', 'male-b': 'Hunter', 'male-c': 'Knight', 'male-d': 'Monk', 'male-e': 'Samurai', 'male-f': 'Villager',
  'female-a': 'Woman', 'female-b': 'Princess', 'female-c': 'Cavegirl', 'female-d': 'EggGirl', 'female-e': 'NinjaRed', 'female-f': 'Villager2',
};
export const spriteOf = (user) => AVATAR_SPRITE[avatarOf(user)];
