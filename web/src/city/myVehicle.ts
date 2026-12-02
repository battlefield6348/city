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
  { name: 'motorcycle', label: '摩托車' },
  { name: 'nsr250r', label: 'NSR 跑車' },
  // S222 地下車庫展廳的新車（不寫品牌）
  { name: 'classic-super', label: '經典超跑' },
  { name: 'muscle-modern', label: '美式肌肉車' },
  { name: 'muscle-classic', label: '老派肌肉車' },
  { name: 'jdm-gt', label: '日系 GT 跑車' },
  { name: 'jdm-rotary', label: '轉子跑車' },
  { name: 'luxury-sedan', label: '頂級房車' }
] as const;
export type MyVehicle = (typeof MY_VEHICLES)[number]['name'];
export const DEFAULT_VEHICLE: MyVehicle = 'sedan';
export const SUMMON_COOLDOWN = 10; // 秒：叫一次之後要等多久才能再叫

const KEY = 'iini.city.vehicle';

/** 存的值不認得（被改過、車款拿掉了）就用預設。 */
export function parseMyVehicle(raw: string | null): MyVehicle {
  return MY_VEHICLES.find((v) => v.name === raw)?.name ?? DEFAULT_VEHICLE;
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
