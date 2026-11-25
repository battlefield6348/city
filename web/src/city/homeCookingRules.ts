/**
 * IINI Kitchen: 一套供單人與 Go 多人服務共用規格的料理流程。
 * 動作皆可由使用者輸入或伺服器指令觸發，不依賴 Vue/Three.js。
 */
export type Ingredient = 'tomato' | 'lettuce' | 'onion' | 'egg' | 'mushroom' | 'patty' | 'bun' | 'cheese';
export type FoodStage = 'raw' | 'chopped' | 'cooked' | 'burnt';
export type DishId = 'salad' | 'breakfast' | 'steak' | 'burger' | 'cheeseburger' | 'veggie_burger' |
  'garden_salad' | 'mushroom_salad' | 'onion_burger' | 'mushroom_burger' |
  'egg_burger' | 'deluxe_burger' | 'loaded_breakfast' | 'mushroom_steak';
export type Slot = { kind: Ingredient; stage: FoodStage };
export type KitchenStation = 'supply' | 'prep' | 'stove' | 'staging' | 'plate' | 'table' | 'return' | 'sink';
export type ProcessStep = 'cut' | 'cook' | 'assemble' | 'serve';
export type RoundMode = 'casual' | 'challenge';
export type RoundPhase = 'lobby' | 'playing' | 'finished';
/** 依食材數量給合理完成時間；不需要玩家在有限時間內瞬間做出豪華漢堡。 */
export function orderDeadlineSeconds(dish:Dish):number { return Math.min(175,55+dish.needs.length*16); }
export interface Dish { id: DishId; name: string; needs: Slot[]; points: number; finalModel: string; assembly: boolean }
export const dishes: Dish[] = [
  { id: 'salad', name: '番茄生菜沙拉', needs: [{kind:'lettuce',stage:'chopped'},{kind:'tomato',stage:'chopped'}], points:100, finalModel:'salad', assembly:true },
  { id: 'breakfast', name: '荷包蛋早餐盤', needs: [{kind:'egg',stage:'cooked'},{kind:'mushroom',stage:'cooked'}], points:130, finalModel:'breakfast', assembly:true },
  { id: 'steak', name: '煎肉排餐', needs: [{kind:'patty',stage:'cooked'},{kind:'onion',stage:'cooked'}], points:160, finalModel:'steak', assembly:true },
  { id: 'burger', name: '經典漢堡', needs: [{kind:'bun',stage:'raw'},{kind:'patty',stage:'cooked'}], points:170, finalModel:'burger-basic', assembly:true },
  { id: 'cheeseburger', name: '起司漢堡', needs: [{kind:'bun',stage:'raw'},{kind:'patty',stage:'cooked'},{kind:'cheese',stage:'raw'}], points:200, finalModel:'burger-cheese', assembly:true },
  { id: 'veggie_burger', name: '蔬菜漢堡', needs: [{kind:'bun',stage:'raw'},{kind:'patty',stage:'cooked'},{kind:'lettuce',stage:'chopped'},{kind:'tomato',stage:'chopped'}], points:230, finalModel:'burger-veggie', assembly:true },
  { id: 'garden_salad', name: '田園三色沙拉', needs: [{kind:'lettuce',stage:'chopped'},{kind:'tomato',stage:'chopped'},{kind:'onion',stage:'chopped'}], points:125, finalModel:'salad-garden', assembly:true },
  { id: 'mushroom_salad', name: '暖蘑菇沙拉', needs: [{kind:'lettuce',stage:'chopped'},{kind:'tomato',stage:'chopped'},{kind:'mushroom',stage:'cooked'}], points:155, finalModel:'salad-mushroom', assembly:true },
  { id: 'onion_burger', name: '焦糖洋蔥漢堡', needs: [{kind:'bun',stage:'raw'},{kind:'patty',stage:'cooked'},{kind:'onion',stage:'cooked'}], points:205, finalModel:'burger-onion', assembly:true },
  { id: 'mushroom_burger', name: '蘑菇起司漢堡', needs: [{kind:'bun',stage:'raw'},{kind:'patty',stage:'cooked'},{kind:'cheese',stage:'raw'},{kind:'mushroom',stage:'cooked'}], points:245, finalModel:'burger-mushroom', assembly:true },
  { id: 'egg_burger', name: '荷包蛋漢堡', needs: [{kind:'bun',stage:'raw'},{kind:'patty',stage:'cooked'},{kind:'egg',stage:'cooked'}], points:225, finalModel:'burger-egg', assembly:true },
  { id: 'deluxe_burger', name: '豪華總匯漢堡', needs: [{kind:'bun',stage:'raw'},{kind:'patty',stage:'cooked'},{kind:'cheese',stage:'raw'},{kind:'lettuce',stage:'chopped'},{kind:'tomato',stage:'chopped'},{kind:'onion',stage:'cooked'}], points:295, finalModel:'burger-deluxe', assembly:true },
  { id: 'loaded_breakfast', name: '起司蘑菇早餐', needs: [{kind:'egg',stage:'cooked'},{kind:'mushroom',stage:'cooked'},{kind:'cheese',stage:'raw'}], points:165, finalModel:'breakfast-cheesy', assembly:true },
  { id: 'mushroom_steak', name: '蘑菇洋蔥肉排', needs: [{kind:'patty',stage:'cooked'},{kind:'mushroom',stage:'cooked'},{kind:'onion',stage:'cooked'}], points:205, finalModel:'steak-mushroom', assembly:true },
];
export const ingredients: Record<Ingredient, { name:string; chop:boolean; pan:boolean; seconds:number }> = {
  tomato:{name:'番茄',chop:true,pan:false,seconds:0},
  lettuce:{name:'生菜',chop:true,pan:false,seconds:0},
  onion:{name:'洋蔥',chop:true,pan:true,seconds:3},
  egg:{name:'雞蛋',chop:false,pan:true,seconds:2.4},
  mushroom:{name:'蘑菇',chop:true,pan:true,seconds:2.8},
  patty:{name:'肉排',chop:false,pan:true,seconds:4},
  bun:{name:'漢堡麵包',chop:false,pan:false,seconds:0},
  cheese:{name:'起司',chop:false,pan:false,seconds:0},
};
/** Every dish uses the same Space finish interaction; the verb reflects the actual cooking action. */
export function finishVerb(dish:Dish):string {
  if(dish.finalModel.startsWith('salad'))return '拌沙拉';
  if(dish.finalModel.startsWith('burger'))return '組裝漢堡';
  return '擺盤';
}
export const ORDER_SEQUENCE: DishId[] = ['salad','burger','cheeseburger','veggie_burger','egg_burger','garden_salad','mushroom_burger','onion_burger','loaded_breakfast','steak','deluxe_burger','mushroom_salad','breakfast','mushroom_steak'];
export type Result = { ok:boolean; message:string };
/** 每張訂單獨立保存正在組裝的餐盤，切換選取不會清空其他訂單。 */
export interface OrderPlate { items:Slot[]; assembled:boolean; assemblyProgress:number; held:boolean; heldBy?: number; inUse:boolean }
export function emptyOrderPlate():OrderPlate {return {items:[],assembled:false,assemblyProgress:0,held:false,inUse:false};}

const same = (a:Slot,b:Slot) => a.kind===b.kind && a.stage===b.stage;
const copy = (s:Slot):Slot=>({...s});

export class CookingGame {
  /** 三張同時可製作的訂單；選中的訂單只控制這一個正在組裝的餐盤。 */
  activeOrders: DishId[] = ORDER_SEQUENCE.slice(0,3);
  selectedOrderSlot = 0;
  plateStates:OrderPlate[] = [emptyOrderPlate(),emptyOrderPlate(),emptyOrderPlate()];
  private nextOrderSerial=3;
  /** 補單跳過目前仍在三個位置的同款菜，避免兩張同 ID 無法分辨。 */
  private nextUniqueOrder(slot:number):DishId {
    for(let i=0;i<ORDER_SEQUENCE.length;i++){
      const next=ORDER_SEQUENCE[this.nextOrderSerial%ORDER_SEQUENCE.length]!;this.nextOrderSerial++;
      if(!this.activeOrders.some((id,index)=>index!==slot&&id===next))return next;
    }
    return ORDER_SEQUENCE[this.nextOrderSerial++%ORDER_SEQUENCE.length]!;
  }
  dishIndex=0; // 相容舊版 Debug 的讀取方式
  score=0;
  completed=0;
  mode:RoundMode='casual';
  phase:RoundPhase='playing';
  roundDurationSeconds=240;
  roundEndsAtMs=0;
  roundNowMs=Date.now();
  orderExpiresAtMs:number[]=[0,0,0];
  failed=0;
  streak=0;
  bestStreak=0;
  lastBonus=0;
  get remainingSeconds():number { return this.mode==='challenge'?Math.max(0,Math.ceil((this.roundEndsAtMs-this.roundNowMs)/1000)):0; }
  get orderRemainingSeconds():number[] { return this.orderExpiresAtMs.map(due=>due?Math.max(0,Math.ceil((due-this.roundNowMs)/1000)):0); }
  /** 開局與重新開局共用：重置整局物件、庫存與訂單；休閒模式永不倒數。 */
  startRound(mode:RoundMode='casual',durationSeconds=240,nowMs=Date.now()):Result {
    this.mode=mode;this.phase='playing';this.roundDurationSeconds=Math.max(180,Math.min(300,Math.floor(durationSeconds)));
    this.roundNowMs=nowMs;this.roundEndsAtMs=mode==='challenge'?nowMs+this.roundDurationSeconds*1000:0;
    this.activeOrders=ORDER_SEQUENCE.slice(0,3);this.selectedOrderSlot=0;this.plateStates=[emptyOrderPlate(),emptyOrderPlate(),emptyOrderPlate()];this.nextOrderSerial=3;this.dishIndex=0;
    this.score=0;this.completed=0;this.failed=0;this.streak=0;this.bestStreak=0;this.lastBonus=0;
    this.hand=null;this.partnerHand=null;this.groundItem=null;this.prep=null;this.pan=null;this.staging=[null,null];this.plate=[];
    this.assembled=false;this.assemblyProgress=0;this.plateHeld=false;this.plateInUse=false;this.cleanPlates=3;
    this.dirtyPlates=0;this.sinkPlates=0;this.tablePlates=0;this.returningPlates=[];this.dirtyPlateHeld=false;
    this.washing=false;this.washingProgress=0;this.chopping=0;this.frying=0;
    this.orderExpiresAtMs=mode==='challenge'?this.activeOrders.map(id=>nowMs+orderDeadlineSeconds(dishes.find(d=>d.id===id)!)*1000):[0,0,0];
    return this.say(true,mode==='challenge'?'合作挑戰開始！':'已開始悠閒料理');
  }
  /** 悠閒模式可自行收工並查看成果。 */
  /** 單人按「結束這局」（S186）：悠閒、挑戰都直接進結算（挑戰原本只能等時間到）。 */
  finishNow():Result {
    if(this.phase!=='playing')return this.say(false,'這局已經結束');
    this.phase='finished';return this.say(true,this.mode==='challenge'?'提早收工！':'本次悠閒料理完成！');
  }
  endRound():Result {
    if(this.mode!=='casual'||this.phase!=='playing')return this.say(false,'目前無法結束悠閒料理');
    this.phase='finished';return this.say(true,'本次悠閒料理完成！');
  }
  /** 以實際時鐘推進回合，而非依賴 RAF，切換分頁也不會讓挑戰倒數停止。 */
  private advanceRound(nowMs:number):Result|null {
    this.roundNowMs=nowMs;
    if(this.mode!=='challenge'||this.phase!=='playing')return null;
    if(nowMs>=this.roundEndsAtMs){this.phase='finished';return this.say(true,'時間到！本局料理結束');}
    let expired=0;
    for(let i=0;i<this.activeOrders.length;i++){
      if(!this.orderExpiresAtMs[i]||nowMs<this.orderExpiresAtMs[i]!)continue;
      // 各訂單的半成品獨立清空，其他訂單與共用工作站不受影響。
      if(this.plateStates[i]!.inUse)this.cleanPlates++;
      this.plateStates[i]=emptyOrderPlate();
      this.activeOrders[i]=this.nextUniqueOrder(i);
      this.orderExpiresAtMs[i]=nowMs+orderDeadlineSeconds(this.pendingOrders[i]!)*1000;
      this.failed++;this.streak=0;this.lastBonus=0;this.score=Math.max(0,this.score-20);expired++;
    }
    if(expired)return this.say(false,`${expired} 張訂單逾時，已補上新訂單`);
    return null;
  }
  private notPlaying():Result|null { return this.phase==='finished'?this.say(false,'本局已結束，請選擇再玩一局'):this.phase==='lobby'?this.say(false,'等待房主開始回合'):null; }
  hand:Slot|null=null;
  partnerHand:Slot|null=null; // 單人投擲練習夥伴
  groundItems:(Slot & { x?:number; z?:number })[]=[];
  get groundItem():Slot|null { return this.groundItems[0]??null; }
  set groundItem(item:Slot|null) { this.groundItems=item?[item]:[]; }
  prep:Slot|null=null;
  pan:Slot|null=null;
  /** 兩個固定暫放格；取走左格不會使右格的模型移動。 */
  staging: [Slot|null,Slot|null] = [null,null];
  /** 舊版互動 API 仍讀寫目前玩家選取的餐盤；實際保存於 plateStates。 */
  get plate():Slot[] {return this.plateStates[this.selectedOrderSlot]!.items;}
  set plate(items:Slot[]) {this.plateStates[this.selectedOrderSlot]!.items=items;}
  get assembled():boolean {return this.plateStates[this.selectedOrderSlot]!.assembled;}
  set assembled(v:boolean) {this.plateStates[this.selectedOrderSlot]!.assembled=v;}
  get assemblyProgress():number {return this.plateStates[this.selectedOrderSlot]!.assemblyProgress;}
  set assemblyProgress(v:number) {this.plateStates[this.selectedOrderSlot]!.assemblyProgress=v;}
  actor = 0;
  get plateHeld():boolean {
    const plate = this.plateStates[this.selectedOrderSlot]!;
    return plate.held && (plate.heldBy ?? 0) === this.actor;
  }
  set plateHeld(v:boolean) {
    const plate = this.plateStates[this.selectedOrderSlot]!;
    plate.held = v;
    plate.heldBy = v ? this.actor : undefined;
  }
  get plateInUse():boolean {return this.plateStates[this.selectedOrderSlot]!.inUse;}
  set plateInUse(v:boolean) {this.plateStates[this.selectedOrderSlot]!.inUse=v;}

  cleanPlates=3;
  dirtyPlates=0;
  sinkPlates=0;
  tablePlates=0; // 兼容舊 UI；髒盤不會出現在餐桌
  returningPlates:number[]=[];
  readonly returnDelaySeconds=1.5;
  dirtyPlateHeld=false;
  washing=false;
  washingProgress=0;
  readonly washSeconds=1.8;
  readonly burnGraceSeconds=3.5;
  chopping=0;
  frying=0;
  lastMessage='請從食材籃拿取食材';
  get order():Dish { return dishes.find(d=>d.id===this.activeOrders[this.selectedOrderSlot])??dishes[0]!; }
  get orderIds(){return [...this.activeOrders];}
  get pendingOrders(){return this.activeOrders.map(id=>dishes.find(d=>d.id===id)!);}
  get assembledDishId():DishId|null { return this.ready ? this.order.id : null; }
  get progress(){
    if(this.prep?.stage==='raw')return Math.min(100,this.chopping*100/1.6);
    if(this.pan)return Math.min(100,this.frying*100/ingredients[this.pan.kind].seconds);
    if(this.order.assembly&&!this.assembled&&this.plate.length===this.order.needs.length)return Math.min(100,this.assemblyProgress*100/1.0);
    return 0;
  }
  lastServedDish:DishId|null=null; // 剛出餐的那道（S186：餐桌上顯示；出餐後訂單格會換成新單）
  lastOk=true; // HUD 提示的顏色（S186）
  messageSerial=0; // 每次 say 加一，HUD 照它跳提示（同一句話再說一次也會跳）
  private say(ok:boolean,message:string):Result {this.lastMessage=message;this.lastOk=ok;this.messageSerial++;return {ok,message};}
  /** 切換訂單不會破壞砧板、鍋子或半成品；已開始組盤則不可中途換菜。 */
  choose(id:DishId):Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    const index=this.activeOrders.indexOf(id);
    if(index<0)return this.say(false,'目前沒有這張訂單');
    if(this.plateHeld)return this.say(false,'已端起餐點，請先完成出餐再切換');
    this.selectedOrderSlot=index;
    this.dishIndex=dishes.findIndex(d=>d.id===id);
    return this.say(true,`正在製作：${this.order.name}`);
  }
  take(kind:Ingredient):Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.dirtyPlateHeld)return this.say(false,'請先把髒盤送到水槽');
    if(this.plateHeld)return this.say(false,'請先把手上的料理送出');
    if(this.hand)return this.say(false,'手上已有食材，請先放下');
    if(!ingredients[kind])return this.say(false,'食材種類不存在');
    this.hand={kind,stage:'raw'};return this.say(true,`已拿到${ingredients[kind].name}`);
  }
  private requiredInAnyOrder(kind:Ingredient,stages:FoodStage[]){
    return this.pendingOrders.some(d=>d.needs.some(n=>n.kind===kind&&stages.includes(n.stage)));
  }
  canChop(item:Slot):boolean {
    return item.stage==='raw' && ingredients[item.kind].chop &&
      this.requiredInAnyOrder(item.kind,['chopped','cooked']);
  }
  prepAction():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.dirtyPlateHeld)return this.say(false,'先把髒盤送到水槽');
    if(this.prep&&!this.hand){
      if(this.prep.stage!=='chopped')return this.say(false,'請先切好食材');
      this.hand=this.prep;this.prep=null;this.chopping=0;return this.say(true,'已取回切好的食材');
    }
    if(!this.hand)return this.say(false,'先到食材籃領取食材');
    if(this.prep)return this.say(false,'砧板還放著食材');
    if(!this.canChop(this.hand))return this.say(false,'目前訂單不需要切這個食材');
    this.prep=this.hand;this.hand=null;this.chopping=0;
    return this.say(true,'放上砧板，長按 Space 切菜');
  }
  chop(dt:number):Result|null {
    if(this.phase==='finished')return null;
    if(!this.prep||this.prep.stage!=='raw')return null;
    this.chopping+=Math.max(0,dt);
    if(this.chopping>=1.6){this.prep.stage='chopped';this.chopping=1.6;return this.say(true,`切好了！按 E 取回${ingredients[this.prep.kind].name}`);}
    return null;
  }
  canPan(item:Slot):boolean {
    if(!ingredients[item.kind].pan||item.stage==='cooked'||item.stage==='burnt')return false;
    return item.stage===(ingredients[item.kind].chop?'chopped':'raw');
  }
  panAction():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.dirtyPlateHeld)return this.say(false,'先把髒盤送到水槽');
    if(this.pan&&!this.hand){
      if(this.pan.stage==='burnt')return this.say(false,'已燒焦，按 Q 清除焦食');
      if(this.pan.stage!=='cooked')return this.say(false,'還在烹煮中');
      this.hand=this.pan;this.pan=null;this.frying=0;return this.say(true,'已取出熟食');
    }
    if(!this.hand)return this.say(false,'先拿適合下鍋的食材');
    if(this.pan)return this.say(false,'平底鍋已被占用');
    if(!this.canPan(this.hand))return this.say(false,'這項食材需要先切好，或不適合下鍋');
    this.pan=this.hand;this.hand=null;this.frying=0;
    return this.say(true,'已下鍋，自動加熱');
  }
  /** 玩家明確選擇左／右固定格；空格不能取、滿格不能放。 */
  stagingAction(slot:number=0):Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.dirtyPlateHeld||this.plateHeld)return this.say(false,'手上有餐盤，請先送出或放入水槽');
    if(slot!==0&&slot!==1)return this.say(false,'請選擇暫放區的左格或右格');
    const position=slot===0?'左格':'右格';
    if(this.hand){
      if(this.staging[slot])return this.say(false,`暫放區${position}已有食材，請改選空格`);
      this.staging[slot]=this.hand;this.hand=null;return this.say(true,`食材已放入暫放區${position}`);
    }
    const item=this.staging[slot];
    if(!item)return this.say(false,`暫放區${position}沒有食材，請選擇有食材的格子`);
    this.hand=item;this.staging[slot]=null;return this.say(true,`已從暫放區${position}拿回食材`);
  }
  tick(dt:number,nowMs=Date.now()):Result|null {
    const roundEvent=this.advanceRound(nowMs);
    if(this.phase!=='playing'||roundEvent)return roundEvent;
    for(let i=this.returningPlates.length-1;i>=0;i--){
      this.returningPlates[i]!-=Math.max(0,dt);
      if(this.returningPlates[i]!<=0){this.returningPlates.splice(i,1);this.dirtyPlates++;}
    }
    if(!this.pan||this.pan.stage==='burnt')return null;
    this.frying+=Math.max(0,dt);
    const cookedAt=ingredients[this.pan.kind].seconds;
    if(this.frying>=cookedAt+this.burnGraceSeconds){this.pan.stage='burnt';return this.say(false,`${ingredients[this.pan.kind].name}燒焦了！按 Q 清除`);}
    if(this.frying>=cookedAt&&this.pan.stage!=='cooked'){this.pan.stage='cooked';return this.say(true,`${ingredients[this.pan.kind].name}熟了！按 E 取出`);}
    return null;
  }
  private isNeeded(item:Slot):boolean { return this.order.needs.some(n=>same(n,item)); }
  private placeItem():Result {
    if(!this.hand)return this.say(false,'手上沒有食材');
    if(this.plateHeld||this.dirtyPlateHeld)return this.say(false,'請先放下餐盤');
    if(this.plate.length>=this.order.needs.length)return this.say(false,'已備齊食材，請完成料理');
    if(!this.isNeeded(this.hand))return this.say(false,'這個食材或加工狀態不符合目前的訂單');
    if(this.plate.some(p=>p.kind===this.hand!.kind))return this.say(false,'餐盤已有這種食材');
    if(!this.plateInUse){
      if(this.cleanPlates<=0)return this.say(false,'沒有乾淨餐盤！請先洗碗');
      this.cleanPlates--;this.plateInUse=true;
    }
    this.plate.push(this.hand);this.hand=null;
    return this.say(true,this.order.assembly&&this.plate.length===this.order.needs.length?`備齊了！長按 Space ${finishVerb(this.order)}`:'已加入餐盤');
  }
  get ingredientsReady():boolean {
    return this.plate.length===this.order.needs.length && this.order.needs.every(n=>this.plate.some(p=>same(p,n)));
  }
  get ready():boolean {return this.ingredientsReady && (!this.order.assembly || this.assembled);}
  /** 每道菜食材齊全後都要透過 Space 做最後加工／擺盤。 */
  assemble(dt:number):Result|null {
    if(this.phase==='finished')return null;
    if(!this.order.assembly||!this.ingredientsReady||this.assembled)return null;
    this.assemblyProgress+=Math.max(0,dt);
    if(this.assemblyProgress>=1){this.assemblyProgress=1;this.assembled=true;return this.say(true,`${this.order.name}${finishVerb(this.order)}完成！按 E 端起`);}
    return null;
  }
  plateAction():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.dirtyPlateHeld)return this.say(false,'先把髒盤送到水槽');
    if(this.plateHeld)return this.say(false,'已經端著餐點，請到餐桌出餐');
    if(this.plateStates[this.selectedOrderSlot]!.held)return this.say(false,'隊友已端起這份餐點');
    if(!this.hand && this.ready){this.plateHeld=true;return this.say(true,`已端起${this.order.name}，到餐桌按 E 出餐`);}
    if(!this.hand && this.order.assembly && this.ingredientsReady)return this.say(false,`長按 Space ${finishVerb(this.order)}`);
    return this.placeItem();
  }
  throwPlate():Result {return this.placeItem();}
  throwPan():Result {
    if(!this.hand)return this.say(false,'先拿取食材');
    if(this.pan)return this.say(false,'鍋子已被占用');
    if(!this.canPan(this.hand))return this.say(false,'食材不能直接丟進鍋裡，可能需要先切菜');
    this.pan=this.hand;this.hand=null;this.frying=0;return this.say(true,'投進鍋子！開始烹煮');
  }
  throwStaging():Result {
    if(!this.hand)return this.say(false,'先拿取食材');
    const empty=this.staging.findIndex(item=>item===null);
    if(empty===-1)return this.say(false,'暫放區已放滿兩份食材');
    this.staging[empty]=this.hand;this.hand=null;return this.say(true,'食材已投到暫放區');
  }
  throwPartner():Result {
    if(!this.hand)return this.say(false,'先拿食材');
    if(this.partnerHand)return this.say(false,'隊友雙手已滿');
    this.partnerHand=this.hand;this.hand=null;return this.say(true,'隊友接住食材！');
  }
  retrievePartner():Result {
    if(!this.partnerHand)return this.say(false,'隊友手上沒有食材');
    if(this.hand||this.plateHeld||this.dirtyPlateHeld)return this.say(false,'先空出雙手');
    this.hand=this.partnerHand;this.partnerHand=null;return this.say(true,'已接回食材');
  }
  throwGround():Result {
    if(!this.hand)return this.say(false,'先拿食材');
    if(this.groundItems.length>=10)return this.say(false,'地上食材太多，請先撿起');
    this.groundItems.push(this.hand);this.hand=null;return this.say(true,'食材落地，可按 E 撿起');
  }
  retrieveGround(index=0):Result {
    if(!this.groundItems[index])return this.say(false,'沒有落地食材');
    if(this.hand||this.plateHeld||this.dirtyPlateHeld)return this.say(false,'先空出雙手');
    this.hand=this.groundItems.splice(index,1)[0]!;return this.say(true,'已撿回食材');
  }
  sinkAction():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.hand||this.plateHeld)return this.say(false,'先放下手上的食材或餐點');
    if(this.washing)return this.say(false,'正在洗碗，繼續按住 Space');
    if(this.dirtyPlateHeld){this.dirtyPlateHeld=false;this.sinkPlates++;this.washing=true;this.washingProgress=0;return this.say(true,'髒盤已放入水槽，長按 Space');}
    if(!this.sinkPlates)return this.say(false,'水槽沒有髒盤，請從旁邊回收區取盤');
    this.washing=true;this.washingProgress=0;return this.say(true,'長按 Space 洗碗');
  }
  wash(dt:number):Result|null {
    if(this.phase==='finished')return null;
    if(!this.washing)return null;
    this.washingProgress+=Math.max(0,dt);
    if(this.washingProgress>=this.washSeconds){this.washing=false;this.washingProgress=0;this.sinkPlates--;this.cleanPlates++;return this.say(true,'洗乾淨了！乾淨餐盤 +1');}
    return null;
  }
  clearBurnt():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.pan?.stage!=='burnt')return this.say(false,'鍋裡沒有焦食');
    this.pan=null;this.frying=0;return this.say(true,'已清除焦食');
  }
  returnAction():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.hand||this.plateHeld||this.dirtyPlateHeld)return this.say(false,'先空出雙手');
    if(!this.dirtyPlates)return this.say(false,this.returningPlates.length?'髒盤還在返回途中':'回收區沒有髒盤');
    this.dirtyPlates--;this.dirtyPlateHeld=true;return this.say(true,'已收髒盤，送到旁邊水槽');
  }
  tableAction():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;return this.plateHeld?this.serve():this.say(false,'餐桌用於出餐，髒盤會返回窗邊回收區');}
  serve():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(!this.plateHeld)return this.say(false,'請先端起完成的餐點');
    if(!this.ready)return this.say(false,'餐點尚未完成');
    const served=this.order;
    const streakBonus=this.mode==='challenge'?Math.round(served.points*Math.min(this.streak,3)*.10):0;
    this.lastServedDish=served.id;
    this.lastBonus=streakBonus;this.score+=served.points+streakBonus;this.completed++;this.streak++;this.bestStreak=Math.max(this.bestStreak,this.streak);
    this.returningPlates.push(this.returnDelaySeconds);
    this.plate=[];this.plateHeld=false;this.plateInUse=false;this.assembled=false;this.assemblyProgress=0;
    // 不能清空同事在砧板、鍋子和暫放區的半成品。
    const next=this.nextUniqueOrder(this.selectedOrderSlot);
    this.activeOrders[this.selectedOrderSlot]=next;
    if(this.mode==='challenge')this.orderExpiresAtMs[this.selectedOrderSlot]=this.roundNowMs+orderDeadlineSeconds(dishes.find(d=>d.id===next)!)*1000;
    this.dishIndex=dishes.findIndex(d=>d.id===next);
    return this.say(true,`「${served.name}」出餐成功！新訂單：${this.order.name}`);
  }
  discard():Result {
    const blocked=this.notPlaying();if(blocked)return blocked;
    if(this.dirtyPlateHeld)return this.say(false,'髒盤不能丟棄，請送往水槽');
    if(!this.hand)return this.clearBurnt();
    this.hand=null;return this.say(true,'已丟棄食材');
  }
  /** Debug 重置，正常出餐不得呼叫此方法。 */
  resetWorkspace(){
    this.cleanPlates+=this.plateStates.filter(p=>p.inUse).length;this.plateStates=[emptyOrderPlate(),emptyOrderPlate(),emptyOrderPlate()];
    this.hand=null;this.prep=null;this.pan=null;this.partnerHand=null;this.groundItem=null;this.staging=[null,null];this.plate=[];
    this.plateHeld=false;this.assembled=false;this.assemblyProgress=0;this.chopping=0;this.frying=0;
  }
}
