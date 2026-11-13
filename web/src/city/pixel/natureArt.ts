// 原生 32px 像素松樹與岩石，避免把圖集錯格／細長小樹縮成青色碎點。
export type NatureArt = 'pine' | 'rock' | 'bamboo' | 'round';
export function paintNature(g: CanvasRenderingContext2D, kind: NatureArt) {
  g.imageSmoothingEnabled = false;
  const rect = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  rect('#354b3f', 6, 29, 21, 2);
  if (kind === 'bamboo') {
    for (const [x, top] of [[8,7],[16,2],[23,5]]) {
      rect('#446444',x!,top!,2,30-top!);rect('#9dbb6d',x!,top!,1,30-top!);
      for(let y=top!+4;y<27;y+=6){rect('#365c43',x!,y,2,1);rect('#3e7e50',x!-5,y-3,7,2);rect('#73a95f',x!+1,y-5,6,2);}
    } return;
  }
  if (kind === 'round') {
    rect('#5d4b35',14,21,4,9);
    for(const [x,y,w,h] of [[7,2,17,3],[3,5,25,5],[1,10,29,10],[4,20,24,5]])rect('#325d45',x!,y!,w!,h!);
    rect('#4d8b50',5,6,20,12);rect('#7bae60',8,5,13,4);rect('#629c55',3,11,11,6);
    rect('#4d8b50',9,20,14,2);return;
  }
  if (kind === 'rock') {
    for (const [x, y, w, h] of [[9, 10, 13, 2], [5, 12, 21, 4], [3, 16, 26, 10], [6, 26, 21, 3]]) rect('#444f4d', x!, y!, w!, h!);
    rect('#7a8580', 7, 14, 17, 11); rect('#a8b09a', 10, 12, 12, 3);
    rect('#8f9b8b', 6, 16, 8, 7); rect('#606f69', 20, 16, 6, 10);
    rect('#c0c5ac', 11, 14, 8, 2); rect('#56635b', 14, 23, 8, 3);
    return;
  }
  rect('#493e35', 14, 23, 5, 7); rect('#977652', 15, 24, 2, 6);
  for (const [top, bottom, half] of [[1, 12, 7], [6, 20, 11], [13, 27, 14]]) {
    for (let y = top!; y <= bottom!; y++) {
      const span = Math.min(half!, 2 + Math.floor((y - top!) / 2) * 2);
      rect('#254d40', 16 - span, y, span * 2 + 1, 1);
      if (span > 2 && y < bottom! - 2) {
        rect('#3d7750', 17 - span, y, span + 1, 1);
        rect('#599653', 18 - span, y, Math.max(1, span - 3), 1);
      }
    }
    rect('#83b461', 14, top! + 3, 3, 2);
  }
}
