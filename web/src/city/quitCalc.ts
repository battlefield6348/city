// 書桌計算機：離職換工作的投資報酬率（S223）。純函式，CityQuitCalc.vue 顯示、quitCalc.test.ts 測。
// 不存後端、不同步；算法刻意簡單（不算稅、勞健保、年資），結果最後一定附一句「僅供參考，快逃為上」。

export interface QuitInput {
  /** 現在月薪（元） */
  curSalary: number;
  /** 新工作月薪（元） */
  newSalary: number;
  /** 現在年終幾個月 */
  curBonus: number;
  /** 新工作年終幾個月 */
  newBonus: number;
  /** 空窗期幾個月（這段時間收入 0） */
  gapMonths: number;
  /** 一次性轉職成本（面試交通、補習進修、治裝…，元） */
  cost: number;
  /** 每天通勤多幾分鐘（變短填負的）；照新工作時薪換算成錢 */
  commuteMinutes: number;
}

export interface QuitResult {
  /** 舊工作平均每月（含年終平均） */
  oldMonthly: number;
  /** 新工作平均每月（含年終平均、扣掉通勤時間換算的錢） */
  newMonthly: number;
  /** 通勤變化每月折合多少錢（多出來的是正的） */
  commuteMonthly: number;
  /** 投入：一次性成本＋空窗期少領的舊薪水 */
  invest: number;
  /** 換工作後一年、三年比留下來多賺（負的是少賺） */
  net1y: number;
  net3y: number;
  /** 三年淨收益 ÷ 投入；投入是 0 時為 null（無本生意） */
  roi3y: number | null;
  roi1y: number | null;
  /** 從離職那天起第幾個月回本；永遠回不了本是 null */
  paybackMonths: number | null;
}

/** 一個月上班天數、時數（通勤時間換算時薪用） */
export const WORK_DAYS = 22;
export const WORK_HOURS = 176;

const nonNeg = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);

/** 換工作後 h 個月內比留下來多賺多少（空窗期收入 0，成本在第 0 個月就花掉）。 */
function netAfter(h: number, gap: number, cost: number, oldMonthly: number, newMonthly: number): number {
  const working = Math.max(0, h - gap);
  return working * newMonthly - h * oldMonthly - cost;
}

export function quitRoi(input: QuitInput): QuitResult {
  const cur = nonNeg(input.curSalary);
  const next = nonNeg(input.newSalary);
  const gap = nonNeg(input.gapMonths);
  const cost = nonNeg(input.cost);
  const commute = Number.isFinite(input.commuteMinutes) ? input.commuteMinutes : 0;
  const oldMonthly = (cur * (12 + nonNeg(input.curBonus))) / 12;
  const commuteMonthly = ((commute / 60) * WORK_DAYS * next) / WORK_HOURS;
  const newMonthly = (next * (12 + nonNeg(input.newBonus))) / 12 - commuteMonthly;
  const invest = cost + gap * oldMonthly;
  const net1y = netAfter(12, gap, cost, oldMonthly, newMonthly);
  const net3y = netAfter(36, gap, cost, oldMonthly, newMonthly);
  const gain = newMonthly - oldMonthly; // 上班之後每個月多賺
  let paybackMonths: number | null;
  if (invest === 0) paybackMonths = gain >= 0 ? 0 : null;
  else paybackMonths = gain > 0 ? gap + invest / gain : null;
  return {
    oldMonthly,
    newMonthly,
    commuteMonthly,
    invest,
    net1y,
    net3y,
    roi1y: invest > 0 ? net1y / invest : null,
    roi3y: invest > 0 ? net3y / invest : null,
    paybackMonths
  };
}

/** 結果最後那句話：每句都有「僅供參考」與「快逃為上」（呼應 S174 快逃電腦）。 */
export const QUIT_QUIPS = [
  '以上數字僅供參考，快逃為上。',
  '報酬率會騙人，主管的臉不會——僅供參考，快逃為上。',
  '算得再準也僅供參考，身心健康無價，快逃為上。',
  '回本月數僅供參考，但你的肝不能等，快逃為上。',
  '本計算機不負任何投資盈虧責任，僅供參考，快逃為上。'
] as const;

/** 依結果挑一句（同一組數字固定同一句，換數字才換）。 */
export function quitQuip(r: QuitResult): string {
  const seed = Math.abs(Math.round(r.net3y / 1000) + Math.round(r.invest / 1000));
  return QUIT_QUIPS[seed % QUIT_QUIPS.length]!;
}
