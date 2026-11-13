import { OBLIQUE, PX } from './grid';
import { kaijuMouth } from './kaijuArt';

export interface BeamPoint { x: number; y: number; z: number }
export interface BeamSpan { x: number; z: number; w: number; h: number; color: number }
export const BREATH_COLORS = [0xd87532, 0xffc35c, 0xfff4d5];

/** at.y / target.y 是顯示高度。輸出已投影到地面，放在 y=0，不能再次壓縮高度。 */
export function kaijuBeamPath(at: BeamPoint & { heading: number }, target: BeamPoint) {
  const mouth = kaijuMouth(at);
  return {
    from: { x: mouth.x, z: mouth.z - mouth.y * OBLIQUE },
    to: { x: target.x, z: target.z - target.y * OBLIQUE }
  };
}

/** 光束用整數像素的橫列組成；嘴邊窄、向外展開，不畫原 3D 圓柱與大光球。 */
export function kaijuBreathPixels(at: BeamPoint & { heading: number }, target: BeamPoint, phase: number): BeamSpan[] {
  const { from, to } = kaijuBeamPath(at, target);
  const dx = (to.x - from.x) * PX, dz = (to.z - from.z) * PX;
  const length = Math.hypot(dx, dz);
  if (!Number.isFinite(length) || length < 0.5) return [];
  // 協定目標正常不超過射程；也限制畸形封包的工作量。
  const count = Math.min(1800, Math.ceil(length * 1.5));
  const spans: BeamSpan[] = [];
  for (let layer = 0; layer < 3; layer++) {
    const rows = new Map<number, [number, number]>();
    for (let i = 0; i <= count; i++) {
      const t = i / count, dist = t * length / PX;
      const x = Math.round(from.x * PX + dx * t), z = Math.round(from.z * PX + dz * t);
      const pulse = ((Math.floor(dist * 1.5) + phase) % 4 === 0 ? 1 : 0);
      const radius = Math.max(0.5, (1.3 + Math.min(1, dist / 2.5) * (4.2 + pulse)) * [1, 0.64, 0.28][layer]!);
      for (let row = Math.ceil(z - radius); row <= Math.floor(z + radius); row++) {
        const half = Math.floor(Math.sqrt(Math.max(0, radius * radius - (row - z) ** 2)));
        const old = rows.get(row);
        rows.set(row, [Math.min(old?.[0] ?? Infinity, x - half), Math.max(old?.[1] ?? -Infinity, x + half)]);
      }
    }
    // 相鄰且相同的橫列合併，斜線仍保留一格一格的階梯邊。
    let previous: BeamSpan | undefined;
    for (const [z, [left, right]] of [...rows].sort((a, b) => a[0] - b[0])) {
      const x = left / PX, w = (right - left + 1) / PX;
      if (previous && previous.x === x && previous.w === w && Math.abs(previous.z + previous.h - z / PX) < 1e-6) previous.h += 1 / PX;
      else {
        previous = { x, z: z / PX, w, h: 1 / PX, color: BREATH_COLORS[layer]! };
        spans.push(previous);
      }
    }
  }
  return spans;
}
