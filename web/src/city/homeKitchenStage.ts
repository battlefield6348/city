// S186 住家廚房：照搬 Kitchen v2.18 KitchenSandbox.buildStage() 的程序幾何（Shaker 櫥櫃、窗前水槽、爐區、抽油煙機、
// 延長中島、雙格暫放板、三個盤墊、高腳椅、木架與小道具）。座標、尺寸都用原版數字，整組放在一個群組裡縮 KS、移到廚房位置。
// 爐區（側牆檯面、爐面、湯鍋、烤箱門、抽油煙機）轉 180 度貼東牆（使用者要求），其餘照原版位置。
// 不搬：地板、牆、窗（城市自己的）、餐桌椅（出餐沿用城市長餐桌）、冰箱（costcoModel 另做可開門的）、爐圈（S176 開火變色）、刀與煎鍋（料理動畫）。
// 家具一直顯示（規格：不能綁料理狀態）。
import * as THREE from 'three';
import { FOOD_BIN_COLORS, FOOD_BIN_ORDER, FOOD_BIN_X, FOOD_BIN_Z, KH, KITCHEN_OX, KITCHEN_OZ, KS, STOVE_DX, STOVE_DZ } from './homeKitchenLayout';
import { ingredients } from './homeCookingRules';

export interface KitchenStage {
  root: THREE.Group;
  /** 暫放兩格的淡色輪廓（原版 stagingSlotRings）與點擊範圍（stagingHitAreas），P2 用。 */
  slotRings: THREE.Mesh[];
  slotHits: THREE.Mesh[];
  /** 三個盤位的 ghost 圈。 */
  plateGhosts: THREE.Mesh[];
  /** 八個食材籃的名牌（只給料理中的人看）。 */
  binLabels: THREE.Sprite[];
  /** 食材架與籃子：只在料理中出現（2026-11-24 使用者），平常是空廚房。 */
  binShelf: THREE.Group;
}

const PLATE_SLOTS = [{ x: 0.1, z: -0.35 }, { x: 0.95, z: -0.35 }, { x: 1.8, z: -0.35 }] as const;
const PLATE_COASTER_Y = 0.935;
const PLATE_COASTER_RADIUS = 0.258;
const STOOLS = [{ x: -2.75, z: -0.65 }, { x: -2.75, z: 0.14 }] as const;

export function buildKitchenStage(): KitchenStage {
  const root = new THREE.Group();
  root.position.set(KITCHEN_OX, 0, KITCHEN_OZ);
  root.scale.set(KH, KS, KH); // 水平 KH、高度 KS（工作站間距放寬，檯面高度不變）
  const mats = new Map<string, THREE.Material>();
  const mat = (c: string) => {
    let m = mats.get(c);
    if (!m) mats.set(c, (m = new THREE.MeshLambertMaterial({ color: c })));
    return m;
  };
  const at = (parent: THREE.Object3D, o: THREE.Object3D, x: number, y: number, z: number) => {
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const box = (parent: THREE.Object3D, w: number, h: number, d: number, c: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
    m.castShadow = m.receiveShadow = true;
    return at(parent, m, x, y, z);
  };
  const cyl = (parent: THREE.Object3D, r: number, h: number, c: string, x: number, y: number, z: number) =>
    at(parent, new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat(c)), x, y, z);

  const cabinet = '#f5efe5', trim = '#e2d7c7', counterTop = '#fffaf0', brass = '#b38a43', darkWood = '#ac7d57';
  const module = (x: number, z: number, w: number, d: number, front: 'front' | 'right' = 'front', parent: THREE.Object3D = root) => {
    const root = parent;
    box(root, w, 0.76, d, cabinet, x, 0.38, z);
    box(root, w + 0.08, 0.09, d + 0.09, counterTop, x, 0.825, z);
    if (front === 'front') {
      const n = Math.max(1, Math.round(w / 0.63));
      for (let i = 0; i < n; i++) {
        const cx = x - w / 2 + (i + 0.5) * w / n;
        box(root, w / n - 0.075, 0.56, 0.015, trim, cx, 0.42, z + d / 2 + 0.011);
        box(root, w / n - 0.14, 0.49, 0.019, cabinet, cx, 0.42, z + d / 2 + 0.025);
        box(root, 0.018, 0.14, 0.025, brass, cx + w / n * 0.27, 0.44, z + d / 2 + 0.044);
      }
    } else {
      for (let zz = z - d / 2 + 0.34; zz < z + d / 2; zz += 0.7) {
        box(root, 0.016, 0.56, 0.53, trim, x + w / 2 + 0.01, 0.42, zz);
        box(root, 0.025, 0.49, 0.46, cabinet, x + w / 2 + 0.025, 0.42, zz);
        box(root, 0.04, 0.13, 0.018, brass, x + w / 2 + 0.04, 0.45, zz + 0.15);
      }
    }
  };
  // 後牆連續櫥櫃，窗下是水槽與備料台；左側落地延伸的烹飪檯面
  module(-3.85, -3.63, 1.7, 0.9);
  module(-1.95, -3.63, 2.05, 0.9);
  module(0.15, -3.63, 2.05, 0.9);
  module(2.18, -3.63, 2.05, 0.9);
  module(3.65, -3.63, 0.95, 0.9);
  // 爐區（2026-11-24 使用者：整個搬到東面牆邊）：原版左側那組照原版數字建在 stove 群組，轉 180 度貼東牆、讓出冰箱開門的位置
  const stove = new THREE.Group();
  stove.rotation.y = Math.PI;
  stove.position.set(STOVE_DX, 0, STOVE_DZ);
  root.add(stove);
  module(-4.73, -2.05, 1.06, 1.6, 'right', stove);
  module(-4.73, -0.42, 1.06, 1.55, 'right', stove);
  // 上櫃只放窗戶兩旁，不擋窗景
  for (const [x, w] of [[-3.99, 0.94], [2.68, 1.15], [3.85, 1.1]] as const) {
    box(root, w, 0.78, 0.43, cabinet, x, 2.09, -3.99);
    for (const edge of [-1, 1]) {
      const px = x + edge * w / 4;
      box(root, w / 2 - 0.08, 0.62, 0.012, trim, px, 2.09, -3.754);
      box(root, w / 2 - 0.14, 0.55, 0.015, cabinet, px, 2.09, -3.735);
      box(root, 0.018, 0.13, 0.021, brass, px + edge * 0.11, 2.07, -3.715);
    }
  }
  // 內嵌水槽：暗色內槽加四邊薄框、黃銅鵝頸龍頭
  const sink = at(root, new THREE.Group(), -0.85, 0.86, -3.55);
  box(sink, 0.8, 0.025, 0.61, '#f7f4ed', 0, 0.045, 0);
  box(sink, 0.7, 0.013, 0.51, '#8a9a9a', 0, 0.058, 0);
  box(sink, 0.61, 0.015, 0.43, '#b1c2c1', 0, 0.062, 0);
  for (const sx of [-0.355, 0.355]) box(sink, 0.025, 0.048, 0.55, '#f7f4ed', sx, 0.08, 0);
  for (const sz of [-0.267, 0.267]) box(sink, 0.74, 0.048, 0.025, '#f7f4ed', 0, 0.08, sz);
  cyl(sink, 0.034, 0.33, brass, 0, 0.29, -0.3);
  const spout = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.025, 8, 18, Math.PI), mat(brass));
  spout.rotation.y = Math.PI / 2;
  at(sink, spout, 0, 0.43, -0.17);
  box(sink, 0.035, 0.04, 0.17, brass, 0, 0.435, -0.07);
  // 爐台面、湯鍋、烤箱門、抽油煙機
  box(stove, 0.98, 0.045, 0.93, '#424444', -4.72, 0.91, -1.5);
  cyl(stove, 0.22, 0.16, '#be684f', -4.95, 1.06, -1.76);
  cyl(stove, 0.14, 0.045, '#da8969', -4.95, 1.17, -1.76);
  box(stove, 0.06, 0.37, 0.63, '#54585d', -4.14, 0.43, -1.45);
  box(stove, 0.07, 0.26, 0.48, '#9ca7a6', -4.09, 0.43, -1.45);
  box(stove, 1.2, 0.12, 1.15, cabinet, -4.72, 2.28, -1.5);
  box(stove, 0.78, 0.5, 0.6, cabinet, -4.72, 2.58, -1.5);
  // 微波爐
  box(root, 0.72, 0.38, 0.46, '#ece4d9', 2.7, 1.1, -3.61);
  box(root, 0.52, 0.24, 0.025, '#5b6e70', 2.7, 1.12, -3.35);
  // 左上角開放木架、盤子與調味罐
  for (const y of [1.45, 1.96]) box(root, 1.1, 0.08, 0.35, darkWood, -4.78, y, -3.69);
  for (let i = 0; i < 4; i++) {
    cyl(root, 0.12, 0.033, '#fffaf1', -5.12 + i * 0.2, 1.52, -3.67);
    cyl(root, 0.05, 0.18, '#d9bb84', -5.12 + i * 0.19, 2.1, -3.7);
  }
  // v2.16 延長中島：counter 群組在 (-.8, 0, -.35)，砧板、暫放板維持原位
  const counter = at(root, new THREE.Group(), -0.8, 0, -0.35);
  module(-0.08, -0.35, 4.34, 1.33);
  box(counter, 4.42, 0.09, 1.43, counterTop, 0.72, 0.88, 0);
  box(counter, 0.9, 0.055, 0.59, '#c59a69', 0, 0.971, 0);
  box(counter, 0.8, 0.045, 0.55, '#c8aa7c', -1.1, 0.977, -0.12);
  // v2.17 固定兩格淡色輪廓，點擊範圍比輪廓大
  const slotRings: THREE.Mesh[] = [];
  const slotHits: THREE.Mesh[] = [];
  for (const dx of [-0.19, 0.19]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.139, 0.164, 40),
      new THREE.MeshBasicMaterial({ color: '#dce4d4', transparent: true, opacity: 0.53, depthWrite: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.renderOrder = 5;
    slotRings.push(at(counter, ring, -1.1 + dx, 1.005, -0.12) as THREE.Mesh);
    const hit = new THREE.Mesh(new THREE.CircleGeometry(0.175, 40),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    hit.rotation.x = -Math.PI / 2;
    slotHits.push(at(counter, hit, -1.1 + dx, 1.011, -0.12) as THREE.Mesh);
  }
  // 三個盤墊與 ghost 圈（盤子拿走了也看得到要放哪）
  const plateGhosts = PLATE_SLOTS.map(({ x, z }) => {
    const coaster = new THREE.Mesh(new THREE.CylinderGeometry(PLATE_COASTER_RADIUS, PLATE_COASTER_RADIUS, 0.018, 32), mat('#e4c9a2'));
    coaster.receiveShadow = true;
    at(root, coaster, x, PLATE_COASTER_Y, z);
    const ghost = new THREE.Mesh(new THREE.RingGeometry(0.167, 0.213, 40),
      new THREE.MeshBasicMaterial({ color: '#a7895b', side: THREE.DoubleSide, transparent: true, opacity: 0.26, depthWrite: false }));
    ghost.rotation.x = -Math.PI / 2;
    ghost.renderOrder = 3;
    return at(root, ghost, x, PLATE_COASTER_Y + 0.012, z) as THREE.Mesh;
  });
  // 中島西端兩張高腳椅
  for (const { x, z } of STOOLS) {
    box(root, 0.42, 0.09, 0.39, '#e9d5b5', x, 0.58, z);
    for (const dx of [-0.15, 0.15]) for (const dz of [-0.12, 0.12]) box(root, 0.045, 0.51, 0.045, darkWood, x + dx, 0.26, z + dz);
  }
  // 小道具：調味瓶、盆栽
  (['#9dba80', '#c9b078', '#c3a18a', '#8f9f83'] as const).forEach((c, i) => cyl(root, 0.043, 0.2 + i * 0.035, c, 1.58 + i * 0.18, 0.99, -3.57));
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.49, 7), mat('#82a96f'));
    leaf.rotation.z = (i - 2) * 0.28;
    at(root, leaf, -5.01 + i * 0.08, 0.77, 2.87);
  }
  cyl(root, 0.22, 0.32, '#eee3d4', -4.84, 0.18, 2.87);
  // v2.18 食材架：六籃一排加麵包起司架，整組只在料理中出現（binShelf；籃裡的食材由 costcoModel 放）
  const binShelf = new THREE.Group();
  binShelf.visible = false;
  root.add(binShelf);
  const shelf = (w: number, x: number, legs: number[]) => {
    box(binShelf, w, 0.07, 0.58, '#b98b5f', x, 0.852, FOOD_BIN_Z);
    for (const lx of legs) box(binShelf, 0.1, 0.75, 0.5, '#99734e', lx, 0.44, FOOD_BIN_Z);
  };
  shelf(4.18, 2.84, [0.83, 4.86]);
  shelf(1.4, -2.7, [-3.33, -2.04]);
  box(binShelf, 0.045, 0.36, 0.4, '#987552', 3.53, 1.04, FOOD_BIN_Z - 0.11);
  const binLabels = FOOD_BIN_ORDER.map((kind, i) => {
    const basket = at(binShelf, new THREE.Group(), FOOD_BIN_X[i]!, 0.965, FOOD_BIN_Z);
    box(basket, 0.57, 0.055, 0.52, '#ead5ad', 0, -0.105, 0);
    box(basket, 0.52, 0.095, 0.46, '#af8053', 0, -0.055, 0);
    for (const side of [-1, 1]) {
      box(basket, 0.52, 0.075, 0.036, '#825a36', 0, 0.019, side * 0.216);
      box(basket, 0.036, 0.075, 0.455, '#825a36', side * 0.25, 0.019, 0);
    }
    box(basket, 0.53, 0.29, 0.035, '#f2e6d0', 0, 0.135, -0.252);
    box(basket, 0.52, 0.055, 0.041, FOOD_BIN_COLORS[kind], 0, 0.255, -0.23);
    cyl(basket, 0.21, 0.027, kind === 'egg' ? '#435d54' : kind === 'patty' ? '#dfc0ad' : '#e5d7bc', 0, 0.014, 0);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 208;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // 深底淺字，食材顏色只作側邊識別，避免亮色籃牌文字對比不足。
      ctx.fillStyle = '#17252b';
      ctx.beginPath();
      ctx.roundRect(6, 6, 500, 196, 24);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#fff3d6';
      ctx.stroke();
      ctx.fillStyle = FOOD_BIN_COLORS[kind];
      ctx.fillRect(22, 35, 16, 138);
      ctx.fillStyle = '#fffaf0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 124px "PingFang TC", "Microsoft JhengHei", sans-serif';
      ctx.fillText(ingredients[kind].name, 270, 110, 424);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
    label.scale.set(0.64, 0.26, 1);
    return at(basket, label, 0, 0.12, 0.36) as THREE.Sprite;
  });
  return { root, slotRings, slotHits, plateGhosts, binLabels, binShelf };
}
