// 住家本地座標（房子中心為原點）。S186：廚房照搬 Kitchen v2.18（原版 1 單位 ≈ 1 公尺），
// 用 KS 縮到城市比例（檯面 0.9 公尺 → 0.24），原版後牆內面對齊北牆內面、冰箱右緣貼東牆（HOME_EAST 加寬後）。
// 2026-11-24 使用者：工作站之間、食材之間要更寬——水平方向多放大 25%（KH），高度照舊（KS，檯面仍是 0.24）。
export const KS = 0.267;
export const KH = 0.334;
export const KITCHEN_OX = 2.187;
export const KITCHEN_OZ = -0.897;
/** 原版座標 → 住家本地座標。 */
export const kx = (x: number) => KITCHEN_OX + KH * x;
export const kz = (z: number) => KITCHEN_OZ + KH * z;

/**
 * 爐區（2026-11-24 使用者：整個搬到東面牆邊）：原版左側那組繞 y 轉 180 度再平移 (STOVE_DX, STOVE_DZ)（原版單位），
 * 檯面背貼東牆內面、北端讓出冰箱門往 +z 打開的空間。sx／sz 把原版爐區座標換成住家本地座標。
 */
export const STOVE_DX = -0.1;
export const STOVE_DZ = -1.236; // 北端停在肉排籃前方站位之南，冰箱門也打得開
export const sx = (x: number) => kx(-x + STOVE_DX);
export const sz = (z: number) => kz(-z + STOVE_DZ);

/**
 * v2.18 八個實體食材籃（ingredientBins.ts）：架子在後牆櫃前 z −3.0，玩家站在籃子正前方取材。
 * 架子只在料理中出現、不擋人（平常看不到的東西不能擋路）；站位照舊在架子前 z −2.1。改這裡要一起改 Go room.go 的 cityFoodBins。
 */
export const FOOD_BIN_ORDER = ['tomato', 'lettuce', 'mushroom', 'onion', 'egg', 'patty', 'bun', 'cheese'] as const;
export const FOOD_BIN_X = [0.75, 1.43, 2.11, 2.79, 3.47, 4.15, -3.05, -2.36] as const;
export const FOOD_BIN_Z = -3.0;
export const FOOD_BIN_COLORS = { tomato: '#ab5148', lettuce: '#538c53', mushroom: '#88684c', onion: '#8a6b9c', egg: '#a88239', patty: '#9c5749', bun: '#bc9254', cheese: '#e3b83f' } as const;
export const KITCHEN_BINS = FOOD_BIN_ORDER.map((kind, i) => ({ kind, x: kx(FOOD_BIN_X[i]!), z: kz(FOOD_BIN_Z), front: { x: kx(FOOD_BIN_X[i]!), z: kz(-2.1) } }));
/** 籃子前方感應半徑；相鄰兩籃中心差約 0.23，重疊時取最近一籃。 */
export const FOOD_BIN_REACH = 0.18;

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const kbox = (x0: number, x1: number, z0: number, z1: number): Box => ({ minX: kx(x0), maxX: kx(x1), minZ: kz(z0), maxZ: kz(z1) });

/** 原版延長中島（module(-.08,-.35,4.34,1.33) 加 4.42 × 1.43 檯面）。 */
export const KITCHEN_ISLAND = kbox(-2.29, 2.13, -1.065, 0.365);
/** 砧板、暫放板中心與三個餐盤（原版 counter 在 (-.8, -.35)，暫放板再偏 (-1.10, -.12)，餐盤 PLATE_SLOTS）。 */
export const ISLAND_PREP_X = kx(-0.8);
export const ISLAND_PREP_Z = kz(-0.35);
export const ISLAND_STAGING_X = kx(-1.9);
export const ISLAND_STAGING_Z = kz(-0.47);
/** 暫放兩格離暫放板中心的距離（原版 ±.19）。 */
export const STAGING_SLOT_DX = KH * 0.19;
export const ISLAND_PLATES_X = [kx(0.1), kx(0.95), kx(1.8)] as const;
export const ISLAND_PLATES_Z = kz(-0.35);
/** 煎鍋、水槽龍頭、回收托盤、吐司機、冰箱（原版位置換算）。 */
export const KITCHEN_PAN = { x: sx(-4.53), z: sz(-1.32) };
export const KITCHEN_HOBS = [-4.95, -4.5].flatMap(x => [-1.77, -1.3].map(z => ({ x: sx(x), z: sz(z) })));
/** 站在爐區西側操作（原版 panOwner + (.95, 0, .04)）。 */
export const KITCHEN_STOVE_SPOT = { x: sx(-3.58), z: sz(-1.28) };
export const KITCHEN_SINK = { x: kx(-0.85), z: kz(-3.55) };
export const KITCHEN_RETURN = { x: kx(-0.21), z: kz(-3.55) };
export const KITCHEN_TOASTER = { x: kx(3.6), z: kz(-3.55) };
export const KITCHEN_FRIDGE = { x: kx(4.58), z: kz(-3.65), w: KH * 1.04, h: KS * 2.12, d: KH * 0.91 };
/** 高腳椅在中島西端（v2.18 ISLAND_LEFT_STOOLS）。 */
export const KITCHEN_STOOLS = [{ x: kx(-2.75), z: kz(-0.65) }, { x: kx(-2.75), z: kz(0.14) }] as const;

/** 擋人擋車的方框（本地座標）：後牆整排櫃、冰箱、東牆爐區、中島、高腳椅。 */
export const KITCHEN_BOXES: Box[] = [
  kbox(-4.7, 4.13, -4.23, -3.18),
  kbox(4.06, 5.1, -4.23, -3.13),
  { minX: sx(-4.2), maxX: sx(-5.26), minZ: sz(0.355), maxZ: sz(-2.85) },
  KITCHEN_ISLAND,
  ...KITCHEN_STOOLS.map(s => ({ minX: s.x - 0.06, maxX: s.x + 0.06, minZ: s.z - 0.055, maxZ: s.z + 0.055 }))
];
