import {it,expect} from 'vitest';
import * as THREE from 'three';
import {IncidentOcclusion} from './incidentOcclusion';
it('cuts the elevated obstruction only within the incident and restores shared material',()=>{
 const root=new THREE.Group(),material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide});
 const deck=new THREE.Mesh(new THREE.BoxGeometry(80,.2,80),material);deck.position.y=1.2;deck.layers.enable(3);root.add(deck);
 const camera=new THREE.PerspectiveCamera();camera.position.set(0,10,0);
 const occlusion=new IncidentOcclusion();occlusion.update(root,camera,[{x:0,y:0,z:0}],3);
 const clone=deck.material;expect(clone).not.toBe(material);expect(clone.clipIntersection).toBe(true);
 const clipped=(p:THREE.Vector3)=>clone.clippingPlanes!.every(plane=>plane.distanceToPoint(p)<0);
 expect(clipped(new THREE.Vector3(0,1.2,0))).toBe(true);
 expect(clipped(new THREE.Vector3(12,1.2,0))).toBe(false);
 expect(clipped(new THREE.Vector3(0,.05,0))).toBe(false);
 occlusion.restore();expect(deck.material).toBe(material);expect(material.clippingPlanes).toBeNull();
 deck.geometry.dispose();material.dispose();
});
