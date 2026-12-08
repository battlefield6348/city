import * as THREE from 'three';
import { CAR_MODELS } from './drive';
import { type CarMod, type RimStyle } from './carMod';
import { fitMatrix, splitTriangles } from './kitModel';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type KitMesh } from './cityModelAssets';

// 車輪底部貼地要抬多高：模型原點不在輪子底
// 賽博龐克的警車是懸浮車（2026-12-02 使用者：警車變成飛天車）：載入時幾何整台往上抬 HOVER_LIFT，carLift 不把它壓回地面
const HOVER_LIFT = 0.2;

const hoverKits = new WeakSet<KitMesh[]>();

export const isHoverCar = (meshes: KitMesh[]) => hoverKits.has(meshes);

export function hoverCar(meshes: KitMesh[]): KitMesh[] {
  for (const km of meshes) km.geo.translate(0, HOVER_LIFT / CAR_SCALE, 0);
  hoverKits.add(meshes);
  return meshes;
}

export function carLift(meshes: KitMesh[]) {
  if (hoverKits.has(meshes)) return 0;
  const bottom = Math.min(
    ...meshes.map((km) => {
      km.geo.computeBoundingBox();
      return km.geo.boundingBox!.min.y;
    })
  );
  return -bottom * CAR_SCALE;
}

export const CAR_KIT_URL = `${import.meta.env.BASE_URL}models/car-kit/`; // S224 改裝零件（Kenney Car Kit，CC0）：四種輪子、兩種尾翼

export const KIT_WHEELS = { default: 'wheel-default', dark: 'wheel-dark', racing: 'wheel-racing', truck: 'wheel-truck' } as const;

export const KIT_WHEEL_D = 0.6; // Kenney 輪子原檔直徑（軸朝 x）

export const KIT_SPOILER_W = { a: 1.1, b: 1.0 } as const; // 尾翼原檔寬

// 機車配件（S226 後續，Poly Pizza CC0）：`fitAccessory` 置中、底貼 0、縮到最大邊 1，場景再照 `size`（寬 x、高 y、長 z，世界單位）拉
export const BIKE_ACC = {
  top: { file: 'bike-topbox', size: [0.13, 0.1, 0.11] },
  side: { file: 'bike-sidecase', size: [0.035, 0.1, 0.13] },
  crate: { file: 'bike-crate', size: [0.13, 0.06, 0.12] }
} as const;

export function fitAccessory(meshes: KitMesh[]): KitMesh[] {
  const box = new THREE.Box3();
  for (const km of meshes) { km.geo.computeBoundingBox(); box.union(km.geo.boundingBox!); }
  const size = box.getSize(new THREE.Vector3());
  const m = new THREE.Matrix4().makeScale(1 / size.x, 1 / size.y, 1 / size.z).multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2));
  for (const km of meshes) { km.geo.applyMatrix4(m); km.geo.computeBoundingBox(); }
  return meshes;
}

export type KitRim = Exclude<RimStyle, 'stock'>; // 換成 Kenney 輪子的造型（KIT_WHEELS 的 key）

// 汽車模型（S46 起全部是 Poly Pizza，使用者要求；作者見 License.txt）：機頭都朝 +z，載入後照 CAR_SCALE 換算成這個全長。
// 碰撞一律照汽車車身 1.2 × 0.6（drive.ts），貨車、皮卡畫得比較長一點
export const CAR_LENGTH: Record<string, number> = {
  sedan: 1.2, taxi: 1.2, suv: 1.25, van: 1.3, 'hatchback-sports': 1.2, police: 1.25, delivery: 1.35, supercar: 1.2,
  'classic-super': 1.2, 'muscle-modern': 1.3, 'muscle-classic': 1.3, 'jdm-gt': 1.25, 'jdm-rotary': 1.15, 'luxury-sedan': 1.35,
  // S226 台灣常見車款：碰撞照舊 1.2 × 0.6，公車、垃圾車畫得長（寬剛好約 0.6～0.75）
  'kei-truck': 1.15, 'one-ton': 1.45, 'city-car': 1.1, 'taxi-tw': 1.22, 'garbage-truck': 1.6, 'city-bus': 1.9
};

// 展廳新車（S222）哪幾塊材質是車身（烤漆換這些）：自動挑（carMod.bodyParts）會把深紅的車身當成暗色零件跳過，直接指定
export const SHOWROOM_BODY: Record<string, string[]> = {
  scooter125: ['HARDblue'], // S226 小綿羊：淺藍那塊是車殼
  'classic-super': ['bodywork'], 'muscle-modern': ['Body'], 'muscle-classic': ['Red_Chasis'], 'jdm-gt': ['chasis', 'chasis_NONE'], 'jdm-rotary': ['Body_paint'], 'luxury-sedan': ['car']
};

// 展廳新車零件很多（Challenger 五十幾塊）：同材質、同貼圖的合成一塊（輪子另外一組，之後改輪框用），draw call 從上百降到每台十幾個；
// 品牌標誌（RX-7 的 Logos 節點）拿掉；模型帶的燈、鏡頭 loadMeshes 本來就不收
export function showroomCar(meshes: KitMesh[]): KitMesh[] {
  const wheel = (km: KitMesh) => /wheel|circle|tire|rim/i.test(km.name ?? '');
  const groups = new Map<string, KitMesh[]>();
  for (const km of meshes) {
    if (/logo/i.test(km.name ?? '')) {
      km.geo.dispose();
      continue;
    }
    const key = wheel(km) ? `w${groups.size}` : `${km.mat ?? ''}|${km.color.getHexString()}|${km.map?.uuid ?? ''}|${km.opacity}`; // 輪子一個一個留著（S224 外傾角、尺寸照每個輪子轉）
    const list = groups.get(key);
    if (list) list.push(km);
    else groups.set(key, [km]);
  }
  return [...groups.values()].flatMap((list) => {
    if (list.length === 1) return list;
    const geos = list.map((km) => {
      const g = km.geo.index ? km.geo.toNonIndexed() : km.geo;
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
      return g;
    });
    const merged = mergeGeometries(geos);
    if (!merged) {
      geos.forEach((g, k) => g !== list[k]!.geo && g.dispose());
      return list; // 屬性型別對不上合不起來：照原本一塊一塊畫（不能丟掉零件）
    }
    for (const km of list) km.geo.dispose();
    return [{ ...list[0]!, geo: merged }];
  });
}

// 車的零件分類（S224 改裝）：輪子（名稱）、輪框（輪子裡比較亮的那塊）、車窗（材質名稱）、大燈（材質名稱，不含尾燈）
const isWheelPart = (km: KitMesh) => /wheel|circle|tire|rim/i.test(km.name ?? '');

// 左右兩個輪子做在同一塊的（Quaternius 的後輪）照三角形中心的 x 切成左右兩塊，外傾角、尺寸才能各自繞自己的中心
export function splitWheels(meshes: KitMesh[]): KitMesh[] {
  return meshes.flatMap((km) => {
    if (!isWheelPart(km)) return [km];
    km.geo.computeBoundingBox();
    const b = km.geo.boundingBox!;
    if (!(b.min.x < -0.05 * (b.max.x - b.min.x) && b.max.x > 0.05 * (b.max.x - b.min.x)) || b.max.x - b.min.x < (b.max.y - b.min.y) * 1.6) return [km];
    const [right, left] = splitTriangles(km.geo, (a, c2, d) => a.x + c2.x + d.x > 0);
    km.geo.dispose();
    return [{ ...km, name: `${km.name}#L`, geo: left }, { ...km, name: `${km.name}#R`, geo: right }];
  });
}

export type CarPart = { kind: 'wheel' | 'rim' | 'glass' | 'light' | 'other'; center: THREE.Vector3; r: number; base: [number, number, number]; textured: boolean };

// 零件分類與外形照車款原件只算一次（S224 審查：redrawCars 很常被叫，carShape 要掃過全部頂點）
const carLooks = new WeakMap<KitMesh[], { parts: CarPart[]; wheelR: number; shape: CarShape }>();

export function carLook(meshes: KitMesh[]) {
  let v = carLooks.get(meshes);
  if (!v) {
    const parts = carParts(meshes);
    v = { parts, wheelR: Math.max(0, ...parts.filter(onWheel).map((p) => p.r)), shape: carShape(meshes, parts) };
    carLooks.set(meshes, v);
  }
  return v;
}

export const onWheel = (p: CarPart) => p.kind === 'wheel' || p.kind === 'rim'; // 輪胎或輪框（外傾角、尺寸、換造型都照輪子算）

// 改裝後零件的位移（S224，模型座標）：輪子放大時輪心抬高（輪胎還是貼地）；車身再加上車身高度
export const hubRise = (mod: CarMod, wheelR: number) => (mod.wheel - 1) * wheelR;

export const bodyRise = (mod: CarMod, wheelR: number) => hubRise(mod, wheelR) + mod.height / CAR_SCALE;

// 外傾角：模型 +x 是車的左邊，左右反向，上緣往車身中間
export const camberTilt = (x: number, mod: CarMod) => (x > 0 ? 1 : -1) * mod.camber;

// 車的外形（S224 放改裝零件用，模型座標）：四個輪子的中心與半徑（同一個輪子的胎、框兩塊合成一個）、車尾頂端（尾翼放這裡）、車寬
export type CarShape = { wheels: { c: THREE.Vector3; r: number }[]; tail: { y: number; z: number } | null; width: number };

function carShape(meshes: KitMesh[], parts: CarPart[]): CarShape {
  const wheels: { c: THREE.Vector3; r: number }[] = [];
  parts.forEach((p) => {
    if (!onWheel(p)) return;
    const hit = wheels.find((w) => w.c.distanceTo(p.center) < Math.max(w.r, p.r) * 0.8);
    if (hit) hit.r = Math.max(hit.r, p.r);
    else wheels.push({ c: p.center.clone(), r: p.r });
  });
  const box = new THREE.Box3();
  meshes.forEach((km, k) => !onWheel(parts[k]!) && box.union(km.geo.boundingBox!));
  if (box.isEmpty()) return { wheels, tail: null, width: 0 };
  const len = box.max.z - box.min.z;
  let top = -Infinity;
  const v = new THREE.Vector3();
  meshes.forEach((km, k) => {
    if (onWheel(parts[k]!)) return;
    const pos = km.geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (v.z < box.min.z + len * 0.12 && v.y > top) top = v.y;
    }
  });
  return { wheels, tail: Number.isFinite(top) ? { y: top, z: box.min.z + len * 0.07 } : null, width: box.max.x - box.min.x };
}

function carParts(meshes: KitMesh[]): CarPart[] {
  return meshes.map((km) => {
    km.geo.computeBoundingBox();
    const b = km.geo.boundingBox!;
    const center = b.getCenter(new THREE.Vector3());
    const lum = 0.2126 * km.color.r + 0.7152 * km.color.g + 0.0722 * km.color.b;
    const mat = km.mat ?? '';
    const wheel = isWheelPart(km);
    const kind = wheel ? (lum > 0.06 || km.map ? 'rim' : 'wheel') : /window|glass/i.test(mat) ? 'glass' : /head ?light|front_light|^light$|long headlight/i.test(mat) ? 'light' : 'other';
    return { kind, center, r: (b.max.y - b.min.y) / 2, base: [km.color.r, km.color.g, km.color.b], textured: !!km.map };
  });
}

export const SHOWROOM_CARS = ['classic-super', 'muscle-modern', 'muscle-classic', 'jdm-gt', 'jdm-rotary', 'luxury-sedan'];

export const TAIWAN_CARS = ['scooter125', 'kei-truck', 'one-ton', 'city-car', 'taxi-tw', 'garbage-truck', 'city-bus'];

export const VEHICLES = [...CAR_MODELS, 'motorcycle', 'ae86', 'nsr250r', 'bicycle', 'scooter', 'officeChair', 'ambulance', 'towtruck', 'horse', ...SHOWROOM_CARS, ...TAIWAN_CARS];

export const CAR_VARIANTS = VEHICLES.length;

// 不是 Kenney 的車：轉 yaw 讓機頭朝 +z、照車的縮放 CAR_SCALE 換算到全長 length、輪子底在 0（摩托車原始機頭朝 −z）
export const fitVehicle = (yaw: number, length: number) => (meshes: KitMesh[]): KitMesh[] => {
  const fit = fitMatrix(meshes, yaw, length / CAR_SCALE);
  return meshes.map((km) => ({ ...km, geo: km.geo.applyMatrix4(fit) }));
};

export const CAR_SCALE = 0.45;
