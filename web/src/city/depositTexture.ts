import * as THREE from 'three';
/** Reusable irregular footprint with fine surface detail; no new image assets. */
export function depositTexture(kind:'snow'|'water',size=128){
 const data=new Uint8Array(size*size*4),base=kind==='snow'?[237,244,249]:[42,55,61];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const nx=(x+.5)/size*2-1,ny=(y+.5)/size*2-1,a=Math.atan2(ny,nx),r=Math.hypot(nx,ny);
  const edge=.72+.1*Math.sin(a*3+.5)+.065*Math.sin(a*7)+.035*Math.sin(a*13+1);
  const noise=((Math.imul(x+31,73856093)^Math.imul(y+17,19349663))>>>0)/4294967295;
  const feather=THREE.MathUtils.clamp((edge-r)/.09,0,1);
  const ripple=Math.sin(nx*45+Math.sin(ny*16)*1.5)*Math.sin(ny*60);
  const shade=kind==='snow'?.88+noise*.12:.7+noise*.1+Math.max(0,ripple-.8)*.7;
  const i=(y*size+x)*4;
  for(let c=0;c<3;c++)data[i+c]=Math.round(base[c]!*shade);
  data[i+3]=Math.round(255*feather*(kind==='snow'? .88+noise*.12:.68+noise*.15));
 }
 const texture=new THREE.DataTexture(data,size,size);texture.magFilter=texture.minFilter=THREE.LinearFilter;texture.colorSpace=THREE.SRGBColorSpace;texture.needsUpdate=true;return texture;
}
