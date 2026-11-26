// 公會地下城（S190）的畫布繪製：地牢背景、角色（Ninja Adventure 的左右兩欄）、敵人、道具、掉落、特效、HUD。
// 畫在 VIEW_W × VIEW_H 的小畫布上，CSS 整數倍放大（imageSmoothing 關掉保留像素感）。
import { image } from '../art';
import { ninjaCharacterURL, NINJA_AVATARS } from '@/pixelArt/ninjaAdventure';
import { avatarOf } from '@/city/avatars';
import { DOWN_SECONDS, SPECIAL_LABEL, isBoss, type Special } from './rules';
import { DEPTH, VIEW_H, VIEW_W, type Act } from './sim';
import { ENEMY_KINDS, FOOD, type PlayerWire } from './wire';
import { s, teammates } from './session';

const A = '/guild/assets';
const GROUND = 104; // 地面帶最上緣（y = 0 的螢幕位置）
const ENEMY_SPRITE = { grunt: 'NinjaGray', thrower: 'Villager3', brute: 'GladiatorBlue', boss: 'RedGladiator' } as const;
const SCROLL: Record<Special, string> = { fire: 'ScrollFire', thunder: 'ScrollThunder', whirl: 'ScrollPlant', shield: 'ScrollIce' };
const SPECIAL_COLOR: Record<Special, string> = { fire: '#ff7a2a', thunder: '#ffe14a', whirl: '#7ee08a', shield: '#7ac8ff' };
const STONE = [[1, 13], [1, 14], [6, 14], [6, 13]] as const;
const TINTS = ['none', 'hue-rotate(160deg) saturate(0.8)', 'hue-rotate(260deg)', 'hue-rotate(60deg) brightness(0.85)', 'grayscale(0.6) brightness(0.8)'];

const img = (path: string) => image(`${A}/${path}`) as HTMLImageElement | null;
const sx = (x: number) => Math.round(x - (s.world?.cam ?? 0));
const sy = (y: number, z = 0) => Math.round(GROUND + y - z);

function row(a: Act, t: number): number {
  if (a === 'atk1' || a === 'atk2' || a === 'atk3' || a === 'jatk' || a === 'throw' || a === 'cast') return 4;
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
  ctx.fillStyle = '#000';
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) ctx.fillText(str, x + dx, y + dy);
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
  const cam = s.world?.cam ?? 0;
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
      const im = k === FOOD ? img('Items/Food/Onigiri.png') : img(`Items/Scroll/${SCROLL[(['fire', 'thunder', 'whirl', 'shield'] as const)[k]!]}.png`);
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
  for (const [x, y, z] of w.sh) list.push({ y, draw: () => { ctx.fillStyle = '#8a8a92'; ctx.fillRect(sx(x) - 2, sy(y, z) - 2, 4, 4); } });
  const drawPlayer = (p: PlayerWire, user: number, name: string, mine: boolean, bubbleText: string | null) => {
    list.push({ y: p.y, draw: () => {
      const ghost = p.l === 'ghost';
      const z = ghost ? 6 + Math.sin(t * 3 + p.x) * 2 : p.z;
      sprite(ctx, avatarSprite(p.av, user), p.x, p.y, z, p.f, ghost ? 'idle' : p.l === 'down' ? 'down' : p.a, t, 1, ghost ? 0.45 : 1);
      if (p.held) {
        const [sheet, cx, cy] = p.held === 1 ? [house, 19, 15] : [element, 2, 9];
        if (sheet) ctx.drawImage(sheet, cx * 16, cy * 16, 16, 16, sx(p.x) - 8, sy(p.y, z) - 28, 16, 16);
      }
      if (p.sh) {
        ctx.strokeStyle = 'rgba(122,200,255,0.8)';
        ctx.beginPath();
        ctx.arc(sx(p.x), sy(p.y, z) - 8, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      text(ctx, name, sx(p.x), sy(p.y, z) - 20, mine ? '#ffe680' : '#fff');
      if (p.l === 'down') {
        const left = mine ? s.f.downT : DOWN_SECONDS;
        text(ctx, mine ? `倒地 ${Math.ceil(left)}` : '倒地！按住 E 救', sx(p.x), sy(p.y) - 26, '#ff8080');
      }
      if (p.rv) bar(ctx, sx(p.x) - 10, sy(p.y, z) + 4, 20, p.rv, '#7ee08a');
      for (const [px, py, pz] of p.pj ?? []) { ctx.fillStyle = '#b07a4a'; ctx.fillRect(sx(px) - 3, sy(py, pz) - 3, 6, 6); }
      if (bubbleText) bubble(ctx, bubbleText, sx(p.x), sy(p.y, z) - 28);
    } });
  };
  for (const c of s.members) {
    if (c === s.me) continue;
    const peer = s.peers.get(c);
    if (!peer?.p) continue;
    drawPlayer(peer.p, peer.user, nameOf(peer.user), false, peer.bubble && peer.bubble.until > t ? peer.bubble.text : null);
  }
  const f = s.f;
  drawPlayer({ x: f.x, y: f.y, z: f.z, f: f.face, a: f.act, hp: f.hp, mh: s.stats.maxHp, l: f.life, av: s.avatar, sp: null, sh: f.shieldT > 0 ? 1 : undefined, held: f.held === 'crate' ? 1 : f.held === 'rock' ? 2 : 0, rv: s.reviveT ? s.reviveT / 2 : undefined, pj: s.myShots.map((x) => [x.x, x.y, x.z]) },
    s.myUser, '我', true, s.bubble && s.bubble.until > t ? s.bubble.text : null);
  list.sort((a, b) => a.y - b.y);
  for (const d of list) d.draw();
  // 特效
  for (const fx of s.fx) {
    const a = 1 - fx.t / 0.6;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    if (fx.kind === 'hit') { text(ctx, '✦', sx(fx.x), sy(fx.y) - 10 - fx.t * 20, '#fff4a0'); }
    else if (fx.kind === 'fire') {
      ctx.fillStyle = SPECIAL_COLOR.fire;
      const x0 = fx.face > 0 ? sx(fx.x) : sx(fx.x) - fx.range;
      ctx.fillRect(x0, sy(fx.y) - 14, fx.range * Math.min(1, fx.t * 4), 8);
    } else if (fx.kind === 'thunder') {
      ctx.fillStyle = 'rgba(255,240,120,0.35)';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      ctx.strokeStyle = SPECIAL_COLOR.thunder;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(30 + i * 64, 0); ctx.lineTo(20 + i * 64, 60); ctx.lineTo(40 + i * 64, 70); ctx.lineTo(25 + i * 64, GROUND + DEPTH); ctx.stroke(); }
    } else if (fx.kind === 'whirl') {
      ctx.strokeStyle = SPECIAL_COLOR.whirl;
      ctx.beginPath();
      ctx.ellipse(sx(fx.x), sy(fx.y) - 6, fx.range * fx.t * 1.6, fx.range * 0.4 * fx.t * 1.6, fx.t * 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  hud(ctx);
}

let names: (user: number) => string = (u) => `#${u}`;
export function setNames(fn: (user: number) => string) { names = fn; }
const nameOf = (u: number) => names(u);

function hud(ctx: CanvasRenderingContext2D) {
  const w = s.world!;
  // 左上：每個人的血與絕招
  const rows = [{ name: '我', hp: s.f.hp, mh: s.stats.maxHp, sp: s.f.special, l: s.f.life }, ...s.members.filter((c) => c !== s.me).map((c) => {
    const p = s.peers.get(c);
    return { name: p ? nameOf(p.user) : '…', hp: p?.p?.hp ?? 0, mh: p?.p?.mh ?? 100, sp: p?.p?.sp ?? null, l: p?.p?.l ?? 'up' };
  })];
  rows.forEach((r, i) => {
    const y = 6 + i * 12;
    text(ctx, r.name.slice(0, 6), 4, y + 6, r.l === 'ghost' ? '#999' : '#fff', 'left');
    bar(ctx, 44, y + 1, 50, r.hp / r.mh, r.l === 'up' ? '#5ccf6a' : r.l === 'down' ? '#e0a040' : '#666');
    if (r.sp) { const im = img(`Items/Scroll/${SCROLL[r.sp]}.png`); if (im) ctx.drawImage(im, 98, y - 3, 10, 10); }
  });
  // 右上：段數、擊倒、連擊
  const kills = w.kc.find(([c]) => c === s.me)?.[1] ?? 0;
  text(ctx, `第 ${w.s} 段${isBoss(w.s) ? ' 👑BOSS' : ''}`, VIEW_W - 4, 12, '#ffe680', 'right');
  text(ctx, `擊倒 ${kills}  連擊 ${s.combo}`, VIEW_W - 4, 23, '#fff', 'right');
  if (s.f.special) text(ctx, `C：${SPECIAL_LABEL[s.f.special]}`, VIEW_W - 4, 34, '#9fe0ff', 'right');
  const boss = w.e.find((e) => ENEMY_KINDS[e[1]] === 'boss');
  if (boss) { text(ctx, 'BOSS', VIEW_W / 2, VIEW_H - 12, '#ff8080'); bar(ctx, VIEW_W / 2 - 60, VIEW_H - 8, 120, boss[5] / boss[6], '#e04848'); }
  if (w.ph === 'go' && Math.floor(s.time * 2) % 2) text(ctx, 'GO →', VIEW_W - 30, GROUND - 14, '#ffe680');
  if (s.f.life === 'ghost') text(ctx, '👻 你變成幽靈了，下一段重生', VIEW_W / 2, 52, '#ccc');
  if (s.f.life === 'up' && teammates('down').some((m) => Math.abs(m.p!.x - s.f.x) < 22)) text(ctx, '按住 E 救人', VIEW_W / 2, 52, '#7ee08a');
}
