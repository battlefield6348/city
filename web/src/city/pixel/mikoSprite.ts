/** Keep the existing character silhouette and animation; change only the shrine attendant's palette. */
export function mikoSheet(source: HTMLImageElement) {
  const c=document.createElement('canvas');c.width=source.width;c.height=source.height;
  const g=c.getContext('2d')!;g.drawImage(source,0,0);
  const image=g.getImageData(0,0,c.width,c.height);
  const palette: Record<string, [number,number,number]> = {
    '141,82,67':[43,37,46], '220,134,82':[67,53,62], '197,118,82':[52,42,52],
    '66,163,121':[246,239,224], '54,144,105':[207,204,197],
    '214,212,170':[194,55,58], '197,185,147':[147,43,50]
  };
  for(let i=0;i<image.data.length;i+=4){if(!image.data[i+3])continue;const color=palette[`${image.data[i]},${image.data[i+1]},${image.data[i+2]}`];if(color){image.data[i]=color[0];image.data[i+1]=color[1];image.data[i+2]=color[2];}}
  g.putImageData(image,0,0);return c;
}
