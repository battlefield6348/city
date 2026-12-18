// 魔法學院的星盤與極光只在建立場景時繪製，不在逐幀迴圈產生貼圖。
import * as THREE from 'three';

const turn = Math.PI * 2;

function canvas(w: number, h: number) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d')!;
}

function texture(c: CanvasRenderingContext2D) {
  const map = new THREE.CanvasTexture(c.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

// 星盤以半徑 100 為單位，書頁、路面與月暈共用。
export function astrolabe(c: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  c.save();
  c.translate(x, y);
  c.scale(radius / 100, radius / 100);
  for (const r of [99, 95, 82, 48, 44, 17]) {
    c.lineWidth = r === 95 || r === 48 ? 1.5 : 0.65;
    c.beginPath();
    c.arc(0, 0, r, 0, turn);
    c.stroke();
  }
  for (let i = 0; i < 64; i++) {
    c.rotate(turn / 64);
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, 94);
    c.lineTo(0, i % 4 ? 91 : 84);
    if (i % 4 === 0) {
      c.moveTo(0, 80);
      c.lineTo(30, 13);
      c.lineTo(0, 56);
      c.lineTo(-30, 13);
      c.closePath();
    }
    if (i % 8 === 0) {
      c.moveTo(0, 10);
      c.lineTo(5, 25);
      c.lineTo(0, 47);
      c.lineTo(-5, 25);
      c.closePath();
    }
    c.stroke();
  }
  c.restore();
}

export function starSeal(moon: boolean) {
  const c = canvas(512, 512);
  c.translate(256, 256);
  const halo = c.createRadialGradient(0, 0, 0, 0, 0, 256);
  halo.addColorStop(0, moon ? '#fff7cc' : '#99fff6aa');
  halo.addColorStop(0.27, moon ? '#aecaff99' : '#5d85ff33');
  halo.addColorStop(1, '#816aff00');
  c.fillStyle = halo;
  c.fillRect(-256, -256, 512, 512);
  c.strokeStyle = moon ? '#ffedab99' : '#a8fff6';
  astrolabe(c, 0, 0, moon ? 165 : 234);
  if (moon) {
    c.rotate(-0.45);
    c.fillStyle = '#4a539c';
    c.beginPath();
    c.arc(0, 0, 68, 0, turn);
    c.fill();
    c.strokeStyle = '#fffbd6';
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = '#fffbd6';
    c.beginPath();
    c.arc(0, 0, 68, Math.PI / 2, Math.PI * 1.5);
    c.bezierCurveTo(-47, -45, -47, 45, 0, 68);
    c.fill();
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 5 : 27;
      c.lineTo(13 + r * Math.cos(i * turn / 8), r * Math.sin(i * turn / 8));
    }
    c.fill();
  }
  return texture(c);
}

export function magicSky() {
  const w = 2048, h = 512;
  const c = canvas(w, h);
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#080f2d');
  sky.addColorStop(0.55, '#18164b');
  sky.addColorStop(0.85, '#533875');
  sky.addColorStop(1, '#73499000');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = 'lighter';
  let seed = 251;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  for (let x = 0; x < w; x++) {
    const a = x * turn / w;
    const y = 354 + 42 * Math.sin(4 * a + Math.sin(7 * a)) + 12 * Math.sin(13 * a);
    const curtain = c.createLinearGradient(0, y - 150, 0, y + 23);
    curtain.addColorStop(0, '#732ac100');
    curtain.addColorStop(0.55, '#285ba040');
    curtain.addColorStop(0.86, '#22cec776');
    curtain.addColorStop(0.89, '#7affde88');
    curtain.addColorStop(1, '#47feba00');
    c.globalAlpha = (0.57 + 0.34 * Math.sin(5 * a) + 0.09 * Math.sin(61 * a)) * (0.7 + random() * 0.3);
    c.fillStyle = curtain;
    c.fillRect(x, y - 150, 1, 173);
  }
  for (let i = 0; i < 6500; i++) {
    const x = random() * w;
    const y = i < 3500 ? 260 + 108 * Math.sin(x * turn * 2 / w) + (random() + random() - 1) * 90 : random() * 480;
    c.fillStyle = i % 5 ? '#c5e8ff' : '#ffd98b';
    c.globalAlpha = 0.14 + random() * 0.76;
    c.beginPath();
    c.arc(x, y, i % 7 ? 0.52 : 0.95, 0, turn);
    c.fill();
    if (i % 127 === 0) {
      c.fillRect(x - 2, y, 5, 0.8);
      c.fillRect(x, y - 3, 0.8, 7);
    }
  }
  const map = texture(c);
  map.wrapS = THREE.RepeatWrapping;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(280, 48, 14, 0, turn, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, transparent: true, depthWrite: false }));
  dome.renderOrder = -100;
  return dome;
}

// Castle Kit 使用 8 × 4 色票。保留原模型的 UV，窗格獨立發光。
export function academyPalette() {
  const stone = canvas(512, 512), light = canvas(512, 512);
  light.fillStyle = '#000';
  light.fillRect(0, 0, 512, 512);
  const band = (x: number, y: number, top: string, bottom: string) => {
    const gradient = stone.createLinearGradient(0, y * 128, 0, (y + 1) * 128);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    stone.fillStyle = gradient;
    stone.fillRect(x * 64, y * 128, 64, 128);
  };
  band(6, 3, '#e4d1c4', '#857b9e');
  band(7, 3, '#fff0d0', '#b4a6c4');
  band(4, 3, '#ffe197', '#945022');
  band(3, 3, '#fbd488', '#b26f3e');
  band(2, 3, '#847193', '#45395b');
  band(4, 2, '#4975a2', '#29154c');
  band(5, 2, '#d89955', '#51315a');
  band(6, 2, '#fff4a3', '#ffa358');
  band(3, 2, '#ffeacc', '#bb835e');
  band(1, 2, '#fff9ca', '#ffab56');
  light.fillStyle = '#ffae56';
  light.fillRect(384, 256, 64, 128);
  light.fillStyle = '#fff1a8';
  light.fillRect(64, 256, 64, 128);
  band(0, 3, '#fff1cf', '#eb8656');
  const glass = light.createLinearGradient(0, 384, 0, 512);
  glass.addColorStop(0, '#88eaff');
  glass.addColorStop(0.36, '#ffc272');
  glass.addColorStop(0.68, '#fff0ac');
  glass.addColorStop(1, '#fe8152');
  light.fillStyle = glass;
  light.fillRect(0, 384, 64, 128);
  light.fillStyle = '#2f224a';
  for (const y of [417, 471]) light.fillRect(0, y, 64, 5);
  light.fillRect(30, 384, 4, 128);
  // 色票上方留白畫三聯尖拱窗。石材受月光影響，玻璃才自己發亮。
  stone.fillStyle = '#ad9bb1';
  stone.fillRect(0, 0, 512, 256);
  stone.fillStyle = '#726281';
  for (const y of [9, 224]) stone.fillRect(0, y, 512, 14);
  stone.fillStyle = '#eabc76';
  for (const y of [21, 237]) stone.fillRect(0, y, 512, 5);
  for (const x of [116, 256, 396]) {
    const arch = new Path2D();
    const top = x === 256 ? 36 : 67;
    arch.moveTo(x - 39, 202);
    arch.lineTo(x - 39, top + 58);
    arch.quadraticCurveTo(x - 39, top + 26, x, top);
    arch.quadraticCurveTo(x + 39, top + 26, x + 39, top + 58);
    arch.lineTo(x + 39, 202);
    arch.closePath();
    stone.strokeStyle = '#f3c987';
    stone.lineWidth = 24;
    stone.stroke(arch);
    stone.strokeStyle = '#3a2c57';
    stone.lineWidth = 14;
    stone.stroke(arch);
    stone.fillStyle = '#241a48';
    stone.fill(arch);
    const pane = light.createLinearGradient(0, top, 0, 202);
    pane.addColorStop(0, '#7affed');
    pane.addColorStop(0.5, '#8860eb');
    pane.addColorStop(1, '#ffb353');
    light.fillStyle = pane;
    light.fill(arch);
    light.save();
    light.clip(arch);
    light.strokeStyle = '#362454';
    light.lineWidth = 5;
    light.beginPath();
    for (const side of [-1, 1]) for (let y = 0; y < 300; y += 63) {
      light.moveTo(x - 42, y);
      light.lineTo(x + 42, y + side * 92);
    }
    light.stroke();
    light.restore();
  }
  const map = texture(stone), emissiveMap = texture(light);
  map.flipY = emissiveMap.flipY = false;
  return { map, emissiveMap };
}
