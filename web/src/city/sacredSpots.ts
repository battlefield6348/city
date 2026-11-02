// 聖地的動作點位（S38，使用者回報點蠟燭、搖鈴之類要走到那個東西前面才看得到）：面板上做某個動作時，
// 人先站到那個點、面向 look 那一點，再做動作。座標是建築自己的（正面 +z、原點是 siteCenter 的地面），場景用 siteToWorld 換到世界。
// 純資料，不碰 Three.js。
import type { SiteKind } from './suburbs';

export interface SacredSpot {
  x: number;
  z: number;
  look: { x: number; z: number }; // 面向哪一點
}

export const SACRED_SPOTS: Record<SiteKind, Record<string, SacredSpot>> = {
  mazu: {
    censer: { x: 0, z: 5.2, look: { x: 0, z: 4.4 } }, // 天公爐前（同 rites.ts 的定點）
    jiao: { x: 1.5, z: 3.65, look: { x: 1.5, z: 0 } }, // 台階右邊的拜墊：擲筊、求籤
    kiln: { x: 3.6, z: 5.75, look: { x: 3.6, z: 4.6 } }, // 金爐口前
    lamp: { x: -3.6, z: 5.25, look: { x: -3.6, z: 4.4 } } // 光明燈架前
  },
  sansa: {
    mat: { x: 0, z: -0.5, look: { x: 0, z: -1.65 } } // 殿內佛壇前的拜墊：參拜、念珠、木魚（使用者回報在殿外只看到一片牆）
  },
  church: {
    votive: { x: 2.05, z: 3.4, look: { x: 2.6, z: 3.4 } }, // 門內右邊的獻燭台前
    door: { x: 0, z: 5.7, look: { x: 0, z: 9 } } // 正門外，面向外面放鴿子
  },
  shrine: {
    temizuya: { x: -3.2, z: 5.8, look: { x: -4, z: 5.8 } }, // 手水舍前
    box: { x: 0, z: 0.35, look: { x: 0, z: -0.4 } }, // 拜殿裡賽錢箱前（鈴吊在它前面）
    kuji: { x: 4, z: 3.5, look: { x: 4, z: 3 } }, // 御神籤架前（繩子沿 x 拉在兩根柱子間）
    ema: { x: -4, z: 2.9, look: { x: -4, z: 2.4 } } // 繪馬架前（架子沿 x 擺）
  },
  pyramid: {
    view: { x: 0, z: 7.4, look: { x: 0, z: 12 } }, // 入口外、背對金字塔看沙漠打坐
    tomb: { x: 0, z: 0.15, look: { x: 0, z: -0.6 } }, // 墓室裡石棺前（石棺 S38 縮小後跟著往前站近）
    stele: { x: 1.3, z: -0.4, look: { x: 1.94, z: -0.4 } } // 右牆石碑前
  }
};

// 走得進去的建築的範圍與正門（建築座標；門在 x = 0、z = front 那面牆）：走到點位時，裡外不同邊就先經過門口
export const SITE_HALL: Record<SiteKind, { half: number; back: number; front: number }> = {
  mazu: { half: 3.8, back: -2.7, front: 1.5 },
  sansa: { half: 3.1, back: -2.4, front: 1.6 },
  church: { half: 3, back: -5, front: 5 },
  shrine: { half: 2.8, back: -1.6, front: 2.8 },
  pyramid: { half: 5, back: -5, front: 5 } // 通道在 x = 0 一路通到墓室
};
const DOOR_STEP = 0.6; // 門外、門內各站多遠
const AROUND = 0.8; // 繞過建築時離牆多遠

// from 到 to 的直線有沒有穿過建築（外框往外 0.3），每 0.2 取一點
function crosses(h: { half: number; back: number; front: number }, from: { x: number; z: number }, to: { x: number; z: number }) {
  const n = Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / 0.2);
  for (let k = 1; k < n; k++) {
    const p = { x: from.x + ((to.x - from.x) * k) / n, z: from.z + ((to.z - from.z) * k) / n };
    if (Math.abs(p.x) < h.half + 0.3 && p.z > h.back - 0.3 && p.z < h.front + 0.3) return true;
  }
  return false;
}

const inside = (h: { half: number; back: number; front: number }, p: { x: number; z: number }) => Math.abs(p.x) < h.half && p.z > h.back && p.z < h.front;

/** 從 from 走到 to 要經過的點（建築座標，最後一個是 to）：一個在建築裡、一個在外面時先經過門外、門內。 */
export function spotPath(kind: SiteKind, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] {
  const h = SITE_HALL[kind];
  const a = inside(h, from);
  const b = inside(h, to);
  if (a === b) {
    if (a || !crosses(h, from, to)) return [to];
    // 兩點都在外面、直線會穿過建築（從後面或側面走到前面，審查抓到）：先到離起點近的那一側外面、再沿側邊繞到前面
    const sx = from.x + to.x >= 0 ? 1 : -1;
    const x = sx * (h.half + AROUND);
    const corner = (z: number) => ({ x, z: Math.min(Math.max(z, h.back - AROUND), h.front + AROUND) });
    return [corner(from.z), corner(to.z), to];
  }
  const out = { x: 0, z: h.front + DOOR_STEP };
  const inn = { x: 0, z: h.front - DOOR_STEP };
  return a ? [inn, out, to] : [out, inn, to];
}
