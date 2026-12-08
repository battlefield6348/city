// 鉤索裝置（S188，純函式）：城裡有人變成巨人時，其他走路的人武器換成鉤索加刀。
// Q 射繩（再按一下收繩；右鍵按住照舊），定錨後 W 往釘點飛（2026-11-25 使用者：改成往錨點前進）、A／D 繞釘點往左／右擺、都不按就停在原地（2026-12-07 使用者）；W 是直線、A／D 是繞釘點的圓周（2026-12-08 使用者），NPC 鉤索兵保留原本速度飛弧線；
// 繩子只會變短不會變長（拉直時照單擺約束），放開右鍵就沿當下的速度（切線）飛出去；
// 空中受重力；左鍵砍得到後頸（napeInReach）一刀就倒（其他攻擊打巨人沒用）。
type V3 = { x: number; y: number; z: number };

export const ODM_RANGE = 30; // 釘槍射多遠（約 110 公尺；2026-11-25 使用者：70 太遠，可以拉到超遠的地方）
export const ODM_GRAVITY = 9.8;
export const ODM_PULL = 13; // 右鍵按著往釘點拉的加速度（比重力大，站在地上也飛得起來）
export const ODM_PULL_FAST = 22; // 按住空白鍵拉得更快
export const ODM_MIN_ROPE = 2; // 拉到這麼近就停在釘點旁
export const ODM_STEER = 5; // 空中 WASD 微調的加速度
export const ODM_MAX_SPEED = 20; // 2026-11-25 使用者：太快難操控，40 → 20，拉力、噴氣一起放慢
export const NAPE_CLOSE = 3; // 離巨人後頸這麼近，哪個方向都砍得到
// 2026-11-27 使用者：拿掉自動射後頸後太難砍，折衷放寬到約 20 公尺，但 NAPE_CLOSE 以外只有從背後（NAPE_BACK 內）才算
export const NAPE_REACH = 5.3;
export const NAPE_BACK = Math.PI / 3; // 巨人背後左右各 60 度

/** 刀砍不砍得到後頸：dist 是到後頸的距離、behind 是人在不在巨人背後 NAPE_BACK 內。 */
export function napeInReach(dist: number, behind: boolean) {
  return dist <= NAPE_CLOSE || (dist <= NAPE_REACH && behind);
}
export const ODM_GAS = 8; // 空中按 Shift 往視線方向噴氣的加速度
export const HOOK_YANK = 7; // 在地上射釘，先往釘點拉一下（直接進入擺盪）

/**
 * 空中走一步：重力、WASD 微調、噴氣、往釘點拉，再照繩子拉直的約束（不能比繩長遠：位置拉回球面、往外的速度消掉；繩長跟著縮到目前距離）。
 * 回傳新的位置、速度與繩長（anchor 是 null 時就是自由飛行）。
 */
// pull：往釘點拉（沒給當作要拉，NPC 鉤索兵用）；pull 與 swing 都沒有時停在原地。
// swing：繞釘點側擺的水平方向（玩家 Q 定錨後按 A／D：鏡頭左／右），取跟繩子垂直的分量（2026-12-07 使用者）。
export function stepOdm(pos: V3, vel: V3, anchor: V3 | null, rope: number, input: { steer: { x: number; z: number } | null; reel: boolean; pull?: boolean; swing?: V3 | null; gas?: V3 | null }, dt: number) {
  const v = { x: vel.x, y: vel.y - ODM_GRAVITY * dt, z: vel.z };
  if (anchor) {
    const d = { x: anchor.x - pos.x, y: anchor.y - pos.y, z: anchor.z - pos.z };
    const len = Math.hypot(d.x, d.y, d.z);
    const pull = input.pull ?? true;
    const player = input.pull !== undefined; // NPC 鉤索兵不給 pull：照舊受重力、一直往釘點加速飛弧線
    if (player && !pull && !input.swing) v.x = v.y = v.z = 0; // 定錨後沒按 W／A／D：停在原地，不靠慣性或單擺自己動（2026-12-07 使用者）
    else if (len > ODM_MIN_ROPE) {
      if (player) {
        // 玩家（2026-12-08 使用者）：W 直線往釘點飛、A／D 繞釘點圓周運動；只留按著的方向上的速度、不受重力，所以不會飛成弧線
        const n = { x: d.x / len, y: d.y / len, z: d.z / len };
        const along = (u: V3) => Math.max(0, vel.x * u.x + vel.y * u.y + vel.z * u.z);
        const out = { x: 0, y: 0, z: 0 };
        if (pull) {
          const sp = along(n) + (input.reel ? ODM_PULL_FAST : ODM_PULL) * dt;
          out.x += n.x * sp; out.y += n.y * sp; out.z += n.z * sp;
        }
        const s = input.swing;
        if (s) {
          const k = s.x * n.x + s.y * n.y + s.z * n.z;
          const t = { x: s.x - n.x * k, y: s.y - n.y * k, z: s.z - n.z * k };
          const tl = Math.hypot(t.x, t.y, t.z);
          if (tl > 1e-6) {
            const u = { x: t.x / tl, y: t.y / tl, z: t.z / tl };
            const sp = along(u) + ODM_PULL * dt;
            out.x += u.x * sp; out.y += u.y * sp; out.z += u.z * sp;
          }
        }
        v.x = out.x; v.y = out.y; v.z = out.z;
      } else {
        v.y += ODM_GRAVITY * dt * 0.5; // 拉著時重力只算一半，比較好飛
        const a = (input.reel ? ODM_PULL_FAST : ODM_PULL) * dt / len;
        v.x += d.x * a;
        v.y += d.y * a;
        v.z += d.z * a;
      }
    } else if (pull) {
      v.x *= 0.8; v.y = 0; v.z *= 0.8; // 到了：掛在釘點旁
    }
  }
  if (input.steer) {
    v.x += input.steer.x * ODM_STEER * dt;
    v.z += input.steer.z * ODM_STEER * dt;
  }
  if (input.gas) {
    v.x += input.gas.x * ODM_GAS * dt;
    v.y += input.gas.y * ODM_GAS * dt;
    v.z += input.gas.z * ODM_GAS * dt;
  }
  const sp = Math.hypot(v.x, v.y, v.z);
  if (sp > ODM_MAX_SPEED) for (const k of ['x', 'y', 'z'] as const) v[k] *= ODM_MAX_SPEED / sp;
  const p = { x: pos.x + v.x * dt, y: pos.y + v.y * dt, z: pos.z + v.z * dt };
  if (!anchor) return { pos: p, vel: v, rope };
  const d = { x: p.x - anchor.x, y: p.y - anchor.y, z: p.z - anchor.z };
  const len = Math.hypot(d.x, d.y, d.z);
  rope = Math.max(ODM_MIN_ROPE, Math.min(rope, len)); // 繩子只收不放
  if (len > rope && len > 1e-6) {
    const n = { x: d.x / len, y: d.y / len, z: d.z / len };
    p.x = anchor.x + n.x * rope;
    p.y = anchor.y + n.y * rope;
    p.z = anchor.z + n.z * rope;
    const out = v.x * n.x + v.y * n.y + v.z * n.z;
    if (out > 0) {
      v.x -= n.x * out;
      v.y -= n.y * out;
      v.z -= n.z * out;
    }
  }
  return { pos: p, vel: v, rope };
}
