import type { Facing } from './grid';
import { NINJA_DIRECTION } from '@/pixelArt/ninjaAdventure';

/** 32px 騎乘圖：車身與坐姿一次合成，角色不跟著車身旋轉。 */
export function bikeCanvas(face: Facing, rider?: HTMLImageElement, passenger?: HTMLImageElement, variant = 0) {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d')!; g.imageSmoothingEnabled = false;
  const side = face === 'left' || face === 'right';
  if (face === 'left') { g.translate(32, 0); g.scale(-1, 1); }
  const box = (x: number, y: number, w: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const body = variant % 2 ? '#b56b51' : '#718f9a';
  const ink = '#292d32', metal = '#a5afb0';
  const polygon = (points: number[][], color: string) => {
    g.fillStyle = color; g.beginPath();
    points.forEach(([x, y], i) => i ? g.lineTo(x!, y!) : g.moveTo(x!, y!));
    g.closePath(); g.fill();
  };
  if (side) {
    // 分離的八角輪胎與輪轂：中間留白，不再以長方塊連成平台。
    for (const x of [6, 25]) {
      box(x - 3, 23, 7, 9, ink); box(x - 4, 25, 9, 5, ink);
      box(x - 2, 25, 5, 5, metal); box(x, 26, 1, 3, '#616d75');
    }
    polygon([[6,27],[12,20],[20,20],[16,27]], '#616d75');
    polygon([[8,26],[12,21],[17,26]], ink);
    box(13, 22, 5, 5, '#616d75'); box(14, 23, 3, 1, metal);
    // 後座上翹、油箱、窄前罩、斜前叉。
    polygon([[2,17],[11,18],[16,20],[9,22],[3,20]], body);
    box(4, 16, 10, 2, ink);
    polygon([[13,18],[15,15],[20,15],[23,19],[18,22]], body);
    box(16, 15, 4, 1, '#c4d4cc');
    polygon([[21,18],[23,17],[27,27],[25,28]], metal);
    polygon([[22,15],[26,16],[28,21],[24,21]], body);
    box(25, 17, 3, 2, '#f0d5a0');
    box(21, 13, 2, 5, ink); box(19, 12, 5, 2, ink);
    box(2, 19, 2, 2, '#cf7151'); box(8, 28, 12, 2, metal);
  } else {
    const up = face === 'up', front = up ? 5 : 26, rear = up ? 27 : 6;
    box(14, front, 4, 6, ink); box(14, rear, 4, 5, ink);
    box(12, 12, 8, 12, ink);
    box(13, 12, 6, 6, body); box(14, 18, 4, 6, '#514c43');
    const bars = up ? 9 : 22;
    box(7, bars, 18, 2, metal); box(7, bars - 1, 3, 3, ink); box(22, bars - 1, 3, 3, ink);
    box(8, bars - 4, 2, 3, metal); box(22, bars - 4, 2, 3, metal);
    box(6, bars - 5, 4, 2, ink); box(22, bars - 5, 4, 2, ink);
    box(12, up ? 7 : 24, 8, 4, body); box(14, up ? 7 : 25, 4, 2, '#f0d5a0');
    box(14, up ? 26 : 6, 4, 2, '#cf7151');
  }
  // 先後座再駕駛；只取頭與上身，下方補彎腿，不使用行走中的直腿。
  const person = (image: HTMLImageElement, rear: boolean) => {
    const col = NINJA_DIRECTION[side ? 'right' : face];
    const x = side ? (rear ? 0 : 8) : 8, y = rear ? (face === 'up' ? 10 : 0) : 3;
    g.drawImage(image, col * 16, 0, 16, 12, x, y, 16, 12);
    box(x + 5, y + 11, 6, 3, '#514c43');
    box(x + 8, y + 13, 3, 5, '#514c43'); box(x + 8, y + 17, 5, 2, ink);
    if (!rear) box(side ? 19 : 10, side ? 13 : 19, side ? 3 : 13, 2, '#c4b58a');
  };
  if (passenger) person(passenger, true);
  if (rider) person(rider, false);
  return c;
}
