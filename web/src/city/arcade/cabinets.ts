import * as THREE from 'three';
import { cabinets, cabinetZ, loadGame, notesFor, type ArcadeId } from './catalog';
import { drawNote, loadHandFont, paintNote, printMarquee } from './artwork';

export type ArcadeAnchor = { id: ArcadeId; note: number | null };
export interface ArcadeSession extends ArcadeAnchor {
  canvas: HTMLCanvasElement;
  paper: HTMLCanvasElement | null;
}

function mapped(canvas: HTMLCanvasElement, transparent = false) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = false;
  map.minFilter = THREE.LinearFilter;
  return new THREE.MeshBasicMaterial({ map, transparent, toneMapped: false });
}

function buildCabinet(id: ArcadeId) {
  const game = cabinets[id];
  const group = new THREE.Group();
  group.name = 'home-arcade-' + id;
  group.position.set(game.x, 0.012, cabinetZ);
  const dark = new THREE.MeshLambertMaterial({ color: '#192032' });
  const trim = new THREE.MeshLambertMaterial({ color: game.ink });
  const brass = new THREE.MeshLambertMaterial({ color: '#d9b775' });
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x,y,z);
    group.add(mesh);
    return mesh;
  };
  const face = (w: number, h: number, x: number, y: number, z: number, material: THREE.Material, tilt = 0) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w,h), material);
    mesh.position.set(x,y,z);
    mesh.rotation.set(tilt, Math.PI, 0, 'YXZ');
    group.add(mesh);
    return mesh;
  };
  // Deeper control deck, recessed CRT and marquee hood form a stepped silhouette.
  box(0.241,0.198,0.180,0,0.10,0,dark);
  box(0.245,0.029,0.223,0,0.210,-0.009,trim);
  box(0.239,0.192,0.121,0,0.318,0.020,dark);
  box(0.252,0.065,0.183,0,0.444,0,dark);
  for (const side of [-1,1]) {
    box(0.010,0.475,0.11,side*0.125,0.238,0.033,trim);
    box(0.013,0.275,0.014,side*0.127,0.162,-0.037,brass).rotation.x = -0.28;
  }
  face(0.229,0.050,0,0.445,-0.092,mapped(printMarquee(id)));
  const canvas = document.createElement('canvas');
  canvas.width = game.width;
  canvas.height = game.height;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', game.title);
  const screenMaterial = mapped(canvas);
  screenMaterial.map!.magFilter = THREE.NearestFilter;
  // Tilt the tube into the housing, with a slightly larger black glass border.
  face(0.223,0.170,0,0.324,-0.063,new THREE.MeshBasicMaterial({ color: '#03060c' }),-0.14);
  face(0.203,0.15225,0,0.324,-0.066,screenMaterial,-0.14);
  box(0.028,0.051,0.008,0.091,0.083,-0.093,brass);
  box(0.005,0.022,0.004,0.091,0.084,-0.099,dark);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.004,0.005,0.025,8),brass);
  stick.position.set(0.070,0.235,-0.089); group.add(stick);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.012,10,8),trim);
  knob.position.set(0.070,0.25,-0.089); group.add(knob);
  for (let i = 0; i < 6; i++) {
    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.008,0.009,0.007,10),i%2 ? brass : trim);
    button.position.set(-0.026-(i%3)*0.025,0.228,-0.075-Math.floor(i/3)*0.023);
    group.add(button);
  }
  const notes = notesFor(id).map((note, i) => {
    const paper = drawNote(note,i);
    const material = mapped(paper,true);
    // 手寫字載入完再重畫同一張紙（3D 貼圖與放大閱讀共用這張 canvas）
    void loadHandFont().then(ok => { if (!ok) return; paintNote(paper,note,i); material.map!.needsUpdate = true; });
    const multi = id === 'brawl';
    const x = multi ? [0.060,-0.044,0.060,-0.044][i]! : -0.012;
    const y = multi ? (i >= 2 ? 0.066 : 0.142) : 0.130;
    const width = multi ? 0.097 : 0.151;
    const mesh = face(width,width*580/880,x,y,-0.094,material);
    mesh.rotation.z = (i%2 ? -0.048 : 0.065);
    mesh.userData.anchor = { id, note:i } satisfies ArcadeAnchor;
    return { mesh, paper };
  });
  return { group, canvas, screen:screenMaterial.map!, notes };
}

type Power = 'off' | 'demo' | 'play';

class Cabinet {
  readonly model;
  private power: Power = 'off';
  private stop: (() => void) | null = null;
  private generation = 0;
  constructor(readonly id: ArcadeId) {
    this.model = buildCabinet(id);
    this.message(cabinets[id].marquee);
  }
  private message(label: string) {
    const { canvas, screen } = this.model;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0c1223'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = cabinets[this.id].accent; ctx.textAlign = 'center'; ctx.font = 'bold 28px system-ui';
    ctx.fillText(label,canvas.width/2,canvas.height/2,canvas.width-24);
    screen.needsUpdate = true;
  }
  setPower(next: Power) {
    if (this.power === next) return;
    this.power = next;
    const generation = ++this.generation;
    this.stop?.();
    this.stop = null;
    const { canvas } = this.model;
    canvas.dataset.arcadeState = next === 'off' ? 'off' : 'loading';
    if (next === 'off') {
      this.message(cabinets[this.id].marquee);
      return;
    }
    void loadGame[this.id]().then(game => {
      if (generation !== this.generation) return;
      this.stop = game.mount(canvas,next === 'demo');
      canvas.dataset.arcadeState = 'ready';
      canvas.dispatchEvent(new Event('arcade-state'));
    }).catch(() => {
      if (generation !== this.generation) return;
      canvas.dataset.arcadeState = 'error';
      this.message('讀取失敗 · 請重試');
      canvas.dispatchEvent(new Event('arcade-state'));
    });
  }
}

/** Owns the two persistent CRT canvases. Import a game only within sight of the cabinets. */
export class HomeArcades {
  readonly machines = { duel:new Cabinet('duel'), brawl:new Cabinet('brawl') };
  private active: ArcadeId | null = null;
  private lastUpload = -1;
  private ray = new THREE.Raycaster();
  private crosshair = new THREE.Vector2();
  private tmp = new THREE.Vector3();
  attach(parent: THREE.Group) {
    parent.add(this.machines.duel.model.group,this.machines.brawl.model.group);
  }
  detach() {
    for (const cabinet of Object.values(this.machines)) cabinet.model.group.removeFromParent();
  }
  /** 準心壓在紙上就算；沒壓準但紙條在準心附近（約 8°）也算，最近的優先，不用瞄得很精準。 */
  target(id: ArcadeId, camera: THREE.Camera): ArcadeAnchor {
    this.ray.setFromCamera(this.crosshair,camera);
    const nearby = this.machines[id].model.notes;
    const hit = this.ray.intersectObjects(nearby.map(n => n.mesh),false)[0];
    if (hit) return hit.object.userData.anchor as ArcadeAnchor;
    const forward = this.ray.ray.direction;
    let best: ArcadeAnchor | null = null, bestAngle = 0.14;
    for (const n of nearby) {
      n.mesh.getWorldPosition(this.tmp);
      const angle = this.tmp.sub(camera.position).normalize().angleTo(forward);
      if (angle < bestAngle) { bestAngle = angle; best = n.mesh.userData.anchor as ArcadeAnchor; }
    }
    return best ?? { id,note:null };
  }
  /** 紙條在世界座標的中心，閱讀時鏡頭往這裡靠。 */
  notePosition(anchor: ArcadeAnchor): THREE.Vector3 | null {
    if (anchor.note === null) return null;
    const mesh = this.machines[anchor.id].model.notes[anchor.note]?.mesh;
    return mesh ? mesh.getWorldPosition(new THREE.Vector3()) : null;
  }
  session(anchor: ArcadeAnchor): ArcadeSession {
    const cabinet = this.machines[anchor.id];
    this.active = anchor.note === null ? anchor.id : null;
    if (this.active) cabinet.setPower('play');
    return { ...anchor, canvas:cabinet.model.canvas, paper:anchor.note === null ? null : cabinet.model.notes[anchor.note]!.paper };
  }
  retry() {
    if (this.active) {
      const cabinet = this.machines[this.active];
      cabinet.setPower('off'); cabinet.setPower('play');
    }
  }
  leave() {
    if (this.active) this.machines[this.active].setPower('off');
    this.active = null;
  }
  update(now: number, inRoom: boolean) {
    const show = inRoom && !document.hidden;
    const upload = now - this.lastUpload >= (this.active ? 1/30 : 1/12);
    for (const cabinet of Object.values(this.machines)) {
      const playing = cabinet.id === this.active;
      cabinet.setPower(playing ? 'play' : show ? 'demo' : 'off');
      if (show && upload) cabinet.model.screen.needsUpdate = true;
    }
    if (upload) this.lastUpload = now;
  }
  dispose() {
    this.active = null;
    for (const cabinet of Object.values(this.machines)) cabinet.setPower('off');
  }
}
