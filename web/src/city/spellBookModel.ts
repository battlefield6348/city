import * as THREE from 'three';
import { astrolabe } from './magicArt';
import { spellBook } from './spells/spellBook';
import { SPELLS } from './spells/wandSpell';

function drawPage(canvas: HTMLCanvasElement, index: number, side: number) {
  const ctx = canvas.getContext('2d')!;
  const { kind, points, hint } = spellBook[index]!;
  const paper = ctx.createLinearGradient(side < 0 ? 360 : 0, 0, side < 0 ? 0 : 360, 0);
  paper.addColorStop(0, '#bb905c');
  paper.addColorStop(0.12, '#f5dfac');
  paper.addColorStop(0.7, '#fff0c6');
  paper.addColorStop(1, '#e5c388');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 360, 500);
  ctx.strokeStyle = '#b18a4b';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 332, 472);
  ctx.save();
  ctx.lineWidth = 1.5;
  ctx.strokeRect(21, 21, 318, 458);
  ctx.strokeStyle = '#714175';
  ctx.globalAlpha = 0.17;
  astrolabe(ctx, 180, 237, 135);
  ctx.globalAlpha = 1;
  for (const x of [22, 338]) for (const y of [22, 478]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#603961';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = SPELLS[kind].color;
    ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (value: string, y: number, size: number) => {
    ctx.fillStyle = '#43234b';
    ctx.font = 'bold ' + size + 'px sans-serif';
    ctx.fillText(value, 180, y, 302);
  };
  if (side < 0) {
    text('✦  ' + (index + 1) + ' / ' + spellBook.length + '  ✦', 63, 36);
    text(SPELLS[kind].label, 151, 72);
    const lines = hint.split('，').flatMap(line => line.length > 7 ? [line.slice(0, 4), line.slice(4)] : [line]);
    lines.forEach((line, i) => text(line, 303 + (i - (lines.length - 1) / 2) * 56, 43));
    text('‹ 上頁   滾輪翻頁', 445, 33);
  } else {
    text(points.length ? '右鍵畫符' : '右鍵畫點', 63, 43);
    if (points.length) {
      ctx.beginPath();
      for (const p of points) ctx.lineTo(50 + p.x * 1.3, 102 + p.y * 1.25);
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.strokeStyle = '#56336b';
      ctx.lineWidth = 15;
      ctx.stroke();
      ctx.strokeStyle = SPELLS[kind].color;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.fillStyle = '#ce3325';
      ctx.beginPath();
      ctx.arc(50 + points[0]!.x * 1.3, 102 + points[0]!.y * 1.25, 17, 0, Math.PI * 2);
      ctx.fill();
    } else text('✦', 239, 155);
    text('左鍵蓄力，放開施放', 398, 32);
    text('Esc 點頁   下頁 ›', 445, 33);
  }
}

export class SpellBookModel extends THREE.Group {
  private index = -1;
  private pages: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];

  constructor() {
    super();
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group();
      for (const cover of [true, false]) {
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(cover ? 0.11 : 0.1, cover ? 0.006 : 0.012, cover ? 0.077 : 0.072),
          new THREE.MeshLambertMaterial({ color: cover ? 0x492462 : 0xffe1a5 }),
        );
        mesh.position.set(0, cover ? -0.009 : 0, side * 0.037);
        leaf.add(mesh);
      }
      leaf.rotation.x = -side * 0.12;
      this.add(leaf);
    }
    this.rotation.z = 0.55;
  }

  // 只有本機玩家要讀書，其他人的書不建立畫布。換頁時沿用兩張貼圖。
  showPage(index: number) {
    if (this.index === index) return;
    this.index = index;
    this.children.forEach((leaf, i) => {
      const side = i ? 1 : -1;
      let page = this.pages[i];
      if (!page) {
        const canvas = document.createElement('canvas');
        canvas.width = 360;
        canvas.height = 500;
        const map = new THREE.CanvasTexture(canvas);
        map.colorSpace = THREE.SRGBColorSpace;
        const geo = new THREE.PlaneGeometry(0.072, 0.1).rotateY(-Math.PI / 2).rotateZ(-Math.PI / 2);
        page = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, toneMapped: false }));
        page.position.set(0, 0.0061, side * 0.037);
        leaf.add(page);
        this.pages.push(page);
      }
      const map = page.material.map!;
      drawPage(map.image as HTMLCanvasElement, index, side);
      map.needsUpdate = true;
    });
  }

  // 依視野和螢幕比例把手中的書舉到右下角，仍跟著原持物群組。
  raise(camera: THREE.PerspectiveCamera, hand: THREE.Object3D) {
    const halfH = 0.15 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfW = halfH * camera.aspect;
    const scale = Math.min(halfH * 5.4, halfW * 4.3);
    this.position.set(halfW * 0.81 - scale * 0.087, -halfH * 0.88 + scale * 0.057, -0.15)
      .applyQuaternion(camera.quaternion).add(camera.position).sub(hand.position);
    this.quaternion.copy(hand.quaternion).invert();
    this.position.applyQuaternion(this.quaternion).divideScalar(hand.scale.x);
    this.quaternion.multiply(camera.quaternion).multiply(this.facing);
    this.scale.setScalar(scale / hand.scale.x);
  }

  private facing = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.27, Math.PI / 2, 1.20, 'YZX'));

  hit(ray: THREE.Raycaster) {
    const hit = ray.intersectObjects(this.pages, false)[0];
    return hit ? (hit.object === this.pages[0] ? -1 : 1) : 0;
  }
}
