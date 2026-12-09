// AI 城（賽博龐克主題 neon）的武器（2026-12-03 使用者：武器換成賽博龐克風格，每把有不同的攻擊方式）。
// 內部武器名照舊（同步、擊殺通知、選盤都用它），只有 AI 城換顯示名與行為；純函式，場景在 CityScene。
import type { Weapon } from './combat';

type V3 = { x: number; y: number; z: number };

export const CYBER_LABELS: Record<Weapon, string> = {
  punch: '義體重拳',
  knife: '烈焰武士刀',
  pistol: '雷射手槍',
  rifle: '智慧追蹤步槍',
  sniper: '磁軌砲',
  rocket: '電漿脈衝砲',
  grenade: '智慧榴彈',
  minigun: '電漿加特林'
};

export const SMART_CONE = 0.2; // 智慧步槍：準心左右約 11° 內的目標，子彈自己轉過去
export const SMART_CHEST = 0.25; // 瞄目標腳底往上多高（身體中段）
export const PLASMA_BLAST = 1.6; // 電漿脈衝砲爆炸半徑是一般火箭的幾倍
export const SEEK_RANGE = 6; // 智慧榴彈：多遠內的目標會被盯上
export const SEEK_ACCEL = 14; // 往目標加速多快（單位／秒²）
export const SEEK_STICK = 0.35; // 貼到這麼近就爆
export const HEAT_PER_SHOT = 0.025; // 電漿加特林：每發加多少熱（約 40 發過熱）
export const HEAT_COOL = 0.35; // 每秒散多少熱
export const OVERHEAT_SECONDS = 2.5; // 過熱要冷卻幾秒才能再開火

/** 智慧步槍挑誰：準心方向 SMART_CONE 內、射程內、角度最小的那個（回目標點，沒有回 null）。 */
export function smartAim(origin: V3, dir: V3, targets: V3[], range: number, cone = SMART_CONE): V3 | null {
  let best: V3 | null = null;
  let bestAngle = cone;
  const dl = Math.hypot(dir.x, dir.y, dir.z) || 1;
  for (const t of targets) {
    const p = { x: t.x, y: t.y + SMART_CHEST, z: t.z };
    const v = { x: p.x - origin.x, y: p.y - origin.y, z: p.z - origin.z };
    const d = Math.hypot(v.x, v.y, v.z);
    if (d < 0.3 || d > range) continue;
    const a = Math.acos(Math.max(-1, Math.min(1, (v.x * dir.x + v.y * dir.y + v.z * dir.z) / (d * dl))));
    if (a < bestAngle) [best, bestAngle] = [p, a];
  }
  return best;
}

/** 電漿加特林開一發：回新的熱度與有沒有過熱（過熱的這發照樣打出去）。 */
export function heatUp(heat: number): { heat: number; overheated: boolean } {
  const h = heat + HEAT_PER_SHOT;
  return h >= 1 ? { heat: 0, overheated: true } : { heat: h, overheated: false };
}

/** 智慧榴彈每格往最近的目標加速（水平與垂直都轉過去）；回這格貼不貼上（要爆）。沒有目標不動 vel。 */
export function seekStep(pos: V3, vel: V3, targets: V3[], dt: number): boolean {
  let best: V3 | null = null;
  let bestD = SEEK_RANGE;
  for (const t of targets) {
    const d = Math.hypot(t.x - pos.x, t.y + SMART_CHEST - pos.y, t.z - pos.z);
    if (d < bestD) [best, bestD] = [t, d];
  }
  if (!best) return false;
  if (bestD < SEEK_STICK) return true;
  const k = (SEEK_ACCEL * dt) / bestD;
  vel.x += (best.x - pos.x) * k;
  vel.y += (best.y + SMART_CHEST - pos.y) * k;
  vel.z += (best.z - pos.z) * k;
  return false;
}
