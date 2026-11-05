// 車子離開路面（S50，金字塔沙丘頂要能飛起來；純函式）：車記住自己的高度 y 與垂直速度 vy。
// 貼著路面時 vy 是跟著路面起伏的速度；下一格照拋物線算出的高度比路面高出 AIR_GAP，就離開路面在空中，
// 在空中受 CAR_GRAVITY 往下、落到路面以下就落地（回傳落地時往下的速度，給鏡頭震、之後的撞擊用）。
export const CAR_GRAVITY = 4; // 場景單位／秒²（真實 9.8 m/s² 是 2.6，加重一點車飛起來才不會飄）
export const MAX_RISE_VY = 5; // 跟著路面往上的速度上限：最快 7.4 開上最陡的沙丘、拱橋也不到這個數
export const AIR_GAP = 0.02; // 拋物線高過路面這麼多才算離開路面（山路坡度變化小，不會一直跳）

export interface Air {
  y: number; // 車底的高度
  vy: number;
  air: boolean; // 在空中
}

/** 這一格之後的高度：surf 是這格結束時車底下的路面高度；step 是這格跨過的階梯（路緣）高低差，直接墊高、不算進垂直速度
 * （不然開上人行道一格升 0.05 會變成往上的速度把車拋起來）；回傳新的狀態與落地時往下的速度（沒落地是 0）。 */
export function stepAir(a: Air | null, surf: number, dt: number, step = 0): { air: Air; landed: number } {
  if (!a || dt <= 0) return { air: { y: surf, vy: 0, air: false }, landed: 0 };
  if (step) a = { ...a, y: a.y + step };
  const ballistic = a.y + a.vy * dt - (CAR_GRAVITY * dt * dt) / 2;
  if (ballistic > surf + AIR_GAP) return { air: { y: ballistic, vy: a.vy - CAR_GRAVITY * dt, air: true }, landed: 0 };
  // 碰到路面：在空中的是落地；貼著路面的就跟著路面（垂直速度是路面這格的起伏）
  const landed = a.air ? Math.max(0, -(a.vy - CAR_GRAVITY * dt)) : 0;
  // 一格被墊高很多（例如被推上某個高台）時不能把高度差全換成速度，不然車會被拋到幾千單位高、飄一分多鐘動不了
  return { air: { y: surf, vy: Math.min(MAX_RISE_VY, (surf - a.y) / dt), air: false }, landed };
}
