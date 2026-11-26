<script setup lang="ts">
import {computed,onBeforeUnmount,onMounted,ref} from 'vue';
import PageHeading from '@/components/PageHeading.vue';
import type {CityScene} from '../CityScene';
import {usePeachBack} from '../peach/navigation';
import {hopOptions,crashChance,type HopTier} from './options';
import type {HopQuote,HopView} from './ui';
const props=defineProps<{scene:CityScene|null}>();
const view=ref<HopView|null>(null),selected=ref(''),search=ref(''),preview=ref<HopQuote|null>(null),unreachable=ref(false);
const tier=ref<HopTier>('standard'),dismissed=ref('');
function selectTier(value:HopTier){tier.value=value;if(selected.value)choose(selected.value);}
let timer:ReturnType<typeof setInterval>|undefined;
function refresh(){view.value=props.scene?.hopView()??null;}
onMounted(()=>{refresh();timer=setInterval(refresh,250);});onBeforeUnmount(()=>clearInterval(timer));
const riding=computed(()=>view.value?.ride&&['PICKUP_EN_ROUTE','WAITING_PASSENGER','IN_TRANSIT','ARRIVED'].includes(view.value.ride.phase));
const destinations=computed(()=>(view.value?.destinations??[]).filter(d=>d.name.toLocaleLowerCase().includes(search.value.toLocaleLowerCase())).slice(0,30));
const target=computed(()=>view.value?.destinations.find(d=>d.id===(riding.value?view.value?.ride?.destination:selected.value)));
const phase=computed(()=>view.value?.ride?.phase);
const status=computed(()=>({REQUESTED:'正在安排車輛',PICKUP_EN_ROUTE:'司機正在前往上車點',WAITING_PASSENGER:'車輛已抵達，請前往上車點',IN_TRANSIT:'前往目的地',ARRIVED:'已抵達 · E 下車',COMPLETED:'行程完成',CANCELLED:'行程已取消',FAILED:'行程無法繼續'}[phase.value??'COMPLETED']));
function choose(id:string){selected.value=id;preview.value=props.scene?.hopPreview(id,tier.value)??null;unreachable.value=!preview.value;}
function back(){if(selected.value){selected.value='';preview.value=null;unreachable.value=false;return true;}return false;}usePeachBack(back);
function request(){if(!selected.value)return;props.scene?.hopAction('request',selected.value,tier.value);selected.value='';preview.value=null;refresh();}
const roads=computed(()=>view.value?.roads??[]);
const path=(points:{x:number;z:number}[])=>points.map(p=>`${p.x},${p.z}`).join(' ');
const route=computed(()=>riding.value?view.value?.ride?.route:preview.value?.trip);
const pickup=computed(()=>riding.value?view.value?.ride?.pickup:preview.value?.pickup);
const dropoff=computed(()=>riding.value?view.value?.ride?.dropoff:preview.value?.dropoff);
const bounds=computed(()=>{
 const points=route.value?.points.length?[...route.value.points,view.value!.position]:roads.value.flatMap(r=>r.points);
 if(!points.length)return '-10 -10 20 20';
 const minX=Math.min(...points.map(p=>p.x))-5,minZ=Math.min(...points.map(p=>p.z))-5,w=Math.max(...points.map(p=>p.x))-minX+5,h=Math.max(...points.map(p=>p.z))-minZ+5;
 const size=Math.max(w,h,16);return `${minX-(size-w)/2} ${minZ-(size-h)/2} ${size} ${size}`;
});
const eta=(s:number)=>s<60?`${Math.max(1,Math.ceil(s))} 秒`:`${Math.ceil(s/60)} 分鐘`;
</script>
<template>
 <div class="hop-app" data-testid="hop-app">
  <header><strong>Hop</strong><span>城市接送</span><small>免費搭乘</small></header>
  <svg class="hop-map" :viewBox="bounds" aria-label="實際城市道路與 Hop 路線" role="img">
   <rect x="-10000" y="-10000" width="20000" height="20000" fill="#242c2b"/>
   <polyline v-for="r in roads" :key="r.id" :points="path(r.points)" :stroke-width="r.width" fill="none" stroke="#58615c"/>
   <polyline v-if="route" :points="path(route.points)" fill="none" stroke="#f4cf35" stroke-width=".5"/>
   <circle v-if="pickup" :cx="pickup.walk.x" :cy="pickup.walk.z" r=".7" fill="#fff"/>
   <circle v-if="dropoff" :cx="dropoff.walk.x" :cy="dropoff.walk.z" r=".8" fill="#f4cf35"/>
   <circle v-if="view" :cx="view.position.x" :cy="view.position.z" r=".65" fill="#6baaff" stroke="#fff" stroke-width=".2"/>
   <rect v-if="riding && view?.ride" :x="view.ride.pose.x-.65" :y="view.ride.pose.z-.65" width="1.3" height="1.3" rx=".25" fill="#f4cf35" stroke="#161b1c" stroke-width=".2"/>
  </svg>
  <main v-if="view" aria-live="polite">
   <p v-if="view.error" class="error" role="alert">{{view.error}}</p>
   <template v-if="riding && view.ride">
    <small>{{status}}</small><PageHeading :title="target?.name ?? ''" />
    <p>{{view.ride.tier==='uncle'?'阿伯':view.ride.driver}} · {{hopOptions[view.ride.tier].name}} {{hopOptions[view.ride.tier].model.toUpperCase()}}</p>
    <p v-if="phase==='PICKUP_EN_ROUTE'">預估 {{eta(view.ride.seconds)}} 後抵達。請到地圖白點等車。</p>
    <p v-else-if="phase==='WAITING_PASSENGER'">請自行走出建築，到白點旁的 Hop 車按 E 上車。</p>
    <template v-else-if="phase==='IN_TRANSIT'">
     <progress :value="view.ride.travel" :max="view.ride.route.length" aria-label="實際車程進度"/>
     <p>預估剩餘 {{eta(view.ride.seconds)}} · 路況可能影響抵達時間</p>
    </template>
    <p v-else>車已安全停靠。按 E 下車，或點下方按鈕。</p>
    <button v-if="phase==='WAITING_PASSENGER' || phase==='ARRIVED'" :disabled="view.pending" @click="scene?.hopAction(phase==='ARRIVED'?'exit':'board');refresh()">{{phase==='ARRIVED'?'下車':'上車（請先靠近自己的車）'}}</button>
    <button v-if="['PICKUP_EN_ROUTE','WAITING_PASSENGER'].includes(phase!)" :disabled="view.pending" class="secondary" @click="scene?.hopAction('cancel');refresh()">取消行程</button>
   </template>
   <template v-else-if="view.ride?.phase==='FAILED' && dismissed!==view.ride.id">
    <PageHeading title="行程已終止" />
    <p>{{view.ride.reason}}</p>
    <p v-if="view.rescuing" role="status">事故救援處理中，叫車服務暫停。</p>
    <button v-else @click="dismissed=view.ride.id;selected='';preview=null">重新選擇行程</button>
   </template>
   <template v-else-if="selected">
    <small>確認接送</small><PageHeading :title="target?.name ?? ''" />
    <fieldset class="hop-options"><legend>選擇乘車方案 · 免費</legend>
     <button v-for="(option,id) in hopOptions" :key="id" type="button" :aria-pressed="tier===id" @click="selectTier(id)"><strong>{{option.name}}</strong><small>{{option.description}}</small><span>{{tier===id?'✓':'○'}}</span></button>
    </fieldset>
    <p v-if="tier==='uncle'" class="risk">危險駕駛 · 下車會暈車。{{view.weather==='snow'?'下雪':view.weather==='rain'?'下雨':'晴天'}}打滑擦撞機率 {{Math.round(crashChance(view.weather)*100)}}%；事故扣 30 血並強制終止車程。</p>
    <template v-if="preview">
     <p>上車點：{{preview.pickupLabel}} 附近的道路白點<br>步行約 {{Math.round(preview.walk*3)}} 公尺</p>
     <p>等車約 {{eta(preview.pickupSeconds)}} · 車程約 {{eta(preview.trip.seconds)}}</p>
     <button :disabled="view.pending || !view.available" @click="request">確認叫車 · 免費</button>
     <p v-if="!view.available">請先走進城市，並結束駕駛、賽車、料理或其他活動。</p>
    </template>
    <p v-if="unreachable" role="status">目前沒有合法接送路線或附近可用空車。請移到其他路旁再試。</p>
    <button class="secondary" @click="back">返回選擇目的地</button>
   </template>
   <template v-else>
    <p v-if="view.ride" class="last-trip">{{status}} · {{view.ride.reason}}</p>
    <small>目前位置 · {{view.location}}</small>
    <PageHeading title="今天想去哪裡？" />
    <button :disabled="view.pending" @click="choose('home')">⌂ 回家</button>
    <input v-model="search" placeholder="搜尋目的地" aria-label="搜尋目的地"/>
    <ul><li v-for="d in destinations.filter(d=>d.id!=='home')" :key="d.id"><button class="destination" @click="choose(d.id)">{{d.name}}<span>›</span></button></li></ul>
   </template>
   <p v-if="view.pending" role="status">正在連絡車隊…</p>
  </main>
  <p v-else>正在讀取城市道路…</p>
 </div>
</template>
<style scoped>
.hop-app{background:#181d20;color:#f4f5f3;min-height:100%;font:inherit}.hop-app header{padding:12px 14px;display:flex;align-items:center;gap:8px;border-bottom:1px solid #414741}.hop-app header strong{font-size:25px;color:#f4cf35}.hop-app header span{font-size:12px}.hop-app header small{margin-left:auto;color:#c2c8bf}.hop-map{width:100%;height:225px;display:block}.hop-app main{padding:16px}.hop-app :deep(.page-heading){margin:5px 0 12px}.hop-app :deep(.page-heading h2){font-size:21px}.hop-app p{font-size:13px;line-height:1.65;margin:10px 0}.hop-app small{color:#c2c8bf}.hop-app button{border:0;border-radius:5px;width:100%;padding:12px;background:#f4cf35;color:#191e20;font:inherit;font-weight:600;cursor:pointer}.hop-app button:disabled{opacity:.45;cursor:wait}.hop-app button.secondary{color:#e0e4dd;background:#30383a;margin-top:8px}.hop-app input{box-sizing:border-box;width:100%;margin-top:15px;padding:11px;background:#252d2f;border:1px solid #515953;color:white;border-radius:4px;font:inherit}.hop-app ul{list-style:none;padding:0;margin:8px 0}.hop-app .destination{background:transparent;color:#f4f5f3;text-align:left;border-bottom:1px solid #38403d;border-radius:0;font-weight:400}.destination span{float:right;color:#f4cf35}.hop-options{border:0;padding:0;margin:0 0 12px}.hop-options legend{font-size:12px;color:#c2c8bf;margin-bottom:6px}.hop-options button{display:flex;align-items:center;gap:7px;background:#2a3235;color:#fff;margin:5px 0;text-align:left;border:1px solid #515953}.hop-options button[aria-pressed=true]{border-color:#f4cf35}.hop-options button small{font-size:11px;font-weight:400;flex:1}.hop-app .risk{color:#ffd08a}.hop-app .error{color:#ffd0c7}.hop-app progress{width:100%;accent-color:#f4cf35}.last-trip{border-bottom:1px solid #414741;padding-bottom:10px}
</style>
