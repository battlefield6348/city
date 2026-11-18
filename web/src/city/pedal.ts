// 騎腳踏車踩踏板（S158）：角色模型沒有膝蓋，整隻腿以胯為軸往前抬再一上一下交替擺（左右差半圈），越快踩越快。
// 照車速算，不用同步：別人騎的照他送的車速（PeerState.speed）踩。動畫（mixer）更新之後呼叫，腿的角度直接蓋掉（從綁定姿勢算，不累積）。
import * as THREE from 'three';

export const PEDAL_LEGS = 1.0; // 腿往前抬幾弧度（坐在座墊上、腳在踏板上）
export const PEDAL_SWING = 0.38; // 一上一下各擺多少
export const PEDAL_RATE = 3.8; // 每單位車速曲柄轉幾弧度／秒（時速 30 約每分鐘 80 圈）
export const PEDAL_MAX = 12; // 曲柄最快幾弧度／秒

const euler = new THREE.Euler();

interface PedalRig {
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  crank: number;
}

/** 曲柄這格轉多少（純函式，測試用）。 */
export const crankStep = (speed: number, dt: number) => Math.min(PEDAL_MAX, Math.abs(speed) * PEDAL_RATE) * dt;

export const KICK_PERIOD = 0.9; // 滑板車踢一下多久（秒）
export const KICK_BACK = 0.7; // 踢的那隻腳往後擺幾弧度

/** 滑板車踢腳（S158）：右腳照時間往後踢再收回（正弦半圈，後半段腳踩在板上），沒在加速（快到極速或停著）就兩腳站著。 */
export function kickAngle(t: number, speed: number, top: number): number {
  if (Math.abs(speed) < 0.05 || Math.abs(speed) > top * 0.92) return 0;
  const ph = (t % KICK_PERIOD) / KICK_PERIOD;
  return ph < 0.5 ? Math.sin(ph * 2 * Math.PI) * KICK_BACK : 0;
}

/** 站在滑板車上：左腳踩板、右腳照 kickAngle 往後踢（從綁定姿勢算，蓋掉動畫的腿）。 */
export function kick(root: THREE.Object3D, speed: number, top: number) {
  const legL = root.getObjectByName('leg-left');
  const legR = root.getObjectByName('leg-right');
  if (!legL || !legR) return;
  legL.quaternion.identity();
  legR.quaternion.setFromEuler(euler.set(kickAngle(performance.now() / 1000, speed, top), 0, 0));
}

/** 照車速把兩腿擺到踩踏板的位置；找不到腿的骨頭就不動。 */
export function pedal(root: THREE.Object3D, speed: number, dt: number) {
  const d = root.userData as { pedal?: PedalRig | null };
  if (d.pedal === undefined) {
    const legL = root.getObjectByName('leg-left');
    const legR = root.getObjectByName('leg-right');
    d.pedal = legL && legR ? { legL, legR, crank: 0 } : null;
  }
  const p = d.pedal;
  if (!p) return;
  p.crank = (p.crank + crankStep(speed, dt)) % (Math.PI * 2);
  const s = Math.sin(p.crank) * PEDAL_SWING;
  p.legL.quaternion.setFromEuler(euler.set(-PEDAL_LEGS + s, 0, 0));
  p.legR.quaternion.setFromEuler(euler.set(-PEDAL_LEGS - s, 0, 0));
}
