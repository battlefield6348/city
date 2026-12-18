// 公會地下城（S190）的畫布繪製：地牢背景、角色（Ninja Adventure 的左右兩欄）、敵人、道具、掉落、特效、HUD。
// 畫在 VIEW_W × VIEW_H 的小畫布上，CSS 整數倍放大（imageSmoothing 關掉保留像素感）。
import { image } from '../art';
import { ninjaCharacterURL, NINJA_AVATARS } from '@/pixelArt/ninjaAdventure';
import { avatarOf } from '@/city/avatars';
import { SPECIALS, SPECIAL_LABEL, VARIANT_LABEL, isBoss, type Special } from './rules';
import { VIEW_H, VIEW_W, attacking, type Act } from './sim';
import { ENEMY_KINDS, FOOD, type PlayerWire } from './wire';
import { SHOT_KIND, myKills, s, teammates, type Fx } from './session';
import { personName } from '../store';

const A = import.meta.env.BASE_URL + 'guild/assets';
const GROUND = 104; // 地面帶最上緣（y = 0 的螢幕位置）
const ENEMY_SPRITE = { grunt: 'NinjaGray', thrower: 'Villager3', brute: 'GladiatorBlue', boss: 'RedGladiator' } as const;
const SCROLL: Record<Special, string> = { fire: 'ScrollFire', thunder: 'ScrollThunder', whirl: 'ScrollPlant', shield: 'ScrollIce' };
const STONE = [[1, 13], [1, 14], [6, 14], [6, 13]] as const;
const TINTS = ['none', 'hue-rotate(160deg) saturate(0.8)', 'hue-rotate(260deg)', 'hue-rotate(60deg) brightness(0.85)', 'grayscale(0.6) brightness(0.8)'];

const img = (path: string) => image(`${A}/${path}`) as HTMLImageElement | null;
const sx = (x: number) => Math.round(x - s.view);
const sy = (y: number, z = 0) => Math.round(GROUND + y - z);

function row(a: Act, t: number): number {
  if (attacking(a)) return 4;
  if (a === 'jump') return 5;
  if (a === 'walk') return Math.floor(t * 8) % 4;
  return 0;
}

function sprite(ctx: CanvasRenderingContext2D, name: string, x: number, y: number, z: number, face: number, act: Act, t: number, scale = 1, alpha = 1) {
  const im = image(ninjaCharacterURL(name)) as HTMLImageElement | null;
  const px = sx(x), py = sy(y, z);
  // 影子
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(px, sy(y), 6 * scale, 2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!im) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const size = 16 * scale;
  if (act === 'down') {
    // 倒地：側躺
    ctx.translate(px, py - 3);
    ctx.rotate((face > 0 ? -1 : 1) * Math.PI / 2);
    ctx.drawImage(im, 0, 0, 16, 16, -8, -8, 16, 16);
  } else {
    ctx.drawImage(im, (face > 0 ? 3 : 2) * 16, row(act, t) * 16, 16, 16, px - size / 2, py - size + 1, size, size);
  }
  ctx.restore();
}

const avatarSprite = (av: string | null, user: number) => NINJA_AVATARS[avatarOf({ id: user, avatar: av })];

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, ratio: number, color: string) {
  ctx.fillStyle = '#1a1010';
  ctx.fillRect(x - 1, y - 1, w + 2, 4);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, ratio)) * w, 2);
}

function text(ctx: CanvasRenderingContext2D, str: string, x: number, y: number, color = '#fff', align: CanvasTextAlign = 'center') {
  ctx.font = '8px Cubic11, monospace';
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  // 畫布是實際解析度（main.ts 的 scale），描邊用細線，字才清楚
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.8;
  ctx.strokeStyle = '#000';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function bubble(ctx: CanvasRenderingContext2D, str: string, x: number, y: number) {
  ctx.font = '8px Cubic11, monospace';
  const w = Math.ceil(ctx.measureText(str).width) + 8;
  const bx = Math.max(2, Math.min(VIEW_W - w - 2, x - w / 2));
  ctx.fillStyle = '#fff8e0';
  ctx.fillRect(bx, y - 12, w, 12);
  ctx.strokeStyle = '#3a2416';
  ctx.strokeRect(bx + 0.5, y - 11.5, w - 1, 11);
  ctx.fillStyle = '#3a2416';
  ctx.textAlign = 'left';
  ctx.fillText(str, bx + 4, y - 3);
}

function background(ctx: CanvasRenderingContext2D) {
  const cam = s.view;
  ctx.fillStyle = '#20161a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.filter = TINTS[Math.floor(Math.max(0, (s.world?.s ?? 1) - 1) / 5) % TINTS.length]!;
  // 牆：深色石磚、每 64 像素一支火把
  const off = Math.floor(cam) % 16;
  for (let x = -off; x < VIEW_W; x += 16) {
    for (let y = 40; y < GROUND - 8; y += 8) {
      const k = (Math.floor((x + cam) / 16) + y / 8) % 2;
      ctx.fillStyle = k ? '#4a3a44' : '#54424c';
      ctx.fillRect(x + (y / 8) % 2 * 8, y, 15, 7);
    }
  }
  ctx.fillStyle = '#2c2026';
  ctx.fillRect(0, GROUND - 8, VIEW_W, 8);
  const toff = Math.floor(cam) % 64;
  for (let x = 32 - toff; x < VIEW_W + 32; x += 64) {
    ctx.fillStyle = '#6a4a2a';
    ctx.fillRect(x, 66, 2, 10);
    ctx.fillStyle = (Math.floor(s.time * 6 + x) % 2) ? '#ffb03a' : '#ff7a2a';
    ctx.fillRect(x - 1, 62, 4, 5);
  }
  // 地板：公會大廳同一組石磚
  const floor = image(`${A}/Backgrounds/Tilesets/Interior/TilesetInteriorFloor.png`) as HTMLImageElement | null;
  for (let x = -off; x < VIEW_W; x += 16) {
    for (let y = GROUND - 8; y < VIEW_H; y += 16) {
      const tx = Math.floor((x + cam) / 16), ty = y / 16;
      const [cx, cy] = STONE[Math.abs(tx * 7 + Math.floor(ty) * 13) % STONE.length]!;
      if (floor) ctx.drawImage(floor, cx * 16, cy * 16, 16, 16, x, y, 16, 16);
      else { ctx.fillStyle = '#6a6a72'; ctx.fillRect(x, y, 16, 16); }
    }
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, GROUND - 8, VIEW_W, 3);
}

interface Drawable { y: number; draw(): void }

// ---------------------------------------------------------------- 特效（素材包的像素特效圖＋對齊像素格的方塊，逐格換畫面，不用平滑的形狀）

const FX_SHEET = {
  spark: { path: 'FX/Particle/Spark.png', fw: 10, fh: 8, frames: 7, fps: 14 },
  leaf: { path: 'FX/Particle/Leaf.png', fw: 12, fh: 7, frames: 6, fps: 10 },
  dust: { path: 'FX/Smoke/SmokeCircular/SpriteSheet.png', fw: 30, fh: 14, frames: 8, fps: 13 },
  smoke: { path: 'FX/Smoke/Smoke/SpriteSheet.png', fw: 32, fh: 32, frames: 6, fps: 12 },
  magic: { path: 'FX/Magic/Spark/SpriteSheet.png', fw: 32, fh: 32, frames: 5, fps: 12 },
  circle: { path: 'FX/Magic/Circle/SpriteSheetSpark.png', fw: 32, fh: 32, frames: 6, fps: 12 },
} as const;
type Sheet = (typeof FX_SHEET)[keyof typeof FX_SHEET];

/** 橫向條帶的特效圖，中心在 (x, y)；播完回 false（loop 時一直循環）。 */
function strip(ctx: CanvasRenderingContext2D, sh: Sheet, t: number, x: number, y: number, scale = 1, loop = false, frame?: number): boolean {
  let f = frame ?? Math.floor(t * sh.fps);
  if (loop || frame !== undefined) f %= sh.frames;
  else if (f >= sh.frames) return false;
  const im = img(sh.path);
  if (!im) return true;
  const w = sh.fw * scale, h = sh.fh * scale;
  ctx.drawImage(im, f * sh.fw, 0, sh.fw, sh.fh, Math.round(x - w / 2), Math.round(y - h / 2), Math.round(w), Math.round(h));
  return true;
}

const block = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
};

// 一團像素火焰：0～3 格越燒越高、會晃，之後變煙
function flame(ctx: CanvasRenderingContext2D, x: number, y: number, age: number, k: number) {
  const f = Math.floor(age * 12);
  if (f < 0) return;
  if (f >= 4) { strip(ctx, FX_SHEET.smoke, age - 4 / 12, x, y - 8, 0.5); return; }
  const u = 2; // 每個「像素」2×2，跟角色的像素一樣大
  const h = [2, 4, 5, 3][f]!, wob = (f + k) % 2 ? u : 0;
  block(ctx, x - 3 * u, y - u, 6 * u, u, '#a8261c');
  block(ctx, x - 2 * u + wob, y - (1 + h) * u, 4 * u, h * u, '#e8501c');
  block(ctx, x - u - wob, y - (2 + h) * u, 2 * u, (h - 1) * u, '#ff9a2a');
  block(ctx, x - wob, y - (3 + h) * u, u, Math.max(1, h - 2) * u, '#ffe14a');
}

// 一道像素閃電：從畫面上緣用 2×2 方塊鋸齒往下打到 (x, y)
function bolt(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  let cx = x;
  for (let yy = 36; yy < y; yy += 4) {
    cx += ((Math.floor(seed + yy) * 7919) % 5) - 2;
    cx = Math.max(x - 8, Math.min(x + 8, cx));
    block(ctx, cx - 1, yy, 3, 4, '#ffe14a');
    block(ctx, cx, yy, 1, 4, '#ffffff');
  }
}

// 丟出去的箱子、罐子：地上一塊影子、本體每 1/12 秒轉 90 度（像素圖不轉任意角度），後面拖兩個淡淡的殘影
// 豪火球：一顆方塊拼的大火球（外紅、中橙、芯黃，邊緣跳動），後面拖幾顆火星
function fireball(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, t: number, dir: number) {
  const cx = sx(x), cy = sy(y, z) - 6, f = Math.floor(t * 12) % 2;
  block(ctx, cx - 7, sy(y) - 1, 14, 2, 'rgba(0,0,0,0.28)');
  for (let i = 1; i <= 3; i++) block(ctx, cx - dir * (8 + i * 5), cy - 1 + ((i + f) % 2) * 2, 4 - i, 4 - i, i % 2 ? '#ff9a2a' : '#e8501c');
  block(ctx, cx - 8, cy - 6 - f, 16, 12 + f * 2, '#a8261c');
  block(ctx, cx - 6, cy - 8, 12, 16, '#a8261c');
  block(ctx, cx - 6, cy - 5, 12, 10, '#e8501c');
  block(ctx, cx - 4 + dir, cy - 3, 8, 6, '#ff9a2a');
  block(ctx, cx - 2 + dir * 2, cy - 2, 4, 4, '#ffe14a');
}

function thrown(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, k: number, t: number, house: HTMLImageElement | null, element: HTMLImageElement | null) {
  const dir = Math.sign(k);
  if (Math.abs(k) === SHOT_KIND.star) return star(ctx, x, y, z, t, dir);
  if (Math.abs(k) === SHOT_KIND.fireball) return fireball(ctx, x, y, z, t, dir);
  const [sheet, cx, cy] = Math.abs(k) === SHOT_KIND.crate ? [house, 19, 15] : [element, 2, 9];
  block(ctx, sx(x) - 5, sy(y) - 1, 10, 2, 'rgba(0,0,0,0.28)');
  if (!sheet) return;
  const turn = Math.floor(t * 12) % 4;
  for (const [back, alpha] of [[14, 0.2], [7, 0.4], [0, 1]] as const) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(sx(x) - back * dir, sy(y, z) - 6);
    ctx.rotate((dir * turn * Math.PI) / 2);
    ctx.drawImage(sheet, cx * 16, cy * 16, 16, 16, -8, -8, 16, 16);
    ctx.restore();
  }
}

// 飛鏢（手裡劍）：2×2 方塊拼的四角星，逐格轉 45 度，後面一道淡淡的殘影
function star(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, t: number, dir: number) {
  const px = sx(x), py = sy(y, z) - 6, diag = Math.floor(t * 16) % 2;
  block(ctx, px - 3, sy(y) - 1, 6, 2, 'rgba(0,0,0,0.25)');
  ctx.save();
  ctx.globalAlpha = 0.35;
  block(ctx, px - dir * 8 - 3, py - 1, 6, 2, '#b8c4d0');
  ctx.restore();
  const arms: [number, number][] = diag ? [[-4, -4], [2, -4], [-4, 2], [2, 2]] : [[-1, -5], [-1, 3], [-5, -1], [3, -1]];
  for (const [ax, ay] of arms) block(ctx, px + ax, py + ay, 2, 2, '#9aa6b4');
  block(ctx, px - 2, py - 2, 4, 4, '#dfe6ee');
  block(ctx, px - 1, py - 1, 2, 2, '#4a5260');
}

// 敵人丟的石頭：2×2 方塊拼的小石頭，亮面跟著翻，地上一塊影子
function pebble(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, t: number) {
  const px = sx(x), py = sy(y, z) - 4, f = Math.floor(t * 12) % 2;
  block(ctx, px - 3, sy(y) - 1, 6, 2, 'rgba(0,0,0,0.28)');
  block(ctx, px - 3, py - 2, 6, 5, '#4a4a52');
  block(ctx, px - 2, py - 3, 4, 6, '#4a4a52');
  block(ctx, px - 2, py - 2, 4, 4, '#8a8a92');
  block(ctx, f ? px : px - 2, f ? py : py - 2, 2, 2, '#c8c8d0');
}

function drawFx(ctx: CanvasRenderingContext2D, fx: Fx) {
  const x = sx(fx.x), ground = sy(fx.y), t = fx.t;
  switch (fx.kind) {
    case 'num': // 扣血數字：往上飄、最後淡掉
      ctx.save();
      ctx.globalAlpha = Math.min(1, (0.9 - t) * 4);
      text(ctx, fx.range < 0 ? `+${-fx.range}` : `-${fx.range}`, x, ground - (fx.h ?? 28) - t * 24, fx.color);
      ctx.restore();
      break;
    case 'hit':
      strip(ctx, FX_SHEET.spark, t, x, ground - 10, 1.5);
      break;
    case 'break': {
      // 砸中：一團煙，加四片碎屑往外噴再落下（箱子木頭色、罐子陶土色）
      if (fx.range === SHOT_KIND.star) { strip(ctx, FX_SHEET.spark, t, x, ground - 10, 1.5); break; }
      strip(ctx, FX_SHEET.smoke, t, x, ground - 10, 0.7);
      const [c1, c2] = fx.range === SHOT_KIND.crate ? ['#a8703a', '#6a4422'] : ['#e07a3a', '#8a3a1a'];
      for (let i = 0; i < 4; i++) {
        const vx = (i - 1.5) * 26 + fx.face * 10, vy = -50 - (i % 2) * 20;
        const cx = x + vx * t, cy = ground - 10 + vy * t + 160 * t * t;
        if (cy < ground) block(ctx, cx, cy, 2, 2, i % 2 ? c1 : c2);
      }
      break;
    }
    case 'fire': { // 爆炎、豪火球爆炸：身邊一圈火團往外竄
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4, r = fx.range * Math.min(1, t * 5);
        flame(ctx, x + Math.cos(a) * r, ground + Math.sin(a) * r * 0.4, t - (k % 2) * 0.04, k);
      }
      break;
    }
    case 'thunder': {
      const f = Math.floor(t * 12);
      if (!fx.v) { // 雷閃：起點到停止點一道鋸齒電光，沿路冒光點
        if (f < 6 && f !== 3) for (let i = 0; i * 4 < fx.range; i++) {
          const jy = ((i * 7 + f * 3) % 5) - 2;
          block(ctx, x + fx.face * i * 4, ground - 10 + jy, 4, 2, i % 3 ? '#fff6c0' : '#ffe040');
        }
        for (let i = 0; i <= fx.range; i += 32) strip(ctx, FX_SHEET.magic, t - 0.05, x + fx.face * i, ground - 10);
        break;
      }
      if (f < 2) { ctx.save(); ctx.globalAlpha = f ? 0.15 : 0.3; block(ctx, 0, 0, VIEW_W, VIEW_H, '#fff6c0'); ctx.restore(); }
      for (const [i, [px, py]] of (fx.pts ?? []).entries()) {
        if (f < 5 && f !== 2) bolt(ctx, sx(px), sy(py) - 8, i * 13 + f); // 第 3 格熄一下，像閃電在閃
        strip(ctx, FX_SHEET.magic, t - 0.05, sx(px), sy(py) - 10);
      }
      break;
    }
    case 'whirl': {
      if (fx.v) { // 狂風：從人往兩邊掃出去的塵圈與樹葉
        const r = fx.range * Math.min(1, t * 3);
        for (const d of [-1, 1]) for (let i = 0; i < 4; i++) {
          const px = x + d * r * (1 - i * 0.2), py = ground - 4 - ((i * 9) % 20);
          strip(ctx, FX_SHEET.dust, t, px, ground - 2, 1);
          strip(ctx, FX_SHEET.leaf, t, px, py, 1, true, Math.floor(t * 10) + i);
        }
        break;
      }
      strip(ctx, FX_SHEET.dust, t, x, ground - 4, Math.max(1, Math.round((fx.range * 2) / 30)));
      const r = fx.range * Math.min(1, t * 4);
      for (let i = 0; i < 6; i++) {
        const a = t * 14 + (i * Math.PI) / 3;
        strip(ctx, FX_SHEET.leaf, t, x + Math.cos(a) * r, ground - 8 + Math.sin(a) * r * 0.35, 1, true, Math.floor(t * 10) + i);
      }
      break;
    }
    case 'shield':
      if (fx.v) { strip(ctx, FX_SHEET.magic, t, x, ground - 14, 1.5); break; } // 治癒
      strip(ctx, FX_SHEET.circle, t, x, ground - 8, 1.2);
      break;
  }
}

export function draw(ctx: CanvasRenderingContext2D) {
  ctx.imageSmoothingEnabled = false;
  background(ctx);
  const w = s.world;
  if (!w) {
    text(ctx, '等房主開局…', VIEW_W / 2, VIEW_H / 2);
    return;
  }
  const t = s.time;
  const list: Drawable[] = [];
  const house = image(`${A}/Backgrounds/Tilesets/TilesetHouse.png`) as HTMLImageElement | null;
  const element = image(`${A}/Backgrounds/Tilesets/TilesetElement.png`) as HTMLImageElement | null;
  for (const [, k, x, y] of w.pr) {
    list.push({ y, draw: () => {
      const [sheet, cx, cy] = k === 0 ? [house, 16, 15] : k === 1 ? [house, 19, 15] : [element, 2, 9];
      if (sheet) ctx.drawImage(sheet, cx * 16, cy * 16, 16, 16, sx(x) - 8, sy(y) - 14, 16, 16);
    } });
  }
  for (const [, k, x, y, owner] of w.d) {
    if (owner !== s.me && owner !== -1) continue; // 別人的卷軸看不到
    list.push({ y, draw: () => {
      const bob = Math.sin(t * 5) * 1.5;
      const im = k === FOOD ? img('Items/Food/Onigiri.png') : img(`Items/Scroll/${SCROLL[SPECIALS[k]!]}.png`);
      if (im) ctx.drawImage(im, sx(x) - im.width / 2, sy(y) - im.height - 2 + bob);
    } });
  }
  for (const e of w.e) {
    const [, k, x, y, z, hp, maxHp, face, wind] = e;
    const kind = ENEMY_KINDS[k]!;
    const boss = kind === 'boss';
    list.push({ y, draw: () => {
      sprite(ctx, ENEMY_SPRITE[kind], x, y, z, face, wind ? 'atk1' : 'walk', t + x * 0.01, boss ? 2 : 1);
      if (wind) text(ctx, '!', sx(x), sy(y, z) - (boss ? 34 : 18), '#ff5050');
      if (!boss) bar(ctx, sx(x) - 8, sy(y, z) - 19, 16, hp / maxHp, '#e04848');
    } });
  }
  for (const [x, y, z] of w.sh) list.push({ y, draw: () => pebble(ctx, x, y, z, t) });
  const drawPlayer = (p: PlayerWire, user: number, name: string, mine: boolean, bubbleText: string | null) => {
    list.push({ y: p.y, draw: () => {
      const ghost = p.l === 'ghost';
      const z = ghost ? 6 + Math.sin(t * 3 + p.x) * 2 : p.z;
      sprite(ctx, avatarSprite(p.av, user), p.x, p.y, z, p.f, ghost ? 'idle' : p.l === 'down' ? 'down' : p.a, t, 1, ghost ? 0.45 : 1);
      if (p.held) {
        const [sheet, cx, cy] = p.held === 1 ? [house, 19, 15] : [element, 2, 9];
        if (sheet) ctx.drawImage(sheet, cx * 16, cy * 16, 16, 16, sx(p.x) - 8, sy(p.y, z) - 28, 16, 16);
      }
      if (p.sh) strip(ctx, FX_SHEET.circle, t, sx(p.x), sy(p.y, z) - 8, 1, true);
      text(ctx, name, sx(p.x), sy(p.y, z) - 20, mine ? '#ffe680' : '#fff');
      if (p.l === 'down') {
        text(ctx, mine ? `倒地 ${Math.ceil(s.f.downT)}` : '倒地！按住 E 救', sx(p.x), sy(p.y) - 26, '#ff8080');
      }
      if (p.rv) bar(ctx, sx(p.x) - 10, sy(p.y, z) + 4, 20, p.rv, '#7ee08a');
      for (const [px, py, pz, k] of p.pj ?? []) thrown(ctx, px, py, pz, k, t, house, element);
      if (bubbleText) bubble(ctx, bubbleText, sx(p.x), sy(p.y, z) - 28);
    } });
  };
  for (const c of s.members) {
    if (c === s.me) continue;
    const peer = s.peers.get(c);
    if (!peer?.p) continue;
    drawPlayer(peer.p, peer.user, personName(peer.user), false, peer.bubble && peer.bubble.until > t ? peer.bubble.text : null);
  }
  // 隊友在畫面外：邊緣標名字與方向（倒地的紅字，才知道要回去救）
  for (const m of [...teammates('up'), ...teammates('down')]) {
    const x = sx(m.p!.x);
    if (x >= 0 && x <= VIEW_W) continue;
    const left = x < 0;
    text(ctx, `${left ? '◀ ' : ''}${personName(m.user)}${left ? '' : ' ▶'}`, left ? 4 : VIEW_W - 4, GROUND - 4, m.p!.l === 'down' ? '#ff8080' : '#d8c8b0', left ? 'left' : 'right');
  }
  const f = s.f;
  drawPlayer({ x: f.x, y: f.y, z: f.z, f: f.face, a: f.act, hp: f.hp, mh: s.stats.maxHp, l: f.life, av: s.avatar, sp: null, sh: f.shieldT > 0 ? 1 : undefined, held: f.held === 'crate' ? 1 : f.held === 'rock' ? 2 : 0, rv: s.reviveT ? s.reviveT / 2 : undefined, pj: s.myShots.map((x) => [x.x, x.y, x.z, SHOT_KIND[x.kind] * Math.sign(x.vx)]) },
    s.myUser, '我', true, s.bubble && s.bubble.until > t ? s.bubble.text : null);
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();
  for (const fx of s.fx) drawFx(ctx, fx);
  hud(ctx);
}

function hud(ctx: CanvasRenderingContext2D) {
  const w = s.world!;
  // 左上：每個人的血與絕招
  const rows = [{ name: '我', hp: s.f.hp, mh: s.stats.maxHp, sp: s.f.special, l: s.f.life }, ...s.members.filter((c) => c !== s.me).map((c) => {
    const p = s.peers.get(c);
    return { name: p ? personName(p.user) : '…', hp: p?.p?.hp ?? 0, mh: p?.p?.mh ?? 100, sp: p?.p?.sp ?? null, l: p?.p?.l ?? 'up' };
  })];
  rows.forEach((r, i) => {
    const y = 6 + i * 12;
    text(ctx, r.name.slice(0, 6), 4, y + 6, r.l === 'ghost' ? '#999' : '#fff', 'left');
    bar(ctx, 44, y + 1, 50, r.hp / r.mh, r.l === 'up' ? '#5ccf6a' : r.l === 'down' ? '#e0a040' : '#666');
    if (r.sp) { const im = img(`Items/Scroll/${SCROLL[r.sp]}.png`); if (im) ctx.drawImage(im, 98, y - 3, 10, 10); }
  });
  // 右上：段數、擊倒、連擊
  text(ctx, w.ph === 'wait' ? '暖身區（道具無限補充）' : `第 ${w.s} 段${isBoss(w.s) ? ' 👑BOSS' : ''}`, VIEW_W - 4, 12, '#ffe680', 'right');
  text(ctx, `擊倒 ${myKills()}  連擊 ${s.combo}`, VIEW_W - 4, 23, '#fff', 'right');
  if (s.f.special) text(ctx, `C：${SPECIAL_LABEL[s.f.special].split(' ')[0]} ${VARIANT_LABEL[s.f.special][s.f.variant]}（S 換招）`, VIEW_W - 4, 34, '#9fe0ff', 'right');
  const boss = w.e.find((e) => ENEMY_KINDS[e[1]] === 'boss');
  if (boss) { text(ctx, 'BOSS', VIEW_W / 2, VIEW_H - 12, '#ff8080'); bar(ctx, VIEW_W / 2 - 60, VIEW_H - 8, 120, boss[5] / boss[6], '#e04848'); }
  if (w.ph === 'go' && Math.floor(s.time * 2) % 2) text(ctx, 'GO →', VIEW_W - 30, GROUND - 14, '#ffe680');
  if (s.f.life === 'ghost') text(ctx, '👻 你變成幽靈了，下一段重生', VIEW_W / 2, 52, '#ccc');
  if (s.f.life === 'up' && teammates('down').some((m) => Math.abs(m.p!.x - s.f.x) < 22)) text(ctx, '按住 E 救人', VIEW_W / 2, 52, '#7ee08a');
}
