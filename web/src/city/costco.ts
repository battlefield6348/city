import { KITCHEN_BOXES, KITCHEN_FRIDGE, KITCHEN_SINK, KITCHEN_STOVE_SPOT, KITCHEN_TOASTER } from './homeKitchenLayout';
// 好市多（Costco）超大型旗艦賣場與市區邊陲我的住家（電玩小屋）（S160，純函式，不碰 Three.js）：
// 1. 好市多位於郊區外環道路旁（媽祖廟那一側的對稱空地），擴大為 52×36 超大型挑高倉儲賣場（原本兩倍大以上），內含 6 大縱向走道、30 座工業重型層架與服飾中島桌、8 座促銷副棧板、後牆 36 公尺寬生鮮冷藏與烤雞長廊、左前方熟食部（含店員 NPC 與跟人物同高的 0.48 飲料機）、右前方 5 道收銀台（每道皆有站櫃檯的收銀員 NPC，櫃檯高度 0.22 符合人物腰高）、中央 ps5主機 與《GTA 6》限量棧板，以及 10 位逛街／排隊結帳的顧客 NPC。
// 2. 絕大多數顧客 NPC 會逛貨架並乖乖到 1~5 號收銀台排隊結帳後才離開，僅極少數偶爾會不結帳偷跑（零元購）。
// 3. 玩家可在棧板按 E 搶購 ps5主機／GTA 6，或追上抱著未結帳商品的顧客按 E 直接搶走；拿到後可去收銀台按 E 結帳，或直接抱著衝出大門「零元購」（觸發 3 星警察通緝）。
// 4. 我的住家（電玩小屋）移至城市東南邊陲（外圍道路南側路邊，不佔用市政廣場或任何專案工單建築），統一使用綠色建築標籤，走進客廳按 E 可真正坐上沙發並打開 PS6《GTA 6》電視畫面。
import { ROAD, type District } from './layout';
import type { SubRoad } from './suburbs';
import type { Box, Point } from './walk';

export const COSTCO_W = 56; // 園區沿外環的寬（兩倍規模超大型量販園區）
export const COSTCO_D = 46; // 園區往外的深（含前方大型停車場）
const FORE = 8; // 前方停車場深
export const WAREHOUSE_HW = 26; // 賣場建築半寬（建築寬 52，深 36）
export const WAREHOUSE_D = 36; // 賣場建築深（sF 到 sB）
const WALL_T = 0.4; // 外牆厚
export const COSTCO_WALL_H = 3.2; // 賣場挑高外牆（約 12 公尺，人物高 0.48），屋頂停車場就在這個高度
/** 右側車道：沿著外牆從門口那端爬上屋頂。u 是左右，s 是離正門往內。 */
export const COSTCO_RAMP = { u0: 26.55, u1: 30.7, s0: 0.4, s1: 27.2 };
/** 車道頂端平台的盡頭（s）。平台外側與盡頭都有欄杆，開不出去。 */
export const COSTCO_RAMP_LAND = 35;
/** 左前方電梯。門朝賣場深處（+s），車道在右邊，不會擋上下屋頂。 */
export const COSTCO_LIFT = { u: -23.4, s: 1.85, halfU: 1.05, halfS: 0.95 };
export const COSTCO_DOOR_W = 6.8; // 賣場出入口寬度
const ROAD_W = 2.6;

export const MAX_STOCK = 2; // 每個棧板每批限量幾盒
export const RESTOCK_SECONDS = 10; // 被搶光後幾秒店員補貨
export const CARRY_LOOT_SLOW = 0.78; // 抱著未結帳的 PS5/GTA6 走路速度比例

export type LootKind = 'ps5' | 'gta6';

export interface LootBag {
  ps5: boolean;
  gta6: boolean;
  unpaid: boolean;
}

/** 這趟進城拿到的（只在記憶體；重新進城、零元購後死掉都清空）。 */
export interface OwnedLoot {
  ps5: boolean;
  gta6: boolean;
  method: 'paid' | 'zero-dollar' | null;
}

export interface CostcoPallet {
  kind: LootKind;
  center: Point;
  box: Box;
}

export type CostcoRackTheme =
  | 'tp'
  | 'bear'
  | 'wine'
  | 'tire'
  | 'bakery'
  | 'appliance'
  | 'camping'
  | 'tv'
  | 'snack'
  | 'clothing'
  | 'water'
  | 'pet'
  | 'pharmacy'
  | 'office'
  | 'cooler'
  | 'promo'
  | 'food';

export interface CostcoRack {
  kind: 'rack' | 'cooler' | 'promo' | 'table' | 'food';
  theme: CostcoRackTheme;
  box: Box;
  h: number;
  label?: string;
}

export interface Costco {
  area: Point[]; // 整個好市多園區四角
  box: Box; // 園區外框
  inner: Box; // 賣場建築本體外框
  center: Point; // 賣場中心點（供地圖標示）
  lot: Box; // 前方停車場外框
  slots: { x: number; z: number; heading: number }[]; // 停車位
  gate: Point; // 外環上的路口
  door: Point; // 賣場正門中心
  out: Point; // 往外（從外環往賣場深處）的單位向量
  right: Point; // 面對賣場深處時的右手邊單位向量
  heading: number; // 賣場正面朝向（朝外環大門）
  walls: Box[]; // 賣場四面牆（正門留開口，開口另用 doorBlock 擋住，按 E 才傳送進出）
  doorBlock: Box; // 正門門扇，玩家走不過去；顧客 NPC 仍可從開口通過（門會為他們打開）
  racks: CostcoRack[]; // 內部 6 大走道共 40 座重型貨架、服飾中島桌、冷藏櫃、促銷棧板與熟食部
  pallets: Record<LootKind, CostcoPallet>; // 中央 ps5主機 與 GTA6 搶購棧板
  checkout: {
    center: Point;
    box: Box;
    lanes: Point[]; // 顧客排隊結帳點（5 道）
    cashiers: { x: number; z: number; heading: number }[]; // 站在每道收銀台後的收銀員 NPC 位置（5 位）
  };
  foodStaff: { x: number; z: number; heading: number }; // 熟食部吧台後的店員 NPC 位置
  browseSpots: Point[]; // 賣場內供顧客駐足逛街的走道點位
  foodSpot: Point; // 熟食部熱狗互動點
  road: SubRoad; // 外環接進停車場的聯絡道
}

export interface CostcoShopper {
  id: number;
  x: number;
  z: number;
  heading: number;
  targetKind: LootKind;
  phase: 'browse' | 'rush' | 'checkout' | 'leave' | 'shoplift' | 'stunned';
  carrying: LootKind | null;
  paid: boolean; // 是否已在收銀台結完帳
  browseIdx: number; // 正在逛哪個貨架點位
  laneIdx: number; // 排哪一道收銀台（0..4）
  timer: number;
  speed: number;
}

export interface CostcoState {
  ps5Stock: number;
  gta6Stock: number;
  restockTimer: number;
  shoppers: CostcoShopper[];
  alarmTimer: number; // 防盜門警報閃爍剩餘秒數
  cycleCount: number; // 累計顧客購物輪數（用來控制極少數偶爾才出現一次不付錢偷跑）
}

export type CostcoPrompt =
  | { kind: 'snatch'; item: LootKind; shopperId: number; label: string }
  | { kind: 'grab'; item: LootKind; stock: number; label: string }
  | { kind: 'checkout'; label: string }
  | { kind: 'hotdog'; label: string };

export interface Home {
  center: Point;
  box: Box; // 整棟小屋占地
  door: Point; // 北側門口位置（面向外圍道路）
  sofaSpot: Point; // 客廳沙發坐墊中心（按 E 真正坐上去並面向南牆大電視）
  sofaHeading: number; // 坐在沙發上面對電視的方向（0 = 朝 +z 南牆電視）
  /** 客廳能坐的位置（2026-11-19 使用者：沙發要能更多人坐）：L 型沙發四個位子加兩個懶骨頭，第一個是 sofaSpot；heading 是面向哪。 */
  sofaSeats: { x: number; z: number; heading: number }[];
  /** 樓梯在房子本地座標（中心為原點，北是 -z）。低的一端在 z0，高的一端在 z1。 */
  stair: { x0: number; x1: number; z0: number; z1: number };
  bedSpot: Point;
  bedHeading: number;
  deskSpot: Point;
  notebookSpot: Point; // 一樓餐桌上的筆記本（S171）
  calcSpot: Point; // 二樓書房書桌左前角的計算機（S223；2026-12-01 使用者改放二樓書房）：站在椅子左邊按 E
  chairSpot: Point;
  chairHeading: number;
  studyDeskSpot: Point; // 二樓西北書房書桌（S193）
  studyChairSpot: Point; // 二樓西北書房椅子（S193）
  studyChairHeading: number;
  lifeBookSpot: Point; // 二樓書房西牆大書櫃發光的書《出社會要注意的大小事》
  pigBowlSpot: Point; // 一樓寵物豬飼料盆與水碗（S199）
  pigTvSpot: Point; // 一樓客廳電視旁寵物豬專屬小墊子（S199）
  catSpot: Point; // 一樓客廳沙發旁固定坐著的貓（OIIA CAT）
  gameSimulator: Box; // 遊戲室賽車模擬器，畫面與碰撞共用
  partitions: { box: Box; level: number }[]; // 分房牆，門口留空；畫面與碰撞共用
  renovationBarriers: Box[]; // 暫緩裝潢的二樓房間門口封板
  garage: Box; // 西側車庫，北面敞開可停車
  garageWalls: Box[];
  garageGate: Box; // 自動門：獨立於固定牆，動畫完全開啟後才解除碰撞
  garageSlots: { x: number; z: number; heading: number }[]; // 車庫裡三台能開的車停哪（S201，主機補車，車頭朝車庫門）
  garageBay: Box; // 車庫西半邊的升降平台（S222，原本 S201 的改裝區）：站上去或開車停上去按 E 到地下車庫展廳
  poolDoor: Box; // 南面通往泳池的折疊門（HOME_POOL_DOOR），打開時移除碰撞
  walls: Box[]; // 牆（北面正門留開口）
  props: Box[]; // 一樓家具
  upper: Box[]; // 二樓家具（只在人站上二樓時才擋路）
}

type Q = (u: number, s: number) => Point;
const boxOf = (pts: Point[]): Box => ({
  minX: Math.min(...pts.map((p) => p.x)),
  maxX: Math.max(...pts.map((p) => p.x)),
  minZ: Math.min(...pts.map((p) => p.z)),
  maxZ: Math.max(...pts.map((p) => p.z))
});
const rectOf = (a: Point, b: Point): Box => ({
  minX: Math.min(a.x, b.x),
  maxX: Math.max(a.x, b.x),
  minZ: Math.min(a.z, b.z),
  maxZ: Math.max(a.z, b.z)
});
const inBox = (p: Point, b: Box, m = 0) => p.x >= b.minX + m && p.x <= b.maxX - m && p.z >= b.minZ + m && p.z <= b.maxZ - m;

/** 建立郊區外環旁的好市多超大型旗艦倉儲園區（52×36 賣場）。s0 是園區前緣離外環中心線的距離。 */
export function costcoAt(Q: Q, s0: number): Costco {
  const hw = COSTCO_W / 2;
  const sF = s0 + FORE; // 賣場前牆離外環距離
  const sB = sF + WAREHOUSE_D; // 賣場後牆（深 36）
  const w = WAREHOUSE_HW; // 半寬 26（寬 52）
  const t = WALL_T / 2;

  const o = Q(0, 0);
  const o1 = Q(0, 1);
  const out = { x: o1.x - o.x, z: o1.z - o.z }; // 往賣場深處的單位向量（嚴格對應 Three.js local 的 +z）
  // 嚴格使用右手座標系（Three.js local.rotation.y = atan2(out.x, out.z) 時的 +x 軸方向），確保 4 個方位都不會左右鏡像錯位！
  const right = { x: out.z, z: -out.x };
  const door = Q(0, sF);
  const heading = Math.atan2(-out.x, -out.z); // 正面朝外環
  const intoHeading = Math.atan2(out.x, out.z); // 朝賣場深處（收銀員面對賣場內顧客的方向）

  // 以正門 door 為原點、(right, out) 為軸的賣場局部座標轉世界座標（與 costcoModel.ts 的 local 座標 100% 一致）
  const W = (u: number, zLocal: number): Point => ({
    x: door.x + right.x * u + out.x * zLocal,
    z: door.z + right.z * u + out.z * zLocal
  });
  const rect = (u0: number, z0: number, u1: number, z1: number): Box => rectOf(W(u0, z0), W(u1, z1));

  const walls: Box[] = [
    rect(-w, -t, -COSTCO_DOOR_W / 2, t), // 前牆左段
    rect(COSTCO_DOOR_W / 2, -t, w, t), // 前牆右段
    rect(-w, WAREHOUSE_D - t, w, WAREHOUSE_D + t), // 後牆
    rect(-w - t, 0, -w + t, WAREHOUSE_D), // 左牆
    rect(w - t, 0, w + t, WAREHOUSE_D) // 右牆
  ];
  // 正門整片門扇：玩家不能直接走進去，要按 E。顧客 NPC 不把這片算進障礙（他們會從開口進出）。
  const doorBlock = rect(-COSTCO_DOOR_W / 2, -t, COSTCO_DOOR_W / 2, t);

  // 52×36 超大型賣場內部：6 大縱向貨架區（共 30 座重型層架與服飾桌）+ 後牆 36m 生鮮冷藏長廊 + 8 座中央促銷副棧板 + 熟食部與 3 張野餐桌（共 43 座陳設，與 3D 模型座標完全對齊）
  // 第一排往裡收，門內橫向走道（s = 4.6）才不會切進貨架正面
  const rowZs = [7.15, 11.8, 17.1, 22.4, 27.7];
  const leftWallThemes: CostcoRackTheme[] = ['tp', 'tp', 'bear', 'wine', 'tire'];
  const leftMidThemes: CostcoRackTheme[] = ['tv', 'tv', 'appliance', 'appliance', 'camping'];
  const leftInnerThemes: CostcoRackTheme[] = ['bakery', 'bakery', 'camping', 'appliance', 'snack'];
  const rightInnerThemes: CostcoRackTheme[] = ['clothing', 'clothing', 'clothing', 'snack', 'snack'];
  const rightMidThemes: CostcoRackTheme[] = ['pharmacy', 'pharmacy', 'pet', 'office', 'office'];
  const rightWallThemes: CostcoRackTheme[] = ['water', 'water', 'pet', 'tire', 'office'];

  const racks: CostcoRack[] = [
    // 第 1 縱列（最左側靠牆，cx = -22.5, rw = 3.2, rd = 3.9）：5 座巨型四層鋼架
    ...rowZs.map((rz, i) => ({
      kind: 'rack' as const,
      theme: leftWallThemes[i]!,
      box: rect(-22.5 - 1.65, rz - 2.0, -22.5 + 1.65, rz + 2.0),
      h: 2.2,
      label: '左側重型倉儲高架'
    })),

    // 第 2 縱列（左中走道，cx = -15.7, rw = 2.8, rd = 3.6）：5 座大型電視與家電層架
    ...rowZs.map((rz, i) => ({
      kind: 'rack' as const,
      theme: leftMidThemes[i]!,
      box: rect(-15.7 - 1.45, rz - 1.85, -15.7 + 1.45, rz + 1.85),
      h: 1.85,
      label: '電視與家電專區'
    })),

    // 第 3 縱列（左內走道，cx = -9.1, rw = 2.6, rd = 3.6）：5 座烘焙麵包與露營運動層架
    ...rowZs.map((rz, i) => ({
      kind: 'rack' as const,
      theme: leftInnerThemes[i]!,
      box: rect(-9.1 - 1.35, rz - 1.85, -9.1 + 1.35, rz + 1.85),
      h: 1.65,
      label: '烘焙與露營專區'
    })),

    // 第 4 縱列（右內走道，cx = 9.1, rw = 2.7, rd = 3.7）：3 座好市多中島服飾折疊花車桌 + 2 座進口零食架
    ...rowZs.map((rz, i) => ({
      kind: (rightInnerThemes[i] === 'clothing' ? 'table' : 'rack') as 'table' | 'rack',
      theme: rightInnerThemes[i]!,
      box: rect(9.1 - 1.4, rz - 1.9, 9.1 + 1.4, rz + 1.9),
      h: rightInnerThemes[i] === 'clothing' ? 0.32 : 1.65,
      label: rightInnerThemes[i] === 'clothing' ? '品牌服飾折疊桌' : '進口零食專區'
    })),

    // 第 5 縱列（右中走道，cx = 15.7, rw = 2.8, rd = 3.6）：5 座藥局保健食品、寵物與辦公家具層架
    ...rowZs.map((rz, i) => ({
      kind: 'rack' as const,
      theme: rightMidThemes[i]!,
      box: rect(15.7 - 1.45, rz - 1.85, 15.7 + 1.45, rz + 1.85),
      h: 1.85,
      label: '保健藥局與日用品區'
    })),

    // 第 6 縱列（最右側靠牆，cx = 22.5, rw = 3.2, rd = 3.9）：5 座巨型四層鋼架（礦泉水、寵物、輪胎、電競椅）
    ...rowZs.map((rz, i) => ({
      kind: 'rack' as const,
      theme: rightWallThemes[i]!,
      box: rect(22.5 - 1.65, rz - 2.0, 22.5 + 1.65, rz + 2.0),
      h: 2.2,
      label: '右側重型倉儲高架'
    })),

    // 後牆整排 36 公尺寬：12 扇玻璃門步入式生鮮冷藏室、Prime 牛排冷櫃與美式烤雞保溫長廊（u: -18.2 .. +18.2, z: 32.6 .. 35.0）
    { kind: 'cooler', theme: 'cooler', box: rect(-18.2, 32.6, 18.2, 35.0), h: 2.1, label: '生鮮 Prime 牛排 · 科克蘭鮮奶 · 美式烤雞冷藏長廊' },

    // 中央迎賓大道 8 座副促銷棧板（u = ±2.7, z = 7.7, 17.1, 22.1, 27.1）
    { kind: 'promo', theme: 'promo', box: rect(-3.8, 6.8, -1.6, 8.6), h: 0.32, label: 'Samsonite 行李箱套組棧板' },
    { kind: 'promo', theme: 'promo', box: rect(1.6, 6.8, 3.8, 8.6), h: 0.32, label: '4K 240Hz 電競螢幕棧板' },
    { kind: 'promo', theme: 'promo', box: rect(-3.8, 16.2, -1.6, 18.0), h: 0.32, label: '科克蘭義式咖啡豆棧板' },
    { kind: 'promo', theme: 'promo', box: rect(1.6, 16.2, 3.8, 18.0), h: 0.32, label: '樂高旗艦盒組促銷棧板' },
    { kind: 'promo', theme: 'promo', box: rect(-3.8, 21.2, -1.6, 23.0), h: 0.32, label: '科克蘭氣泡水整箱棧板' },
    { kind: 'promo', theme: 'promo', box: rect(1.6, 21.2, 3.8, 23.0), h: 0.32, label: '智慧型掃拖機器人棧板' },
    { kind: 'promo', theme: 'promo', box: rect(-3.8, 26.2, -1.6, 28.0), h: 0.32, label: 'AirPods Pro 促銷棧板' },
    { kind: 'promo', theme: 'promo', box: rect(1.6, 26.2, 3.8, 28.0), h: 0.32, label: '家用電競方向盤促銷棧板' },

    // 左前方好市多熟食部吧台與立式飲料機（u: -14.2 .. -6.8, z: 1.85 .. 2.75）
    { kind: 'food', theme: 'food', box: rect(-14.2, 1.85, -6.8, 2.75), h: 0.48, label: '好市多熟食部（50 元熱狗汽水 · 海鮮披薩 · 牛肉捲）' },
    // 熟食部前方 3 張紅色野餐桌（加入碰撞，玩家與 NPC 不會穿過桌子！）
    { kind: 'table', theme: 'food', box: rect(-13.2 - 0.55, 3.0, -13.2 + 0.55, 4.1), h: 0.2, label: '熟食部野餐桌 1' },
    { kind: 'table', theme: 'food', box: rect(-10.5 - 0.55, 3.0, -10.5 + 0.55, 4.1), h: 0.2, label: '熟食部野餐桌 2' },
    { kind: 'table', theme: 'food', box: rect(-7.8 - 0.55, 3.0, -7.8 + 0.55, 4.1), h: 0.2, label: '熟食部野餐桌 3' }
  ];

  // 中央黃金搶購主棧板（ps5主機 與 GTA 6 首發版，位於 z = 12.2）
  const ps5Center = W(-2.7, 12.2);
  const gta6Center = W(2.7, 12.2);
  const pallets: Record<LootKind, CostcoPallet> = {
    ps5: { kind: 'ps5', center: ps5Center, box: rect(-3.85, 11.05, -1.55, 13.35) },
    gta6: { kind: 'gta6', center: gta6Center, box: rect(1.55, 11.05, 3.85, 13.35) }
  };

  // 右前方出口旁：5 道並排的收銀結帳櫃台（櫃檯高度 0.22 為人物腰部高度；5 位收銀員 NPC 清楚站在櫃檯旁！）
  const laneUs = [4.2, 7.2, 10.2, 13.2, 16.2];
  const checkoutCenter = W(10.2, 2.55);
  const checkout = {
    center: checkoutCenter,
    box: rect(3.5, 1.5, 17.0, 3.45),
    // 顧客排隊結帳點（輸送帶後方 z = 4.15，在橫向主走道上）
    lanes: laneUs.map((u) => W(u - 0.2, 4.15)),
    // 5 位收銀員 NPC 站在每道輸送帶右側工作區，面向顧客
    cashiers: laneUs.map((u) => ({
      ...W(u + 0.55, 2.55),
      heading: intoHeading - 0.3
    }))
  };

  // 熟食部店員 NPC（站在熟食部吧台內側，面向顧客）
  const foodStaff = {
    ...W(-10.5, 1.55),
    heading: intoHeading
  };

  // 賣場內 6 大走道供顧客駐足挑選商品的 18 個逛街點位（全部嚴格落在寬敞走道中央，絕不壓在貨架或桌子上）
  const browseSpots: Point[] = [
    W(-19.1, 6.5),
    W(-19.1, 17.1),
    W(-19.1, 27.7),
    W(-12.4, 6.5),
    W(-12.4, 17.1),
    W(-12.4, 27.7),
    W(-5.8, 11.8),
    W(-5.8, 22.4),
    W(-8.0, 30.8),
    W(0.0, 30.8),
    W(8.0, 30.8),
    W(5.8, 11.8),
    W(5.8, 22.4),
    W(12.4, 6.5),
    W(12.4, 17.1),
    W(12.4, 27.7),
    W(19.1, 11.8),
    W(19.1, 22.4)
  ];

  const lot = rect(-w, -FORE + 0.5, w, -0.4);
  const parkHeading = Math.atan2(-right.x, -right.z);
  const slots = [-21, -17, -13, -9, -5, 5, 9, 13, 17, 21].map((u) => ({
    ...W(u, -FORE + 3.8),
    heading: parkHeading
  }));

  const area = [W(-hw, -FORE), W(hw, -FORE), W(hw, -FORE + COSTCO_D), W(-hw, -FORE + COSTCO_D)];
  return {
    area,
    box: boxOf(area),
    inner: rect(-w, 0, w, WAREHOUSE_D),
    center: W(0, WAREHOUSE_D / 2),
    lot,
    slots,
    gate: Q(0, 0),
    door,
    out,
    right,
    heading,
    walls,
    doorBlock,
    racks,
    pallets,
    checkout,
    foodStaff,
    browseSpots,
    foodSpot: W(-10.5, 4.4),
    road: {
      pts: [
        { ...Q(0, 0), y: 0 },
        { ...W(0, -0.8), y: 0 }
      ],
      w: ROAD_W
    }
  };
}

/** 座標點是否在好市多園區（含停車場與賣場內部），可下車行走。 */
export function onCostco(c: Costco | null, p: Point, m = 0): boolean {
  return !!c && inBox(p, c.box, m);
}

/** 座標點是否在好市多賣場室內。 */
export function inCostcoBuilding(c: Costco | null, p: Point, m = 0): boolean {
  return !!c && inBox(p, c.inner, m);
}

function rampSurface(loc: { u: number; s: number }): number | null {
  const r = COSTCO_RAMP;
  if (loc.u < r.u0 - 0.2 || loc.u > r.u1 + 0.2) return null;
  if (loc.s >= r.s0 && loc.s <= r.s1) return ((loc.s - r.s0) / (r.s1 - r.s0)) * COSTCO_WALL_H;
  if (loc.s > r.s1 && loc.s <= COSTCO_RAMP_LAND) return COSTCO_WALL_H;
  return null;
}

function onCostcoRoof(loc: { u: number; s: number }): boolean {
  return Math.abs(loc.u) <= WAREHOUSE_HW + 0.2 && loc.s >= -0.25 && loc.s <= WAREHOUSE_D + 0.2;
}

/** 車道或屋頂停車場的路面高度。人在一樓賣場裡不算站在屋頂上。 */
export function costcoDeckY(c: Costco | null, p: Point, feetY?: number): number | null {
  if (!c) return null;
  const loc = costcoLocal(c, p);
  const ramp = rampSurface(loc);
  if (ramp !== null) {
    if (feetY !== undefined && ramp > feetY + 0.45) return null;
    return ramp;
  }
  if (!onCostcoRoof(loc)) return null;
  if (feetY !== undefined && feetY > COSTCO_WALL_H - 0.8) return COSTCO_WALL_H;
  return null;
}

/** 俯瞰點在車道或屋頂上時的落點高度。不看現在腳在哪一層，避免點車頂卻掉進賣場。 */
export function costcoLandingY(c: Costco | null, p: Point): number | null {
  if (!c) return null;
  const loc = costcoLocal(c, p);
  const ramp = rampSurface(loc);
  if (ramp !== null) return ramp;
  if (onCostcoRoof(loc)) return COSTCO_WALL_H;
  return null;
}

/** 從側面直接跨上車道高的那一段會被墊飛，這種步伐擋下來。 */
export function costcoStepBlocked(c: Costco | null, p: Point, feetY: number): boolean {
  if (!c) return false;
  const ramp = rampSurface(costcoLocal(c, p));
  return ramp !== null && ramp > feetY + 0.4;
}

/** 這個方框的中心在賣場建築裡（含外牆）。人開上屋頂後，一樓的牆和貨架不再擋路。 */
export function costcoGroundBox(c: Costco, b: Box): boolean {
  return inBox({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 }, c.inner, -0.8);
}

/** 屋頂女兒牆，右側車道接口留一個缺口。 */
export function costcoRoofBoxes(c: Costco | null, radius: number): Box[] {
  if (!c) return [];
  const box = (u0: number, s0: number, u1: number, s1: number): Box => {
    const a = costcoWorld(c, u0, s0);
    const b = costcoWorld(c, u1, s1);
    const raw = rectOf(a, b);
    return { minX: raw.minX - radius, maxX: raw.maxX + radius, minZ: raw.minZ - radius, maxZ: raw.maxZ + radius };
  };
  const hw = WAREHOUSE_HW;
  const d = WAREHOUSE_D;
  const r = COSTCO_RAMP;
  return [
    box(-hw, -0.2, hw, 0.28),
    box(-hw, d - 0.28, hw, d + 0.2),
    box(-hw - 0.2, 0, -hw + 0.22, d),
    box(hw - 0.22, 0, hw + 0.2, 26.4),
    box(hw - 0.22, 34.2, hw + 0.2, d),
    // 車道平台外側與盡頭的欄杆（與 costcoModel 的欄杆同位置）
    box(r.u1 - 0.15, r.s1, r.u1 - 0.01, COSTCO_RAMP_LAND),
    box(r.u0, COSTCO_RAMP_LAND - 0.15, r.u1, COSTCO_RAMP_LAND - 0.01),
    ...costcoLiftBoxes(c, radius)
  ];
}

/** 電梯三面牆，朝賣場的那一面是門。人站在廂內或門口按 E。 */
export function costcoLiftBoxes(c: Costco | null, radius = 0): Box[] {
  if (!c) return [];
  const { u, s, halfU, halfS } = COSTCO_LIFT;
  const box = (u0: number, s0: number, u1: number, s1: number): Box => {
    const raw = rectOf(costcoWorld(c, u0, s0), costcoWorld(c, u1, s1));
    return { minX: raw.minX - radius, maxX: raw.maxX + radius, minZ: raw.minZ - radius, maxZ: raw.maxZ + radius };
  };
  return [
    box(u - halfU - 0.16, s - halfS, u - halfU + 0.02, s + halfS),
    box(u + halfU - 0.02, s - halfS, u + halfU + 0.16, s + halfS),
    box(u - halfU, s - halfS - 0.16, u + halfU, s - halfS + 0.02)
  ];
}

/** 電梯廂中央。搭乘時人站在這裡。 */
export function costcoLiftSpot(c: Costco): Point {
  return costcoWorld(c, COSTCO_LIFT.u, COSTCO_LIFT.s);
}

/** 站在電梯門口或廂內。屋頂上是搭下去，一樓是搭回停車場。 */
export function nearCostcoLift(c: Costco | null, p: Point, feetY = 0): 'down' | 'up' | null {
  if (!c) return null;
  const loc = costcoLocal(c, p);
  const { u, s, halfU, halfS } = COSTCO_LIFT;
  const inCabin = Math.abs(loc.u - u) <= halfU - 0.2 && loc.s >= s - halfS + 0.15 && loc.s <= s + halfS - 0.05;
  const atDoor = Math.abs(loc.u - u) <= halfU + 0.25 && loc.s >= s + halfS - 0.2 && loc.s <= s + halfS + 1.05;
  if (!inCabin && !atDoor) return null;
  if (feetY > COSTCO_WALL_H - 0.8) return 'down';
  if (feetY < 0.9) return 'up';
  return null;
}

/** 好市多擋人、擋車、擋鏡頭的方框。 */
export function costcoBoxes(c: Costco | null, radius: number, use: 'walk' | 'drive' | 'camera' = 'walk'): Box[] {
  if (!c) return [];
  const pad = (b: Box): Box => ({
    minX: b.minX - radius,
    maxX: b.maxX + radius,
    minZ: b.minZ - radius,
    maxZ: b.maxZ + radius
  });
  if (use === 'drive') return [pad(c.inner)];
  if (use === 'camera') return [...c.walls, c.doorBlock].map(pad);
  return [
    ...c.walls,
    c.doorBlock,
    ...c.racks.map((r) => r.box),
    c.pallets.ps5.box,
    c.pallets.gta6.box,
    c.checkout.box,
    ...costcoLiftBoxes(c, 0)
  ].map(pad);
}

/** 將賣場局部座標 (u: 左右, sFromDoor: 離正門往內的深度) 轉為世界座標。 */
export function costcoWorld(c: Costco, u: number, sFromDoor: number): Point {
  return {
    x: c.door.x + c.right.x * u + c.out.x * sFromDoor,
    z: c.door.z + c.right.z * u + c.out.z * sFromDoor
  };
}

/** 建立好市多初始狀態（含 10 位顧客 NPC：在 6 大走道逛街、去中央棧板拿 ps5主機／GTA 6、再去 1~5 號收銀台排隊找收銀員結帳）。 */
export function createCostcoState(c: Costco): CostcoState {
  const spawn = (
    id: number,
    targetKind: LootKind,
    phase: CostcoShopper['phase'],
    offsetU: number,
    offsetS: number,
    browseIdx: number
  ): CostcoShopper => {
    const p = costcoWorld(c, offsetU, offsetS);
    return {
      id,
      x: p.x,
      z: p.z,
      heading: Math.atan2(c.out.x, c.out.z),
      targetKind,
      phase,
      carrying: null,
      paid: false,
      browseIdx,
      laneIdx: (id - 1) % c.checkout.lanes.length,
      timer: 0,
      speed: phase === 'rush' ? 2.3 : 1.45
    };
  };
  return {
    ps5Stock: MAX_STOCK,
    gta6Stock: MAX_STOCK,
    restockTimer: 0,
    alarmTimer: 0,
    cycleCount: 0,
    shoppers: [
      spawn(1, 'ps5', 'rush', -1.0, 4.6, 0),
      spawn(2, 'gta6', 'rush', 1.0, 4.6, 11),
      spawn(3, 'ps5', 'browse', -19.1, 9.0, 1),
      spawn(4, 'gta6', 'browse', -12.4, 14.0, 4),
      spawn(5, 'ps5', 'browse', -5.8, 19.0, 7),
      spawn(6, 'gta6', 'browse', 5.8, 15.0, 12),
      spawn(7, 'ps5', 'browse', 12.4, 10.0, 14),
      spawn(8, 'gta6', 'browse', 19.1, 16.0, 16),
      spawn(9, 'ps5', 'browse', -4.0, 30.8, 8),
      spawn(10, 'gta6', 'browse', 4.0, 30.8, 10)
    ]
  };
}

/** 將世界座標轉回賣場局部座標 (u, s)。 */
export function costcoLocal(c: Costco, p: Point): { u: number; s: number } {
  const dx = p.x - c.door.x;
  const dz = p.z - c.door.z;
  return {
    u: dx * c.right.x + dz * c.right.z,
    s: dx * c.out.x + dz * c.out.z
  };
}

const NPC_R = 0.2; // 顧客身體半寬。走道要留得下這個距離，不能靠「推進最近的邊」把人彈到貨架另一側。
const CROSS_FRONT = 4.6; // 野餐桌（z ≤ 4.1）與第一排貨架（z ≥ 5.15）之間的橫向走道
const CROSS_BACK = 30.8;

function shopperBlocked(c: Costco, x: number, z: number): boolean {
  const hit = (b: Box) => x > b.minX - NPC_R && x < b.maxX + NPC_R && z > b.minZ - NPC_R && z < b.maxZ + NPC_R;
  if (c.walls.some(hit)) return true;
  if (costcoLiftBoxes(c, 0).some(hit)) return true;
  if (c.racks.some((rk) => hit(rk.box))) return true;
  return hit(c.pallets.ps5.box) || hit(c.pallets.gta6.box) || hit(c.checkout.box);
}

/** 沿賣場軸滑一步。撞到貨架、桌子、棧板或牆就停在前面，不穿到另一側。正門門扇不擋顧客。 */
function stepDirect(c: Costco, shopper: CostcoShopper, wp: Point, dt: number, speed: number): boolean {
  const dx = wp.x - shopper.x;
  const dz = wp.z - shopper.z;
  const dist = Math.hypot(dx, dz);
  if (dist < 0.22) {
    if (!shopperBlocked(c, wp.x, wp.z)) {
      shopper.x = wp.x;
      shopper.z = wp.z;
    }
    return true;
  }
  shopper.heading = Math.atan2(dx, dz);
  const step = Math.min(speed * dt, dist);
  const n = Math.max(1, Math.ceil(step / 0.06));
  const hx = dx / dist;
  const hz = dz / dist;
  const along = (ax: number, az: number) => {
    const dot = hx * ax + hz * az;
    return { x: ax * dot, z: az * dot };
  };
  for (let i = 0; i < n; i++) {
    const ds = step / n;
    const nx = shopper.x + hx * ds;
    const nz = shopper.z + hz * ds;
    if (!shopperBlocked(c, nx, nz)) {
      shopper.x = nx;
      shopper.z = nz;
      continue;
    }
    const u = along(c.right.x, c.right.z);
    const s = along(c.out.x, c.out.z);
    const uOk = Math.hypot(u.x, u.z) > 1e-4 && !shopperBlocked(c, shopper.x + u.x * ds, shopper.z + u.z * ds);
    const sOk = Math.hypot(s.x, s.z) > 1e-4 && !shopperBlocked(c, shopper.x + s.x * ds, shopper.z + s.z * ds);
    if (uOk) {
      shopper.x += u.x * ds;
      shopper.z += u.z * ds;
    } else if (sOk) {
      shopper.x += s.x * ds;
      shopper.z += s.z * ds;
    } else break;
  }
  return Math.hypot(wp.x - shopper.x, wp.z - shopper.z) < 0.22;
}

/** 沿好市多縱向走道與前後橫向主幹道（s = 4.6 / s = 30.8）尋路，換走道時不斜切貨架。 */
function moveToward(c: Costco, shopper: CostcoShopper, target: Point, dt: number, speedOverride?: number): boolean {
  const speed = speedOverride ?? shopper.speed;
  const cur = costcoLocal(c, shopper);
  const dst = costcoLocal(c, target);

  if (Math.abs(cur.u - dst.u) > 1.2) {
    const crossS = cur.s > 29.5 && dst.s > 29.5 ? CROSS_BACK : CROSS_FRONT;
    if (Math.abs(cur.s - crossS) > 0.35) {
      stepDirect(c, shopper, costcoWorld(c, cur.u, crossS), dt, speed);
      return false;
    }
    stepDirect(c, shopper, costcoWorld(c, dst.u, crossS), dt, speed);
    return false;
  }

  return stepDirect(c, shopper, target, dt, speed);
}

/** 每格更新好市多庫存補貨與顧客 NPC 行為（正常逛街與排隊結帳為主，僅極少數偶爾不付錢偷跑）。 */
export function stepCostco(state: CostcoState, c: Costco, dt: number): CostcoState {
  if (state.alarmTimer > 0) state.alarmTimer = Math.max(0, state.alarmTimer - dt);

  const spots = c.browseSpots;
  for (const s of state.shoppers) {
    // 被玩家搶走手上的商品：原地愣住一下，轉回賣場內部逛貨架（不會直接衝出大門）
    if (s.phase === 'stunned') {
      s.timer -= dt;
      if (s.timer <= 0) {
        s.timer = 0;
        s.phase = 'browse';
        s.browseIdx = (s.browseIdx + 2) % spots.length;
      }
      continue;
    }

    // 1. 悠閒逛各排貨架與冷藏櫃
    if (s.phase === 'browse') {
      const target = spots[s.browseIdx % spots.length]!;
      if (moveToward(c, s, target, dt, 1.4)) {
        s.timer += dt;
        // 在貨架前駐足挑選 2.2 秒，再換下一個貨架或去中央棧板看看
        if (s.timer >= 2.2) {
          s.timer = 0;
          s.browseIdx = (s.browseIdx + 1) % spots.length;
          if (s.browseIdx % 3 === 0) {
            s.phase = 'rush';
          }
        }
      }
      continue;
    }

    // 2. 前往中央棧板拿取 ps5主機 或 GTA 6（站在中央迎賓大道內側 u = ±1.1, s = 12.2）
    if (s.phase === 'rush') {
      const stand = costcoWorld(c, s.targetKind === 'ps5' ? -1.1 : 1.1, 12.2);
      if (moveToward(c, s, stand, dt, 2.3)) {
        const hasStock = s.targetKind === 'ps5' ? state.ps5Stock > 0 : state.gta6Stock > 0;
        if (hasStock) {
          if (s.targetKind === 'ps5') state.ps5Stock--;
          else state.gta6Stock--;
          s.carrying = s.targetKind;
          s.paid = false;
          s.timer = 0;
          state.cycleCount++;
          // 絕大多數（約 92%）乖乖去收銀台找收銀員排隊結帳；每 12 輪才偶爾出現 1 次不付錢直接偷跑
          if (state.cycleCount % 12 === 9) {
            s.phase = 'shoplift';
          } else {
            s.phase = 'checkout';
          }
        } else {
          // 棧板沒貨時：若另一邊有貨就去拿另一邊，若都沒貨就轉去逛其他貨架（不會空手往大門外跑！）
          const other: LootKind = s.targetKind === 'ps5' ? 'gta6' : 'ps5';
          const otherStock = other === 'ps5' ? state.ps5Stock : state.gta6Stock;
          if (otherStock > 0) {
            s.targetKind = other;
          } else {
            s.phase = 'browse';
          }
        }
      }
      continue;
    }

    // 3. 乖乖前往收銀台排隊結帳（停留 3.8 秒讓收銀員掃條碼完成結帳）
    if (s.phase === 'checkout') {
      const lanePt = c.checkout.lanes[s.laneIdx % c.checkout.lanes.length] ?? c.checkout.center;
      if (moveToward(c, s, lanePt, dt, 1.6)) {
        // 面向收銀櫃台與收銀員
        s.heading = Math.atan2(-c.out.x, -c.out.z);
        s.timer += dt;
        if (s.timer >= 3.8) {
          s.timer = 0;
          s.paid = true;
          s.carrying = null; // 結完帳裝袋收起，留在賣場裡繼續逛，不走出門
          s.phase = 'browse';
          s.browseIdx = (s.browseIdx + 1) % spots.length;
        }
      }
      continue;
    }

    // 4. 極少數不結帳：人留在賣場裡，不走出玻璃門
    if (s.phase === 'shoplift') {
      state.alarmTimer = Math.max(state.alarmTimer, 2.5);
      s.carrying = null;
      s.paid = false;
      s.timer = 0;
      s.phase = 'browse';
      s.browseIdx = (s.browseIdx + 3) % spots.length;
      continue;
    }

    // 5. 舊的出門階段：改回賣場內逛街
    if (s.phase === 'leave') {
      s.timer = 0;
      s.carrying = null;
      s.paid = false;
      s.phase = 'browse';
      s.browseIdx = (s.browseIdx + 1) % spots.length;
    }
  }

  // 棧板被搶少於上限時，店員定時補貨
  if (state.ps5Stock < MAX_STOCK || state.gta6Stock < MAX_STOCK) {
    state.restockTimer += dt;
    if (state.restockTimer >= RESTOCK_SECONDS) {
      state.restockTimer = 0;
      state.ps5Stock = MAX_STOCK;
      state.gta6Stock = MAX_STOCK;
    }
  } else {
    state.restockTimer = 0;
  }

  return state;
}

export const LOOT_NAMES: Record<LootKind, string> = {
  ps5: 'ps5主機',
  gta6: '《GTA 6》首發遊戲片'
};

/** 判斷玩家在好市多內靠近哪個可按 E 的互動點。 */
export function costcoPromptAt(
  c: Costco | null,
  state: CostcoState | null,
  bag: LootBag,
  owned: OwnedLoot,
  p: Point
): CostcoPrompt | null {
  if (!c || !state || !inCostcoBuilding(c, p, -1.5)) return null;

  // 1. 優先檢查是否靠近正抱著商品還沒結帳的民眾 NPC（可直接從他手裡搶過來！）
  for (const s of state.shoppers) {
    if (!s.carrying || s.paid) continue;
    const item = s.carrying;
    const alreadyHave = (item === 'ps5' && (bag.ps5 || owned.ps5)) || (item === 'gta6' && (bag.gta6 || owned.gta6));
    if (alreadyHave) continue;
    if (Math.hypot(p.x - s.x, p.z - s.z) <= 1.9) {
      return {
        kind: 'snatch',
        item,
        shopperId: s.id,
        label: `按 E 從民眾手中搶走 ${LOOT_NAMES[item]}！`
      };
    }
  }

  // 2. 檢查是否靠近 ps5主機 或 GTA6 棧板
  for (const kind of ['ps5', 'gta6'] as const) {
    const pal = c.pallets[kind];
    if (Math.hypot(p.x - pal.center.x, p.z - pal.center.z) <= 2.8) {
      const hasIt = kind === 'ps5' ? bag.ps5 || owned.ps5 : bag.gta6 || owned.gta6;
      if (hasIt) {
        return { kind: 'grab', item: kind, stock: -1, label: `已拿到 ${LOOT_NAMES[kind]}（請去收銀台找收銀員結帳或拿另一項）` };
      }
      const stock = kind === 'ps5' ? state.ps5Stock : state.gta6Stock;
      return {
        kind: 'grab',
        item: kind,
        stock,
        label: stock > 0 ? `按 E 搶購 ${LOOT_NAMES[kind]}（棧板剩 ${stock} 件）` : `${LOOT_NAMES[kind]} 被搶光了！（店員補貨中，可去搶民眾手上的）`
      };
    }
  }

  // 3. 檢查是否靠近收銀結帳櫃台區
  if (
    Math.hypot(p.x - c.checkout.center.x, p.z - c.checkout.center.z) <= 6.5 ||
    c.checkout.lanes.some((ln) => Math.hypot(p.x - ln.x, p.z - ln.z) <= 2.4)
  ) {
    if (bag.unpaid) {
      return { kind: 'checkout', label: '按 E 請收銀員結帳（或直接衝出大門零元購！）' };
    }
    return { kind: 'checkout', label: '好市多收銀台 · 請先去中央棧板搶購 ps5主機 與《GTA 6》' };
  }

  // 4. 檢查是否靠近熟食部熱狗區
  if (Math.hypot(p.x - c.foodSpot.x, p.z - c.foodSpot.z) <= 3.0) {
    return { kind: 'hotdog', label: '按 E 向熟食部店員點 50 元熱狗配汽水（補滿生命值）' };
  }

  return null;
}

/** 玩家在好市多按 E 執行搶購、搶奪民眾、結帳或吃熱狗。 */
export function interactCostco(
  c: Costco,
  state: CostcoState,
  bag: LootBag,
  owned: OwnedLoot,
  p: Point
): { handled: boolean; message: string; bag: LootBag; owned: OwnedLoot; heal?: boolean } {
  const prompt = costcoPromptAt(c, state, bag, owned, p);
  if (!prompt) return { handled: false, message: '', bag, owned };

  if (prompt.kind === 'snatch') {
    const shopper = state.shoppers.find((s) => s.id === prompt.shopperId);
    if (shopper && shopper.carrying === prompt.item) {
      shopper.carrying = null;
      shopper.phase = 'stunned';
      shopper.timer = 1.6;
      const nextBag: LootBag = {
        ...bag,
        [prompt.item]: true,
        unpaid: true
      };
      return {
        handled: true,
        message: `⚡ 手刀從民眾手中搶走 ${LOOT_NAMES[prompt.item]}！快去收銀台結帳（或衝出門零元購）！`,
        bag: nextBag,
        owned
      };
    }
  }

  if (prompt.kind === 'grab') {
    if (prompt.stock < 0) {
      return { handled: true, message: `你手上已經有 ${LOOT_NAMES[prompt.item]} 了！`, bag, owned };
    }
    if (prompt.stock === 0) {
      return { handled: true, message: `棧板上的 ${LOOT_NAMES[prompt.item]} 剛被搶光！等店員補貨或去搶民眾手上的！`, bag, owned };
    }
    if (prompt.item === 'ps5') state.ps5Stock = Math.max(0, state.ps5Stock - 1);
    else state.gta6Stock = Math.max(0, state.gta6Stock - 1);
    const nextBag: LootBag = {
      ...bag,
      [prompt.item]: true,
      unpaid: true
    };
    const both = (nextBag.ps5 || owned.ps5) && (nextBag.gta6 || owned.gta6);
    return {
      handled: true,
      message: both
        ? `🎉 搶到 ${LOOT_NAMES[prompt.item]}！ps5主機 與《GTA 6》都湊齊了，快去收銀台按 E 結帳或衝出門！`
        : `🛒 搶到 ${LOOT_NAMES[prompt.item]}！記得連旁邊的另一項一起搶，再去收銀台結帳！`,
      bag: nextBag,
      owned
    };
  }

  if (prompt.kind === 'checkout') {
    if (!bag.unpaid) {
      return { handled: true, message: '目前手上沒有未結帳的商品，快去中央棧板搶 ps5主機 與《GTA 6》！', bag, owned };
    }
    const nextOwned: OwnedLoot = {
      ps5: owned.ps5 || bag.ps5,
      gta6: owned.gta6 || bag.gta6,
      method: 'paid'
    };
    const nextBag: LootBag = { ps5: false, gta6: false, unpaid: false };
    const ready = nextOwned.ps5 && nextOwned.gta6;
    return {
      handled: true,
      message: ready
        ? '💳 嗶！收銀員掃碼結帳完成！已合法擁有 ps5主機 與《GTA 6》，快回城市邊陲【我的住家（電玩小屋）】坐上沙發打開電視！'
        : '💳 嗶！收銀員結帳完成！還差另一樣商品就能在電玩小屋玩《GTA 6》囉！',
      bag: nextBag,
      owned: nextOwned
    };
  }

  if (prompt.kind === 'hotdog') {
    return {
      handled: true,
      message: '🌭 吃下好市多牛肉熱狗堡＋無限續杯汽水，體力與生命值全滿！',
      bag,
      owned,
      heal: true
    };
  }

  return { handled: false, message: '', bag, owned };
}

/** 檢查玩家是否抱著未結帳商品衝出好市多賣場大門（觸發零元購 3 星警察通緝）。 */
export function checkZeroDollarExit(
  c: Costco | null,
  state: CostcoState | null,
  prev: Point,
  curr: Point,
  bag: LootBag,
  owned: OwnedLoot
): { triggered: boolean; bag: LootBag; owned: OwnedLoot; message: string } {
  if (!c || !bag.unpaid) return { triggered: false, bag, owned, message: '' };
  const wasInside = inCostcoBuilding(c, prev);
  const nowInside = inCostcoBuilding(c, curr);
  if (!wasInside || nowInside) return { triggered: false, bag, owned, message: '' };

  if (state) state.alarmTimer = 8;
  const nextOwned: OwnedLoot = {
    ps5: owned.ps5 || bag.ps5,
    gta6: owned.gta6 || bag.gta6,
    method: 'zero-dollar'
  };
  const nextBag: LootBag = { ps5: false, gta6: false, unpaid: false };
  return {
    triggered: true,
    bag: nextBag,
    owned: nextOwned,
    message: '🚨 零元購警報大響！未結帳帶走 ps5主機 /《GTA 6》，警察已出動 3 星通緝！快逃回邊陲【我的住家】！'
  };
}

// —— 城市邊陲：我的住家 / 電玩小屋（Home） ——

// 2026-11-19 使用者：比例跑掉——原本 5.6 × 4.6、一層 1.2（約 21 × 17 公尺、一層 4.5 公尺），角色站在裡面像小孩；
// 先縮成 12.6 × 10.4 公尺、一層 2.7 公尺，使用者再說樓板太低、二樓太小，改成約 16.5 × 13.5 公尺的豪宅、一層 3.3 公尺
export const HOME_W = 6.4;
export const HOME_D = 4.8;
/** S186：房子往東加寬（中心與西半部不動，東牆往東推），一樓廚房放得下 Kitchen v2.18。 */
export const HOME_EAST = 0.8;
/** S186：一樓北牆廚房窗（本地 x 範圍、窗台與窗頂高），水槽放在窗前。 */
export const HOME_KITCHEN_WINDOW = { x0: 1.19, x1: 2.59, y0: 0.3, y1: 0.74 }; // 原版後窗 x −3～1.2 換算（水槽在窗前）
/** 一層樓的地板到上一層地板（約 3.3 公尺）。人高約 0.47。 */
export const HOME_STORY = 0.88;
export const HOME_CHAIR_SEAT_Y = 0.134; // Kenney Desk Chair 高 0.33 時實際坐墊上緣（原模型 y=0.2474／高0.6076）
export const HOME_H = HOME_STORY * 2 + 0.1;
const HOME_WALL = 0.18;
export const HOME_DOOR_W = 0.8;
/** 客廳電視螢幕（南牆中間、照沙發 x）：中心高 y、寬 w、高 h。畫面在 costcoModel.ts，坐沙發第一人稱的視角照它算。 */
export const HOME_TV = { y: 0.475, w: 0.93, h: 0.52 };
/** 客廳南牆通往泳池的折疊門開口（本地 x；2026-11-27 使用者：往西加寬到泥巴池那側，在客廳就看得到 Zark；原本 −1.3～−0.3 的兩扇推拉門）。 */
export const HOME_POOL_DOOR = { x0: -2.95, x1: -0.3 };
/** 住家中心在外圍道路外側路面外緣再往南這麼遠，庭院才不會鋪到車道上。 */
const HOME_SOUTH = 4;

/**
 * 在城市東南邊陲（外圍道路南側路邊，不放在市政廣場內、也不佔用任何專案工單建築）放置「我的住家（電玩小屋）」。
 * 北面（-z）為正門面向外圍道路，南面（+z）為電視牆，客廳中央紅沙發面向南牆大電視。
 */
export function homeAt(districts: District[]): Home | null {
  if (!districts.length) return null;
  const maxX = Math.max(...districts.map((d) => d.x + d.width));
  const maxZ = Math.max(...districts.map((d) => d.z + d.depth));
  // 外圍道路南側路面外緣是 z = maxZ + ROAD。住家再往南退 HOME_SOUTH，門前草坪才不佔車道。
  const center = { x: maxX - 4.5, z: maxZ + ROAD + HOME_SOUTH };
  const hw = HOME_W / 2;
  const hd = HOME_D / 2;
  const t = HOME_WALL / 2;
  const x0 = center.x - hw;
  const x1 = center.x + hw + HOME_EAST;
  const z0 = center.z - hd; // 北牆（正門朝 -z 面向外圍道路，留 HOME_DOOR_W 開口）
  const z1 = center.z + hd; // 南牆（背牆，掛 85 吋大電視與 ps5主機）

  const walls: Box[] = [
    { minX: x0, maxX: center.x - HOME_DOOR_W / 2, minZ: z0 - t, maxZ: z0 + t }, // 北牆左段
    { minX: center.x + HOME_DOOR_W / 2, maxX: x1, minZ: z0 - t, maxZ: z0 + t }, // 北牆右段
    { minX: center.x - HOME_DOOR_W / 2, maxX: center.x + HOME_DOOR_W / 2, minZ: z0 - t, maxZ: z0 + t }, // 北門（按 E 才傳送進出）
    { minX: x0, maxX: center.x + HOME_POOL_DOOR.x0, minZ: z1 - t, maxZ: z1 + t }, // 南牆左段（西端一小段收邊）；留折疊門出泳池
    { minX: center.x + HOME_POOL_DOOR.x1, maxX: center.x + 1.65, minZ: z1 - t, maxZ: z1 + t }, // 南牆中段
    { minX: center.x + 1.65, maxX: center.x + 2.85, minZ: z1 - t, maxZ: z1 + t }, // 南牆右側固定落地窗，不可穿越
    { minX: center.x + 2.85, maxX: x1, minZ: z1 - t, maxZ: z1 + t }, // 南牆右段
    { minX: x0 - t, maxX: x0 + t, minZ: z0, maxZ: center.z + HOME_GARAGE_DOOR.z0 }, // 西牆（樓梯底下留車庫門）
    { minX: x0 - t, maxX: x0 + t, minZ: center.z + HOME_GARAGE_DOOR.z1, maxZ: z1 },
    { minX: x1 - t, maxX: x1 + t, minZ: z0, maxZ: z1 } // 東牆
  ];

  // 西牆邊的樓梯：北端貼地，南端接到二樓。本地座標，中心為原點。
  const stair = { x0: -hw + 0.13, x1: -hw + 0.6, z0: -0.45, z1: 0.95 };
  // 2026-11-19 使用者：內部要開放、現代、照真人比例（角色高 0.47 ≈ 176 公分，1 單位 ≈ 3.75 公尺）。
  // 開放式 Loft：一樓北側是門口、東北 L 型廚房與中島、西北餐桌；南半部客廳挑高兩層，沙發面向南牆電視。
  // 二樓只有 L 型夾層（HOME_MEZZ：西側一條、北側一條，樓梯從西側上來），北側臥室與電競書房、西南閱讀角，夾層邊緣玻璃欄杆。
  const sofaX = 0.65;
  const sofaZ = 0.5;
  const C = (lx0: number, lx1: number, lz0: number, lz1: number): Box => ({ minX: center.x + lx0, maxX: center.x + lx1, minZ: center.z + lz0, maxZ: center.z + lz1 });
  const ix = hw + HOME_EAST - t;
  const iz = hd - t;
  const props: Box[] = [
    ...KITCHEN_BOXES.map(b => C(b.minX, b.maxX, b.minZ, b.maxZ)), // S186 v2.18 原版廚房：後牆櫃、冰箱、左側爐區、中島、高腳椅
    C(1.89, 2.61, -0.04, 0.24), // 餐桌（中島南邊）
    C(sofaX - 0.3, sofaX + 0.3, iz - 0.17, iz), // 電視矮櫃
    C(sofaX - 0.74, sofaX + 0.74, sofaZ - 0.42, sofaZ + 0.06), // 加大 L 型沙發本體（不讓人或變身豬直接穿越；坐下時傳送到坐墊、起身往前踏出）
    C(sofaX - 0.19, sofaX + 0.19, 0.92, 1.1), // 茶几
    C(hw + HOME_EAST - 0.63, hw + HOME_EAST - 0.33, 0.78, 1.08), // 左側窗邊咖啡色地墊上的貓（不讓玩家與小豬穿過）
    C(ix - 0.18, ix, iz - 0.18, iz) // 盆栽
  ];
  const upper: Box[] = [
    C(0.85, 1.45, -2.2, -1.6), // 雙人床
    C(0.62, 0.8, -iz, -iz + 0.17), // 床頭櫃
    C(1.5, 1.68, -iz, -iz + 0.17),
    C(-2.1, -1.4, -1.64, -1.26), // 書房北牆書桌
    C(-3.11, -2.91, -2.15, -1.0), // 書房西牆書櫃
    C(-1.0, -0.7, -1.2, -0.9), // 閱讀椅
    C(-0.4, 0.4, -2.27, -2.1), // 更衣室北牆衣櫃
    C(-0.43, -0.26, -1.9, -1.02), // 更衣室西牆衣櫃
    C(HOME_MEZZ.x - 0.03, HOME_MEZZ.x + 0.03, HOME_MEZZ.z, iz), // 夾層欄杆（西側那條的東緣）
    C(HOME_MEZZ.x, ix, HOME_MEZZ.z - 0.03, HOME_MEZZ.z + 0.03), // 夾層欄杆（北側那條的南緣）
    { minX: center.x + stair.x1 - 0.02, maxX: center.x + stair.x1 + 0.06, minZ: center.z + stair.z0 + 0.3, maxZ: center.z + stair.z1 }, // 樓梯東側欄杆（北端是樓梯頂、留開口）
    { minX: center.x + stair.x0 - 0.05, maxX: center.x + stair.x1 + 0.06, minZ: center.z + stair.z1 - 0.03, maxZ: center.z + stair.z1 + 0.03 } // 樓梯口南緣欄杆（二樓平台別一腳踩進樓梯口）
  ];


  // 門洞至少 0.4（約 1.5m），保留玩家半徑後仍能通行。二樓南側是連通樓梯的走廊。
  const partitions = [
    { box: C(-0.83, -0.77, -iz, -1.45), level: 0 },
    { box: C(-0.83, -0.77, -1.0, -0.35), level: 0 },
    { box: C(-2.4, -1.35, -0.38, -0.32), level: 0 },
    { box: C(-hw + t, -2.37, -0.53, -0.47), level: 0 }, // 遊戲室南牆西段：退到樓梯頂端北邊（樓梯改南低北高後，原本這段沒牆，從遊戲室看得到樓梯底面）
    { box: C(-2.43, -2.37, -0.53, -0.32), level: 0 },
    { box: C(-0.95, -0.8, -0.38, -0.32), level: 0 },
    { box: C(-0.53, -0.47, -iz, -0.7), level: HOME_STORY },
    { box: C(0.47, 0.53, -iz, -1.7), level: HOME_STORY },
    { box: C(0.47, 0.53, -1.15, -0.7), level: HOME_STORY },
    { box: C(-hw + t, -1.35, -0.73, -0.67), level: HOME_STORY }, // 二樓西北房間的南牆一路接到西牆：樓梯上來先到開放的走廊與起居角，不直接進房間（2026-11-20 使用者）
    { box: C(-0.95, -0.5, -0.73, -0.67), level: HOME_STORY },
    { box: C(-0.5, 0.5, -0.73, -0.67), level: HOME_STORY }, // 更衣室從主臥進，不向走廊開門
    { box: C(0.5, 0.8, -0.73, -0.67), level: HOME_STORY },
    { box: C(1.25, ix, -0.73, -0.67), level: HOME_STORY },
    { box: C(1.97 + HOME_EAST, 2.03 + HOME_EAST, -iz, -1.65), level: HOME_STORY }, // 主浴西牆（S186 跟東牆一起往東，主臥變寬）
    { box: C(1.97 + HOME_EAST, 2.03 + HOME_EAST, -1.2, -0.7), level: HOME_STORY }
  ];
  const renovationBarriers: Box[] = []; // S172 二樓開放
  const gameSimulator = C(-2.35, -1.75, -0.62, -0.38); // 兩台街機靠南牆、面向房間（2026-11-20 西牆改成遊戲片牆與車庫門）
  props.push(...partitions.filter(p => p.level === 0).map(p => p.box),
    C(-2.62, -1.62, -2.23, -1.76), // 遊戲室電競桌（靠北牆西段）與桌旁主機，椅子與桌前留通道
    C(-0.7, -0.5, -2.18, -1.68), // 玄關鞋櫃
    C(-3.11, -2.93, -1.6, -0.62), // 遊戲室西牆遊戲片牆（四座書櫃）
    C(-0.98, -0.83, -2.2, -1.55), // 遊戲室東牆電視櫃（大電視與歷代主機）
    gameSimulator);
  upper.push(...partitions.filter(p => p.level > 0).map(p => p.box), ...renovationBarriers,
    C(-3.11, -2.78, 1.3, 1.95), // 二樓樓梯口旁起居角的沙發（靠西牆）
    C(2.45 + HOME_EAST, 2.47 + HOME_EAST, -2.30, -2.14), // 淋浴玻璃短隔屏；南側保留足夠寬的入口
    C(2.15 + HOME_EAST, 2.85 + HOME_EAST, -1.0, -0.76)); // 雙洗手台
  // 車庫往南挪到讓模型自己的側門（模型 z 約 −0.7，縮放後在中心北邊 0.21）對準樓梯底下的車庫門（2026-11-20 使用者指定門開在樓梯下）
  // 車庫貼著西牆（沒有縫，2026-11-20 使用者：車庫像房子的一部分），模型側門（模型 z −2.375 × 縮放 0.3055 ≈ 中心北邊 0.725）對準車庫門
  // 車庫是主屋西翼（2026-11-20 使用者選外觀自蓋）：正面與主屋齊平、車庫門朝北跟大門並排，從樓梯下的門進屋
  // S201（使用者：車庫兩倍大、留改裝區）：往西加寬一倍（GARAGE_W），東半邊停三台能開的車、西半邊是改裝區；車庫門跟著加寬
  const gw = HOME_GARAGE_W;
  const garage = C(-hw - gw, -hw - t, -hd - t, 0.55);
  // 2026-12-01 使用者：車庫門改到西牆（原本朝北跟大門並排）、車庫挑高（HOME_GARAGE_H）。門洞 z 在 GARAGE_DOOR_Z
  const [gz0, gz1] = GARAGE_DOOR_Z;
  const garageWalls = [
    C(-hw - gw - 0.06, -hw - t, -hd - t - 0.06, -hd - t), // 北牆（整面，沒有門了）
    C(-hw - gw, -hw - t, 0.55, 0.61), // 南牆
    C(-hw - gw - 0.06, -hw - gw, -hd - t, gz0), // 西面門柱（北）
    C(-hw - gw - 0.06, -hw - gw, gz1, 0.61) // 西面門柱（南）
  ];
  // 三台能開的車車頭朝西（門）：北邊兩台、南邊一台，中間留一條車道開到東側的升降平台
  const garageSlots = [{ x: -5.6, z: -1.92 }, { x: -4.2, z: -1.92 }, { x: -5.6, z: 0.02 }].map((p) => ({ x: center.x + p.x, z: center.z + p.z, heading: -Math.PI / 2 }));
  // 升降平台（S222）：東側、長邊東西向，車頭朝西停上去
  const garageBay = C(-5.0, -3.35, -1.45, -0.35);

  return {
    center,
    box: { minX: x0, maxX: x1, minZ: z0, maxZ: z1 },
    door: { x: center.x, z: z0 - 0.35 },
    sofaSpot: { x: center.x + sofaX, z: center.z + sofaZ },
    sofaHeading: 0,
    sofaSeats: [
      ...[0, -0.29, 0.29, -0.58, 0.58].map((dx) => ({ x: center.x + sofaX + dx, z: center.z + sofaZ - 0.17, heading: 0 })), // 加大 L 型沙發 5 個寬敞座位（間距 0.29 不重疊）
      { x: center.x + sofaX - 1.02, z: center.z + 1.2, heading: 0.35 }, // 懶骨頭（斜斜面向電視）
      { x: center.x + sofaX + 1.02, z: center.z + 1.2, heading: -0.35 }
    ],
    stair,
    bedSpot: { x: center.x + 1.15, z: center.z - 1.9 },
    bedHeading: 0,
    deskSpot: { x: center.x - 2.2, z: center.z - 1.97 }, // 電競桌中心（靠北牆西段，東邊留給電視角）
    notebookSpot: { x: center.x + 2.25, z: center.z + 0.1 }, // 跟 costcoModel 的長餐桌中心同一點
    calcSpot: { x: center.x - 2.12, z: center.z - 1.8 }, // 書房書桌（studyDeskSpot）左前角的計算機前、椅子左邊
    chairSpot: { x: center.x - 2.2, z: center.z - 1.47 }, // 離桌子中心要超過 nearHomeChair 的半徑，不然站桌前會被當成坐椅子
    chairHeading: Math.PI,
    studyDeskSpot: { x: center.x - 1.75, z: center.z - 1.45 }, // S193：二樓西北書房書桌與螢幕
    studyChairSpot: { x: center.x - 1.75, z: center.z - 1.94 }, // 二樓書房椅子（面朝 +z 看向電腦螢幕）
    studyChairHeading: 0,
    lifeBookSpot: { x: center.x - 2.66, z: center.z - 1.58 }, // 二樓書房大書櫃前發光的書
    pigBowlSpot: { x: center.x - 2.78, z: center.z + 1.75 }, // 一樓西牆南側邊緣的寵物豬飼料盆與水碗
    pigTvSpot: { x: center.x + 1.78, z: center.z + 1.45 }, // 一樓電視旁寵物豬專屬小圓墊（面向 160 吋電視）
    catSpot: { x: center.x + hw + HOME_EAST - 0.48, z: center.z + 0.93 }, // 家中左側窗邊咖啡色地墊上的貓（OIIA CAT）
    gameSimulator, partitions, renovationBarriers, garage, garageWalls,
    garageGate: C(-hw - gw - 0.06, -hw - gw, gz0, gz1),
    garageSlots,
    garageBay,
    poolDoor: C(HOME_POOL_DOOR.x0, HOME_POOL_DOOR.x1, hd - t, hd + t),
    walls,
    props,
    upper
  };
}

/**
 * 後院（2026-11-20 使用者：泳池進得去、跳進去有水花；躺椅能躺）：木平台高 HOME_DECK_Y（2026-11-27 起跟客廳地板齊平），泳池往地下挖，
 * 所以從平台走（或跳）進池裡往下 HOME_DECK_Y，池邊爬得上來。本地座標（房子中心為原點）。
 */
// 2026-11-27 使用者：泳池應該在地面以下——原本平台架高 0.26（約 1 公尺）、泳池挖在平台裡，加寬折疊門後從客廳看出去像一道高台；
// 改成平台跟客廳地板齊平、泳池往地下挖（池底 −0.2、水面 −0.04，水深跟原本差不多），泳池上方那塊地面由 weatherSurface 的 setGroundHole 挖空
export const HOME_DECK_Y = 0.04;
export const HOME_POOL_FLOOR = -0.2;
export const HOME_WATER_Y = -0.04;
const DECK = { x0: -HOME_W / 2, x1: HOME_W / 2 + HOME_EAST, z0: HOME_D / 2 + 0.14, z1: HOME_D / 2 + 1.39 };
// 2026-11-27 使用者：落地窗一出去就是池邊、沒有走道空間 → 泳池往南移、縮淺一點，落地窗外留約 0.53（約 2 公尺）的平台走道
export const HOME_POOL = { x0: -2.2, x1: 0.4, z0: HOME_D / 2 + 0.62, z1: HOME_D / 2 + 1.24 };
/** 後院躺椅（本地座標）：頭朝房子、面向南；躺椅本身不擋人（躺得上去），只擋車。 */
export const HOME_LOUNGERS = [1.0, 1.6, 2.2].map((x) => ({ x, z: HOME_D / 2 + 0.66 }));

const localIn = (home: Home, p: Point, b: { x0: number; x1: number; z0: number; z1: number }) => {
  const x = p.x - home.center.x;
  const z = p.z - home.center.z;
  return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
};
/** 後院地面高：平台上 HOME_DECK_Y、泳池裡池底；其他回 null。 */
export function homeYardY(home: Home | null, p: Point): number | null {
  if (!home) return null;
  if (localIn(home, p, HOME_POOL)) return HOME_POOL_FLOOR;
  if (localIn(home, p, DECK)) return HOME_DECK_Y;
  return null;
}
export function inHomePool(home: Home | null, p: Point): boolean {
  return !!home && localIn(home, p, HOME_POOL);
}
/** 站在後院躺椅旁、上面沒人：回那張躺椅（世界座標、面向南）。 */
export function nearHomeLounger(home: Home | null, p: Point, others: Point[] = []) {
  if (!home) return null;
  let best: { x: number; z: number; heading: number; pitch: number } | null = null;
  let bd = 0.45;
  for (const l of HOME_LOUNGERS) {
    const w = { x: home.center.x + l.x, z: home.center.z + l.z };
    const d = Math.hypot(w.x - p.x, w.z - p.z);
    if (d >= bd || others.some((o) => Math.hypot(o.x - w.x, o.z - w.z) < 0.15)) continue;
    best = { ...w, heading: 0, pitch: 0 };
    bd = d;
  }
  return best;
}
/** 有人躺住家躺椅時，才挑一張空位放貓；結果跨用戶一致。 */
export function homeCatLounger(nowMs: number, taken: number[], someoneLying = false): number | null {
  if (!someoneLying) return null;
  const slot = Math.floor(nowMs / 90000);
  const h = Math.imul(slot ^ 0x9e3779b9, 2654435761) >>> 0;
  const free = HOME_LOUNGERS.map((_, i) => i).filter((i) => !taken.includes(i));
  return free.length ? free[h % free.length]! : null;
}

/** 同一個時間槽所有用戶看到相同但會變化的貓咪花色。 */
export function homeCatPattern(nowMs: number): number {
  const slot = Math.floor(nowMs / 90000);
  return (Math.imul(slot ^ 0x85ebca6b, 2246822519) >>> 0) % 6;
}

/** 遊戲室西牆通往車庫的門（本地 z 範圍，約 1.1 公尺寬；車庫模型自己的側門在 z ≈ −1.85，對齊它）。 */
// 主屋通車庫的門（樓梯底下）：2026-12-02 使用者：門太小、不像門——往北加寬到遊戲室南牆西段（−0.53）、加高，做成雙開門（costcoModel）
export const HOME_GARAGE_DOOR = { z0: -0.52, z1: 0.08, h: 0.62 };
/** 車庫寬（東西向，S201 從 1.9 加寬一倍） */
export const HOME_GARAGE_W = 3.8;
export const HOME_GARAGE_H = 1.3; // 車庫挑高（2026-12-01 使用者；原本跟一樓一樣 HOME_STORY + 0.04）
export const GARAGE_DOOR_Z: readonly [number, number] = [-2.27, 0.35]; // 西牆車庫門洞的 z 範圍（離住家中心）
export const GARAGE_DOOR_TOP = 0.8; // 門洞高（捲門收到這裡）
/** 樓梯底下多高才算走得過去（人高約 0.47）。 */
const STAIR_HEADROOM = 0.5;

/** 二樓夾層的範圍（本地座標）：西側 x < HOME_MEZZ.x 那條、北側 z < HOME_MEZZ.z 那條；其他是挑高的客廳上空。 */
export const HOME_MEZZ = { x: -1.1, z: -0.2 };
const onMezz = (home: Home, p: Point) => p.x - home.center.x < HOME_MEZZ.x || p.z - home.center.z < HOME_MEZZ.z;

/** 座標點是否在邊陲住家範圍內（含門前小庭院步道，可從外圍道路直接走進來）。 */
export function onHome(home: Home | null, p: Point, m = 0): boolean {
  if (!home) return false;
  const yard: Box = {
    minX: home.garage.minX - 1.6, // 西邊車庫門前的車道（2026-12-01 車庫門改朝西）
    maxX: home.box.maxX + 1.2,
    minZ: home.box.minZ - 2.3, // 接到路面外緣，車道中心不算庭院
    maxZ: home.box.maxZ + 0.8
  };
  return inBox(p, yard, m);
}

export type HomeUseId = 'kitchen-tap' | 'stove' | 'toaster' | 'fridge' | 'bath-tap' | 'tub' | 'toilet' | 'shower' | 'pool-door' | 'disco';

/** 廚房、主浴與泳池落地門的 E 互動點；高度分層避免一樓提示穿到二樓。 */
export function nearHomeUse(home: Home | null, p: Point, feetY = 0): HomeUseId | null {
  if (!home) return null;
  const x = p.x - home.center.x;
  const z = p.z - home.center.z;
  const fixtures: [HomeUseId, number, number, number, number][] = [
    ['kitchen-tap', KITCHEN_SINK.x, KITCHEN_SINK.z + 0.27, 0, 0.3], // S186 站在原版水槽前
    ['stove', KITCHEN_STOVE_SPOT.x, KITCHEN_STOVE_SPOT.z, 0, 0.3], // 站在東牆爐區西側
    ['toaster', KITCHEN_TOASTER.x, KITCHEN_TOASTER.z + 0.27, 0, 0.3],
    ['fridge', KITCHEN_FRIDGE.x - 0.12, KITCHEN_FRIDGE.z + 0.36, 0, 0.3], // 站在冰箱西南側，門以東側為軸往室內推
    ['bath-tap', 2.65 + HOME_EAST, -0.88, HOME_STORY, 0.38],
    ['tub', 2.85 + HOME_EAST, -2.0, HOME_STORY, 0.48],
    ['toilet', 2.94 + HOME_EAST, -1.43, HOME_STORY, 0.38],
    ['shower', 2.26 + HOME_EAST, -2.12, HOME_STORY, 0.38],
    ['disco', 2.85 + HOME_EAST, 1.95, 0, 0.4] // 客廳東牆舞廳燈開關（costcoModel 畫在牆上）
  ];
  const hit = fixtures.find(([, fx, fz, fy, radius]) => Math.abs(feetY - fy) < 0.48 && Math.hypot(x - fx, z - fz) <= radius)?.[0];
  if (hit) return hit;
  // 折疊門（S202 加寬到約 10 公尺）：門內外各 0.4 的細長一條都按得到；用圓圈的話半徑要很大，會搶走飼料盆旁摸 Zark 的 E
  const hd = HOME_D / 2;
  if (feetY < HOME_STORY * 0.5 && x > HOME_POOL_DOOR.x0 && x < HOME_POOL_DOOR.x1 && z > hd - 0.4 && z < hd + 0.45) return 'pool-door';
  return null;
}

/** 電玩小屋擋人、擋車、擋鏡頭的方框。 */
export function homeBoxes(home: Home | null, radius: number, use: 'walk' | 'drive' | 'camera' = 'walk', poolDoorOpen = false): Box[] {
  if (!home) return [];
  const pad = (b: Box): Box => ({
    minX: b.minX - radius,
    maxX: b.maxX + radius,
    minZ: b.minZ - radius,
    maxZ: b.maxZ + radius
  });
  if (use === 'drive') return [pad(home.box), ...home.garageWalls.map(pad), ...home.props.filter(b => b.maxX < home.box.minX).map(pad)];
  const poolDoor = poolDoorOpen ? [] : [home.poolDoor];
  if (use === 'camera') return [...home.walls, ...home.garageWalls, ...poolDoor].map(pad);
  return [...home.walls, ...home.garageWalls, ...home.props, ...poolDoor].map(pad);
}

/** 這一層才擋路的家具。人在一樓不吃二樓的床，人在二樓不吃一樓的沙發。 */
export function homeLevelBoxes(home: Home | null, feetY: number, radius: number): Box[] {
  if (!home) return [];
  const src = feetY > HOME_STORY * 0.45 ? home.upper : home.props;
  return src.map((b) => ({
    minX: b.minX - radius,
    maxX: b.maxX + radius,
    minZ: b.minZ - radius,
    maxZ: b.maxZ + radius
  }));
}

function stairHeight(home: Home, p: Point): number | null {
  const x = p.x - home.center.x;
  const z = p.z - home.center.z;
  const s = home.stair;
  if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) return null;
  const t = (s.z1 - z) / (s.z1 - s.z0 || 1); // 南低北高：從客廳那側往北爬（2026-11-19 使用者：原本起點落在遊戲室裡，上不了二樓）
  return Math.min(1, Math.max(0, t)) * HOME_STORY;
}

/** 人在屋子裡時腳下的地板高度。樓梯是斜坡，其他地方依現在的高度留在一樓或二樓。 */
/** 鏡頭在這一點最高能到多高：一樓站在夾層底下是夾層樓板下，其他（挑高客廳、二樓）是屋頂下。 */
export function homeCeiling(home: Home, p: Point, feetY: number): number {
  if (p.x < home.box.minX) return HOME_GARAGE_H - 0.04; // 西翼車庫只有一層（挑高）
  const x = p.x - home.center.x;
  const z = p.z - home.center.z;
  const s = home.stair;
  const overStair = x >= s.x0 - 0.05 && x <= s.x1 + 0.05 && z >= s.z0 && z <= s.z1;
  if (feetY < HOME_STORY * 0.45 && onMezz(home, p) && !overStair) return HOME_STORY - 0.08;
  return HOME_H - 0.12;
}

export function homeFloorY(home: Home | null, p: Point, feetY?: number): number | null {
  if (!home || !inBox(p, home.box, 0.16)) return null;
  const ramp = stairHeight(home, p);
  // 樓梯高的那段底下走得過去（往車庫的門在那裡）：人在地上、樓梯面比頭還高就當成一樓地板
  if (ramp !== null && !(feetY !== undefined && feetY < 0.1 && ramp > feetY + STAIR_HEADROOM)) return ramp;
  if (feetY === undefined || feetY <= HOME_STORY * 0.45) return 0;
  return onMezz(home, p) ? HOME_STORY : 0; // 挑高客廳上空沒有樓板（欄杆擋著，萬一越過就掉回一樓）
}

/** 從側面跨上樓梯高的那一段會直接彈上去，這種步伐擋下來，只能從低的一端走上去。 */
export function homeStepBlocked(home: Home | null, p: Point, feetY: number): boolean {
  if (!home) return false;
  const ramp = stairHeight(home, p);
  return ramp !== null && ramp > feetY + 0.32 && !(feetY < 0.1 && ramp > feetY + STAIR_HEADROOM);
}

export type DoorSide = 'in' | 'out';

/** 站在住家門口內側或外側，可以按 E 進門或出門。 */
export function nearHomeDoor(home: Home | null, p: Point, feetY = 0): DoorSide | null {
  if (!home || feetY > HOME_STORY * 0.4) return null;
  const z0 = home.box.minZ;
  const x0 = home.center.x - HOME_DOOR_W / 2 - 0.3;
  const x1 = home.center.x + HOME_DOOR_W / 2 + 0.3;
  if (p.x < x0 || p.x > x1) return null;
  if (p.z < z0 && p.z >= z0 - 1.2) return 'out';
  if (p.z > z0 && p.z <= z0 + 0.6) return 'in';
  return null;
}

/** 按 E 後站的位置：進門在門內，出門在門前步道上，都不卡在門扇方框裡。 */
export function homeDoorSpot(home: Home, side: DoorSide): Point {
  const z0 = home.box.minZ;
  return { x: home.center.x, z: side === 'in' ? z0 + 0.35 : z0 - 0.95 };
}

/** 站在好市多正門內側或外側，可以按 E 進門或出門。 */
export function nearCostcoDoor(c: Costco | null, p: Point): DoorSide | null {
  if (!c) return null;
  const loc = costcoLocal(c, p);
  if (Math.abs(loc.u) > COSTCO_DOOR_W / 2 + 0.5) return null;
  if (loc.s < -0.2 && loc.s >= -1.7) return 'out';
  if (loc.s > 0.2 && loc.s <= 1.45) return 'in';
  return null;
}

/** 按 E 後站的位置：沿正門朝向，進到賣場內或退到門口外。 */
export function costcoDoorSpot(c: Costco, side: DoorSide): Point {
  return costcoWorld(c, 0, side === 'in' ? 1.2 : -1.4);
}

/** 玩家是否站在電玩小屋內（或沙發旁）可以按 E 坐上沙發並打開 PS5 / PS6 玩《GTA 6》。 */
export function nearHomeConsole(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY > HOME_STORY * 0.4) return false;
  if (!inBox(p, home.box, -0.4)) return false;
  return Math.hypot(p.x - home.sofaSpot.x, p.z - home.sofaSpot.z) <= 1.15
    || home.sofaSeats.some((st) => Math.hypot(p.x - st.x, p.z - st.z) <= 0.55);
}

/** 一樓餐桌旁，按 E 打開筆記本（S171）。 */
export function nearHomeNotebook(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY > HOME_STORY * 0.4) return false;
  return Math.hypot(p.x - home.notebookSpot.x, p.z - home.notebookSpot.z) <= 0.45;
}

/** 二樓書房書桌的計算機旁，按 E 算離職投資報酬率（S223）；範圍小、場景先判斷，不搶書房椅子與電腦的 E。 */
export function nearHomeCalc(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY < HOME_STORY * 0.5) return false;
  return Math.hypot(p.x - home.calcSpot.x, p.z - home.calcSpot.z) <= 0.28;
}

/** 有沒有人站在點旁 r 內（S223 筆記本〔一樓〕、計算機〔二樓〕靠近發光用；只看同一層）。 */
export function anyoneNear(spot: Point, people: { x: number; z: number; feetY: number }[], upstairs = false, r = 0.6): boolean { // 0.6 約站到桌邊（2026-12-01 使用者：要人接近才亮；原本 1.2 幾乎整個房間都算）
  return people.some((q) => (upstairs ? q.feetY >= HOME_STORY * 0.5 : q.feetY <= HOME_STORY * 0.4) && Math.hypot(q.x - spot.x, q.z - spot.z) <= r);
}

/** 二樓床邊，按 E 平躺。 */
export function nearHomeBed(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY <= HOME_STORY * 0.45) return false;
  return Math.hypot(p.x - home.bedSpot.x, p.z - home.bedSpot.z) <= 0.6;
}

/** 一樓遊戲室的椅子，按 E 坐下。 */
export function nearHomeChair(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY > HOME_STORY * 0.4) return false;
  if (nearHomeBed(home, p, feetY)) return false;
  return Math.hypot(p.x - home.chairSpot.x, p.z - home.chairSpot.z) <= 0.3;
}

/** 一樓遊戲室書桌前，按 E 打開電腦。 */
export function nearHomeDesk(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY > HOME_STORY * 0.4) return false;
  if (nearHomeBed(home, p, feetY) || nearHomeChair(home, p, feetY)) return false;
  return Math.hypot(p.x - home.deskSpot.x, p.z - home.deskSpot.z) <= 0.5;
}

/** 二樓書房椅子，按 E 坐下（坐下後再按 E 打開二樓書房電腦，S193）。 */
export function nearHomeStudyChair(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY < HOME_STORY * 0.5) return false;
  return Math.hypot(p.x - home.studyChairSpot.x, p.z - home.studyChairSpot.z) <= 0.36;
}

/** 二樓書房書桌前，按 E 打開二樓書房電腦（S193）。 */
export function nearHomeStudyDesk(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY < HOME_STORY * 0.5) return false;
  if (nearHomeStudyChair(home, p, feetY)) return false;
  return Math.hypot(p.x - home.studyDeskSpot.x, p.z - home.studyDeskSpot.z) <= 0.52;
}

/** 二樓書房西牆大書櫃發光的書前，按 E 翻開《出社會要注意的大小事》。 */
export function nearHomeLifeBook(home: Home | null, p: Point, feetY = 0): boolean {
  if (!home || feetY < HOME_STORY * 0.5) return false;
  return Math.hypot(p.x - home.lifeBookSpot.x, p.z - home.lifeBookSpot.z) <= 0.62;
}
