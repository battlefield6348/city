/** Four directions × four paddling frames; the selected avatar supplies its own head. */
export function swimStrokeCanvas() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  for (let d = 0; d < 4; d++) for (let f = 0; f < 4; f++) {
    g.save(); g.translate(f*32+16, d*32+16); g.rotate(d*Math.PI/2);
    const beat = [0, 2, 0, -2][f]!;
    g.fillStyle = '#254f63'; g.fillRect(-3,-3,6,10);
    g.fillStyle = '#edbc8e';
    // Broad alternating arm sweeps and small kicks, instead of a walking silhouette.
    g.fillRect(-8,-4+beat,6,3); g.fillRect(2,-4-beat,6,3);
    g.fillRect(-4,6,3,4+beat); g.fillRect(1,6,3,4-beat);
    g.fillStyle = '#d4f5f6'; g.fillRect(-10,-1+beat,2,1); g.fillRect(8,-1-beat,2,1);
    g.fillRect(-5,11+beat,3,1); g.fillRect(2,11-beat,3,1);
    g.restore();
  }
  return canvas;
}
