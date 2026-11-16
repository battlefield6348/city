// 只介紹已有互動入口的探索玩法，不重複 HUD 按鍵；每則保留地點與可執行動作。
export const LOADING_TIPS = [
  { title: '有些委託，先說個大概也行', text: '到市政大樓的冒險者公會，在布告欄寫下想做的事。先看看工單草稿，確認好了再張貼。' },
  { title: '人都到齊了，就差你一位', text: '從市政大樓進冒險者公會，找張椅子坐坐。也可以到勇者之牆，看看一起打拚的夥伴。' },
  { title: '有些輸贏，不用開會決定', text: '用遊戲手機發起賽車挑戰，揪朋友上起跑線。有些話，跑完一圈再說。' },
  { title: '偶爾，也換個角度看大家', text: '走路時試試 ↑ ↑ ↓ ↓ ← → ← →。這次，也許換大家抬頭看你。' },
  { title: '有些行程，藏在告示牌後面', text: '溫泉旁那塊告示牌，值得多看一眼。試著掃描上面的圖樣，後面的事讓它帶路。' },
  { title: '有些事，會議紀錄不會寫', text: '白天那些不好說的奇人奇事，到八卦山傳聞板留一則。懂的人，自然會懂。' },
  { title: '落點，有時比排場重要', text: '從高處跳傘時，試著朝花叢落下。看起來柔軟的地方，有時真的接得住你。' },
  { title: '有些機器，需要多溝通一下', text: '試著用拳頭敲敲路邊的販賣機。它偶爾會掉出一份點心，當作回應。' },
  { title: '忙完了，去看看海吧', text: '八卦山頂往海那側有間景觀咖啡廳，找個座位坐下；或到沙灘的躺椅躺一會兒。晚上八點以後，外海偶爾還有煙火。' }
] as const;

/** 輪播順序：每次載入洗牌，避開上次第一則（`last`），不然連兩次看到同一則開頭，感覺提示是固定的。 */
export function tipOrder(count: number, last: number | null, random: () => number = Math.random): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  if (count > 1 && order[0] === last) order.push(order.shift()!);
  return order;
}
