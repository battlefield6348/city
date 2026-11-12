import * as THREE from 'three';
import { SHRINE, EMA_SLOTS } from '../shrine';
import { plantSpots, siteCenter, siteToWorld, type Plaza, type Suburbs } from '../suburbs';
import type { ShrineDecor } from '../roadShrine';
import { SACRED_SPOTS } from '../sacredSpots';
import type { Point } from '../walk';
import { sortOrder } from './PixelView';

export const PIXEL_SHRINE = 'pixelShrine';
export function markShrine<T extends THREE.Object3D>(object: T): T { object.userData[PIXEL_SHRINE] = true; return object; }
export function shrineMeshes(root: THREE.Object3D | null) {
  const result: THREE.Object3D[] = [];
  root?.traverse(o => { if (o.userData[PIXEL_SHRINE]) result.push(o); });
  return result;
}
export function shrineLocal(site: Plaza, p: Point): Point {
  const c = siteCenter(site), dx = p.x - c.x, dz = p.z - c.z;
  return { x: dx * Math.cos(site.rotY) - dz * Math.sin(site.rotY), z: dx * Math.sin(site.rotY) + dz * Math.cos(site.rotY) };
}
export function insideShrine(site: Plaza, p: Point) {
  const q = shrineLocal(site,p), h = SHRINE.hall;
  return q.x > -h.x && q.x < h.x && q.z > h.back && q.z < h.front + 0.6;
}
const tone = (night: number) => 1 - night * 0.55;
type Asset = 'hall' | 'hall-south' | 'hall-north' | 'hall-west' | 'hall-east' | 'torii' | 'post' | 'ema' | 'water' | 'tree' | 'bamboo' | 'lantern' | 'kuji';

/** Independent sprites at the existing collision/interaction coordinates; no whole-map image. */
export class ShrinePixel {
  ready = false;
  private site: Plaza | null = null;
  private root = new THREE.Group();
  private ground = new THREE.Group();
  private textures = new Map<Asset, THREE.Texture>();
  private materials: THREE.MeshBasicMaterial[] = [];
  private hall: THREE.Mesh | null = null;
  private plaques: THREE.Mesh[] = [];
  private ties: THREE.Mesh[] = [];
  private bell: THREE.Mesh | null = null;
  private coin: THREE.Mesh | null = null;
  private actionAt = -Infinity;
  private action: 'bell' | 'coin' | 'tie' = 'bell';
  private tied = 0;
  private emaCount = 0;
  private disposed = false;
  private interiors: THREE.Mesh[] = [];
  private canopies: {mesh: THREE.Mesh; foot: Point; width: number; height: number}[] = [];
  private hints: {mesh: THREE.Mesh; at: Point}[] = [];
  constructor(private actors: THREE.Scene) {
    actors.add(this.root, this.ground);
    const loader = new THREE.TextureLoader();
    Promise.all((['hall','hall-south','hall-north','hall-west','hall-east','torii','post','ema','water','tree','bamboo','lantern','kuji'] as Asset[]).map(async name => {
      const texture = await loader.loadAsync(`/sprites/shrine-pixel/${name}.png`);
      if (this.disposed) { texture.dispose(); return; }
      texture.minFilter = texture.magFilter = THREE.NearestFilter;
      texture.generateMipmaps = false; texture.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(name,texture);
    })).then(()=>{ if (!this.disposed) this.ready = true; }).catch(()=>{});
  }
  private material(options: THREE.MeshBasicMaterialParameters) {
    const m = new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,depthTest:false,...options});
    m.userData.base = m.color.clone(); this.materials.push(m); return m;
  }
  private rect(p: Point, w: number, d: number, color: string, y = 0.04) {
    const site = this.site!, at = siteToWorld(site,p);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),this.material({color}));
    mesh.position.set(at.x,site.y+y,at.z);mesh.rotation.y=site.rotY;mesh.renderOrder=5;this.ground.add(mesh);
    const h=SHRINE.hall;if(p.x>=-h.x&&p.x<=h.x&&p.z>=h.back&&p.z<=h.front)this.interiors.push(mesh);
    return mesh;
  }
  private sprite(name: Asset, at: Point, width: number, angle: number, local = true) {
    const site = this.site!;
    if (name==='hall') {
      const direction = ((Math.round(site.rotY/(Math.PI/2))%4)+4)%4;
      name = (['hall-south','hall-east','hall-north','hall-west'] as Asset[])[direction]!;
    }
    const texture = this.textures.get(name)!;
    const image = texture.image as HTMLImageElement;
    const height = width * image.height / image.width;
    const foot = local ? siteToWorld(site,at) : at;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width,height).rotateX(-Math.PI/2),this.material({map:texture,alphaTest:0.08}));
    // Anchor the feet/base at the collision position, not the middle of the image.
    // The camera remains north-up: use an actual directional building view, never rotate a flat facade sideways.
    const direction=((Math.round(site.rotY/(Math.PI/2))%4)+4)%4;
    const doorU=name.startsWith('hall-') ? (direction===1?0.83:direction===3?0.17:0.5) : 0.5;
    const doorV=name.startsWith('hall-') ? 0.88 : 1;
    mesh.position.set(foot.x+(0.5-doorU)*width,site.y+0.06,foot.z+(0.5-doorV)*height);
    mesh.rotation.y=0;mesh.renderOrder=sortOrder(foot.z+0.02);this.root.add(mesh);
    if(name==='tree'||name==='bamboo')this.canopies.push({mesh,foot,width,height});
    return mesh;
  }
  sync(site: Plaza | null, suburbs?: Suburbs | null) {
    if (!this.ready || site===this.site) return;
    this.clear();this.site=site;
    if (!site) return;
    const h=SHRINE.hall;
    // Walkable interior remains at the original footprint; entering removes the roof.
    this.rect({x:0,z:(h.back+h.front)/2},h.x*2,h.front-h.back,'#a97d4c');
    for(let z=h.back;z<h.front;z+=0.5)this.rect({x:0,z},h.x*2,0.035,'#775334',0.045);
    const rear=this.sprite('hall',{x:0,z:h.back},3.2,site.rotY);
    rear.renderOrder=sortOrder(siteToWorld(site,{x:0,z:h.back}).z);
    this.hall=this.sprite('hall',{x:0,z:h.front},6.4,site.rotY);
    this.gate(siteToWorld(site,{x:0,z:SHRINE.torii.z}),SHRINE.torii.x,site.rotY,1.65);
    this.sprite('ema',SHRINE.ema,1.8,site.rotY);
    this.sprite('water',SHRINE.temizuya,1.7,site.rotY);
    if(suburbs)for(const at of plantSpots(suburbs,site,90,0.9,23))this.sprite('bamboo',at,1.1,0,false);
    for(const [key,text] of [['temizuya','E 淨手'],['box','E 參拜'],['ema','E 繪馬'],['kuji','E 御神籤']] as const){
      const at=siteToWorld(site,SACRED_SPOTS.shrine[key]!);
      const c=document.createElement('canvas');c.width=128;c.height=32;const g=c.getContext('2d')!;
      g.fillStyle='#233b36';g.fillRect(0,0,128,32);g.fillStyle='#fff5cf';g.font='bold 19px sans-serif';g.textAlign='center';g.fillText(text,64,23);
      const texture=new THREE.CanvasTexture(c);texture.minFilter=texture.magFilter=THREE.NearestFilter;
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.6,0.65).rotateX(-Math.PI/2),this.material({map:texture}));
      mesh.position.set(at.x,site.y+0.1,at.z-1.4);mesh.renderOrder=3_000_002;mesh.visible=false;this.root.add(mesh);this.hints.push({mesh,at});
    }
    const decor=site.decor.shrine as ShrineDecor | undefined;
    for(const at of decor?.torii??[])this.gate(at,1,at.heading,2.27);
    // Existing collision locations for lanterns, altar, offering box and fortune rack.
    for(const x of [-SHRINE.lantern.x,SHRINE.lantern.x]) this.lantern({x,z:SHRINE.lantern.z});
    for(const at of decor?.lanterns??[])this.lantern(at,false);
    this.rect({x:0,z:(SHRINE.altar.z0+SHRINE.altar.z1)/2},SHRINE.altar.x*2,0.45,'#e8d9bc');
    this.rect({x:0,z:(SHRINE.box.z0+SHRINE.box.z1)/2},SHRINE.box.x*2,0.35,'#6e4028');
    for(let x=-0.4;x<0.5;x+=0.16)this.rect({x,z:-0.38},0.055,0.3,'#342b25',0.05);
    this.bell=this.rect({x:0,z:SHRINE.box.z1+0.15},0.16,0.18,'#e2bb55',0.08);
    this.bell.renderOrder=sortOrder(siteToWorld(site,{x:0,z:SHRINE.box.z1+0.15}).z)+1;
    this.coin=this.rect({x:0,z:SHRINE.box.z1+0.5},0.1,0.1,'#f1cb60',0.09);this.coin.visible=false;
    this.coin.renderOrder=3_000_001;
    this.sprite('kuji',SHRINE.kuji,1.5,site.rotY);
    for(let i=0;i<12;i++){const tie=this.rect({x:SHRINE.kuji.x-0.5+i*0.09,z:SHRINE.kuji.z+0.05},0.055,0.16,'#fff3d6',0.05);tie.visible=false;this.ties.push(tie);}
    for(let i=0;i<EMA_SLOTS;i++){const plaque=this.rect({x:SHRINE.ema.x-0.6+(i%8)*0.17,z:SHRINE.ema.z-0.35+Math.floor(i/8)*0.2},0.12,0.13,'#f0c780',0.08);plaque.renderOrder=sortOrder(siteToWorld(site,SHRINE.ema).z)+1;this.plaques.push(plaque);}
    this.setEma(this.emaCount);
  }
  private gate(at: Point, half: number, angle: number, height: number) {
    const site=this.site!;
    for(const sign of [-1,1]){
      const foot={x:at.x+sign*half*Math.cos(angle),z:at.z-sign*half*Math.sin(angle)};
      const pole=this.sprite('post',foot,0.26,0,false);
      const image=(this.textures.get('post')!.image as HTMLImageElement);
      const expected=height*0.6;
      pole.scale.z=expected/(0.26*image.height/image.width);
      pole.position.z=foot.z-expected/2;
    }
    for(const [width,y,h,color] of [[half*2+0.4,height,0.14,'#302e3e'],[half*2+0.2,height-0.13,0.12,'#ba3d36'],[half*2+0.1,height*0.73,0.1,'#c34034']] as const){
      const beam=new THREE.Mesh(new THREE.BoxGeometry(width,h,0.14),this.material({color}));
      beam.position.set(at.x,site.y+y,at.z);beam.rotation.y=angle;beam.renderOrder=sortOrder(at.z+0.02);this.root.add(beam);
    }
  }
  private lantern(p: Point, local = true) {
    this.sprite('lantern',p,0.6,0,local);
  }
  setEma(count: number) { this.emaCount=count;this.plaques.forEach((p,i)=>p.visible=i<count); }
  act(action:'bell'|'coin'|'tie') { this.action=action;this.actionAt=performance.now();if(action==='tie')this.tied=Math.min(12,this.tied+1); }
  frame(night: number, player: Point | null) {
    this.root.visible=this.ground.visible=this.ready&&this.site!==null;
    if(!this.site)return;
    for(const m of this.materials)m.color.copy(m.userData.base as THREE.Color).multiplyScalar(tone(night));
    // Real interior: roof gone, floor, offering box and player visible at their actual positions.
    const indoors=!!player&&insideShrine(this.site,player);
    if(this.hall)(this.hall.material as THREE.MeshBasicMaterial).opacity=indoors?0:1;
    for(const mesh of this.interiors)mesh.visible=indoors;
    for(const {mesh,foot,width,height} of this.canopies){
      const covered=player&&player.z<foot.z&&Math.abs(player.x-mesh.position.x)<width/2&&player.z>mesh.position.z-height/2;
      (mesh.material as THREE.MeshBasicMaterial).opacity=covered?0.3:1;
    }
    let closest: typeof this.hints[number] | null = null, distance=2;
    for(const hint of this.hints){hint.mesh.visible=false;if(player){const d=Math.hypot(player.x-hint.at.x,player.z-hint.at.z);if(d<distance){closest=hint;distance=d;}}}
    if(closest)closest.mesh.visible=true;
    const seconds=(performance.now()-this.actionAt)/1000;
    if(this.coin){this.coin.visible=indoors&&this.action==='coin'&&seconds<0.65;if(this.coin.visible){const at=siteToWorld(this.site!,{x:0.1*(1-seconds/0.65),z:SHRINE.box.z1+0.5-seconds});this.coin.position.x=at.x;this.coin.position.z=at.z;}}
    if(this.bell){const at=siteToWorld(this.site,{x:this.action==='bell'&&seconds<2?Math.sin(seconds*20)*0.1:0,z:SHRINE.box.z1+0.15});this.bell.position.x=at.x;this.bell.position.z=at.z;}
    this.ties.forEach((t,i)=>t.visible=i<this.tied);
  }
  covers(player: Point) {return !!this.site&&this.ready&&!!this.hall&&(this.hall.material as THREE.MeshBasicMaterial).opacity>0.5&&insideShrine(this.site,player);}
  private clear() { for(const group of [this.root,this.ground]){group.traverse(o=>{if((o as THREE.Mesh).isMesh)(o as THREE.Mesh).geometry.dispose();});group.clear();}for(const m of this.materials)m.dispose();this.materials=[];this.interiors=[];this.canopies=[];for(const h of this.hints)(h.mesh.material as THREE.MeshBasicMaterial).map?.dispose();this.hints=[];this.hall=null;this.plaques=[];this.ties=[];this.bell=this.coin=null; }
  dispose() {this.disposed=true;this.clear();this.root.removeFromParent();this.ground.removeFromParent();for(const t of this.textures.values())t.dispose();}
}
