// 武器店的樣子（S35）：市中心人行道上的小攤位，正面（櫃台、遮雨棚）朝 +z；原點在地面中央。用方塊拼，沒有模型檔。
import * as THREE from 'three';

export const SHOP_HALF_W = 0.32; // 攤位半寬、半深（擋人用）
export const SHOP_HALF_D = 0.25;

function box(w: number, h: number, d: number, color: string, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeShop(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    box(SHOP_HALF_W * 2, 0.5, SHOP_HALF_D * 2, '#cfc6b4', 0, 0.25, 0), // 店身
    box(SHOP_HALF_W * 2 - 0.08, 0.2, 0.01, '#1d2128', 0, 0.33, SHOP_HALF_D + 0.001), // 櫃台後的窗口
    box(SHOP_HALF_W * 2 + 0.02, 0.18, 0.1, '#6b4a2b', 0, 0.09, SHOP_HALF_D + 0.05), // 櫃台
    box(SHOP_HALF_W * 2 + 0.06, 0.04, SHOP_HALF_D * 2 + 0.06, '#3a3d42', 0, 0.52, 0), // 屋頂
    box(0.4, 0.1, 0.02, '#26292e', 0, 0.6, SHOP_HALF_D - 0.02) // 招牌底（字是 CSS2D 名牌）
  );
  // 紅白條紋遮雨棚，往外斜下
  const stripes = 5;
  const w = (SHOP_HALF_W * 2 + 0.06) / stripes;
  for (let i = 0; i < stripes; i++) {
    const s = box(w, 0.015, 0.2, i % 2 ? '#f2efe8' : '#c0392b', -SHOP_HALF_W - 0.03 + w * (i + 0.5), 0.46, SHOP_HALF_D + 0.08);
    s.rotation.x = 0.35;
    g.add(s);
  }
  return g;
}
