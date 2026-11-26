import * as THREE from 'three';
import type {Position} from './roads';
/** Only the incident camera owns these clones; physics and shared source materials stay intact. */
export class IncidentOcclusion {
 private originals=new Map<THREE.Mesh,THREE.Material|THREE.Material[]>();
 private planes=Array.from({length:5},()=>new THREE.Plane());
 private ray=new THREE.Raycaster();
 private candidates:THREE.Mesh[]|null=null;
 update(root:THREE.Object3D,camera:THREE.Camera,points:Position[],layer:number){
  if(!points.length)return;
  const minX=Math.min(...points.map(p=>p.x))-4,maxX=Math.max(...points.map(p=>p.x))+4,minZ=Math.min(...points.map(p=>p.z))-4,maxZ=Math.max(...points.map(p=>p.z))+4;
  const floor=Math.max(...points.map(p=>p.y))+.12;
  this.planes[0]!.set(new THREE.Vector3(-1,0,0),minX);this.planes[1]!.set(new THREE.Vector3(1,0,0),-maxX);
  this.planes[2]!.set(new THREE.Vector3(0,0,-1),minZ);this.planes[3]!.set(new THREE.Vector3(0,0,1),-maxZ);
  this.planes[4]!.set(new THREE.Vector3(0,-1,0),floor);
  if(!this.candidates){this.candidates=[];root.traverse(o=>{if(o instanceof THREE.Mesh&&(o.layers.isEnabled(layer)||o.userData.hopBridge===true))this.candidates!.push(o);});}
  root.updateMatrixWorld(true);
  for(const p of points){
   const target=new THREE.Vector3(p.x,p.y+.25,p.z),direction=target.sub(camera.position),distance=direction.length();
   this.ray.set(camera.position,direction.normalize());this.ray.far=distance;
   for(const hit of this.ray.intersectObjects(this.candidates,false)){
    const mesh=hit.object as THREE.Mesh;
    if(hit.point.y<floor||this.originals.has(mesh))continue;
    this.originals.set(mesh,mesh.material);
    const clone=(m:THREE.Material)=>{const c=m.clone();c.clippingPlanes=this.planes;c.clipIntersection=true;c.needsUpdate=true;return c;};
    mesh.material=Array.isArray(mesh.material)?mesh.material.map(clone):clone(mesh.material);
   }
  }
 }
 restore(){
  for(const [mesh,original] of this.originals){for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])m.dispose();mesh.material=original;}
  this.originals.clear();this.candidates=null;
 }
}
