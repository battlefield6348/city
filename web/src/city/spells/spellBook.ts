import { arcStroke, circleStroke, diamondStroke, heartStroke, infinityStroke, shieldStroke, spiralStroke, starStroke, triangleStroke, zigzagStroke, type Point } from './recognizer';
import { snakeStroke, waveStroke, type SpellKind } from './wandSpell';

export const spellBook: { kind: SpellKind; hint: string; points: Point[] }[] = [
  { kind: 'slash', hint: '任意方向劃直線', points: [{ x: 0, y: 200 }, { x: 100, y: 100 }, { x: 200, y: 0 }] },
  { kind: 'line', hint: '左上往右，再折回左下', points: [{ x: 0, y: 0 }, { x: 160, y: 100 }, { x: 0, y: 200 }] },
  { kind: 'repulse', hint: '畫 W，按住左鍵蓄力，放開施放', points: [{ x: 0, y: 20 }, { x: 50, y: 180 }, { x: 100, y: 40 }, { x: 150, y: 180 }, { x: 200, y: 20 }] },
  { kind: 'shield', hint: '底部畫尖，再施放一次關閉', points: shieldStroke(0, 1) },
  { kind: 'circle', hint: '繞一圈回到起點', points: circleStroke(0, 1) },
  { kind: 'zigzag', hint: '一筆寫出 Z', points: zigzagStroke(false, false) },
  { kind: 'triangle', hint: '畫三角形，對波連點左鍵', points: triangleStroke(0, 1) },
  { kind: 'water', hint: '橫畫波浪，對波連點左鍵', points: waveStroke },
  { kind: 'diamond', hint: '畫封閉菱形', points: diamondStroke(0, 1) },
  { kind: 'blackHole', hint: '從外向內繞兩圈半', points: spiralStroke(2.5, 1, false) },
  { kind: 'spiral', hint: '由上往下畫 S', points: snakeStroke },
  { kind: 'heart', hint: '從心尖繞回起點', points: heartStroke(true, 1) },
  { kind: 'star', hint: '一筆畫星，身旁法陣連射五秒', points: starStroke(0, 1) },
  { kind: 'cee', hint: '畫 C，開口朝右', points: arcStroke('right', 'top') },
  { kind: 'uncee', hint: '畫反 C，開口朝左', points: arcStroke('left', 'top') },
  { kind: 'infinity', hint: '橫寫 8，尚未開放傳送', points: infinityStroke('center', 1, false) },
  { kind: 'tap', hint: '右鍵點一下', points: [] },
];
