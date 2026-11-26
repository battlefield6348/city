// 勇者地下城（S190）：DOOM 經典排版 × 公會木框金邊 HUD、Automap 與復古像素選單

import { faceUrl, image } from '../art';
import { findDoorAt, findNearbyDoor } from './engine';
import type { DungeonRun, WeaponId } from './types';
import { KEY_LABELS, WEAPONS, WEAPON_ORDER, doorKeyColor, isDoorTile, isWallTile } from './types';

export type MenuKind = 'none' | 'pause' | 'gameover';

export const HUD_HEIGHT = 56; // 在 480x296 畫布底部的經典 DOOM 木框金邊狀態列高度

export function drawDoomHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  topY: number,
  h: number,
  run: DungeonRun,
  playerSprite: string,
): void {
  const p = run.player;

  // 外框：公會深棕木框 + 金邊
  ctx.fillStyle = '#2a1610';
  ctx.fillRect(0, topY, w, h);
  ctx.fillStyle = '#e0b050';
  ctx.fillRect(0, topY, w, 2);
  ctx.fillRect(0, topY + h - 2, w, 2);

  // 分格面板（480px 寬度，精準對應經典 DOOM：MP | HP | 1-4 武器 | 中央公會頭像 | ARMOR | 3色鑰匙 | 層數與擊殺）
  const panels: [number, number][] = [
    [3, 66], // MP
    [72, 82], // HP%
    [157, 54], // ARMS 1-4
    [214, 52], // 中央大頭貼
    [269, 82], // ARMOR%
    [354, 38], // KEYS
    [395, 82], // FLOOR & KILLS
  ];

  for (const [px, pw] of panels) {
    ctx.fillStyle = '#5a3426';
    ctx.fillRect(px, topY + 3, pw, h - 6);
    ctx.fillStyle = '#2d1c15';
    ctx.fillRect(px + 2, topY + 5, pw - 4, h - 10);
    // 金色角落鉚釘
    ctx.fillStyle = '#e0b050';
    ctx.fillRect(px + 1, topY + 4, 2, 2);
    ctx.fillRect(px + pw - 3, topY + 4, 2, 2);
    ctx.fillRect(px + 1, topY + h - 6, 2, 2);
    ctx.fillRect(px + pw - 3, topY + h - 6, 2, 2);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  // 1. MP
  ctx.font = '10px Cubic11, monospace';
  ctx.fillStyle = '#f2d3a0';
  ctx.fillText('MP', 36, topY + 8);
  ctx.font = 'bold 20px Cubic11, monospace';
  ctx.fillStyle = p.mp <= 4 ? '#ff7b7b' : '#7be8ff';
  ctx.fillText(`${Math.floor(p.mp)}`, 36, topY + 23);

  // 2. HP%
  ctx.font = '10px Cubic11, monospace';
  ctx.fillStyle = '#f2d3a0';
  ctx.fillText('HP', 113, topY + 8);
  ctx.font = 'bold 20px Cubic11, monospace';
  ctx.fillStyle = p.hp <= 25 ? '#ff5555' : '#ffb83d';
  ctx.fillText(`${Math.ceil(p.hp)}%`, 113, topY + 23);

  // 3. 武器格 1-4（2x2）
  WEAPON_ORDER.forEach((wid: WeaponId, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = 163 + col * 22;
    const by = topY + 9 + row * 20;
    const unlocked = p.unlockedWeapons[wid];
    const active = p.weapon === wid;
    ctx.fillStyle = active ? '#e0b050' : unlocked ? '#5a3a28' : '#1e130e';
    ctx.fillRect(bx, by, 19, 17);
    ctx.fillStyle = active ? '#fff8d6' : unlocked ? '#f2d3a0' : '#55443a';
    ctx.font = 'bold 11px Cubic11, monospace';
    ctx.fillText(String(WEAPONS[wid].slot), bx + 9, by + 3);
  });

  // 4. 中央玩家公會大頭貼（受傷抖動閃紅、低血量偏暗紅）
  const faceX = 218 + (p.hurtFlash > 0 ? Math.round(Math.sin(run.time * 60) * 2) : 0);
  const faceY = topY + 6;
  ctx.fillStyle = '#e0b050';
  ctx.fillRect(217, topY + 5, 46, 46);
  ctx.fillStyle = '#221510';
  ctx.fillRect(218, topY + 6, 44, 44);
  const faceImg = image(faceUrl(playerSprite));
  if (faceImg) {
    ctx.save();
    if (p.dead) ctx.filter = 'grayscale(1) brightness(0.55)';
    else if (p.hurtFlash > 0) ctx.filter = 'sepia(1) hue-rotate(-50deg) saturate(4)';
    else if (p.hp <= 25) ctx.filter = 'saturate(1.6) brightness(0.85)';
    ctx.drawImage(faceImg, faceX, faceY, 44, 44);
    ctx.restore();
  }

  // 5. ARMOR%
  ctx.font = '10px Cubic11, monospace';
  ctx.fillStyle = '#f2d3a0';
  ctx.fillText('ARMOR', 310, topY + 8);
  ctx.font = 'bold 20px Cubic11, monospace';
  ctx.fillStyle = '#ffd86b';
  ctx.fillText(`${Math.ceil(p.armor)}%`, 310, topY + 23);

  // 6. 三色符文鑰匙
  const keys: [keyof typeof p.keys, string][] = [
    ['red', '#ff5252'],
    ['blue', '#4fa8ff'],
    ['gold', '#ffd84d'],
  ];
  keys.forEach(([k, color], i) => {
    const ky = topY + 10 + i * 13;
    const held = p.keys[k];
    ctx.fillStyle = held ? color : '#3d2a22';
    ctx.fillRect(361, ky, 6, 6);
    ctx.fillRect(367, ky + 2, 13, 2);
    ctx.fillRect(376, ky + 4, 2, 3);
  });

  // 7. 層數、擊殺數與最高紀錄
  ctx.font = 'bold 14px Cubic11, monospace';
  ctx.fillStyle = '#ffd86b';
  ctx.fillText(`B${run.floor}F`, 436, topY + 8);
  ctx.font = '9px Cubic11, monospace';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(`KILLS ${run.kills}`, 436, topY + 26);
  ctx.fillStyle = '#bfa88a';
  ctx.fillText(`BEST B${run.record.bestFloor}F`, 436, topY + 39);

  ctx.textAlign = 'left';
}

export function drawTopMessages(ctx: CanvasRenderingContext2D, w: number, viewH: number, run: DungeonRun): void {
  // 頂部左側顯示當前武器名稱
  const wDef = WEAPONS[run.player.weapon];
  ctx.font = '10px Cubic11, monospace';
  ctx.fillStyle = 'rgba(30, 18, 14, 0.78)';
  ctx.fillRect(6, 6, 108, 16);
  ctx.strokeStyle = '#e0b050';
  ctx.lineWidth = 1;
  ctx.strokeRect(6.5, 6.5, 107, 15);
  ctx.fillStyle = '#ffd86b';
  ctx.textBaseline = 'top';
  ctx.fillText(`[${wDef.slot}] ${wDef.name}`, 11, 9);

  // 頂部訊息橫幅
  const msg = run.messages[0];
  if (msg) {
    ctx.font = '10px Cubic11, monospace';
    ctx.textAlign = 'center';
    const tw = Math.min(w - 110, ctx.measureText(msg.text).width + 18);
    ctx.fillStyle = 'rgba(30, 18, 14, 0.85)';
    ctx.fillRect(Math.round((w - tw) / 2), 26, Math.round(tw), 17);
    ctx.strokeStyle = '#e0b050';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round((w - tw) / 2) + 0.5, 26.5, Math.round(tw) - 1, 16);
    ctx.fillStyle = msg.color;
    ctx.fillText(msg.text, Math.round(w / 2), 30);
    ctx.textAlign = 'left';
  }

  // 右上角常駐迷你雷達（一眼看清附近的金門、鎖門、鑰匙、寶箱與青色傳送門出口）
  drawCornerRadar(ctx, w, run);

  // 門與傳送門靠近互動提示（不會再找不到門！）
  if (!run.player.dead) {
    const prompt = getProximityPrompt(run);
    if (prompt) {
      ctx.font = 'bold 11px Cubic11, monospace';
      ctx.textAlign = 'center';
      const pw = Math.round(ctx.measureText(prompt.text).width + 20);
      const px = Math.round((w - pw) / 2);
      const py = viewH - 32;
      ctx.fillStyle = 'rgba(26, 18, 34, 0.9)';
      ctx.fillRect(px, py, pw, 20);
      ctx.strokeStyle = prompt.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, 19);
      ctx.fillStyle = prompt.color;
      ctx.fillText(prompt.text, Math.round(w / 2), py + 5);
      ctx.textAlign = 'left';
    }
  }
}

function getProximityPrompt(run: DungeonRun): { text: string; color: string; border: string } | null {
  const p = run.player;
  if (Math.hypot(p.x - run.map.exit.x, p.y - run.map.exit.y) < 1.6) {
    return { text: '[E] 進入深淵傳送門 → 下一層', color: '#7be8ff', border: '#5ef2ff' };
  }
  const door = findNearbyDoor(run);
  if (!door) return null;
  if (!door.unlocked) {
    const need = doorKeyColor(door.tile);
    if (need && !p.keys[need]) {
      return { text: `🔒 符文門（需要 ${KEY_LABELS[need]}）`, color: '#ff9c7a', border: '#ff5252' };
    }
    if (need) {
      return { text: `[E] 使用 ${KEY_LABELS[need]} 打開符文門`, color: '#ffd86b', border: '#e0b050' };
    }
  }
  return { text: '[E] 打開門', color: '#ffd86b', border: '#e0b050' };
}

function drawCornerRadar(ctx: CanvasRenderingContext2D, w: number, run: DungeonRun): void {
  const size = 66;
  const rx = w - size - 6;
  const ry = 6;
  const cell = 4;
  const halfCells = 7;

  ctx.fillStyle = 'rgba(20, 14, 28, 0.8)';
  ctx.fillRect(rx, ry, size, size);
  ctx.strokeStyle = '#e0b050';
  ctx.lineWidth = 1;
  ctx.strokeRect(rx + 0.5, ry + 0.5, size - 1, size - 1);

  const px = Math.floor(run.player.x);
  const py = Math.floor(run.player.y);
  const { width, height, grid, explored } = run.map;

  for (let dy = -halfCells; dy <= halfCells; dy++) {
    for (let dx = -halfCells; dx <= halfCells; dx++) {
      const gx = px + dx;
      const gy = py + dy;
      if (gx < 0 || gy < 0 || gx >= width || gy >= height) continue;
      if (!explored[gy]?.[gx]) continue;
      const t = grid[gy]?.[gx];
      if (t == null) continue;
      const cx = rx + Math.floor(size / 2) + dx * cell - 2;
      const cy = ry + Math.floor(size / 2) + dy * cell - 2;
      if (isWallTile(t)) {
        ctx.fillStyle = t === 8 ? '#5ef2ff' : '#7a5a44';
      } else if (isDoorTile(t)) {
        const door = findDoorAt(run, gx, gy);
        // 門在雷達上以高對比亮金／亮紅標出，一眼看清
        ctx.fillStyle = door?.unlocked ? '#ffd84d' : '#ff4d4d';
      } else {
        ctx.fillStyle = '#2d2238';
      }
      ctx.fillRect(cx, cy, cell, cell);
    }
  }

  // 標出已探索範圍內的寶箱與鑰匙
  for (const item of run.map.pickups) {
    if (item.collected) continue;
    const ix = Math.floor(item.x);
    const iy = Math.floor(item.y);
    if (!explored[iy]?.[ix]) continue;
    const dx = ix - px;
    const dy = iy - py;
    if (Math.abs(dx) > halfCells || Math.abs(dy) > halfCells) continue;
    if (item.kind.startsWith('chest') || item.kind.startsWith('key_')) {
      const cx = rx + Math.floor(size / 2) + dx * cell - 1;
      const cy = ry + Math.floor(size / 2) + dy * cell - 1;
      ctx.fillStyle = item.kind.startsWith('key_') ? '#ff6b6b' : '#ffd86b';
      ctx.fillRect(cx, cy, 2, 2);
    }
  }

  // 玩家位置與朝向線
  const midX = rx + Math.floor(size / 2);
  const midY = ry + Math.floor(size / 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(midX - 1, midY - 1, 3, 3);
  ctx.strokeStyle = '#ffd84d';
  ctx.beginPath();
  ctx.moveTo(midX, midY);
  ctx.lineTo(midX + Math.cos(run.player.angle) * 7, midY + Math.sin(run.player.angle) * 7);
  ctx.stroke();
}

export function drawAutomap(ctx: CanvasRenderingContext2D, w: number, viewH: number, run: DungeonRun): void {
  const { width, height, grid, explored } = run.map;
  const cell = Math.min(6, Math.floor((viewH - 24) / height));
  const mapW = width * cell;
  const mapH = height * cell;
  const ox = Math.floor((w - mapW) / 2);
  const oy = Math.floor((viewH - mapH) / 2);

  ctx.fillStyle = 'rgba(20, 14, 28, 0.86)';
  ctx.fillRect(ox - 8, oy - 16, mapW + 16, mapH + 24);
  ctx.strokeStyle = '#e0b050';
  ctx.strokeRect(ox - 7.5, oy - 15.5, mapW + 15, mapH + 23);

  ctx.font = '8px Cubic11, monospace';
  ctx.fillStyle = '#ffd86b';
  ctx.textAlign = 'center';
  ctx.fillText(`B${run.floor}F 地牢探索圖（Tab 關閉）`, Math.round(w / 2), oy - 12);
  ctx.textAlign = 'left';

  for (let y = 0; y < height; y++) {
    const expRow = explored[y];
    const gridRow = grid[y];
    if (!expRow || !gridRow) continue;
    for (let x = 0; x < width; x++) {
      if (!expRow[x]) continue;
      const t = gridRow[x];
      if (t == null) continue;
      if (isWallTile(t)) {
        ctx.fillStyle = t === 8 ? '#7be8ff' : '#8c6448';
      } else if (isDoorTile(t)) {
        const door = findDoorAt(run, x, y);
        ctx.fillStyle = door?.unlocked ? '#e0b050' : '#ff5252';
      } else {
        ctx.fillStyle = '#2d2238';
      }
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }

  // 出口標記（探索到附近才顯示）
  const ex = Math.floor(run.map.exit.x);
  const ey = Math.floor(run.map.exit.y);
  if (explored[ey]?.[ex]) {
    ctx.fillStyle = '#7be8ff';
    ctx.fillRect(ox + ex * cell + 1, oy + ey * cell + 1, Math.max(2, cell - 2), Math.max(2, cell - 2));
  }

  // 玩家位置與方向線
  const px = ox + run.player.x * cell;
  const py = oy + run.player.y * cell;
  ctx.fillStyle = '#ffd84d';
  ctx.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3);
  ctx.strokeStyle = '#ffd84d';
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px + Math.cos(run.player.angle) * cell * 1.4, py + Math.sin(run.player.angle) * cell * 1.4);
  ctx.stroke();
}

export function drawMenuOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  kind: MenuKind,
  cursor: number,
  run: DungeonRun,
): string[] {
  if (kind === 'none') return [];
  ctx.fillStyle = kind === 'gameover' ? 'rgba(65, 14, 18, 0.8)' : 'rgba(20, 14, 24, 0.78)';
  ctx.fillRect(0, 0, w, h);

  const boxW = 196;
  const boxH = kind === 'gameover' ? 124 : 112;
  const bx = Math.round((w - boxW) / 2);
  const by = Math.round((h - boxH) / 2);

  ctx.fillStyle = '#3e2219';
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.strokeStyle = '#e0b050';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 1, by + 1, boxW - 2, boxH - 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 14px Cubic11, monospace';
  ctx.fillStyle = kind === 'gameover' ? '#ff6b6b' : '#ffd86b';
  ctx.fillText(kind === 'gameover' ? '勇者倒下了…' : '⚔ 勇者地下城', Math.round(w / 2), by + 12);

  ctx.font = '8px Cubic11, monospace';
  ctx.fillStyle = '#f2d3a0';
  ctx.fillText(
    `目前 B${run.floor}F · 擊殺 ${run.kills} ｜ 最高 B${run.record.bestFloor}F · ${run.record.bestKills} 殺`,
    Math.round(w / 2),
    by + 32,
  );

  const options =
    kind === 'gameover'
      ? ['再挑戰一次', '返回勇者雕像園']
      : ['繼續冒險', '重新挑戰 B1F', '返回勇者雕像園'];

  options.forEach((label, i) => {
    const oy = by + 52 + i * 20;
    const selected = i === cursor;
    if (selected) {
      ctx.fillStyle = 'rgba(224, 176, 80, 0.22)';
      ctx.fillRect(bx + 18, oy - 2, boxW - 36, 15);
    }
    ctx.font = 'bold 10px Cubic11, monospace';
    ctx.fillStyle = selected ? '#ffd86b' : '#fff3d6';
    ctx.fillText(selected ? `▶ ${label} ◀` : label, Math.round(w / 2), oy);
  });

  ctx.textAlign = 'left';
  return options;
}
