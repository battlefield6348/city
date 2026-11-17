import * as THREE from 'three';
import type { Point } from './walk';

interface Mark { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; age: number; life: number; water: boolean }
/** Bounded, transient marks shared by the 3D and pixel effect pass. */
export class BeachTrails {
  readonly root = new THREE.Group();
  private marks: Mark[] = [];
  private footGeo: THREE.BufferGeometry;
  private rippleGeo = new THREE.RingGeometry(0.85, 1, 24).rotateX(-Math.PI/2);
  constructor() {
    const shape = new THREE.Shape();
    shape.moveTo(-0.025,-0.06); shape.lineTo(0.025,-0.06); shape.lineTo(0.035,0.03); shape.lineTo(0.025,0.07); shape.lineTo(-0.025,0.07); shape.lineTo(-0.035,0.03); shape.closePath();
    this.footGeo = new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2);
  }
  private add(geometry: THREE.BufferGeometry, p: Point, y: number, life: number, water: boolean, color: string) {
    while (this.marks.length >= 96) this.drop(this.marks.shift()!);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: water ? 0.65 : 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    mesh.position.set(p.x,y+0.012,p.z); this.root.add(mesh);
    this.marks.push({mesh,age:0,life,water});
    return mesh;
  }
  footprint(p: Point, y: number, heading: number, wet: boolean, normal: THREE.Vector3) {
    const mesh = this.add(this.footGeo,p,y,wet?7:22,false,wet?'#7e6445':'#a88959');
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),normal);
    mesh.rotateY(heading+Math.PI);
  }
  ripple(p: Point, y: number) { this.add(this.rippleGeo,p,y,1.3,true,'#dcf8ff').scale.setScalar(0.12); }
  update(dt: number, waterHeight: (p: Point) => number, washed: (p: Point) => boolean = () => false) {
    this.marks = this.marks.filter(mark => {
      mark.age += dt * (!mark.water && washed(mark.mesh.position) ? 5 : 1);
      if (mark.age >= mark.life) { this.drop(mark); return false; }
      const t = mark.age/mark.life;
      mark.mesh.material.opacity = (mark.water?0.65:0.42)*(1-t);
      if (mark.water) {
        mark.mesh.scale.setScalar(0.12+t*0.45);
        mark.mesh.position.y = waterHeight(mark.mesh.position)+0.015;
      }
      return true;
    });
  }
  get count() { return this.marks.length; }
  private drop(mark: Mark) { mark.mesh.removeFromParent(); mark.mesh.material.dispose(); }
  clear() { for (const mark of this.marks) this.drop(mark); this.marks=[]; }
  dispose() { this.clear(); this.footGeo.dispose(); this.rippleGeo.dispose(); this.root.removeFromParent(); }
}
