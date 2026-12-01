// @ts-nocheck — shortcut: 原型 forInterview/iini-pixel-office 的 world.js 照原樣搬進來（S130），還沒補型別；要大改這個檔時再補
// 公會大廳地圖：地板、牆面、家具（y 排序）、碰撞、尋路與互動點

import { thanksFor } from './thanks';
import { T, sheet, makeCanvas, drawItem, hashStr, image, charUrl, spriteOf } from './art';
import { ZARK_MEMORIAL_NAME, ZARK_MEMORIAL_QUOTE } from '../city/offboardingScroll';

export const COLS = 44;
export const ROWS = 32;
export const W = COLS * T;
export const H = ROWS * T;

// 建築外框（含牆）
const BX0 = 3, BX1 = 40, BY0 = 3, BY1 = 23;
// 室內地板範圍
const FX0 = BX0 + 1, FX1 = BX1 - 1, FY0 = BY0 + 3, FY1 = BY1 - 1;
export const DOOR = [21, 22];

// 勇者雕像園（S130，使用者要求）：建築北邊的花園，照人數往北長。建築的座標不動，花園在負的列（-GY ～ -1，加上 0～2 的小廣場）；
// 碰撞、底圖、鏡頭、小地圖都多一個上緣位移 top()（像素，負的）
export let GY = 0;
export const top = () => -GY * T;
let solid = [];
const block = (x, y, w = 1, h = 1) => {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (solid[j + GY]) solid[j + GY][i] = true;
};
const unblock = (x, y) => { if (solid[y + GY]) solid[y + GY][x] = false; };
export const BACK_DOOR = [14, 15]; // 北牆的後門（兩格寬同正門；左邊五斗櫃、右邊木箱，原本擋在門口的木桶挪到 17）

// ---------------------------------------------------------------- 素材座標（單位：tile）

const P = {
  // TilesetElement
  plant: ['element', 0, 7, 1, 2],
  dresser: ['element', 1, 7, 1, 2],
  bookshelfS: ['element', 3, 7, 1, 2],
  shelfS: ['element', 4, 7, 1, 2],
  bigDrawer: ['element', 6, 7, 2, 2],
  bookshelf: ['element', 8, 7, 2, 2],
  shelf: ['element', 10, 7, 2, 2],
  chair: ['element', 0, 9, 1, 1],
  smallTable: ['element', 3, 9, 1, 1],
  cabinet: ['element', 4, 9, 1, 1],
  longTable: ['element', 2, 10, 3, 1],
  chest: ['element', 3, 1, 1, 1],
  pot: ['element', 2, 9, 1, 1],
  jar: ['element', 1, 0, 1, 1],
  stool: ['element', 11, 0, 1, 1],
  dummy: ['element', 6, 3, 1, 2],
  armor: ['element', 5, 10, 1, 1],
  shieldPic: ['element', 8, 10, 1, 1],
  fruit: ['element', 8, 1, 1, 1],
  cauldron: ['element', 4, 1, 1, 1],
  catStatue: ['element', 2, 2, 1, 1],
  hay: ['element', 4, 4, 2, 1],
  sign: ['element', 8, 0, 1, 1],
  noren: ['element', 8, 9, 3, 1],
  // TilesetHouse
  rackAxe: ['house', 14, 11, 2, 1],
  rackSword: ['house', 14, 13, 2, 1],
  barrel: ['house', 16, 15, 1, 1],
  barrel2: ['house', 18, 15, 1, 1],
  barrelOpen: ['house', 17, 15, 1, 1],
  basketW: ['house', 16, 13, 1, 1],
  basketG: ['house', 17, 13, 1, 1],
  basketR: ['house', 18, 13, 1, 1],
  crate: ['house', 19, 15, 1, 1],
  crateFull: ['house', 19, 14, 1, 1],
  crateBread: ['house', 20, 14, 1, 1],
  potionRed: ['house', 21, 12, 1, 1],
  potionGreen: ['house', 21, 14, 1, 1],
  counter: ['house', 16, 16, 3, 2],
  counter2: ['house', 19, 16, 3, 2],
  benchH: ['house', 17, 18, 3, 1],
  bannerA: ['house', 22, 20, 1, 2],
  bannerB: ['house', 23, 20, 1, 2],
  swordBarrel: ['house', 14, 18, 1, 2],
  sack: ['house', 16, 11, 2, 2],
  // TilesetNature
  treeRound: ['nature', 6, 0, 2, 2],
  bush: ['nature', 0, 0, 2, 2],
  pine: ['nature', 2, 0, 2, 2],
  pines: ['nature', 0, 2, 4, 3],
  bushes: ['nature', 4, 2, 4, 3],
  cherry: ['nature', 0, 18, 3, 3],
  bigTree: ['nature', 3, 18, 3, 3],
  smallTree: ['nature', 6, 8, 2, 2],
  shrub: ['nature', 0, 10, 1, 1],
  shrub2: ['nature', 1, 10, 1, 1],
  shrub3: ['nature', 6, 10, 1, 1],
  tuft: ['nature', 3, 10, 1, 1],
  sunflower: ['nature', 0, 11, 1, 1],
  flowerY: ['nature', 1, 11, 1, 1],
  flowerR: ['nature', 3, 11, 1, 1],
  flowerW: ['nature', 6, 11, 1, 1],
  fern: ['nature', 4, 11, 1, 1],
};

// ---------------------------------------------------------------- 家具（與角色一起 y 排序）

export const PROPS = [];

// solid: 'all' | 'none' | 數字（由底部往上算幾列擋路）
function place(name, x, y, opts = {}) {
  const [sh, sx, sy, w, h] = P[name];
  const solidRows = opts.solid ?? 'all';
  const rows = solidRows === 'all' ? h : solidRows === 'none' ? 0 : solidRows;
  if (rows) block(x, y + h - rows, w, rows);
  const prop = { name, sh, sx, sy, w, h, x, y, baseY: (y + h) * T + (opts.z || 0), flat: opts.flat };
  PROPS.push(prop);
  return prop;
}

export function drawProp(ctx, p) {
  if (p.canvas) { ctx.drawImage(p.canvas, p.x * T, p.y * T); return; } // 雕像（自己畫好的 canvas）
  const img = sheet(p.sh);
  if (!img) return;
  ctx.drawImage(img, p.sx * T, p.sy * T, p.w * T, p.h * T, p.x * T, p.y * T, p.w * T, p.h * T);
}

// ---------------------------------------------------------------- 互動點與座位

export const INTERACTABLES = {
  board: { name: '委託布告欄', spot: [8, 7], face: 'up', zone: [5, 6, 7, 3], rect: [6, 4, 5, 2], label: [8.5, 3.6] },
  review: { name: '驗收台', spot: [20, 9], face: 'up', zone: [18, 9, 5, 2], rect: [19, 7, 3, 2], label: [20.5, 6.6] },
  manage: { name: '公會檔案室', spot: [34, 8], face: 'up', zone: [30, 7, 10, 3], rect: [30, 5, 10, 2], label: [34.5, 4.4] },
  sprint: { name: '作戰會議桌', spot: [32, 15], face: 'up', zone: [30, 15, 6, 2], rect: [31, 13, 3, 2], label: [32.5, 12.4] },
  pantry: { name: '酒館吧台', spot: [6, 15], face: 'up', zone: [4, 15, 5, 2], rect: [5, 13, 3, 2], label: [6.5, 12.4] },
  // 勇者雕像園的石碑（S130）：北牆後門出去的小廣場上，E 打開完整名冊（雕像本身另外點）
  fame: { name: '勇者雕像園', spot: [17, 2], face: 'up', zone: [15, 1, 5, 2], rect: [16, 0, 3, 1], label: [17.5, -0.6] },
  // 地下城（S190）：往下的樓梯（E 開地下城的房間清單）與旁邊的紀錄碑（E 看排行）；在雕像園小徑最北端（使用者：不要放公會裡），列數照花園大小，layoutStatues 填
  dungeon: { name: '地下城', face: 'up' }, // 一格（使用者：兩格太大）
  records: { name: '地下城紀錄碑', face: 'up' },
  // 異世界傳送門（S192）：雕像園北端東側的獨立符文拱門＋旋轉奇幻漩渦，走進去／按 E／點擊進入第一人稱奇幻 DOOM 迷宮（純探索）
  otherworld: { name: '🌀 異世界入口', face: 'up' },
  vault: { name: '榮譽寶庫', spot: [34, 21], face: 'up', zone: [31, 21, 7, 2], rect: [32, 20, 5, 1], label: [34.5, 19.2] },
};

const TABLES = [];
export const SEATS = [];

function buildFurniture() {
  // 布告欄區
  place('plant', 4, 5, { solid: 1 });
  place('barrel', 12, 6);
  place('crateFull', 12, 7);
  place('dresser', 13, 5, { solid: 1 });

  // 驗收台
  place('bookshelfS', 18, 5, { solid: 1 });
  place('shelfS', 22, 5, { solid: 1 });
  place('counter', 19, 7);
  place('potionRed', 23, 6);
  place('plant', 24, 5, { solid: 1 });
  place('barrel2', 17, 6);
  place('crate', 16, 6);
  place('swordBarrel', 26, 5, { solid: 1 });
  place('jar', 27, 6);

  // 公會檔案室
  place('bookshelf', 30, 5, { solid: 1 });
  place('bookshelfS', 32, 5, { solid: 1 });
  place('bookshelf', 33, 5, { solid: 1 });
  place('shelf', 35, 5, { solid: 1 });
  place('bookshelf', 37, 5, { solid: 1 });
  place('plant', 39, 5, { solid: 1 });
  place('bigDrawer', 28, 5, { solid: 1 });

  // 作戰會議桌
  place('counter2', 31, 13);
  place('dummy', 37, 12, { solid: 1 });
  place('dummy', 38, 14, { solid: 1 });
  place('armor', 39, 12);
  place('hay', 36, 16);

  // 榮譽寶庫
  place('chest', 32, 20);
  place('chest', 34, 20);
  place('chest', 36, 20);
  place('swordBarrel', 38, 19, { solid: 1 });
  place('smallTable', 39, 20);
  place('crateFull', 29, 20);
  place('barrel', 29, 21);

  // 酒館
  place('barrel', 4, 12);
  place('barrel2', 5, 12);
  place('barrelOpen', 6, 12);
  place('crateBread', 7, 12);
  place('counter2', 5, 13);
  place('cauldron', 9, 12);
  place('smallTable', 6, 19);
  place('chair', 5, 19);
  place('smallTable', 10, 18);
  place('chair', 9, 18);
  place('basketR', 4, 21);
  place('basketG', 5, 21);
  place('plant', 4, 21 - 1, { solid: 1 });
  place('fruit', 10, 21);

  // 冒險者大廳：9 張長桌，每張北側 2 個座位
  for (const ty of [13, 16, 19]) {
    for (const tx of [14, 19, 24]) {
      const tbl = place('longTable', tx, ty);
      TABLES.push(tbl);
      for (const dx of [0, 2]) SEATS.push({ tile: [tx + dx, ty - 1], table: tbl, x: (tx + dx) * T + 8, y: ty * T + 1 });
    }
  }

  place('plant', 39, 21, { solid: 1 });
  place('plant', 28, 21, { solid: 1 });
  place('catStatue', 18, 22);

  // 戶外花園
  const outdoor = [
    ['cherry', 4, 25], ['cherry', 36, 25], ['bigTree', 9, 27], ['bigTree', 31, 27], ['bushes', 13, 28], ['pines', 25, 28],
    ['treeRound', 0, 4], ['treeRound', 0, 9], ['treeRound', 0, 14], ['treeRound', 0, 19], ['bush', 1, 23],
    ['treeRound', 42, 4], ['treeRound', 41, 9], ['treeRound', 42, 14], ['treeRound', 41, 19], ['bush', 41, 23],
    ['pine', 0, 28], ['pine', 42, 28], ['smallTree', 16, 25], ['smallTree', 33, 24],
  ];
  for (const [n, x, y] of outdoor) {
    const h = P[n][4];
    place(n, x, y, { solid: h >= 3 ? 2 : 1 });
  }
  for (let x = 0; x < COLS; x += 3) place(x % 2 ? 'bush' : 'pine', x, -GY, { solid: 2 }); // 花園最北邊的樹籬（原本在建築北邊）
  place('sign', 23, 24);
  for (let y = 25; y < ROWS; y += 1) {
    if (y % 2) { place(['flowerR', 'flowerW', 'flowerY'][y % 3], 19, y, { solid: 'none', flat: true }); place(['flowerY', 'flowerR', 'flowerW'][y % 3], 24, y, { solid: 'none', flat: true }); }
  }
  for (const [n, x, y] of [['sunflower', 6, 29], ['sunflower', 7, 29], ['flowerR', 34, 29], ['flowerR', 35, 30], ['shrub', 15, 25], ['shrub2', 28, 26], ['fern', 3, 30], ['shrub3', 39, 30], ['tuft', 12, 25], ['tuft', 29, 30]]) {
    place(n, x, y, { solid: 'none', flat: true });
  }
}

// ---------------------------------------------------------------- 靜態圖層

function tile(g, name, sx, sy, x, y) {
  const img = sheet(name);
  if (img) g.drawImage(img, sx * T, sy * T, T, T, x * T, y * T, T, T);
}

function region(g, name, sx, sy, w, h, x, y) {
  const img = sheet(name);
  if (img) g.drawImage(img, sx * T, sy * T, w * T, h * T, x * T, y * T, w * T, h * T);
}

const GRASS_DETAIL = [[2, 11], [3, 11], [1, 12], [2, 12], [3, 12], [4, 12]];

function drawGround(g) {
  for (let y = -GY; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const h = hashStr(`${x},${y}`) % 100;
      if (h < 12) { const [sx, sy] = GRASS_DETAIL[h % GRASS_DETAIL.length]; tile(g, 'floor', sx, sy, x, y); }
      else tile(g, 'floor', 0, 12, x, y);
    }
  }
  // 門口小徑
  for (let y = BY1 + 1; y < ROWS; y++) {
    tile(g, 'floor', 0, 8, DOOR[0], y);
    tile(g, 'floor', 2, 8, DOOR[1], y);
  }
}

// 像素地毯：深色外框 + 主色 + 金色滾邊
function rug(g, x, y, w, h, dark, main, trim) {
  const X = x * T, Y = y * T, Wd = w * T, Hd = h * T;
  g.fillStyle = dark; g.fillRect(X + 2, Y + 2, Wd - 4, Hd - 4);
  g.fillStyle = main; g.fillRect(X + 4, Y + 4, Wd - 8, Hd - 8);
  g.fillStyle = trim;
  g.fillRect(X + 6, Y + 6, Wd - 12, 1); g.fillRect(X + 6, Y + Hd - 7, Wd - 12, 1);
  g.fillRect(X + 6, Y + 6, 1, Hd - 12); g.fillRect(X + Wd - 7, Y + 6, 1, Hd - 12);
  for (let i = X + 10; i < X + Wd - 10; i += 6) { g.fillRect(i, Y + 9, 2, 1); g.fillRect(i, Y + Hd - 10, 2, 1); }
  for (let i = X + 2; i < X + Wd - 2; i += 3) { g.fillStyle = trim; g.fillRect(i, Y, 1, 2); g.fillRect(i, Y + Hd - 2, 1, 2); }
}

function woodTile(g, x, y) {
  const px = x * T, py = y * T;
  for (let r = 0; r < 4; r++) {
    const h = hashStr(`w${x},${y},${r}`);
    g.fillStyle = ['#c48450', '#bd7d4a', '#c98a55'][h % 3];
    g.fillRect(px, py + r * 4, T, 4);
    g.fillStyle = '#9a5f3a';
    g.fillRect(px, py + r * 4 + 3, T, 1);
    g.fillStyle = '#d6995f';
    g.fillRect(px, py + r * 4, T, 1);
    const jx = (h >> 4) % T;
    if ((x + r) % 2 === 0) { g.fillStyle = '#9a5f3a'; g.fillRect(px + jx, py + r * 4, 1, 3); }
  }
}

const STONE = [[1, 13], [1, 14], [6, 14], [6, 13]];

function drawInterior(g) {
  for (let y = FY0 - 2; y <= FY1 + 1; y++) {
    for (let x = FX0; x <= FX1; x++) {
      const [sx, sy] = STONE[hashStr(`s${x},${y}`) % STONE.length];
      tile(g, 'ifloor', sx, sy, x, y);
    }
  }
  // 酒館木地板
  for (let y = 11; y <= FY1; y++) for (let x = FX0; x <= 12; x++) woodTile(g, x, y);
  g.fillStyle = '#7a4530';
  g.fillRect(FX0 * T, 11 * T, (13 - FX0) * T, 1);
  g.fillRect(13 * T - 1, 11 * T, 1, (FY1 - 10) * T);
  // 作戰會議桌地毯
  rug(g, 30, 12, 6, 5, '#3e2f5a', '#5a4a86', '#e0c070');
  rug(g, 31, 19, 7, 4, '#8a3a3a', '#b0524a', '#e0b050');
  rug(g, 5, 7, 7, 3, '#2f4a7a', '#3f62a0', '#e0c070');
  rug(g, 18, 9, 5, 2, '#3c6a3a', '#4f8a4a', '#e0c070');
}

function drawWalls(g) {
  const W0 = 6; // TilesetWallSimple 棕色組起始列
  tile(g, 'wall', 0, W0, BX0, BY0);
  tile(g, 'wall', 4, W0, BX1, BY0);
  for (let x = BX0 + 1; x < BX1; x++) tile(g, 'wall', 1 + (x % 3), W0, x, BY0);
  for (let y = BY0 + 1; y < BY1; y++) {
    tile(g, 'wall', 0, W0 + 1 + (y % 3), BX0, y);
    tile(g, 'wall', 4, W0 + 1 + (y % 3), BX1, y);
  }
  tile(g, 'wall', 0, W0 + 4, BX0, BY1);
  tile(g, 'wall', 4, W0 + 4, BX1, BY1);
  for (let x = BX0 + 1; x < BX1; x++) {
    if (DOOR.includes(x)) continue;
    tile(g, 'wall', 1 + (x % 3), W0 + 4, x, BY1);
  }
  drawWallFace(g);
}

// 正面牆（兩格高）：木板牆 + 腰板 + 窗戶
function drawWallFace(g) {
  const x0 = FX0 * T, x1 = (FX1 + 1) * T, y0 = (BY0 + 1) * T;
  const px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  px('#5a3426', x0, y0, x1 - x0, 2);
  px('#c27c4c', x0, y0 + 2, x1 - x0, 20);
  for (let x = x0; x < x1; x += 8) {
    px('#a2603a', x, y0 + 2, 1, 20);
    px('#d69462', x + 1, y0 + 2, 1, 20);
    const k = hashStr(`k${x}`) % 5;
    if (k === 0) px('#9a5a36', x + 4, y0 + 6 + (hashStr(`ky${x}`) % 12), 2, 1);
  }
  px('#7a4530', x0, y0 + 22, x1 - x0, 2);
  px('#b06c42', x0, y0 + 24, x1 - x0, 1);
  px('#8f563b', x0, y0 + 25, x1 - x0, 5);
  for (let x = x0 + 6; x < x1; x += 12) px('#7a4530', x, y0 + 25, 1, 5);
  px('#3e2219', x0, y0 + 30, x1 - x0, 2);
  // 牆腳陰影
  g.fillStyle = 'rgba(40,20,10,0.22)';
  g.fillRect(x0, y0 + 32, x1 - x0, 3);
  for (const wx of [16, 27, 41 - 3]) drawWindow(g, wx * T, y0);
}

function drawWindow(g, x, y0) {
  const px = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(x + a, y0 + b, w, h); };
  px('#5a3426', 0, 3, 16, 17);
  px('#f2d3a0', 1, 4, 14, 15);
  px('#7fc6e8', 2, 5, 12, 12);
  px('#b8e6f7', 3, 6, 3, 1); px('#b8e6f7', 3, 7, 1, 3);
  px('#d9f3fb', 9, 11, 3, 1);
  px('#f2d3a0', 7, 5, 2, 12);
  px('#f2d3a0', 2, 10, 12, 1);
  px('#5a3426', -1, 19, 18, 2);
  px('#e0b47a', 0, 19, 16, 1);
  // 窗光灑在地板上
  g.fillStyle = 'rgba(255,236,190,0.10)';
  for (let i = 0; i < 26; i++) g.fillRect(x + 1 + Math.floor(i / 3), y0 + 35 + i, 14, 1);
}

// 布告欄框（便條由動態層畫）
function drawBoardFrame(g) {
  const [bx, by, bw] = INTERACTABLES.board.rect;
  const x = bx * T, y = by * T + 1, w = bw * T, h = 29;
  const px = (c, a, b, ww, hh) => { g.fillStyle = c; g.fillRect(x + a, y + b, ww, hh); };
  px('#3e2219', -2, -1, w + 4, h + 3);
  px('#8f563b', -1, 0, w + 2, h + 1);
  px('#b06c42', -1, 0, w + 2, 1);
  px('#c9955c', 2, 3, w - 4, h - 5);
  for (let i = 0; i < 60; i++) {
    const hh = hashStr(`cork${i}`);
    px(i % 2 ? '#b07f4a' : '#d8a86c', 3 + (hh % (w - 6)), 4 + ((hh >> 8) % (h - 8)), 1, 1);
  }
  // 兩側掛勾與上方小屋簷
  px('#5a3426', -3, -3, w + 6, 3);
  px('#a2603a', -3, -3, w + 6, 1);
}

let built = false;
/** people：全部的人（含停用、已移除），照這份蓋雕像、決定花園多大。只在第一次打開公會時建一次（shortcut：之後新增的人要重新整理才有雕像）。 */
export function buildStatic(people = []) {
  if (!built) {
    layoutStatues(people);
    solid = Array.from({ length: ROWS + GY }, () => new Array(COLS).fill(false));
    buildFurniture();
    built = true;
  }
  // 牆與外圍的碰撞（建築北邊與花園都能走）
  for (let y = -GY; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const inside = x >= FX0 && x <= FX1 && y >= FY0 && y <= FY1;
    const outside = y > BY1 || y < BY0 || ((x < BX0 || x > BX1) && y >= BY0 + 1);
    if (!inside && !outside) block(x, y);
  }
  for (const dx of DOOR) unblock(dx, BY1);
  for (let y = BY0; y < FY0; y++) for (const dx of BACK_DOOR) unblock(dx, y);
  { const [fx, fy, fw, fh] = INTERACTABLES.fame.rect; block(fx, fy, fw, fh); } // 石碑擋路
  { const [x, y, w, h] = INTERACTABLES.records.rect; block(x, y, w, h); } // 紀錄碑擋路；樓梯與異世界漩渦入口都不擋，走上去就觸發（game.ts）
  for (const st of STATUES) block(st.x, st.y); // 台座擋路
  block(0, -GY, COLS, 1);
  for (let y = -GY; y < ROWS; y++) { block(0, y); block(COLS - 1, y); }
  block(0, ROWS - 1, COLS, 1);

  const [c, g] = makeCanvas(W, H + GY * T);
  g.translate(0, GY * T);
  drawGround(g);
  drawGarden(g);
  drawStele(g);
  drawInterior(g);
  drawStairs(g);
  drawOtherworldGate(g);
  drawWalls(g);
  drawBackDoor(g);
  drawBoardFrame(g);
  // 掛在牆上的裝飾
  region(g, 'house', 22, 20, 1, 2, 17, 4);
  region(g, 'house', 23, 20, 1, 2, 23, 4);
  region(g, 'house', 22, 20, 1, 2, 11, 4);
  tile(g, 'element', 8, 10, 20, 4);
  tile(g, 'element', 8, 10, 21, 4);
  // 平放的花草直接畫進底圖
  for (const p of PROPS) if (p.flat) drawProp(g, p);
  return c;
}

export const sortedProps = () => PROPS.filter((p) => !p.flat);

// ---------------------------------------------------------------- 動態層（布告欄便條、櫃檯物件）

const PIN_COLORS = { highest: '#e8544e', high: '#f08a24', medium: '#ffcd4b', low: '#5ccf6a', lowest: '#4fa4f7' };

export function drawDynamic(ctx, t, data) {
  const [bx, by, bw] = INTERACTABLES.board.rect;
  const notes = data.issues.filter((i) => i.status === 'todo' || i.status === 'idea');
  const cap = 14;
  const x0 = bx * T + 5, y0 = by * T + 5;
  const flash = data.boardFlash > 0;
  notes.slice(0, cap).forEach((n, i) => {
    const col = i % 7, row = Math.floor(i / 7);
    const h = hashStr(n.key);
    const x = x0 + col * 10 + (h % 2), y = y0 + row * 12 + ((h >> 3) % 2);
    ctx.fillStyle = 'rgba(40,20,10,0.35)';
    ctx.fillRect(x + 1, y + 1, 8, 10);
    ctx.fillStyle = n.status === 'idea' ? '#fff3a8' : '#f8ecd0';
    ctx.fillRect(x, y, 8, 10);
    ctx.fillStyle = '#b8a17a';
    ctx.fillRect(x + 1, y + 3, 6, 1);
    ctx.fillRect(x + 1, y + 5, 5, 1);
    ctx.fillRect(x + 1, y + 7, 6, 1);
    ctx.fillStyle = PIN_COLORS[n.priority] || '#e8544e';
    ctx.fillRect(x + 3, y - 1, 2, 2);
  });
  if (notes.length > cap) {
    ctx.fillStyle = '#3e2219';
    ctx.fillRect(bx * T + bw * T - 12, by * T + 22, 10, 6);
  }
  if (flash) {
    ctx.fillStyle = `rgba(255,236,150,${0.35 * Math.abs(Math.sin(t * 12))})`;
    ctx.fillRect(bx * T, by * T + 1, bw * T, 29);
  }

  // 驗收台上的印章與文件
  const [rx, ry] = INTERACTABLES.review.rect;
  const reviewCount = data.issues.filter((i) => i.status === 'in_review').length;
  for (let i = 0; i < Math.min(reviewCount, 5); i++) drawItem(ctx, 'letter', rx * T + 10 + i * 3, ry * T + 9 - i);
  drawItem(ctx, 'stamp', rx * T + 38, ry * T + 10);

  // 會議桌上的地圖
  const [sx, sy] = INTERACTABLES.sprint.rect;
  ctx.fillStyle = '#f2e2b8';
  ctx.fillRect(sx * T + 8, sy * T + 3, 30, 12);
  ctx.fillStyle = '#7fbf6a';
  ctx.fillRect(sx * T + 11, sy * T + 5, 9, 5);
  ctx.fillStyle = '#7fc6e8';
  ctx.fillRect(sx * T + 24, sy * T + 8, 10, 4);
  ctx.fillStyle = '#e8544e';
  ctx.fillRect(sx * T + 20 + Math.round(Math.sin(t * 2) * 1), sy * T + 7, 2, 2);

  // 寶庫的金幣閃光
  const doneCount = data.issues.filter((i) => i.status === 'done').length;
  for (let i = 0; i < Math.min(12, doneCount); i++) {
    const h = hashStr(`coin${i}`);
    drawItem(ctx, 'coin', 31 * T + (h % 7) * T + ((h >> 4) % 10), 21 * T + 2 + ((h >> 8) % 4));
  }
  const tw = Math.floor(t * 3) % 6;
  ctx.fillStyle = '#fff6c0';
  ctx.fillRect(32 * T + 4 + tw * 12, 20 * T + 3, 1, 1);

  drawItem(ctx, 'cup', 39 * T + 8, 20 * T + 6);

  // 異世界傳送門（S192）：與同事地下城平行，中央持續旋轉的奇幻漩渦、發光門柱符文與飄升星光粒子
  if (INTERACTABLES.otherworld.rect) {
    const [ox, oy] = INTERACTABLES.otherworld.rect;
    const cx = (ox + 1) * T;
    const cy = oy * T + 4;
    // 外層深紫光暈
    const glow = 0.28 + 0.12 * Math.sin(t * 4);
    ctx.fillStyle = `rgba(125, 70, 235, ${glow.toFixed(2)})`;
    ctx.fillRect(Math.round(cx - 10), Math.round(cy - 11), 20, 22);
    // 橢圓漩渦底
    ctx.fillStyle = '#1a0c36';
    ctx.fillRect(Math.round(cx - 8), Math.round(cy - 9), 16, 18);
    ctx.fillStyle = '#2d1659';
    ctx.fillRect(Math.round(cx - 7), Math.round(cy - 8), 14, 16);
    // 三條旋轉的 8-bit 像素漩渦臂
    const arms = 3;
    const steps = 10;
    for (let a = 0; a < arms; a++) {
      const baseAng = t * 3.8 + (a * Math.PI * 2) / arms;
      for (let s = 0; s < steps; s++) {
        const k = s / (steps - 1);
        const ang = baseAng + k * 2.9;
        const px = Math.round(cx + Math.cos(ang) * (k * 6.8)) - 1;
        const py = Math.round(cy + Math.sin(ang) * (k * 8.2)) - 1;
        ctx.fillStyle = k < 0.25 ? '#ffffff' : k < 0.55 ? '#5ef2ff' : k < 0.8 ? '#b86bff' : '#6c34d8';
        ctx.fillRect(px, py, 2, 2);
      }
    }
    // 中心星核脈動
    const core = Math.floor(t * 6) % 2;
    ctx.fillStyle = core ? '#ffffff' : '#8ef8ff';
    ctx.fillRect(Math.round(cx - 2), Math.round(cy - 2), 4, 4);
    // 兩側符文柱發光點
    const runeCol = core ? '#66f6ff' : '#c084ff';
    for (const rx of [ox * T + 3, (ox + 2) * T - 5]) {
      ctx.fillStyle = runeCol;
      ctx.fillRect(rx, oy * T - 3, 2, 2);
      ctx.fillRect(rx, oy * T + 3, 2, 2);
      ctx.fillRect(rx, oy * T + 9, 2, 2);
    }
    // 向上飄散的魔法星塵粒子
    for (let i = 0; i < 4; i++) {
      const p = (t * 0.7 + i * 0.25) % 1;
      const sx = Math.round(cx + Math.sin(t * 2.5 + i * 1.9) * 7);
      const sy = Math.round(cy + 8 - p * 22);
      ctx.fillStyle = i % 2 ? '#7be8ff' : '#ffd86b';
      ctx.fillRect(sx, sy, 1, 1);
    }
  }
}

// 座位上有人在做事時，桌上放一張攤開的卷軸
export function drawTableItems(ctx, seats) {
  for (const s of seats) {
    if (!s.busy) continue;
    const x = s.x - 5, y = s.table.y * T + 3;
    ctx.fillStyle = '#7a4530';
    ctx.fillRect(x, y + 1, 11, 7);
    ctx.fillStyle = '#fff6dc';
    ctx.fillRect(x, y, 10, 7);
    ctx.fillStyle = '#c9b089';
    ctx.fillRect(x + 2, y + 2, 6, 1);
    ctx.fillRect(x + 2, y + 4, 4, 1);
    ctx.fillStyle = '#3e2219';
    ctx.fillRect(x + 9, y - 3, 1, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 10, y - 4, 1, 3);
  }
}

// ---------------------------------------------------------------- 碰撞與尋路

export function walkable(tx, ty) {
  return tx >= 0 && ty >= -GY && tx < COLS && ty < ROWS && !solid[ty + GY][tx];
}

export function nearestWalkable(tx, ty) {
  if (walkable(tx, ty)) return [tx, ty];
  for (let r = 1; r < 6; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) === r && walkable(tx + dx, ty + dy)) return [tx + dx, ty + dy];
    }
  }
  return null;
}

// 有人坐的座位盡量繞開
const avoidTile = (x, y) => SEATS.some((s) => s.owner && s.tile[0] === x && s.tile[1] === y);

export function findPath(sx, sy, ex, ey) {
  const end = nearestWalkable(ex, ey);
  if (!end) return null;
  [ex, ey] = end;
  const key = (x, y) => (y + GY) * COLS + x;
  const open = [[sx, sy]];
  const came = new Map();
  const gs = new Map([[key(sx, sy), 0]]);
  const fs = new Map([[key(sx, sy), Math.abs(ex - sx) + Math.abs(ey - sy)]]);
  const closed = new Set();
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++) if (fs.get(key(...open[i])) < fs.get(key(...open[bi]))) bi = i;
    const [cx, cy] = open.splice(bi, 1)[0];
    const ck = key(cx, cy);
    if (cx === ex && cy === ey) {
      const path = [[cx, cy]];
      let k = ck;
      while (came.has(k)) { k = came.get(k); path.unshift([k % COLS, Math.floor(k / COLS) - GY]); }
      path.shift();
      return path;
    }
    closed.add(ck);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy, nk = key(nx, ny);
      if (!walkable(nx, ny) || closed.has(nk)) continue;
      const ng = gs.get(ck) + (avoidTile(nx, ny) && !(nx === ex && ny === ey) ? 8 : 1);
      if (ng < (gs.get(nk) ?? Infinity)) {
        came.set(nk, ck);
        gs.set(nk, ng);
        fs.set(nk, ng + Math.abs(ex - nx) + Math.abs(ey - ny));
        if (!open.some(([ox, oy]) => ox === nx && oy === ny)) open.push([nx, ny]);
      }
    }
  }
  return null;
}


// ---------------------------------------------------------------- 勇者雕像園（S130）

// 每個人一座雕像：自己的城市角色化成石像。在職的乾淨淺色、停用或已離開的暗色爬滿藤蔓；在職的排在靠後門那邊
export const STATUES = []; // { person, x, y（台座那一格）, former, isZark?, quote? }
/** Zark 紀念碑正下方被翻動過的泥土（唯一差異：翻開後出現秘寶卷軸）。 */
export const ZARK_MOUND = { statue: null, x: 0, y: 0, dug: false };
const STATUE_COLS = [2, 5, 8, 11, 20, 23, 26, 29, 32, 35, 38, 41]; // 中間 12～19 留給後門小徑與石碑（石碑不能擋在雕像前面）
const STATUE_ROW_GAP = 3;

const isZarkPerson = (p) => {
  const u = String(p?.username || '').toLowerCase();
  const n = String(p?.display_name || '').toLowerCase();
  return u.includes('zark') || n === 'zark' || n.includes('黃彥博');
};

export function digZarkMound() {
  if (!ZARK_MOUND.statue || ZARK_MOUND.dug) return false;
  ZARK_MOUND.dug = true;
  return true;
}

function layoutStatues(people) {
  const rank = (p) => (p.removed ? 2 : p.active ? 0 : 1);
  const src = [...people];
  const hasFormerZark = src.some((p) => (p.removed || !p.active) && isZarkPerson(p));
  if (!hasFormerZark) {
    // 放在離職／停用同仁旁邊，不設特殊位置、不標新立異
    const activeZark = src.find((p) => isZarkPerson(p));
    src.push({
      id: -9001,
      username: 'zark',
      display_name: ZARK_MEMORIAL_NAME,
      active: false,
      removed: true,
      avatar: activeZark?.avatar || 'boy',
    });
  }
  const list = src.sort((a, b) => rank(a) - rank(b) || a.display_name.localeCompare(b.display_name, 'zh-Hant'));
  const rows = Math.max(1, Math.ceil(list.length / STATUE_COLS.length));
  GY = rows * STATUE_ROW_GAP + 2; // 維持原本整齊的花園大小，最北兩列是樹籬
  const end = -GY + 2; // 小徑最北那列（樹籬前）：地下城、紀錄碑與異世界入口三者平行排在同一列
  Object.assign(INTERACTABLES.dungeon, { spot: [BACK_DOOR[0], end + 1], zone: [BACK_DOOR[0] - 1, end + 1, 3, 2], rect: [BACK_DOOR[0], end, 1, 1], label: [BACK_DOOR[0] + 0.5, end - 0.6] });
  Object.assign(INTERACTABLES.records, { spot: [BACK_DOOR[1] + 2, end + 1], zone: [BACK_DOOR[1] + 1, end + 1, 3, 2], rect: [BACK_DOOR[1] + 2, end, 1, 1], label: [BACK_DOOR[1] + 2.5, end - 0.8] });
  Object.assign(INTERACTABLES.otherworld, { spot: [19, end + 1], zone: [18, end + 1, 4, 2], rect: [19, end, 2, 1], label: [20, end - 1.1] });
  STATUES.length = 0;
  ZARK_MOUND.statue = null;
  ZARK_MOUND.dug = false;
  list.forEach((p, i) => {
    const x = STATUE_COLS[i % STATUE_COLS.length], y = -1 - STATUE_ROW_GAP * Math.floor(i / STATUE_COLS.length);
    const former = p.removed || !p.active;
    const isZark = former && isZarkPerson(p);
    const prop = { canvas: statueCanvas(p, former), x, y: y - 1, w: 1, h: 2, baseY: (y + 1) * T };
    const st = { person: p, x, y, former, prop, isZark, quote: isZark ? ZARK_MEMORIAL_QUOTE : null };
    STATUES.push(st);
    PROPS.push(prop);
    // 有感謝信的（thanks.ts）：雕像左右各兩朵大花圍起來（2026-12-01 使用者：台座上的小花遠看不明顯）；雕像間隔 3 格，左右各一格是空的
    if (thanksFor(p)) {
      [['flowerR', x - 1, y], ['sunflower', x - 1, y - 1], ['flowerW', x + 1, y], ['flowerY', x + 1, y - 1]].forEach(([n, fx, fy]) => place(n, fx, fy, { solid: 'none' }));
    }
    if (isZark) {
      ZARK_MOUND.statue = st;
      ZARK_MOUND.x = x;
      ZARK_MOUND.y = y + 1;
    }
  });
}

/** 有人換了頭像（自己在公會裡換、或別人的在線狀態帶來新的角色）：那座雕像照新角色重刻（雕像是逐格畫的道具，馬上看得到）。 */
export function refreshStatue(person) {
  const st = STATUES.find((s) => s.person.id === person.id);
  if (!st || st.person.avatar === person.avatar) return;
  st.person = person;
  st.prop.canvas = statueCanvas(person, st.former);
}

// 石像：角色的第一格（朝下站著）照亮度換成石頭色，下面一座台座；停用、已離開的再爬上藤蔓、長青苔
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function statueCanvas(p, former) {
  const [c, g] = makeCanvas(T, T * 2);
  const dark = hex(former ? '#4a4c42' : '#8c897e'), light = hex(former ? '#9b9a88' : '#ece6d6');
  // 台座
  g.fillStyle = former ? '#5d5a4e' : '#a29c8c'; g.fillRect(1, 22, 14, 10);
  g.fillStyle = former ? '#77735f' : '#cfc8b6'; g.fillRect(1, 22, 14, 2);
  g.fillStyle = former ? '#3f3d34' : '#7d786b'; g.fillRect(1, 30, 14, 2);
  g.fillStyle = former ? '#6b6756' : '#bbb4a2'; g.fillRect(4, 26, 8, 2); // 名牌
  // 人像
  const img = image(charUrl(spriteOf(p)));
  if (img) {
    g.drawImage(img, 0, 0, 16, 16, 0, 7, 16, 16);
    const d = g.getImageData(0, 7, 16, 16);
    for (let i = 0; i < d.data.length; i += 4) {
      if (!d.data[i + 3]) continue;
      const l = (0.3 * d.data[i] + 0.59 * d.data[i + 1] + 0.11 * d.data[i + 2]) / 255;
      const [r, gg, b] = mix(dark, light, Math.min(1, l * 1.25));
      d.data[i] = r; d.data[i + 1] = gg; d.data[i + 2] = b; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 7);
  }
  if (thanksFor(p)) drawBouquet(g);
  if (!former) return c;
  // 藤蔓：從台座兩側往上爬（照帳號 id 固定，每次看起來一樣）、青苔與葉子
  let seed = hashStr(`vine${p.id}`);
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const px = (col, x, y) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  for (const side of [0, 1]) {
    let x = side ? 12 + Math.floor(rnd() * 2) : 2 + Math.floor(rnd() * 2);
    const topY = 6 + Math.floor(rnd() * 8);
    for (let y = 31; y >= topY; y--) {
      if (rnd() < 0.35) x = Math.max(1, Math.min(14, x + (rnd() < 0.5 ? -1 : 1)));
      px('#2f5a24', x, y);
      if (rnd() < 0.3) px(rnd() < 0.5 ? '#5fa040' : '#7cc050', x + (rnd() < 0.5 ? -1 : 1), y);
    }
  }
  for (let i = 0; i < 14; i++) px(['#3f7d2e', '#5fa040', '#2f5a24'][i % 3], 1 + Math.floor(rnd() * 14), 20 + Math.floor(rnd() * 12)); // 台座上的青苔
  for (let i = 0; i < 6; i++) px('#6fb848', 3 + Math.floor(rnd() * 10), 8 + Math.floor(rnd() * 12)); // 身上的葉子
  return c;
}

// 有感謝信的雕像（thanks.ts）：台座兩側各擺一束花、台座前一封信
function drawBouquet(g) {
  const px = (col, x, y) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); };
  for (const x0 of [0, 12]) {
    for (let y = 26; y <= 31; y++) px('#3f7d2e', x0 + 2, y); // 花莖
    px('#5fa040', x0 + 1, 28); px('#5fa040', x0 + 3, 29);
    [['#e8556d', 1, 24], ['#f7d154', 2, 23], ['#e8556d', 3, 24], ['#ff9fb2', 2, 25], ['#f7d154', 0, 25], ['#ff9fb2', 4, 25]]
      .forEach(([col, dx, y]) => px(col, x0 + dx, y));
  }
  g.fillStyle = '#fff6e0'; g.fillRect(6, 29, 5, 3); // 信封
  px('#c0392b', 8, 30); // 封蠟
}

// 花園地面：後門出去的石板小徑一路往北、小廣場、花叢
function drawGarden(g) {
  for (let y = -GY + 2; y < BY0; y++) {
    tile(g, 'floor', 0, 8, BACK_DOOR[0], y);
    tile(g, 'floor', 2, 8, BACK_DOOR[1], y);
  }
  const end = -GY + 2;
  for (let y = -GY + 2; y < 0; y++) for (let x = 1; x < COLS - 1; x++) {
    if (x >= BACK_DOOR[0] - 1 && x <= BACK_DOOR[1] + 1) continue;
    if (x === INTERACTABLES.records.rect[0] && y === INTERACTABLES.records.rect[1]) continue;
    if (x >= 19 && x <= 20 && y === end) continue;
    if (STATUES.some((st) => st.x === x && (st.y === y || st.y - 1 === y))) continue;
    const h = hashStr(`gf${x},${y}`) % 100;
    if (h < 7) region(g, 'nature', [1, 3, 6][h % 3], 11, 1, 1, x, y); // 小花
  }
}

// 異世界傳送門（S192）：與同事地下城樓梯平行於同一列，兩格寬獨立式 8-bit 符文拱門＋門前微光魔法陣（旋轉漩渦由 drawDynamic 繪製）
function drawOtherworldGate(g) {
  if (!INTERACTABLES.otherworld.rect) return;
  const [ox, oy] = INTERACTABLES.otherworld.rect;
  const x = ox * T, y = oy * T;
  const px = (col, a, b, ww, hh) => { g.fillStyle = col; g.fillRect(x + a, y + b, ww, hh); };

  // 門前草地微光魔法陣
  px('rgba(110, 70, 220, 0.25)', 6, 13, 20, 6);
  px('rgba(120, 235, 255, 0.45)', 9, 15, 14, 1);
  px('rgba(224, 176, 80, 0.65)', 14, 16, 4, 2);

  // 門柱底部陰影
  px('rgba(30, 15, 10, 0.35)', 0, 13, 8, 4);
  px('rgba(30, 15, 10, 0.35)', 24, 13, 8, 4);

  // 左右纖細符文石柱（往上延伸出拱門高度，與石碑視覺齊高）
  for (const colX of [1, 25]) {
    px('#2a1914', colX - 1, 11, 8, 5);
    px('#6f687a', colX, 12, 6, 3);
    px('#2a1914', colX, -7, 6, 19);
    px('#595266', colX + 1, -6, 4, 17);
    px('#8d84a0', colX + 1, -6, 1, 17);
    px('#e0b050', colX, -7, 6, 2);
  }

  // 上方弧形拱門橫樑與頂端懸浮魔晶石
  px('#2a1914', 3, -10, 26, 5);
  px('#595266', 5, -9, 22, 3);
  px('#8d84a0', 7, -9, 18, 1);
  px('#e0b050', 8, -6, 16, 1);
  px('#2a1914', 13, -14, 6, 6);
  px('#e0b050', 14, -13, 4, 4);
  px('#5ef2ff', 15, -12, 2, 2);
}

// 石碑（站點 fame）：刻著「勇者雕像園」的灰石板，E 打開完整名冊
function drawStele(g) {
  const [sx, sy, sw] = INTERACTABLES.fame.rect;
  const x = sx * T, y = sy * T, w = sw * T;
  g.fillStyle = 'rgba(40,20,10,0.3)'; g.fillRect(x + 2, y + 13, w, 4);
  g.fillStyle = '#5d5a4e'; g.fillRect(x, y - 6, w, 20);
  g.fillStyle = '#a29c8c'; g.fillRect(x + 2, y - 4, w - 4, 16);
  g.fillStyle = '#cfc8b6'; g.fillRect(x + 2, y - 4, w - 4, 2);
  g.fillStyle = '#6b6756';
  for (let r = 0; r < 4; r++) g.fillRect(x + 6, y + 1 + r * 3, w - 12 - (r % 2) * 6, 1); // 刻字
}

// 地下城樓梯（S190）：雕像園小徑盡頭往下的洞口，一階一階越來越暗；旁邊的紀錄碑同石碑畫法、小一號
function drawStairs(g) {
  const [x0, y0, w, h] = INTERACTABLES.dungeon.rect;
  const x = x0 * T, y = y0 * T, pw = w * T, ph = h * T;
  g.fillStyle = '#3e2a20'; g.fillRect(x - 1, y - 1, pw + 2, ph + 2);
  for (let i = 0; i < 4; i++) {
    const shade = 150 - i * 34;
    g.fillStyle = `rgb(${shade},${shade - 10},${shade - 20})`;
    g.fillRect(x + i, y + i * 4, pw - i * 2, 4);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + i, y + i * 4 + 3, pw - i * 2, 1);
  }
  const [rx, ry] = INTERACTABLES.records.rect;
  const sx = rx * T, sy = ry * T;
  g.fillStyle = 'rgba(40,20,10,0.3)'; g.fillRect(sx + 2, sy + 13, T, 3);
  g.fillStyle = '#5d5a4e'; g.fillRect(sx, sy - 8, T, 22);
  g.fillStyle = '#a29c8c'; g.fillRect(sx + 2, sy - 6, T - 4, 18);
  g.fillStyle = '#e0b040'; g.fillRect(sx + 5, sy - 4, 6, 4); // 小獎盃
  g.fillStyle = '#6b6756';
  for (let r = 0; r < 3; r++) g.fillRect(sx + 4, sy + 3 + r * 3, T - 8, 1);
}

// 北牆後門（S130）：兩格寬的門洞，木頭門框（兩側門柱、上面橫樑）、門檻石、門內一塊門墊；使用者回報一格寬直接挖穿像硬鑿出來的
function drawBackDoor(g) {
  const [d0, d1] = BACK_DOOR;
  const x0 = d0 * T, x1 = (d1 + 1) * T, y0 = BY0 * T, y1 = FY0 * T;
  for (let y = BY0; y < FY0; y++) for (let x = d0; x <= d1; x++) {
    const [sx, sy] = STONE[hashStr(`bd${x},${y}`) % STONE.length];
    tile(g, 'ifloor', sx, sy, x, y);
  }
  const px = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  // 門洞兩側往裡的陰影（牆的厚度）
  px('rgba(40,20,10,0.35)', x0, y0, 3, y1 - y0);
  px('rgba(40,20,10,0.35)', x1 - 3, y0, 3, y1 - y0);
  // 門柱
  for (const x of [x0 - 4, x1]) {
    px('#3e2219', x, y0, 4, y1 - y0);
    px('#8f563b', x + 1, y0, 2, y1 - y0);
    px('#b06c42', x + 1, y0, 1, y1 - y0);
  }
  // 橫樑（在牆面上緣）與兩端的鉚釘
  const by = (BY0 + 1) * T - 3;
  px('#3e2219', x0 - 6, by, x1 - x0 + 12, 6);
  px('#a2603a', x0 - 5, by + 1, x1 - x0 + 10, 3);
  px('#d6995f', x0 - 5, by + 1, x1 - x0 + 10, 1);
  px('#e0b050', x0 - 3, by + 2, 2, 2);
  px('#e0b050', x1 + 1, by + 2, 2, 2);
  // 門檻石
  px('#8a8a80', x0, y1 - 2, x1 - x0, 2);
  // 門墊
  px('#7a4530', x0 + 3, y1 + 2, x1 - x0 - 6, 10);
  px('#b0524a', x0 + 5, y1 + 4, x1 - x0 - 10, 6);
  px('#e0b050', x0 + 5, y1 + 6, x1 - x0 - 10, 1);
}
