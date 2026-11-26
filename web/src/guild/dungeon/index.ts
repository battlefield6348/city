// 勇者地下城（S190）：覆蓋層入口、輸入綁定（WASD + 滑鼠鎖定 / 鍵盤轉向備援）與生命週期管理

import { playDungeonSound, startDungeonBgm, stopDungeonBgm } from './audio';
import { createRun, cycleWeapon, loadRecord, recordRunResult, stepDungeon } from './engine';
import { HUD_HEIGHT, drawAutomap, drawDoomHud, drawMenuOverlay, type MenuKind, drawTopMessages } from './hud';
import { DungeonRaycaster, drawEnemyHeader, type EnemyHeader } from './raycaster';
import { DungeonTextures } from './textures';
import type { DungeonRun, FormerHero, WeaponId } from './types';

export interface OpenDungeonOptions {
  container: HTMLElement;
  playerName: string;
  playerSprite: string;
  formerHeroes: FormerHero[];
  onExit: () => void;
}

const VIEW_W = 480;
const VIEW_H = 240;
const TOTAL_H = VIEW_H + HUD_HEIGHT;

let overlay: HTMLDivElement | null = null;
let rafId = 0;
let active = false;
let currentRun: DungeonRun | null = null;
let currentPlayerName = '冒險者';
let runRecorded = false;
let exitCallback: (() => void) | null = null;
let cleanupListeners: (() => void) | null = null;

const MOUSE_SENSITIVITY = 0.0014; // 降低滑鼠轉向靈敏度，操作更穩

export function isDungeonOpen(): boolean {
  return active;
}

export function getDungeonRecord() {
  return loadRecord();
}

export function closeDungeon(): void {
  if (!active) return;
  if (currentRun && !runRecorded && (currentRun.kills > 0 || currentRun.floor > 1 || currentRun.time >= 3)) {
    recordRunResult(currentRun, currentPlayerName, currentRun.player.dead ? 'died' : 'retreat');
    runRecorded = true;
  }
  active = false;
  cancelAnimationFrame(rafId);
  stopDungeonBgm();
  if (document.pointerLockElement) document.exitPointerLock?.();
  cleanupListeners?.();
  cleanupListeners = null;
  overlay?.remove();
  overlay = null;
  currentRun = null;
  const cb = exitCallback;
  exitCallback = null;
  cb?.();
}

export function openDungeon(opts: OpenDungeonOptions): void {
  if (active) return;
  active = true;
  exitCallback = opts.onExit;
  currentPlayerName = opts.playerName || '冒險者';
  runRecorded = false;

  const run = createRun(opts.formerHeroes);
  currentRun = run;

  const tex = new DungeonTextures();
  const raycaster = new DungeonRaycaster(VIEW_W, VIEW_H);

  // 建立全螢幕復古像素覆蓋層
  overlay = document.createElement('div');
  overlay.id = 'guild-dungeon-overlay';
  overlay.setAttribute('data-testid', 'guild-dungeon');
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '1600',
    background: '#140e1a',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    userSelect: 'none',
  });

  const canvas = document.createElement('canvas');
  canvas.width = VIEW_W;
  canvas.height = TOTAL_H;
  canvas.tabIndex = 0;
  canvas.setAttribute('data-testid', 'guild-dungeon-canvas');
  Object.assign(canvas.style, {
    width: `min(100vw, calc(100vh * ${VIEW_W} / ${TOTAL_H}))`,
    height: `min(100vh, calc(100vw * ${TOTAL_H} / ${VIEW_W}))`,
    imageRendering: 'pixelated',
    cursor: 'crosshair',
    outline: 'none',
    boxShadow: '0 0 0 3px #3e2219, 0 0 0 5px #e0b050',
  });

  const hint = document.createElement('div');
  hint.textContent = 'WASD 移動 · 點畫面鎖定滑鼠（或 ←/→ 轉向）· 左鍵／空白 攻擊 · 1-4 切武器 · E 開門／進傳送門 · Tab 地圖 · Esc 選單';
  Object.assign(hint.style, {
    position: 'fixed',
    bottom: '6px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '3px 10px',
    background: 'rgba(30, 18, 14, 0.82)',
    border: '1px solid #e0b050',
    color: '#f2d3a0',
    fontFamily: 'Cubic11, monospace',
    fontSize: '12px',
    whiteSpace: 'nowrap',
    pointerEvents: 'none',
  });

  overlay.append(canvas, hint);
  opts.container.appendChild(overlay);
  (document.activeElement as HTMLElement | null)?.blur?.();
  canvas.focus({ preventScroll: true });

  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  // 3D 畫面照原本的低解析度畫在這張，再整張放大貼上（直接放大畫一條條 1 像素寬的牆會出現縫）
  const world = document.createElement('canvas');
  world.width = VIEW_W;
  world.height = VIEW_H;
  const wctx = world.getContext('2d')!;
  wctx.imageSmoothingEnabled = false;
  const headers: EnemyHeader[] = [];

  const keys = new Set<string>();
  let mouseDown = false;
  let pendingTurn = 0;
  let pendingInteract = false;
  let pendingWeapon: WeaponId | null = null;
  let showMap = false;
  let menu: MenuKind = 'none';
  let menuCursor = 0;

  const restartRun = () => {
    if (currentRun && !runRecorded && (currentRun.kills > 0 || currentRun.floor > 1 || currentRun.time >= 3)) {
      recordRunResult(currentRun, currentPlayerName, currentRun.player.dead ? 'died' : 'retreat');
    }
    currentRun = createRun(opts.formerHeroes);
    runRecorded = false;
    menu = 'none';
    menuCursor = 0;
    showMap = false;
  };

  const handleMenuConfirm = () => {
    if (menu === 'pause') {
      if (menuCursor === 0) menu = 'none';
      else if (menuCursor === 1) restartRun();
      else closeDungeon();
    } else if (menu === 'gameover') {
      if (menuCursor === 0) restartRun();
      else closeDungeon();
    }
  };

  const normalizeMoveKey = (e: KeyboardEvent): string | null => {
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      return e.code;
    }
    const k = e.key.toLowerCase();
    if (k === 'w') return 'KeyW';
    if (k === 'a') return 'KeyA';
    if (k === 's') return 'KeyS';
    if (k === 'd') return 'KeyD';
    if (k === ' ') return 'Space';
    return null;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!active) return;
    // 攔截所有按鍵，避免穿透到公會或 3D 城市
    e.stopImmediatePropagation();
    e.stopPropagation();

    if (e.key === 'Escape') {
      e.preventDefault();
      if (document.pointerLockElement) document.exitPointerLock?.();
      if (currentRun?.player.dead) {
        closeDungeon();
        return;
      }
      menu = menu === 'none' ? 'pause' : 'none';
      menuCursor = 0;
      keys.clear();
      return;
    }

    if (menu !== 'none') {
      const count = menu === 'gameover' ? 2 : 3;
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        menuCursor = (menuCursor - 1 + count) % count;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        menuCursor = (menuCursor + 1) % count;
      } else if (e.key === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleMenuConfirm();
      }
      return;
    }

    if (e.code === 'Tab' || e.code === 'KeyM' || e.key.toLowerCase() === 'm') {
      e.preventDefault();
      showMap = !showMap;
      return;
    }
    if ((e.code === 'KeyE' || e.key.toLowerCase() === 'e') && !e.repeat) {
      e.preventDefault();
      pendingInteract = true;
      return;
    }
    const wMap: Record<string, WeaponId> = {
      Digit1: 'sword',
      Digit2: 'staff',
      Digit3: 'crossbow',
      Digit4: 'grimoire',
      '1': 'sword',
      '2': 'staff',
      '3': 'crossbow',
      '4': 'grimoire',
    };
    const selectedWeapon = wMap[e.code] ?? wMap[e.key];
    if (selectedWeapon) {
      e.preventDefault();
      pendingWeapon = selectedWeapon;
      return;
    }
    const moveKey = normalizeMoveKey(e);
    if (moveKey) {
      e.preventDefault();
      keys.add(moveKey);
    }
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const moveKey = normalizeMoveKey(e);
    if (moveKey) keys.delete(moveKey);
    keys.delete(e.code);
  };

  const onMouseMove = (e: MouseEvent) => {
    if (!active || menu !== 'none') return;
    if (document.pointerLockElement === canvas) {
      const dx = Math.max(-55, Math.min(55, e.movementX));
      pendingTurn += dx * MOUSE_SENSITIVITY;
    }
  };

  const onMouseDown = (e: MouseEvent) => {
    if (!active || e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    if (menu !== 'none') {
      // 點擊選單畫面也能直接確認目前選項
      const rect = canvas.getBoundingClientRect();
      const cy = ((e.clientY - rect.top) / rect.height) * TOTAL_H;
      const count = menu === 'gameover' ? 2 : 3;
      const boxH = menu === 'gameover' ? 124 : 112;
      const by = Math.round((TOTAL_H - boxH) / 2);
      for (let i = 0; i < count; i++) {
        const oy = by + 50 + i * 20;
        if (cy >= oy && cy <= oy + 18) {
          menuCursor = i;
          handleMenuConfirm();
          return;
        }
      }
      return;
    }
    if (document.pointerLockElement !== canvas) {
      canvas.requestPointerLock?.();
    }
    mouseDown = true;
  };

  const onMouseUp = () => {
    mouseDown = false;
  };

  const onWheel = (e: WheelEvent) => {
    if (!active || menu !== 'none' || !currentRun) return;
    e.preventDefault();
    cycleWeapon(currentRun, e.deltaY > 0 ? 1 : -1);
  };

  const onBlur = () => {
    keys.clear();
    mouseDown = false;
  };

  window.addEventListener('keydown', onKeyDown, true);
  window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('blur', onBlur);

  cleanupListeners = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    window.removeEventListener('keyup', onKeyUp, true);
    window.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    canvas.removeEventListener('wheel', onWheel);
    window.removeEventListener('blur', onBlur);
  };

  startDungeonBgm();

  let last = performance.now();
  const loop = (ts: number) => {
    if (!active || !currentRun) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - last) / 1000 || 0.016));
    last = ts;

    try {
      if (menu === 'none') {
        const forward = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0);
        const strafe = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
        const keyTurn = ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * 2.5 * dt;

        stepDungeon(
          currentRun,
          {
            forward,
            strafe,
            turn: pendingTurn + keyTurn,
            attack: mouseDown || keys.has('Space'),
            interact: pendingInteract,
            selectWeapon: pendingWeapon,
          },
          dt,
        );
        pendingTurn = 0;
        pendingInteract = false;
        pendingWeapon = null;

        // 播放本幀觸發的 8-bit 音效
        while (currentRun.sounds.length > 0) {
          const s = currentRun.sounds.shift()!;
          playDungeonSound(s);
        }

        if (currentRun.player.dead) {
          if (!runRecorded) {
            recordRunResult(currentRun, currentPlayerName, 'died');
            runRecorded = true;
          }
          menu = 'gameover';
          menuCursor = 0;
          if (document.pointerLockElement) document.exitPointerLock?.();
        }
      }

      // 畫布用螢幕實際解析度、整個放大畫（關平滑，像素照樣方正），文字、選單才清楚（使用者回報）
      const box = canvas.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      const bw = Math.max(VIEW_W, Math.round(box.width * dpr)), bh = Math.max(TOTAL_H, Math.round(box.height * dpr));
      if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
      ctx.setTransform(bw / VIEW_W, 0, 0, bh / TOTAL_H, 0, 0);
      ctx.imageSmoothingEnabled = false;

      // 繪製 2.5D 第一人稱視角 + 底部 DOOM 公會風 HUD；怪物名牌、文字、選單在高解析度上畫
      headers.length = 0;
      raycaster.render(wctx, currentRun, tex, headers);
      ctx.drawImage(world, 0, 0);
      for (const [e, cx, by] of headers) drawEnemyHeader(ctx, e, cx, by);
      drawTopMessages(ctx, VIEW_W, VIEW_H, currentRun);
      if (showMap && menu === 'none') drawAutomap(ctx, VIEW_W, VIEW_H, currentRun);
      drawDoomHud(ctx, VIEW_W, VIEW_H, HUD_HEIGHT, currentRun, opts.playerSprite);

      // 進場／換層像素淡入淡出
      if (currentRun.floorTransition > 0) {
        const a = Math.min(1, currentRun.floorTransition * 2);
        ctx.fillStyle = `rgba(20, 14, 26, ${a.toFixed(2)})`;
        ctx.fillRect(0, 0, VIEW_W, TOTAL_H);
      }

      if (menu !== 'none') {
        drawMenuOverlay(ctx, VIEW_W, TOTAL_H, menu, menuCursor, currentRun);
      }
    } catch (err) {
      console.error('[guild/dungeon] render error:', err);
    }

    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
}
