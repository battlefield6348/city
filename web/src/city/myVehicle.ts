// 我的車（S131）：成員在手機挑一台自己的車，走路時按 C 叫到身旁。選擇只存在這台電腦的瀏覽器（localStorage，使用者決定）
// 名稱要跟 CityScene 的 VEHICLES 一致（存名稱不存編號：車款編號會隨加車款變）；警車不開放（使用者決定：會被誤認成執法的警車）
export const MY_VEHICLES = [
  { name: 'sedan', label: '轎車' },
  { name: 'taxi', label: '計程車' },
  { name: 'suv', label: '休旅車' },
  { name: 'van', label: '皮卡' },
  { name: 'hatchback-sports', label: '小鋼砲' },
  { name: 'delivery', label: '貨車' },
  { name: 'supercar', label: '超跑' },
  { name: 'ae86', label: 'AE86' },
  { name: 'motorcycle', label: '摩托車', moto: true },
  { name: 'nsr250r', label: 'NSR 跑車', moto: true },
  // S222 地下車庫展廳的新車（不寫品牌）
  { name: 'classic-super', label: '經典超跑' },
  { name: 'muscle-modern', label: '美式肌肉車' },
  { name: 'muscle-classic', label: '老派肌肉車' },
  { name: 'jdm-gt', label: '日系 GT 跑車' },
  { name: 'jdm-rotary', label: '轉子跑車' },
  { name: 'luxury-sedan', label: '頂級房車' },
  // S226 台灣常見車款
  { name: 'scooter125', label: '小綿羊', moto: true },
  { name: 'kei-truck', label: '發財車' },
  { name: 'one-ton', label: '一噸半貨車' },
  { name: 'city-car', label: '國民車' },
  { name: 'taxi-tw', label: '小黃' },
  { name: 'garbage-truck', label: '垃圾車' },
  { name: 'city-bus', label: '公車' }
] as const;
export type MyVehicle = (typeof MY_VEHICLES)[number]['name'];
export const DEFAULT_VEHICLE: MyVehicle = 'sedan';
export const DEFAULT_MOTO: MyVehicle = 'motorcycle';
// 我的機車（S226，使用者：我的車之外另外挑一款我的機車）：兩輪的另外存，C 輪盤「🏍 我的機車」叫它
export const isMoto = (name: string) => MY_VEHICLES.some((v) => v.name === name && 'moto' in v);
export const MY_CARS = MY_VEHICLES.filter((v) => !isMoto(v.name));
export const MY_MOTOS = MY_VEHICLES.filter((v) => isMoto(v.name));
export const SUMMON_COOLDOWN = 10; // 秒：叫一次之後要等多久才能再叫

const KEY = 'iini.city.vehicle';
const MOTO_KEY = 'iini.city.moto';

/** 存的值不認得（被改過、車款拿掉了）就用預設；S226 起我的車只收四輪，兩輪的是我的機車。 */
export function parseMyVehicle(raw: string | null): MyVehicle {
  return MY_CARS.find((v) => v.name === raw)?.name ?? DEFAULT_VEHICLE;
}
export function parseMyMoto(raw: string | null): MyVehicle {
  return MY_MOTOS.find((v) => v.name === raw)?.name ?? DEFAULT_MOTO;
}

/** 我的機車；還沒選過、但舊版把機車選成我的車的，就沿用那台。 */
export function loadMyMoto(): MyVehicle {
  try {
    return parseMyMoto(localStorage.getItem(MOTO_KEY) ?? localStorage.getItem(KEY));
  } catch {
    return DEFAULT_MOTO;
  }
}

export function saveMyMoto(v: MyVehicle) {
  try {
    localStorage.setItem(MOTO_KEY, v);
  } catch {
    // 存不了只是下次要重選
  }
}

export function loadMyVehicle(): MyVehicle {
  try {
    return parseMyVehicle(localStorage.getItem(KEY));
  } catch {
    return DEFAULT_VEHICLE; // 沒有 localStorage（測試環境、隱私模式擋掉）
  }
}

export function saveMyVehicle(v: MyVehicle) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    // 存不了只是下次要重選
  }
}
