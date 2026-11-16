// 艦砲操作與海戰特效：艦砲就是軍艦模型自己的後主砲塔（S146 起，原本疊一門 Kenney 海盜加農砲，使用者說跟現代軍艦不協調）；拋物線由 shell.ts 計算。
import * as THREE from 'three';
import { partsObject, type ModelPart } from './kitModel';
import { onDeck, SHIP, SHIP_TURRET, shipWorld, type Port } from './port';
import { aimShell, shellAt, SHELL_COOLDOWN, SHELL_ELEVATION, SHELL_SEA_Y, type ShellArc, type ShellPoint } from './shell';
import type { Beach } from './beach';
import type { Point } from './walk';

export class SeaCombat {
  readonly root = new THREE.Group();
  active = false;
  farView = false;
  heading = 0;
  elevation = 25;
  cooldown = 0;
  private port: Port | null = null;
  private beach: Beach | null = null;
  private cannon = new THREE.Group(); // 砲塔：放在砲座圓心、照瞄準方向轉（世界座標、縮放同軍艦）
  private barrels = new THREE.Group(); // 砲管：掛在砲塔的耳軸上，照仰角抬
  private muzzle = new THREE.Vector3(); // 砲口（砲管群組的局部座標）
  private warningLights = new THREE.Group();
  private warningMat = new THREE.MeshBasicMaterial({color:'#fff3c8',transparent:true,opacity:0.45,side:THREE.DoubleSide,depthTest:false,depthWrite:false});
  private warningGeo = new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-3,0,12,3,0,12],3));
  private arc: ShellArc | null = null;
  private disposed = false;
  private shots: { arc: ShellArc; age: number; mesh: THREE.Mesh }[] = [];
  private splashes: { group: THREE.Group; age: number }[] = [];
  private marker = new THREE.Mesh(new THREE.RingGeometry(1.8, 2, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd75d', side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false }));
  private path = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ color: '#ffe6a0', size: 0.11, depthWrite: false }));
  private hud = document.createElement('div');
  private shotGeo = new THREE.SphereGeometry(0.12, 8, 6);
  private shotMat = new THREE.MeshBasicMaterial({ color: '#fff1b8' });
  constructor(container: HTMLElement, private impact: (arc: ShellArc) => void, private sound: (kind: 'cannon' | 'splash') => void, load: (url: string) => Promise<ModelPart[]>, private floor: (p: Point, y: number) => number) {
    this.root.add(this.cannon, this.marker, this.path, this.warningLights);
    this.marker.renderOrder = 20;
    this.marker.visible = this.path.visible = false;
    this.hud.dataset.testid = 'sea-combat-hud';
    this.hud.style.cssText = 'display:none;position:absolute;right:16px;bottom:180px;padding:12px 16px;background:#101820e8;color:#fff;border:1px solid #ffffff40;border-radius:8px;pointer-events:none;z-index:3;font-size:14px;line-height:1.7;white-space:pre-line';
    container.append(this.hud);
    this.cannon.add(this.barrels);
    void load(`${import.meta.env.BASE_URL}models/poly-pizza/${SHIP.file}`).then(all => {
      const named = (names: readonly string[]) => all.filter(p => names.includes((p as ModelPart & { name?: string }).name ?? ''));
      const house = named(SHIP_TURRET.house), barrels = named(SHIP_TURRET.barrels);
      const keep = new Set([...house, ...barrels]);
      all.forEach(p => { if (!keep.has(p)) p.geo.dispose(); });
      if (this.disposed || !barrels.length) { keep.forEach(p => p.geo.dispose()); return; }
      // 模型裡砲塔朝船尾偏右舷：照砲管的中心量出偏了幾度，轉回正船尾（+z），之後才照瞄準轉
      const { pivot, trunnion } = SHIP_TURRET;
      const box = new THREE.Box3();
      barrels.forEach(p => { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox!); });
      const c = box.getCenter(new THREE.Vector3());
      const skew = Math.atan2(c.x - pivot.x, c.z - pivot.z);
      const unskew = new THREE.Matrix4().makeTranslation(-pivot.x, 0, -pivot.z).premultiply(new THREE.Matrix4().makeRotationY(-skew));
      house.forEach(p => p.geo.applyMatrix4(unskew));
      const toTrunnion = new THREE.Matrix4().makeTranslation(0, -trunnion.y, -(trunnion.z - pivot.z));
      barrels.forEach(p => p.geo.applyMatrix4(unskew).applyMatrix4(toTrunnion));
      const bb = new THREE.Box3();
      barrels.forEach(p => { p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox!); });
      this.muzzle.set(0, (bb.min.y + bb.max.y) / 2, bb.max.z);
      this.cannon.add(partsObject(house));
      this.barrels.position.set(0, trunnion.y, trunnion.z - pivot.z);
      this.barrels.add(partsObject(barrels));
      keep.forEach(p => p.geo.dispose());
    }).catch(e => console.error('艦砲模型載入失敗', e));
  }
  sync(port: Port | null) {
    if (this.port === port) return;
    this.port = port;
    this.beach = port?.sea.beach ?? null;
    this.active = false;
    this.cannon.visible = !!port;
    this.warningLights.clear();
    if (!port) return;
    for (const l of port.lights) { const m = new THREE.Mesh(this.warningGeo,this.warningMat);m.position.set(l.x,l.y,l.z);m.rotation.y=l.aim;m.renderOrder=21;this.warningLights.add(m); }
    const p = shipWorld(port.ship, SHIP_TURRET.pivot.x, SHIP_TURRET.pivot.z);
    this.cannon.position.set(p.x, port.ship.y, p.z); // 模型原點高度（砲塔零件保留模型的 y）
    this.cannon.scale.setScalar(port.ship.scale);
    this.heading = Math.atan2(port.sea.beach.out.x, port.sea.beach.out.z);
    this.aimTurret();
  }
  // 操作位置：砲塔後面的甲板上（站在那附近按 F）
  near(p: Point, feet: number) {
    if (!this.port || !onDeck(this.port, p) || Math.abs(feet - this.port.ship.deckY) >= 0.6) return false;
    const at = shipWorld(this.port.ship, 0, SHIP_TURRET.operator);
    return Math.hypot(p.x - at.x, p.z - at.z) < 2;
  }
  private aimTurret() {
    this.cannon.rotation.set(0, this.heading, 0);
    this.barrels.rotation.set(-this.elevation * Math.PI / 180, 0, 0);
    this.cannon.updateMatrixWorld(true);
  }
  warning(alert: boolean, pixel: boolean, night: number) {
    this.warningLights.visible = pixel && (alert || night > 0.3);
    this.warningMat.color.set(alert ? '#ff2638' : '#fff3c8');
  }
  toggle() { if (this.port) this.active = !this.active; }
  stop() { this.active = false; }
  origin(): ShellPoint { this.aimTurret(); const p = this.barrels.localToWorld(this.muzzle.clone()); return { x: p.x, y: p.y, z: p.z }; } // 砲口（模型還沒載好時是耳軸）
  fire(from = this.origin(), heading = this.heading, elevation = this.elevation) {
    if (!this.beach || this.cooldown > 0) return false;
    const arc = aimShell(from, heading, elevation, this.floor);
    const mesh = new THREE.Mesh(this.shotGeo, this.shotMat);
    mesh.position.copy(new THREE.Vector3(from.x, from.y, from.z));
    this.root.add(mesh);
    this.shots.push({ arc, age: 0, mesh });
    this.cooldown = SHELL_COOLDOWN;
    this.sound('cannon');
    return true;
  }
  step(dt: number, throttle: number, steer: number, paused: boolean) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.active && this.beach) {
      if (!paused) {
        this.heading -= steer * dt * 0.65;
        this.elevation = THREE.MathUtils.clamp(this.elevation + throttle * dt * 15, SHELL_ELEVATION.min, SHELL_ELEVATION.max);
      }
      const arc = aimShell(this.origin(), this.heading, this.elevation, this.floor);
      this.arc = arc;
      const to = arc.to;
      this.marker.position.set(to.x, to.y + 0.06, to.z);
      const points = Array.from({length:40}, (_,i) => {const p = shellAt(arc, arc.seconds * i / 39); return new THREE.Vector3(p.x,p.y,p.z);});
      this.path.geometry.setFromPoints(points);
      this.hud.textContent = `艦砲 · ${Math.round(this.arc.distance * 3.75)} 公尺 · 仰角 ${Math.round(this.elevation)}°\n${this.cooldown > 0 ? `裝填 ${this.cooldown.toFixed(1)} 秒` : '可以發射'}\nA／D 轉向 · W／S 仰角 · 左鍵／空白鍵 發射\nV 切換落點視角 · F 離開艦砲`;
    }
    this.marker.visible = this.path.visible = this.active;
    this.hud.style.display = this.active ? 'block' : 'none';
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const shot = this.shots[i]!; shot.age += dt;
      const p = shellAt(shot.arc, shot.age); shot.mesh.position.set(p.x,p.y,p.z);
      if (shot.age >= shot.arc.seconds) {
        shot.mesh.removeFromParent(); this.shots.splice(i,1);
        this.splash(shot.arc.to); this.impact(shot.arc); this.sound('splash');
      }
    }
    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const s = this.splashes[i]!; s.age += dt;
      s.group.children.forEach((o,k)=>{
        const m = o as THREE.Mesh;
        const t = s.age;
        m.position.y = Math.max(0, (6 + k % 3) * t - 5 * t * t);
        m.position.x = Math.sin(k * 2.4) * t * 2;
        m.position.z = Math.cos(k * 2.4) * t * 2;
        m.scale.setScalar(1.5 + t * 2);
        (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0,1-t/1.6);
      });
      if (s.age > 1.6) { s.group.removeFromParent(); s.group.children.forEach(o=>(o as THREE.Mesh<THREE.BufferGeometry,THREE.Material>).material.dispose()); this.splashes.splice(i,1); }
    }
  }
  private splash(at: ShellPoint) {
    const group = new THREE.Group(); group.position.set(at.x, Math.max(at.y, SHELL_SEA_Y), at.z);
    for (let i=0;i<18;i++) group.add(new THREE.Mesh(this.shotGeo, new THREE.MeshBasicMaterial({ color:i%3?'#d6f4ff':'#75c7de',transparent:true,depthWrite:false })));
    this.root.add(group); this.splashes.push({ group, age:0 });
  }
  focus() { return this.active && this.farView ? this.arc?.to ?? null : null; }
  view(camera: THREE.PerspectiveCamera) {
    if (!this.arc) return;
    const p = this.origin(), to = this.arc.to;
    if (this.farView) { camera.position.set(to.x - Math.sin(this.heading)*12, to.y+38, to.z-Math.cos(this.heading)*12); camera.lookAt(to.x,to.y,to.z); }
    else {camera.position.set(p.x-Math.sin(this.heading)*4,p.y+2.3,p.z-Math.cos(this.heading)*4);camera.lookAt(to.x,to.y,to.z);}
  }
  dispose() {
    this.disposed = true; this.hud.remove(); this.root.removeFromParent();
    const geometry = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), maps = new Set<THREE.Texture>();
    this.root.traverse(o=>{if(o instanceof THREE.Mesh || o instanceof THREE.Points){geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);if(m.map)maps.add(m.map);}}});
    geometry.add(this.shotGeo);geometry.add(this.warningGeo);materials.add(this.shotMat);materials.add(this.warningMat);
    geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());maps.forEach(t=>t.dispose());
  }
}
