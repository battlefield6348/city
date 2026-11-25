// 艦砲操作與海戰特效：艦砲就是軍艦模型自己的後主砲塔（S146 起，原本疊一門 Kenney 海盜加農砲，使用者說跟現代軍艦不協調）；拋物線由 shell.ts 計算。
import * as THREE from 'three';
import { partsObject, type ModelPart } from './kitModel';
import { onDeck, SHIP, SHIP_TURRET, shipWorld, type Port } from './port';
import { aimAt, aimShell, shellAt, SHELL_COOLDOWN, SHELL_SEA_Y, SHELL_SPEED, WARSHIP_SHELL_SPEED, type ShellArc, type ShellPoint } from './shell';
import type { Beach } from './beach';
import type { Point } from './walk';

export class SeaCombat {
  readonly root = new THREE.Group();
  active = false;
  farView = false;
  farYaw: number | null = null; // 落點視角的鏡頭朝向：按 V 那一刻的砲口朝向，之後固定（滑鼠拖的方向也照它）
  heading = 0;
  elevation = 25;
  private from: ShellPoint | null = null; // 這格瞄準的砲口（艦砲或船舷），fire 照它打
  private speed = WARSHIP_SHELL_SPEED; // 這格的初速：軍艦主砲射得遠，小船的船砲照舊
  cooldown = 0;
  private port: Port | null = null;
  private beach: Beach | null = null;
  private turret = { h: 0, e: 25 }; // 砲塔畫出來的方向：自己操作時跟著 heading／elevation，別人操作時照他送的（remoteAim）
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
    this.turret = { h: this.heading, e: this.elevation };
    this.aimTurret();
  }
  // 操作位置：砲塔後面的甲板上（站在那附近按 F）
  /** 軍艦會開（S147）：每格把砲塔擺回砲座上（瞄的方向是世界方向，船轉了照樣瞄著同一處）；沉了藏起來、不能操作。 */
  follow(port: Port, afloat: boolean) {
    const p = shipWorld(port.ship, SHIP_TURRET.pivot.x, SHIP_TURRET.pivot.z);
    this.cannon.position.set(p.x, port.ship.y, p.z);
    this.cannon.visible = afloat;
    if (!afloat) this.active = false;
    this.aimTurret();
  }
  near(p: Point, feet: number) {
    if (!this.port || !onDeck(this.port, p) || Math.abs(feet - this.port.ship.deckY) >= 0.6) return false;
    const at = shipWorld(this.port.ship, 0, SHIP_TURRET.operator);
    return Math.hypot(p.x - at.x, p.z - at.z) < 2;
  }
  private aimTurret() {
    if (this.active) this.turret = { h: this.heading, e: this.elevation };
    this.cannon.rotation.set(0, this.turret.h, 0);
    this.barrels.rotation.set(-this.turret.e * Math.PI / 180, 0, 0);
    this.cannon.updateMatrixWorld(true);
  }
  warning(alert: boolean, pixel: boolean, night: number) {
    this.warningLights.visible = pixel && (alert || night > 0.3);
    this.warningMat.color.set(alert ? '#ff2638' : '#fff3c8');
  }
  /** 別人在砲塔瞄準鏡（act sight）：自己沒在操作時，砲塔平滑轉到他瞄的方向（每秒送十則，中間補）。 */
  remoteAim(h: number, e: number, dt: number) {
    if (this.active) return;
    const k = 1 - Math.exp(-dt * 8);
    const dh = Math.atan2(Math.sin(h - this.turret.h), Math.cos(h - this.turret.h));
    this.turret = { h: this.turret.h + dh * k, e: this.turret.e + (e - this.turret.e) * k };
    this.aimTurret();
  }
  toggle() { if (this.port) this.active = !this.active; }
  stop() { this.active = false; }
  origin(): ShellPoint { this.aimTurret(); const p = this.barrels.localToWorld(this.muzzle.clone()); return { x: p.x, y: p.y, z: p.z }; } // 砲口（模型還沒載好時是耳軸）
  /** 照 step 瞄好的方向打一發（艦砲或船上都一樣）；沒瞄、裝填中回 false。 */
  fire() {
    const from = this.from;
    if (!this.beach || !from || this.cooldown > 0) return false;
    const arc = aimShell(from, this.heading, this.elevation, this.floor, this.speed);
    const mesh = new THREE.Mesh(this.shotGeo, this.shotMat);
    mesh.position.set(from.x, from.y, from.z);
    this.root.add(mesh);
    this.shots.push({ arc, age: 0, mesh });
    this.cooldown = SHELL_COOLDOWN;
    this.sound('cannon');
    return true;
  }
  /**
   * 每格：照準心對到的海面 aim.to 自動算朝向與仰角（同坦克，2026-11-16 使用者要求不再用鍵盤調仰角）。
   * 站在艦砲（active）時 aim.from 是砲口；開船時是靠目標那側的船舷。沒在瞄（null）就收起落點圈。
   */
  step(dt: number, aim: { from: ShellPoint; to: Point; boat: boolean } | null) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (aim && this.beach) { this.from = aim.from; this.speed = aim.boat ? SHELL_SPEED : WARSHIP_SHELL_SPEED; }
    else if (!(this.active && this.farView)) this.from = null;
    if (aim && this.beach) {
      ({ heading: this.heading, elevation: this.elevation } = aimAt(aim.from, aim.to, this.speed));
      if (this.active) this.aimTurret();
      const arc = aimShell(aim.from, this.heading, this.elevation, this.floor, this.speed);
      this.arc = arc;
      const to = arc.to;
      this.marker.position.set(to.x, to.y + 0.06, to.z);
      const points = Array.from({length:40}, (_,i) => {const p = shellAt(arc, arc.seconds * i / 39); return new THREE.Vector3(p.x,p.y,p.z);});
      this.path.geometry.setFromPoints(points);
      const ready = this.cooldown > 0 ? `裝填 ${this.cooldown.toFixed(1)} 秒` : '可以發射';
      this.hud.textContent = `${aim.boat ? '船砲' : '艦砲'} · ${Math.round(arc.distance * 3.75)} 公尺 · 仰角 ${Math.round(this.elevation)}°\n${ready}\n準心瞄準 · 左鍵 發射${aim.boat ? '' : '\nV 切換落點視角 · F 離開'}`;
    }
    this.marker.visible = this.path.visible = !!this.from;
    this.hud.style.display = this.from ? 'block' : 'none';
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
  /**
   * 艦砲鏡頭：砲後上方、照滑鼠 yaw／pitch 看（準心在畫面中間）；V 落點視角從 far（滑鼠拖的目標）上方往下看。
   * 落點視角跟著目標、不跟著算出來的落點，朝向固定在按 V 那一刻（2026-11-25 使用者回報一直跳來跳去：原本跟著落點 arc.to
   * ——彈道擦到建築、陸地、船身或超出射程時落點跟目標差很多、會突然跳；朝向又跟著砲口朝向轉，拖目標時鏡頭和拖的方向一起轉）
   */
  view(camera: THREE.PerspectiveCamera, yaw: number, pitch: number, far: Point | null = null) {
    const p = this.origin();
    if (!this.farView) this.farYaw = null;
    else if (far) {
      const h = (this.farYaw ??= this.heading);
      camera.position.set(far.x - Math.sin(h) * 12, SHELL_SEA_Y + 38, far.z - Math.cos(h) * 12);
      camera.lookAt(far.x, SHELL_SEA_Y, far.z);
      return;
    }
    camera.position.set(p.x - Math.sin(yaw) * 4, p.y + 2.3, p.z - Math.cos(yaw) * 4);
    camera.lookAt(camera.position.x + Math.sin(yaw) * 20, camera.position.y - Math.sin(pitch) * 20, camera.position.z + Math.cos(yaw) * 20);
  }
  dispose() {
    this.disposed = true; this.hud.remove(); this.root.removeFromParent();
    const geometry = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), maps = new Set<THREE.Texture>();
    this.root.traverse(o=>{if(o instanceof THREE.Mesh || o instanceof THREE.Points){geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);if(m.map)maps.add(m.map);}}});
    geometry.add(this.shotGeo);geometry.add(this.warningGeo);materials.add(this.shotMat);materials.add(this.warningMat);
    geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());maps.forEach(t=>t.dispose());
  }
}
