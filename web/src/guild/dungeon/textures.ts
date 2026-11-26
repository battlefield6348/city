// 勇者地下城（S190）：公會同源 16-bit 像素貼圖、怪物精靈、已逝勇者亡靈濾鏡與第一人稱武器

import { charUrl, image, sheet } from '../art';
import type { EnemyKind, PickupKind, TileType, WeaponId } from './types';

const TEX_SIZE = 64;

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  return [c, g];
}

function drawBrickBase(g: CanvasRenderingContext2D, mossy: boolean, rune: boolean): void {
  // 64x64 精緻暖石灰棕磚牆（與公會 #3e2219 / #c27c4c 色系統一，含頂部與底部石條裝飾）
  g.fillStyle = '#24140f';
  g.fillRect(0, 0, TEX_SIZE, TEX_SIZE);

  const colors = ['#7e5940', '#8f674a', '#6d4c36', '#9c7152', '#77533b'];
  for (let row = 0; row < 6; row++) {
    const y = 4 + row * 9;
    const offset = (row % 2) * 10;
    for (let col = -1; col < 4; col++) {
      const x = col * 20 + offset;
      const c = colors[(row * 3 + col + 5) % colors.length] ?? '#7e5940';
      g.fillStyle = c;
      g.fillRect(x + 1, y + 1, 18, 7);
      // 磚面立體高光與陰影
      g.fillStyle = '#b98d68';
      g.fillRect(x + 1, y + 1, 18, 1);
      g.fillRect(x + 1, y + 1, 1, 6);
      g.fillStyle = '#4c3122';
      g.fillRect(x + 1, y + 7, 18, 1);
      g.fillRect(x + 18, y + 2, 1, 6);
    }
  }

  // 頂部簷口與底部踢腳石（讓走廊透視更立體）
  g.fillStyle = '#3b251c';
  g.fillRect(0, 0, 64, 4);
  g.fillStyle = '#6c5040';
  g.fillRect(0, 1, 64, 2);
  g.fillStyle = '#3b251c';
  g.fillRect(0, 58, 64, 6);
  g.fillStyle = '#5c4438';
  g.fillRect(0, 59, 64, 3);
  g.fillStyle = '#8b6d5a';
  g.fillRect(0, 59, 64, 1);

  if (mossy) {
    const mossSpots: [number, number, number, number][] = [
      [4, 3, 12, 6],
      [7, 9, 8, 9],
      [40, 2, 14, 7],
      [44, 9, 8, 11],
      [18, 48, 16, 8],
      [22, 56, 10, 6],
      [50, 42, 10, 8],
    ];
    for (const [mx, my, mw, mh] of mossSpots) {
      g.fillStyle = '#254f1e';
      g.fillRect(mx, my, mw, mh);
      g.fillStyle = '#4f9c36';
      g.fillRect(mx + 1, my + 1, Math.max(2, mw - 2), Math.max(2, mh - 2));
      g.fillStyle = '#86d452';
      g.fillRect(mx + 2, my + 1, Math.max(2, mw - 4), 2);
    }
  }

  if (rune) {
    g.fillStyle = '#2a1610';
    g.fillRect(18, 8, 28, 48);
    g.fillStyle = '#4f352a';
    g.fillRect(20, 10, 24, 44);
    g.fillStyle = '#e0b050';
    g.fillRect(22, 12, 20, 2);
    g.fillRect(22, 50, 20, 2);
    g.fillStyle = '#5ef2ff';
    g.fillRect(30, 18, 4, 28);
    g.fillRect(24, 24, 16, 3);
    g.fillRect(24, 37, 16, 3);
    g.fillStyle = '#ffffff';
    g.fillRect(31, 20, 2, 24);
  }
}

function makeDoorTex(accent: string | null): HTMLCanvasElement {
  const [c, g] = createCanvas(TEX_SIZE, TEX_SIZE);
  // 1. 鮮明金邊石門框（讓門在石牆中一眼就能辨識！）
  g.fillStyle = '#24140f';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#8f8476';
  g.fillRect(1, 1, 62, 63);
  g.fillStyle = '#c4b8a6';
  g.fillRect(2, 2, 60, 3);
  g.fillRect(2, 2, 3, 62);
  // 門框內緣金色飾條
  g.fillStyle = '#e0b050';
  g.fillRect(6, 5, 52, 2);
  g.fillRect(6, 5, 2, 59);
  g.fillRect(56, 5, 2, 59);

  // 2. 厚實深橡木門板（垂直木紋＋立體縫隙）
  g.fillStyle = '#2a150e';
  g.fillRect(8, 7, 48, 57);
  for (let x = 9; x < 55; x += 6) {
    g.fillStyle = x % 12 === 9 ? '#9c5d3a' : '#854b2e';
    g.fillRect(x, 8, 5, 55);
    g.fillStyle = '#b8764c';
    g.fillRect(x, 8, 1, 55);
  }

  // 3. 兩條鍛鐵橫箍與金色大鉚釘
  for (const by of [16, 46]) {
    g.fillStyle = '#2a1814';
    g.fillRect(8, by, 48, 6);
    g.fillStyle = '#4a4e5c';
    g.fillRect(9, by + 1, 46, 4);
    g.fillStyle = '#757b8f';
    g.fillRect(9, by + 1, 46, 1);
    for (const rx of [12, 22, 40, 50]) {
      g.fillStyle = '#ffd86b';
      g.fillRect(rx, by + 2, 2, 2);
    }
  }

  // 4. 中央發光大門環（無鎖門）或醒目符文寶石鎖（上鎖門）
  if (accent) {
    g.fillStyle = '#24140f';
    g.fillRect(21, 24, 22, 20);
    g.fillStyle = '#e0b050';
    g.fillRect(22, 25, 20, 18);
    g.fillStyle = '#2a1814';
    g.fillRect(25, 28, 14, 12);
    g.fillStyle = accent;
    g.fillRect(26, 29, 12, 10);
    g.fillStyle = '#ffffff';
    g.fillRect(28, 31, 4, 4);
  } else {
    // 大型亮金色門環＋門板中央徽記（遠遠看就非常清楚是可開的門）
    g.fillStyle = '#24140f';
    g.fillRect(25, 27, 14, 14);
    g.fillStyle = '#e0b050';
    g.fillRect(26, 28, 12, 12);
    g.fillStyle = '#5a321d';
    g.fillRect(29, 31, 6, 6);
    g.fillStyle = '#fff3b0';
    g.fillRect(27, 29, 10, 2);
    // 右側拉手
    g.fillStyle = '#ffd86b';
    g.fillRect(46, 30, 5, 9);
    g.fillStyle = '#ffffff';
    g.fillRect(47, 31, 2, 3);
  }

  // 門縫下方暖色微光（提示門後有路）
  g.fillStyle = 'rgba(255, 216, 107, 0.55)';
  g.fillRect(9, 62, 46, 2);
  return c;
}

function makeExitPortalTex(frame: number): HTMLCanvasElement {
  const [c, g] = createCanvas(TEX_SIZE, TEX_SIZE);
  drawBrickBase(g, false, false);
  // 華麗金色拱門＋深淵漩渦傳送門
  g.fillStyle = '#24140f';
  g.fillRect(10, 10, 44, 54);
  g.fillStyle = '#e0b050';
  g.fillRect(12, 12, 40, 52);
  g.fillStyle = '#211240';
  g.fillRect(16, 16, 32, 48);
  const pulse = frame % 2 === 0;
  g.fillStyle = pulse ? '#6640b8' : '#8555e0';
  g.fillRect(20, 20, 24, 40);
  g.fillStyle = pulse ? '#5ef2ff' : '#ffd86b';
  g.fillRect(25, 25, 14, 30);
  g.fillStyle = '#ffffff';
  g.fillRect(29, 31, 6, 18);
  // 頂部發光 EXIT 標牌
  g.fillStyle = '#24140f';
  g.fillRect(14, 2, 36, 9);
  g.fillStyle = '#ffd86b';
  g.fillRect(16, 4, 32, 5);
  g.fillStyle = '#24140f';
  g.fillRect(20, 5, 24, 3);
  g.fillStyle = '#7be8ff';
  g.fillRect(22, 6, 20, 1);
  return c;
}

function makeTorchWallTex(base: HTMLCanvasElement, frame: number): HTMLCanvasElement {
  const [c, g] = createCanvas(TEX_SIZE, TEX_SIZE);
  g.drawImage(base, 0, 0);
  // 雙層暖橘火把光暈
  g.fillStyle = 'rgba(255, 165, 55, 0.16)';
  g.fillRect(12, 6, 40, 36);
  g.fillStyle = 'rgba(255, 200, 90, 0.22)';
  g.fillRect(20, 10, 24, 22);
  // 鍛鐵壁掛架與木火把柄
  g.fillStyle = '#24140f';
  g.fillRect(28, 28, 8, 20);
  g.fillStyle = '#7a4530';
  g.fillRect(30, 28, 4, 17);
  g.fillStyle = '#4e5263';
  g.fillRect(26, 28, 12, 4);
  g.fillStyle = '#e0b050';
  g.fillRect(27, 29, 10, 2);
  // 跳動像素火焰
  const dy = frame % 2 === 0 ? 0 : 2;
  g.fillStyle = '#ff5e14';
  g.fillRect(26, 15 + dy, 12, 13);
  g.fillStyle = '#ffba26';
  g.fillRect(28, 11 + dy, 8, 15);
  g.fillStyle = '#fff5a8';
  g.fillRect(30, 17 + dy, 4, 8);
  return c;
}

// ---------------- 奇幻怪物像素精靈（乾淨深棕描邊，與公會畫風統一）

function makeSlimeSprite(frame: number): HTMLCanvasElement {
  const [c, g] = createCanvas(24, 24);
  const sq = frame % 2 === 0 ? 0 : 1;
  const px = (col: string, x: number, y: number, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  px('#2a1914', 4 - sq, 11 + sq, 16 + sq * 2, 10 - sq);
  px('#2a1914', 6, 8 + sq, 12, 4);
  px('#38a852', 5 - sq, 12 + sq, 14 + sq * 2, 8 - sq);
  px('#5ed468', 7, 9 + sq, 10, 6);
  px('#b8ff9e', 8, 10 + sq, 3, 2);
  // 可愛但兇巴巴的眼睛
  px('#2a1914', 8, 14 + sq, 2, 2);
  px('#2a1914', 14, 14 + sq, 2, 2);
  px('#fff6d6', 8, 14 + sq, 1, 1);
  px('#fff6d6', 14, 14 + sq, 1, 1);
  return c;
}

function makeGoblinSprite(frame: number): HTMLCanvasElement {
  const [c, g] = createCanvas(24, 24);
  const step = frame % 2 === 0 ? 0 : 1;
  const px = (col: string, x: number, y: number, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  // 尖耳朵與綠頭
  px('#2a1914', 4, 5, 16, 8);
  px('#5fa83b', 5, 6, 14, 6);
  px('#7cc74e', 7, 5, 10, 7);
  // 紅眼
  px('#2a1914', 8, 8, 2, 2);
  px('#2a1914', 14, 8, 2, 2);
  px('#ff4d4d', 9, 8, 1, 1);
  px('#ff4d4d', 14, 8, 1, 1);
  // 皮甲身體
  px('#2a1914', 6, 12, 12, 8);
  px('#8c5332', 7, 13, 10, 6);
  px('#e0b050', 11, 14, 2, 4);
  // 腳
  px('#2a1914', 7, 20 - step, 3, 3);
  px('#2a1914', 14, 19 + step, 3, 3);
  // 手上短匕首
  px('#d8e2ec', 18, 10 - step, 2, 6);
  px('#e0b050', 17, 15 - step, 4, 2);
  return c;
}

function makeSkeletonSprite(frame: number): HTMLCanvasElement {
  const [c, g] = createCanvas(24, 24);
  const bob = frame % 2 === 0 ? 0 : 1;
  const px = (col: string, x: number, y: number, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  // 頭骨
  px('#2a1914', 7, 3 + bob, 10, 9);
  px('#f0e6d2', 8, 4 + bob, 8, 7);
  px('#2a1914', 9, 6 + bob, 2, 2);
  px('#2a1914', 13, 6 + bob, 2, 2);
  px('#ff9e3d', 10, 6 + bob, 1, 1);
  px('#ff9e3d', 13, 6 + bob, 1, 1);
  // 法師長袍
  px('#2a1914', 5, 11 + bob, 14, 11);
  px('#3d2b4f', 6, 12 + bob, 12, 9);
  px('#e0b050', 11, 12 + bob, 2, 9);
  // 骨頭法杖與紅寶石
  px('#5a3426', 19, 6, 2, 16);
  px('#ff4d4d', 18, 4 - bob, 4, 4);
  px('#ffd86b', 19, 5 - bob, 2, 2);
  return c;
}

function makeGargoyleSprite(frame: number): HTMLCanvasElement {
  const [c, g] = createCanvas(24, 24);
  const wing = frame % 2 === 0 ? 0 : 2;
  const px = (col: string, x: number, y: number, w = 1, h = 1) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  // 展開石翼
  px('#2a1914', 1, 5 + wing, 7, 8);
  px('#2a1914', 16, 5 + wing, 7, 8);
  px('#6c7185', 2, 6 + wing, 5, 6);
  px('#6c7185', 17, 6 + wing, 5, 6);
  // 石像身體與雙角
  px('#2a1914', 7, 4, 10, 17);
  px('#8c92a8', 8, 5, 8, 14);
  px('#b8bfd4', 9, 6, 6, 4);
  px('#ff5252', 9, 8, 2, 2);
  px('#ff5252', 13, 8, 2, 2);
  return c;
}

// ---------------- 道具精靈（優先沿用公會 web/public/guild/assets/Items/ 素材）

function makeKeySprite(color: string): HTMLCanvasElement {
  const [c, g] = createCanvas(16, 16);
  g.fillStyle = '#2a1914';
  g.fillRect(3, 2, 10, 12);
  g.fillStyle = color;
  g.fillRect(5, 3, 6, 5);
  g.fillRect(7, 8, 2, 5);
  g.fillRect(9, 10, 2, 1);
  g.fillRect(9, 12, 2, 1);
  g.fillStyle = '#ffffff';
  g.fillRect(6, 4, 2, 2);
  return c;
}

function makeArmorSprite(): HTMLCanvasElement {
  const [c, g] = createCanvas(16, 16);
  g.fillStyle = '#2a1914';
  g.fillRect(2, 2, 12, 12);
  g.fillStyle = '#6c88b8';
  g.fillRect(3, 3, 10, 10);
  g.fillStyle = '#a8c8f0';
  g.fillRect(4, 4, 4, 8);
  g.fillStyle = '#e0b050';
  g.fillRect(7, 4, 2, 8);
  g.fillRect(4, 7, 8, 2);
  return c;
}

function makeManaCrystalSprite(): HTMLCanvasElement {
  const [c, g] = createCanvas(16, 16);
  g.fillStyle = '#2a1914';
  g.fillRect(5, 2, 6, 12);
  g.fillRect(4, 5, 8, 6);
  g.fillStyle = '#3ca4ff';
  g.fillRect(6, 3, 4, 10);
  g.fillRect(5, 6, 6, 4);
  g.fillStyle = '#b8f0ff';
  g.fillRect(6, 4, 2, 4);
  return c;
}

// ---------------- 第一人稱武器繪製（直接畫到低解析度畫布底部置中）

export function drawFirstPersonWeapon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  weapon: WeaponId,
  anim: number,
  bobPhase: number,
  bobAmount: number,
): void {
  const bobX = Math.cos(bobPhase) * 6 * bobAmount;
  const bobY = Math.abs(Math.sin(bobPhase)) * 5 * bobAmount;
  const cx = Math.round(w / 2 + bobX);
  const baseY = Math.round(h + bobY);

  ctx.save();
  if (weapon === 'sword') {
    // 勇者短劍：平時偏右下斜舉，揮砍時大幅斜切過畫面中央
    const swing = Math.sin(anim * Math.PI);
    const sx = cx + 28 - swing * 66;
    const sy = baseY - 4 - swing * 18;
    ctx.translate(sx, sy);
    ctx.rotate(-0.35 - swing * 1.15);
    // 劍身（乾淨像素描邊）
    ctx.fillStyle = '#2a1914';
    ctx.fillRect(-6, -74, 12, 58);
    ctx.fillStyle = '#c8d6e5';
    ctx.fillRect(-4, -71, 8, 53);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3, -69, 3, 49);
    // 金護手與木握柄
    ctx.fillStyle = '#2a1914';
    ctx.fillRect(-14, -18, 28, 8);
    ctx.fillStyle = '#e0b050';
    ctx.fillRect(-12, -16, 24, 4);
    ctx.fillStyle = '#6b3e26';
    ctx.fillRect(-4, -10, 8, 16);
  } else if (weapon === 'staff') {
    // 烈焰法杖（還原概念圖底部置中紅寶石木杖＋金橘魔法火花）
    const recoil = Math.sin(anim * Math.PI) * 10;
    const sx = cx;
    const sy = baseY + recoil;
    if (anim > 0.35) {
      drawMuzzleStar(ctx, sx, sy - 58, 24 + anim * 14, '#ff7b1a', '#ffd84d', '#ffffff');
    }
    // 木杖身
    ctx.fillStyle = '#2a1914';
    ctx.fillRect(sx - 7, sy - 46, 14, 52);
    ctx.fillStyle = '#7a4530';
    ctx.fillRect(sx - 5, sy - 44, 10, 48);
    ctx.fillStyle = '#a8673d';
    ctx.fillRect(sx - 3, sy - 44, 3, 48);
    // 金環與紅寶石頭
    ctx.fillStyle = '#2a1914';
    ctx.fillRect(sx - 11, sy - 66, 22, 22);
    ctx.fillStyle = '#e0b050';
    ctx.fillRect(sx - 9, sy - 64, 18, 18);
    ctx.fillStyle = '#d9382e';
    ctx.fillRect(sx - 6, sy - 61, 12, 12);
    ctx.fillStyle = '#ff984d';
    ctx.fillRect(sx - 4, sy - 59, 6, 6);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(sx - 3, sy - 58, 3, 3);
  } else if (weapon === 'crossbow') {
    // 秘銀散射弩（對應雙管霰彈槍手感）
    const recoil = Math.sin(anim * Math.PI) * 14;
    const sx = cx;
    const sy = baseY + recoil;
    if (anim > 0.45) {
      drawMuzzleStar(ctx, sx, sy - 48, 28, '#55d8ff', '#fff0a0', '#ffffff');
    }
    // 銀色雙弓臂
    ctx.fillStyle = '#2a1914';
    ctx.fillRect(sx - 44, sy - 44, 88, 12);
    ctx.fillStyle = '#a8c2d8';
    ctx.fillRect(sx - 42, sy - 42, 84, 8);
    ctx.fillStyle = '#e8f4ff';
    ctx.fillRect(sx - 40, sy - 41, 80, 3);
    // 弩身木托與雙箭槽
    ctx.fillStyle = '#2a1914';
    ctx.fillRect(sx - 12, sy - 50, 24, 54);
    ctx.fillStyle = '#7a4530';
    ctx.fillRect(sx - 10, sy - 48, 20, 50);
    ctx.fillStyle = '#e0b050';
    ctx.fillRect(sx - 8, sy - 48, 4, 24);
    ctx.fillRect(sx + 4, sy - 48, 4, 24);
  } else {
    // 雷霆魔導書（展開的雙頁魔法書＋青金雷光）
    const lift = Math.sin(anim * Math.PI) * 10;
    const sx = cx;
    const sy = baseY - lift;
    if (anim > 0.25) {
      drawMuzzleStar(ctx, sx, sy - 56, 34, '#47b8ff', '#a8f0ff', '#ffffff');
    }
    ctx.fillStyle = '#2a1914';
    ctx.fillRect(sx - 34, sy - 42, 68, 44);
    ctx.fillStyle = '#4e2c7a';
    ctx.fillRect(sx - 32, sy - 40, 64, 40);
    // 左右書頁
    ctx.fillStyle = '#f5e6c4';
    ctx.fillRect(sx - 28, sy - 37, 25, 32);
    ctx.fillRect(sx + 3, sy - 37, 25, 32);
    ctx.fillStyle = '#3ca4ff';
    ctx.fillRect(sx - 23, sy - 30, 15, 3);
    ctx.fillRect(sx - 23, sy - 22, 12, 3);
    ctx.fillRect(sx + 8, sy - 30, 15, 3);
    ctx.fillRect(sx + 8, sy - 22, 13, 3);
    ctx.fillStyle = '#e0b050';
    ctx.fillRect(sx - 2, sy - 39, 4, 36);
  }
  ctx.restore();
}

function drawMuzzleStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  outer: string,
  mid: string,
  core: string,
): void {
  const s = Math.round(r);
  ctx.fillStyle = outer;
  ctx.fillRect(x - s, y - 4, s * 2, 8);
  ctx.fillRect(x - 4, y - s, 8, s * 2);
  ctx.fillRect(x - Math.round(s * 0.65), y - Math.round(s * 0.65), Math.round(s * 1.3), Math.round(s * 1.3));
  ctx.fillStyle = mid;
  const m = Math.round(s * 0.6);
  ctx.fillRect(x - m, y - 3, m * 2, 6);
  ctx.fillRect(x - 3, y - m, 6, m * 2);
  ctx.fillStyle = core;
  ctx.fillRect(x - 5, y - 5, 10, 10);
}

// ---------------- 貼圖庫管理器

export class DungeonTextures {
  readonly walls: Record<number, HTMLCanvasElement[]> = {};
  readonly torchWalls: HTMLCanvasElement[] = [];
  readonly enemies: Record<Exclude<EnemyKind, 'fallen_hero'>, HTMLCanvasElement[]> = {
    slime: [makeSlimeSprite(0), makeSlimeSprite(1)],
    goblin: [makeGoblinSprite(0), makeGoblinSprite(1)],
    skeleton: [makeSkeletonSprite(0), makeSkeletonSprite(1)],
    gargoyle: [makeGargoyleSprite(0), makeGargoyleSprite(1)],
  };
  readonly keySprites = {
    red: makeKeySprite('#ff5252'),
    blue: makeKeySprite('#4fa8ff'),
    gold: makeKeySprite('#ffd84d'),
  };
  readonly armorSprite = makeArmorSprite();
  readonly manaSprite = makeManaCrystalSprite();
  private fallenCache = new Map<string, HTMLCanvasElement>();

  constructor() {
    const [stone, sg] = createCanvas(TEX_SIZE, TEX_SIZE);
    drawBrickBase(sg, false, false);
    const [moss, mg] = createCanvas(TEX_SIZE, TEX_SIZE);
    drawBrickBase(mg, true, false);
    const [rune, rg] = createCanvas(TEX_SIZE, TEX_SIZE);
    drawBrickBase(rg, false, true);

    this.walls[1] = [stone];
    this.walls[2] = [moss];
    this.walls[3] = [rune];
    this.walls[4] = [makeDoorTex(null)];
    this.walls[5] = [makeDoorTex('#ff4d4d')];
    this.walls[6] = [makeDoorTex('#4fa8ff')];
    this.walls[7] = [makeDoorTex('#ffd84d')];
    this.walls[8] = [makeExitPortalTex(0), makeExitPortalTex(1)];

    this.torchWalls = [makeTorchWallTex(stone, 0), makeTorchWallTex(stone, 1)];
  }

  getWall(tile: TileType, hasTorch: boolean, time: number): HTMLCanvasElement {
    const frame = Math.floor(time * 6) % 2;
    const fallback = this.walls[1]![0]!;
    if (hasTorch && (tile === 1 || tile === 2)) return this.torchWalls[frame] ?? fallback;
    const list = this.walls[tile] ?? this.walls[1]!;
    return list[frame % list.length] ?? fallback;
  }

  getPickupSprite(kind: PickupKind): HTMLImageElement | HTMLCanvasElement {
    if (kind === 'hp') return sheet('potion') ?? this.armorSprite;
    if (kind === 'mp') return this.manaSprite;
    if (kind === 'armor') return this.armorSprite;
    if (kind === 'key_red') return this.keySprites.red;
    if (kind === 'key_blue') return this.keySprites.blue;
    if (kind === 'key_gold') return this.keySprites.gold;
    if (kind === 'chest_crossbow' || kind === 'chest_grimoire') return sheet('bigChest') ?? sheet('chest') ?? this.armorSprite;
    return sheet('chest') ?? this.armorSprite;
  }

  /** 把勇者雕像園停用／已離開帳號的角色精靈加上青紫幽靈墮落光環，快取回傳。 */
  getFallenHeroSprite(spriteName: string, frame: number): HTMLCanvasElement {
    const f = frame % 2;
    const key = `${spriteName}:${f}`;
    const cached = this.fallenCache.get(key);
    if (cached) return cached;

    const [c, g] = createCanvas(24, 24);
    const img = image(charUrl(spriteName));
    if (!img) {
      // 尚未載完先退回石像鬼外型（載完後下一幀自動重繪）
      return this.enemies.gargoyle[f] ?? this.enemies.gargoyle[0]!;
    }

    // 先畫外圈青紫幽靈光暈
    const [tmp, tg] = createCanvas(16, 16);
    tg.drawImage(img, 0, f * 16, 16, 16, 0, 0, 16, 16);
    const data = tg.getImageData(0, 0, 16, 16);

    // 轉換成青紫幽靈色調（保留明暗層次與像素輪廓）
    for (let i = 0; i < data.data.length; i += 4) {
      const a = data.data[i + 3] ?? 0;
      if (a < 20) continue;
      const r0 = data.data[i] ?? 0;
      const g0 = data.data[i + 1] ?? 0;
      const b0 = data.data[i + 2] ?? 0;
      const lum = (0.3 * r0 + 0.59 * g0 + 0.11 * b0) / 255;
      data.data[i] = Math.round(75 + lum * 130); // R
      data.data[i + 1] = Math.round(135 + lum * 115); // G
      data.data[i + 2] = Math.round(215 + lum * 40); // B
      data.data[i + 3] = 245;
    }
    tg.putImageData(data, 0, 0);

    // 畫 1px 青藍光暈描邊
    g.save();
    g.globalAlpha = 0.65;
    g.filter = 'drop-shadow(0 0 2px #4cf2ff) drop-shadow(0 0 3px #9a6bff)';
    g.drawImage(tmp, 4, 5, 16, 16);
    g.restore();
    // 內部清晰像素本體
    g.drawImage(tmp, 4, 5, 16, 16);
    // 發光紫紅眼點綴（帶一點墮落感）
    g.fillStyle = '#ff6be6';
    g.fillRect(10, 10, 1, 1);
    g.fillRect(13, 10, 1, 1);

    this.fallenCache.set(key, c);
    return c;
  }
}
