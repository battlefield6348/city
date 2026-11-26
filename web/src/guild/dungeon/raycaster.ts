// 勇者地下城（S190）：2.5D DDA Raycasting 渲染器（低解析度像素緩衝＋深靛藍霧化＋Sprite Z-Buffer）

import { sheet } from '../art';
import { findDoorAt } from './engine';
import { DungeonTextures, drawFirstPersonWeapon } from './textures';
import type { DungeonRun, EnemyState, TileType } from './types';
import { isDoorTile, isWallTile } from './types';

const FOV = Math.PI / 3; // 60 度經典第一人稱視野
const HALF_FOV = FOV / 2;

export class DungeonRaycaster {
  readonly viewW: number;
  readonly viewH: number;
  private zBuffer: Float32Array;
  private torchSet = new Set<string>();
  private lastFloorRef = -1;

  constructor(viewW = 384, viewH = 186) {
    this.viewW = viewW;
    this.viewH = viewH;
    this.zBuffer = new Float32Array(viewW);
  }

  /** headers：有給就只把怪物名牌的位置收進來（呼叫端在高解析度畫布上另外畫，字才清楚），不給照舊直接畫。 */
  render(ctx: CanvasRenderingContext2D, run: DungeonRun, tex: DungeonTextures, headers?: EnemyHeader[]): void {
    const w = this.viewW;
    const h = this.viewH;
    const halfH = h / 2;
    const p = run.player;

    if (this.lastFloorRef !== run.floor) {
      this.lastFloorRef = run.floor;
      this.torchSet.clear();
      for (const t of run.map.torches) this.torchSet.add(`${t.x},${t.y}`);
    }

    // 1. 陰暗石穹頂與暖石板地板漸層（遠方融入深靛藍 #1a1528，不死黑）
    const ceilGrad = ctx.createLinearGradient(0, 0, 0, halfH);
    ceilGrad.addColorStop(0, '#2a2233');
    ceilGrad.addColorStop(1, '#1a1528');
    ctx.fillStyle = ceilGrad;
    ctx.fillRect(0, 0, w, halfH);

    const floorGrad = ctx.createLinearGradient(0, halfH, 0, h);
    floorGrad.addColorStop(0, '#1a1528');
    floorGrad.addColorStop(0.35, '#3b2e2a');
    floorGrad.addColorStop(1, '#5c4638');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, halfH, w, halfH);

    // 地板像素橫向石磚線（增加透視速度感）
    ctx.fillStyle = 'rgba(30, 18, 14, 0.25)';
    for (let row = 4; row < halfH; row += Math.max(3, Math.floor(row * 0.22))) {
      ctx.fillRect(0, Math.floor(halfH + row), w, 1);
    }

    // 2. 逐列 DDA Raycasting
    const { grid, width, height } = run.map;
    const flicker = 0.04 * Math.sin(run.time * 13);

    for (let col = 0; col < w; col++) {
      const camX = (2 * col) / w - 1;
      const rayAngle = p.angle + Math.atan(camX * Math.tan(HALF_FOV));
      const rayDirX = Math.cos(rayAngle);
      const rayDirY = Math.sin(rayAngle);

      let mapX = Math.floor(p.x);
      let mapY = Math.floor(p.y);
      const deltaDistX = rayDirX === 0 ? 1e30 : Math.abs(1 / rayDirX);
      const deltaDistY = rayDirY === 0 ? 1e30 : Math.abs(1 / rayDirY);

      let stepX = 0;
      let stepY = 0;
      let sideDistX = 0;
      let sideDistY = 0;

      if (rayDirX < 0) {
        stepX = -1;
        sideDistX = (p.x - mapX) * deltaDistX;
      } else {
        stepX = 1;
        sideDistX = (mapX + 1 - p.x) * deltaDistX;
      }
      if (rayDirY < 0) {
        stepY = -1;
        sideDistY = (p.y - mapY) * deltaDistY;
      } else {
        stepY = 1;
        sideDistY = (mapY + 1 - p.y) * deltaDistY;
      }

      let hit = false;
      let side = 0;
      let hitTile: TileType = 1;
      let hitOpen = 0;

      for (let step = 0; step < 36; step++) {
        if (sideDistX < sideDistY) {
          sideDistX += deltaDistX;
          mapX += stepX;
          side = 0;
        } else {
          sideDistY += deltaDistY;
          mapY += stepY;
          side = 1;
        }
        if (mapX < 0 || mapY < 0 || mapX >= width || mapY >= height) {
          hit = true;
          hitTile = 1;
          break;
        }
        const t = grid[mapY]?.[mapX] ?? 1;
        if (isWallTile(t)) {
          hit = true;
          hitTile = t;
          break;
        }
        if (isDoorTile(t)) {
          const door = findDoorAt(run, mapX, mapY);
          const open = door?.open ?? 0;
          if (open < 0.96) {
            // 計算門面 u 座標，判斷射線是否穿過已滑開的門縫
            const dRaw = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
            let wallX = side === 0 ? p.y + dRaw * rayDirY : p.x + dRaw * rayDirX;
            wallX -= Math.floor(wallX);
            if (wallX >= open) {
              hit = true;
              hitTile = t;
              hitOpen = open;
              break;
            }
          }
        }
      }

      if (!hit) {
        this.zBuffer[col] = 999;
        continue;
      }

      const rawDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
      const perpDist = Math.max(0.08, rawDist * Math.cos(rayAngle - p.angle));
      this.zBuffer[col] = perpDist;

      const lineH = Math.floor(h / perpDist);
      const drawStart = Math.floor(halfH - lineH / 2);

      let wallX = side === 0 ? p.y + rawDist * rayDirY : p.x + rawDist * rayDirX;
      wallX -= Math.floor(wallX);
      if (isDoorTile(hitTile)) wallX = Math.max(0, Math.min(0.999, wallX - hitOpen));

      const hasTorch = this.torchSet.has(`${mapX},${mapY}`);
      const wallTex = tex.getWall(hitTile, hasTorch, run.time);
      const texX = Math.floor(wallX * wallTex.width);

      ctx.drawImage(wallTex, texX, 0, 1, wallTex.height, col, drawStart, 1, lineH);

      // 側面微暗 + 深靛藍距離霧化
      const sideShade = side === 1 ? 0.16 : 0;
      const fog = Math.min(0.84, Math.max(0, (perpDist - 1.2) / 11.5 - (hasTorch ? 0.12 + flicker : 0)));
      const alpha = Math.min(0.88, fog + sideShade * (1 - fog));
      if (alpha > 0.02) {
        ctx.fillStyle = `rgba(26, 21, 40, ${alpha.toFixed(2)})`;
        ctx.fillRect(col, drawStart, 1, lineH);
      }
    }

    // 3. Z-Buffer 排序繪製 2D 精靈（怪物、道具、投射物、魔法火花）
    interface DrawSprite {
      dist: number;
      x: number;
      y: number;
      scale: number;
      yOffset: number;
      draw: (sx: number, sy: number, sw: number, sh: number, dist: number) => void;
    }
    const sprites: DrawSprite[] = [];

    // 出口傳送光柱提示
    sprites.push({
      dist: Math.hypot(run.map.exit.x - p.x, run.map.exit.y - p.y),
      x: run.map.exit.x,
      y: run.map.exit.y,
      scale: 0.75,
      yOffset: 0.1,
      draw: (sx, sy, sw, sh) => {
        const pulse = 0.55 + 0.25 * Math.sin(run.time * 5);
        ctx.fillStyle = `rgba(123, 232, 255, ${pulse.toFixed(2)})`;
        ctx.fillRect(Math.round(sx + sw * 0.35), Math.round(sy + sh * 0.15), Math.max(2, Math.round(sw * 0.3)), Math.round(sh * 0.8));
        ctx.fillStyle = 'rgba(255, 216, 107, 0.75)';
        ctx.fillRect(Math.round(sx + sw * 0.2), Math.round(sy + sh * 0.88), Math.round(sw * 0.6), Math.max(2, Math.round(sh * 0.1)));
      },
    });

    // 道具
    for (const item of run.map.pickups) {
      if (item.collected) continue;
      const sp = tex.getPickupSprite(item.kind);
      const bob = Math.sin(run.time * 4 + item.id) * 0.05;
      sprites.push({
        dist: Math.hypot(item.x - p.x, item.y - p.y),
        x: item.x,
        y: item.y,
        scale: item.kind.startsWith('chest') ? 0.55 : 0.38,
        yOffset: 0.28 + bob,
        draw: (sx, sy, sw, sh) => {
          ctx.drawImage(sp, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh));
        },
      });
    }

    // 怪物
    const aimedEnemy = findAimedEnemy(run);
    for (const e of run.map.enemies) {
      if (e.dead && e.deathTimer <= 0) continue;
      const frame = Math.floor(e.animT * 4) % 2;
      const sp =
        e.kind === 'fallen_hero'
          ? tex.getFallenHeroSprite(e.sprite || 'KnightGold', frame)
          : (tex.enemies[e.kind][frame] ?? tex.enemies.slime[0]!);
      const shrink = e.dead ? e.deathTimer / 0.45 : 1;
      sprites.push({
        dist: Math.hypot(e.x - p.x, e.y - p.y),
        x: e.x,
        y: e.y,
        scale: (e.elite ? 0.92 : e.kind === 'slime' ? 0.65 : 0.82) * shrink,
        yOffset: e.dead ? 0.35 * (1 - shrink) : 0.08,
        draw: (sx, sy, sw, sh, dist) => {
          ctx.save();
          if (e.hurtTimer > 0) ctx.filter = 'brightness(2.2)';
          ctx.drawImage(sp, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh));
          ctx.restore();

          // 已逝勇者菁英怪或準心瞄準中的怪物顯示頭頂名牌與血條
          if (!e.dead && (e.elite || e === aimedEnemy) && dist < 8.5) {
            if (headers) headers.push([e, sx + sw / 2, sy - 3]);
            else drawEnemyHeader(ctx, e, sx + sw / 2, sy - 3);
          }
        },
      });
    }

    // 投射物
    for (const pr of run.projectiles) {
      sprites.push({
        dist: Math.hypot(pr.x - p.x, pr.y - p.y),
        x: pr.x,
        y: pr.y,
        scale: pr.kind === 'thunder' ? 0.42 : 0.28,
        yOffset: 0.02,
        draw: (sx, sy, sw, sh) => {
          const cx = Math.round(sx + sw / 2);
          const cy = Math.round(sy + sh / 2);
          const r = Math.max(2, Math.round(sw * 0.36));
          const col: [string, string] =
            pr.kind === 'fireball'
              ? ['#ff6a1a', '#ffd84d']
              : pr.kind === 'bolt'
                ? ['#8fd8ff', '#ffffff']
                : pr.kind === 'thunder'
                  ? ['#47b8ff', '#fff6a0']
                  : pr.kind === 'ghost_orb'
                    ? ['#9a5cff', '#66f6ff']
                    : ['#ff4d6a', '#ffd0d8'];
          ctx.fillStyle = col[0];
          ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
          ctx.fillStyle = col[1];
          const ir = Math.max(1, Math.round(r * 0.55));
          ctx.fillRect(cx - ir, cy - ir, ir * 2, ir * 2);
        },
      });
    }

    // 魔法火花與煙霧特效（沿用公會 Spark / Smoke 素材，不血腥）
    for (const fx of run.effects) {
      sprites.push({
        dist: Math.hypot(fx.x - p.x, fx.y - p.y),
        x: fx.x,
        y: fx.y,
        scale: 0.65,
        yOffset: 0,
        draw: (sx, sy, sw, sh) => {
          const img = sheet(fx.kind === 'smoke' ? 'smoke' : 'spark');
          const frames = fx.kind === 'smoke' ? 6 : 5;
          const idx = Math.min(frames - 1, Math.floor((fx.age / fx.duration) * frames));
          if (img) {
            ctx.save();
            if (fx.kind === 'ghost') ctx.filter = 'hue-rotate(175deg) brightness(1.3)';
            ctx.drawImage(img, idx * 32, 0, 32, 32, Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh));
            ctx.restore();
          }
        },
      });
    }

    sprites.sort((a, b) => b.dist - a.dist);

    const dirX = Math.cos(p.angle);
    const dirY = Math.sin(p.angle);
    const planeLen = Math.tan(HALF_FOV);
    const planeX = -dirY * planeLen;
    const planeY = dirX * planeLen;
    const invDet = 1 / (planeX * dirY - dirX * planeY);

    for (const s of sprites) {
      const rx = s.x - p.x;
      const ry = s.y - p.y;
      const transformX = invDet * (dirY * rx - dirX * ry);
      const transformY = invDet * (-planeY * rx + planeX * ry);
      if (transformY <= 0.12) continue;

      const screenX = Math.floor((w / 2) * (1 + transformX / transformY));
      const spSize = Math.floor((h / transformY) * s.scale);
      if (spSize <= 1) continue;

      const drawX = Math.floor(screenX - spSize / 2);
      const drawY = Math.floor(halfH - spSize / 2 + (h / transformY) * s.yOffset);

      // 簡易中心點與左右兩點遮擋檢查
      const checkCols = [
        Math.max(0, Math.min(w - 1, screenX)),
        Math.max(0, Math.min(w - 1, drawX + Math.floor(spSize * 0.25))),
        Math.max(0, Math.min(w - 1, drawX + Math.floor(spSize * 0.75))),
      ];
      if (!checkCols.some((c) => transformY < (this.zBuffer[c] ?? 999) + 0.15)) continue;

      s.draw(drawX, drawY, spSize, spSize, transformY);
    }

    // 4. 第一人稱武器
    drawFirstPersonWeapon(ctx, w, h, p.weapon, p.attackAnim, p.bobPhase, p.bobAmount);

    // 5. 受傷紅暈／拾取金光／過層淡入淡出
    if (p.hurtFlash > 0) {
      ctx.fillStyle = `rgba(220, 45, 45, ${(p.hurtFlash * 0.9).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    } else if (p.pickupFlash > 0) {
      ctx.fillStyle = `rgba(255, 216, 107, ${(p.pickupFlash * 0.55).toFixed(2)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 中心精簡像素準心
    ctx.fillStyle = 'rgba(255, 243, 214, 0.85)';
    ctx.fillRect(Math.floor(w / 2) - 3, Math.floor(h / 2), 2, 1);
    ctx.fillRect(Math.floor(w / 2) + 2, Math.floor(h / 2), 2, 1);
    ctx.fillRect(Math.floor(w / 2), Math.floor(h / 2) - 3, 1, 2);
    ctx.fillRect(Math.floor(w / 2), Math.floor(h / 2) + 2, 1, 2);
  }
}

function findAimedEnemy(run: DungeonRun): EnemyState | null {
  const p = run.player;
  let best: EnemyState | null = null;
  let bestDist = 9;
  for (const e of run.map.enemies) {
    if (e.dead) continue;
    const dx = e.x - p.x;
    const dy = e.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d >= bestDist) continue;
    let diff = Math.atan2(dy, dx) - p.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) < 0.16) {
      bestDist = d;
      best = e;
    }
  }
  return best;
}

export type EnemyHeader = [e: EnemyState, cx: number, bottomY: number];

export function drawEnemyHeader(ctx: CanvasRenderingContext2D, e: EnemyState, cx: number, bottomY: number): void {
  const barW = 34;
  const bx = Math.round(cx - barW / 2);
  const by = Math.round(bottomY - 5);
  ctx.fillStyle = '#2a1914';
  ctx.fillRect(bx - 1, by - 1, barW + 2, 5);
  ctx.fillStyle = '#4a2626';
  ctx.fillRect(bx, by, barW, 3);
  const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
  ctx.fillStyle = e.elite ? '#5ef2ff' : '#58d658';
  ctx.fillRect(bx, by, Math.round(barW * ratio), 3);

  ctx.font = '8px Cubic11, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  const label = e.name.length > 14 ? `${e.name.slice(0, 13)}…` : e.name;
  ctx.fillStyle = '#2a1914';
  ctx.fillText(label, Math.round(cx) + 1, by - 1);
  ctx.fillStyle = e.elite ? '#b8f6ff' : '#fff3d6';
  ctx.fillText(label, Math.round(cx), by - 2);
  ctx.textAlign = 'left';
}
