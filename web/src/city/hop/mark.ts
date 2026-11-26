import {BoxGeometry,CanvasTexture,Mesh,MeshLambertMaterial} from 'three';
/** Local brand artwork; uses no external texture or model. */
export function hopRoofMark(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=96;
 const c=canvas.getContext('2d')!;c.fillStyle='#f4cf35';c.fillRect(0,0,256,96);c.fillStyle='#191e20';c.font='bold 72px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('Hop',128,51);
 const map=new CanvasTexture(canvas),material=new MeshLambertMaterial({map});
 const mark=new Mesh(new BoxGeometry(.6,.22,.25),material);mark.position.y=1.45;mark.userData.hopTexture=map;return mark;
}
