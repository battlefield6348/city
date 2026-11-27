import { HOME_STORY, type Home } from './costco';
import type { Point } from './walk';

/** S199：沙發旁固定坐著的貓咪＋連點兩次觸發「OIIA CAT」迷因狀態機。 */
export interface HomeCat {
  x: number;
  z: number;
  heading: number;
  /** 距離上次點擊的時間（秒） */
  clock: number;
  lastTapAt: number;
  /** OIIA 瘋狂旋轉剩餘秒數（0 = 淡定坐著） */
  oiiaLeft: number;
  oiiaElapsed: number;
}

export interface CatTapResult {
  triggered: boolean;
  message: string;
}

export const CAT_DOUBLE_TAP_WINDOW = 1.8;
export const CAT_OIIA_DURATION = 6.8;

export function createHomeCat(home: Home): HomeCat {
  return {
    x: home.catSpot.x - home.center.x,
    z: home.catSpot.z - home.center.z,
    heading: -Math.PI / 2, // 坐在左側窗邊咖啡色地墊上，面向客廳
    clock: 0,
    lastTapAt: -99,
    oiiaLeft: 0,
    oiiaElapsed: 0
  };
}

export function stepHomeCat(cat: HomeCat, dt: number): void {
  const d = Math.max(0, Math.min(0.25, dt));
  cat.clock += d;
  if (cat.oiiaLeft > 0) {
    cat.oiiaLeft = Math.max(0, cat.oiiaLeft - d);
    cat.oiiaElapsed += d;
  } else {
    cat.oiiaElapsed = 0;
  }
}

export function tapHomeCat(cat: HomeCat): CatTapResult {
  cat.lastTapAt = cat.clock;
  cat.oiiaLeft = CAT_OIIA_DURATION;
  cat.oiiaElapsed = 0;
  return { triggered: true, message: '🐱✨ O-I-I-A-I-O-I-I-I-A-I！！' };
}

export function nearHomeCat(home: Home | null, cat: HomeCat | null, player: Point, feet = 0): boolean {
  if (!home || !cat || feet >= HOME_STORY * 0.5) return false;
  return Math.hypot(home.center.x + cat.x - player.x, home.center.z + cat.z - player.z) < 0.52;
}
