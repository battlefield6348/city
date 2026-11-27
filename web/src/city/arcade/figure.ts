/** Block-limbed fighter drawn with strokes; both games pose it from their own state. */
export interface Look { skin: string; suit: string; trim: string; hair: string }
export interface Pose {
  lean: number;      // torso lean, radians (forward positive)
  crouch: number;    // 0..1 lowers the hips
  armF: number;      // arm angles from hanging-down, radians, forward positive
  armB: number;
  legF: number;
  legB: number;
  lift?: number;     // pixels above the floor
  flash?: boolean;   // hit flash
  tilt?: number;     // whole-body rotation (knockdown)
}

export const IDLE: Pose = { lean: 0, crouch: 0, armF: 0.5, armB: 0.2, legF: 0.12, legB: -0.12 };

function limb(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, ang: number, bend: number, w: number, color: string) {
  const mx = x + Math.sin(ang) * len * 0.5, my = y + Math.cos(ang) * len * 0.5;
  const ex = mx + Math.sin(ang - bend) * len * 0.5, ey = my + Math.cos(ang - bend) * len * 0.5;
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
  return { x: ex, y: ey };
}

/** (x, floorY) is the point between the feet. Facing is +1 (right) or -1 (left). */
export function drawFigure(ctx: CanvasRenderingContext2D, x: number, floorY: number, facing: 1 | -1, look: Look, pose: Pose, scale = 1) {
  ctx.save();
  ctx.translate(x, floorY - (pose.lift ?? 0) * scale);
  ctx.scale(facing * scale, scale);
  if (pose.tilt) { ctx.translate(0, -12); ctx.rotate(pose.tilt); ctx.translate(0, 12); }
  const suit = pose.flash ? '#ffffff' : look.suit, skin = pose.flash ? '#ffffff' : look.skin, trim = pose.flash ? '#ffffff' : look.trim;
  const hipY = -36 + pose.crouch * 14, hipX = -pose.crouch * 3;
  const shY = hipY - 26 + pose.crouch * 2;
  // far limbs first
  limb(ctx, hipX, hipY, 36 - pose.crouch * 8, pose.legB, 0.2 + pose.crouch * 1.1, 9, trim);
  limb(ctx, Math.sin(pose.lean) * 26 + hipX, shY, 26, pose.armB, 0.5, 7, skin);
  // torso
  ctx.save();
  ctx.translate(hipX, hipY); ctx.rotate(pose.lean);
  ctx.fillStyle = suit; ctx.fillRect(-9, -28, 18, 30);
  ctx.fillStyle = trim; ctx.fillRect(-9, -5, 18, 5);
  // head
  ctx.fillStyle = skin; ctx.fillRect(-7, -44, 14, 15);
  ctx.fillStyle = pose.flash ? '#ffffff' : look.hair; ctx.fillRect(-8, -47, 16, 7); ctx.fillRect(-9, -44, 4, 10);
  ctx.fillStyle = '#10131c'; ctx.fillRect(2, -38, 3, 3);
  ctx.restore();
  // near limbs
  limb(ctx, hipX, hipY, 36 - pose.crouch * 8, pose.legF, 0.2 + pose.crouch * 1.1, 9, trim);
  const hand = limb(ctx, Math.sin(pose.lean) * 26 + hipX, shY, 26, pose.armF, 0.4, 7, skin);
  ctx.fillStyle = look.trim; ctx.beginPath(); ctx.arc(hand.x, hand.y, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'center', shadow = '#05070d') {
  ctx.font = `bold ${size}px system-ui, "Microsoft JhengHei", sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = shadow; ctx.fillText(text, x + Math.max(1, size / 14), y + Math.max(1, size / 14));
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
