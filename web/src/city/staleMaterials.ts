import * as THREE from 'three';

// 釋放材質，連同畫在 canvas 上的貼圖（招牌、名牌：每次重建各畫一張，不放的話 GPU 上一直累積）。
// 模型的貼圖（ImageBitmap）多半是共用的原件，不放；共用的 canvas 貼圖（光暈）放了也沒關係，下次用到 three 會重新上傳
// 材質晚 STALE_MS 才 dispose：three 在最後一個用某個 shader 程式的材質放掉時就刪掉程式，整城重建時馬上放的話
// 新城市的材質要全部重新編譯（每次重建約 30 個，即時同步一更新就卡一下）；等新的畫過、接手同一個程式再放。
// 重建時會丟掉的材質（含 NPC、溫泉大姐、吃瓜群眾）都要走這裡，直接 dispose 的話那個程式還是會被刪、進出走路重編
const STALE_MS = 3000;
let staleMaterials: { mt: THREE.Material; at: number }[] = [];

export function releaseCanvasMaps(material: THREE.Material | THREE.Material[]) {
  const at = performance.now();
  for (const mt of [material].flat()) {
    for (const v of Object.values(mt)) if (v instanceof THREE.Texture && v.image instanceof HTMLCanvasElement) v.dispose();
    staleMaterials.push({ mt, at });
  }
}

export function flushStaleMaterials(now = Infinity) {
  if (!staleMaterials.length || now - staleMaterials[0]!.at < STALE_MS) return;
  const keep = staleMaterials.filter((s) => now - s.at < STALE_MS);
  for (const s of staleMaterials) if (now - s.at >= STALE_MS) s.mt.dispose();
  staleMaterials = keep;
}
