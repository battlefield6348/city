import * as THREE from 'three';
import type { Point } from './walk';
export interface SpringBoardSpot extends Point { heading: number }
/** 遊戲內的 QR 風格圖樣，不編碼網址、不導向外部網站。 */
export function springBoardPattern(): boolean[][] {
  const n = 25;
  const cells = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => ((x * 17 + y * 31 + x * y * 7) % 13) < 6));
  for (const [ox, oy] of [[0, 0], [18, 0], [0, 18]]) {
    for (let y = -1; y <= 7; y++) for (let x = -1; x <= 7; x++) {
      if (oy! + y < 0 || ox! + x < 0 || oy! + y >= n || ox! + x >= n) continue;
      cells[oy! + y]![ox! + x] = x >= 0 && x < 7 && y >= 0 && y < 7 && (x === 0 || x === 6 || y === 0 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4));
    }
  }
  return cells;
}
export function makeSpringBoard(spot: SpringBoardSpot) {
  const root = new THREE.Group(); root.position.set(spot.x, 0, spot.z); root.rotation.y = spot.heading; root.scale.setScalar(0.34);
  const wood = new THREE.MeshLambertMaterial({ color: '#876b50' });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.09), wood); post.position.y = 0.45; root.add(post);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1, 0.09), wood); frame.position.y = 1.1; root.add(frame);
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f5eed5'; ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = '#3a5045'; ctx.textAlign = 'center'; ctx.font = 'bold 23px sans-serif'; ctx.fillText('山中小訊息', 128, 38);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(20, 58, 216, 216);
  const pattern = springBoardPattern(); ctx.fillStyle = '#33463e';
  pattern.forEach((row, y) => row.forEach((on, x) => { if (on) ctx.fillRect(28 + x * 8, 66 + y * 8, 8, 8); }));
  ctx.font = '17px sans-serif'; ctx.fillText('拿出手機，掃描看看？', 128, 302);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.73, 0.91), new THREE.MeshLambertMaterial({ map })); paper.position.set(0, 1.1, 0.051); root.add(paper);
  return root;
}
