import type { Point } from './walk';

// 鍵盤輸入先合成前後、左右；走路／載具各自保留原本的速度和轉向規則。
const MOVE_KEYS = new Map<string, readonly [number, number]>([
  ['KeyW', [1, 0]], ['ArrowUp', [1, 0]], ['KeyS', [-1, 0]], ['ArrowDown', [-1, 0]],
  ['KeyA', [0, -1]], ['ArrowLeft', [0, -1]], ['KeyD', [0, 1]], ['ArrowRight', [0, 1]]
]);

export const isMoveKey = (code: string) => MOVE_KEYS.has(code);

export function moveInput(keys: ReadonlySet<string>): [number, number] {
  let forward = 0;
  let sideways = 0;
  for (const key of keys) {
    const move = MOVE_KEYS.get(key);
    if (!move) continue;
    forward += move[0];
    sideways += move[1];
  }
  return [forward, sideways];
}

export function driveInput(keys: ReadonlySet<string>): { throttle: number; steer: number } {
  const [throttle, sideways] = moveInput(keys);
  return { throttle, steer: sideways === 0 ? 0 : -sideways };
}

/** 將輸入轉成水平世界方向。3D 由鏡頭提供前方，2D 由畫面的北方提供。 */
export function moveDir(look: Point, forward: number, sideways: number): Point {
  const facingLength = Math.hypot(look.x, look.z) || 1;
  const x = look.x / facingLength;
  const z = look.z / facingLength;
  const dx = x * forward - z * sideways;
  const dz = z * forward + x * sideways;
  const length = Math.hypot(dx, dz) || 1;
  return { x: dx / length, z: dz / length };
}

export const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/** 主要指標是手指（手機、平板）：城市改用畫面上的搖桿與按鈕（CityTouchControls），游標鎖改成假鎖（CityScene.lockPointer） */
export const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
