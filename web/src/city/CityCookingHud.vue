<script setup lang="ts">
// 料理 HUD（S186）：照搬 IINI Kitchen v2.18 App.vue 的遊戲畫面 HUD（版面、樣式、UI 圖示都用原版）——上方訂單票（成品圖、食材縮圖、
// 🔪♨ 步驟、我的目標／備料中、挑戰時的急迫條）、左下分數與已完成、右下倒數（沙漏）、站前唯一動作提示、暫放區選格、煎鍋提示、
// 操作訊息、結算。只在自己料理中顯示（CityView 每 0.2 秒照 homeCooking.ts 的 cookingHud() 給）。城市那邊另外加「離開料理」。
import { computed, ref, watch } from 'vue';
import type { CookingHudData } from './homeCooking';

const props = defineProps<{ hud: CookingHudData; canEnd: boolean }>();
const emit = defineEmits<{ leave: []; end: []; skipTutorial: []; replayTutorial: []; pickOrder: [index: number]; pickSlot: [slot: number]; again: []; close: []; resetCamera: [] }>();
// 結束、離開都要按兩下（第一下變「確定？」，3 秒內再按才算），避免誤觸
const armed = ref<'end' | 'leave' | null>(null);
let armTimer: ReturnType<typeof setTimeout> | undefined;
function confirmClick(what: 'end' | 'leave') {
  clearTimeout(armTimer);
  if (armed.value === what) {
    armed.value = null;
    if (what === 'end') emit('end');
    else emit('leave');
    return;
  }
  armed.value = what;
  armTimer = setTimeout(() => { armed.value = null; }, 3000);
}
const formattedTime = computed(() => `${Math.floor(props.hud.remaining / 60)}:${String(props.hud.remaining % 60).padStart(2, '0')}`);
const roundBarPercent = computed(() => `${Math.round(props.hud.clockFraction * 100)}%`);
// 操作訊息：每次說話跳 2.2 秒（v2.18 centerToast）
const toast = ref<{ id: number; ok: boolean; message: string; advice: string } | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;
// v2.18：只有失敗、出餐成功、洗乾淨才跳（成功的字照原版換成短標題，失敗附建議）
watch(() => [props.hud.messageSerial, props.hud.completed] as const, ([n, done], old) => {
  if (!old || !props.hud.message) return;
  const served = done > old[1];
  const washed = props.hud.message.includes('洗乾淨了');
  if (n === old[0] && !served) return;
  if (props.hud.messageOk && !served && !washed) return;
  const ok = props.hud.messageOk || served;
  toast.value = { id: n, ok, message: ok ? (washed ? '洗乾淨了！' : served ? '出餐成功！' : '完成！') : '無法操作', advice: ok ? '' : props.hud.advice };
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.value = null; }, 2200);
});
// v2.18 eventNotice：逾時、連擊
const event = ref<{ kind: 'streak' | 'late'; title: string; detail: string; serial: number } | null>(null);
let eventTimer: ReturnType<typeof setTimeout> | undefined;
let eventSerial = 0;
watch(() => [props.hud.failed, props.hud.completed] as const, ([failed, done], old) => {
  if (!old || props.hud.finished) return;
  const late = failed - old[0];
  if (late > 0) event.value = { kind: 'late', title: '訂單逾時！', detail: `${late} 單逾時，繼續加油`, serial: ++eventSerial };
  else if (done > old[1] && props.hud.streak >= 2) event.value = { kind: 'streak', title: `${props.hud.streak} 連擊！`, detail: props.hud.lastBonus > 0 ? `連續出餐加分 +${props.hud.lastBonus}` : '連續成功出餐', serial: ++eventSerial };
  else return;
  clearTimeout(eventTimer);
  eventTimer = setTimeout(() => { event.value = null; }, 2100);
});
</script>

<template>
  <div class="cook-hud" data-testid="cook-hud">
    <div class="order-tickets" role="group" aria-label="目前訂單">
      <button v-for="(card, i) in hud.orders" :key="card.id + i" type="button" class="order-mini" :class="{ 'order-mini-active': card.selected }" :aria-pressed="card.selected" :title="'選擇訂單：' + card.name" data-testid="cook-order" @click="emit('pickOrder', i)">
        <img :src="`${hud.icons}food-icons/${card.finalModel}.png`" :alt="card.name" class="order-finished-image" />
        <span class="order-mini-body"><strong>{{ card.name }}</strong><span class="order-ingredients">
          <span v-for="item in card.items" :key="item.kind" class="mini-ingredient" :class="{ 'mini-done': item.done }">
            <img :src="item.thumbnail" :alt="item.name" />
            <span>{{ item.stages.includes('cut') ? '🔪' : '' }}{{ item.stages.includes('cook') ? '♨' : '' }}</span>
          </span>
        </span></span>
        <span v-if="card.selected" class="ticket-selected">我的目標</span>
        <span v-else-if="card.progress > 0" class="ticket-selected ticket-progress-label">備料中</span>
        <span v-if="hud.mode === 'challenge' && !hud.finished" class="ticket-urgency-track" :class="{ 'ticket-urgency-urgent': card.urgent }" aria-hidden="true"><span :style="{ width: card.urgency + '%' }"></span></span>
      </button>
    </div>
    <div class="compact-score-hud" aria-label="本局分數與已完成訂單">
      <span class="compact-score-star" aria-hidden="true">★</span>
      <span class="compact-score-data"><small>分數</small><strong data-testid="cook-score">{{ hud.score }}</strong></span>
      <span class="compact-score-divider" aria-hidden="true"></span>
      <span class="compact-score-done" aria-hidden="true">✓</span>
      <span class="compact-score-data"><small>已完成</small><strong data-testid="cook-done">{{ hud.completed }}<em> 單</em></strong></span>
    </div>
    <div v-if="hud.mode === 'challenge' && !hud.finished" class="compact-round-clock" :class="{ 'compact-round-clock-urgent': hud.remaining <= 30, 'compact-round-clock-critical': hud.remaining <= 10 }" role="timer" :aria-label="'本局剩餘時間 ' + formattedTime" data-testid="cook-timer">
      <div class="compact-round-clock-main">
        <span class="compact-round-clock-label">剩餘時間</span>
        <strong class="compact-round-clock-digits">{{ formattedTime }}</strong>
        <div class="compact-round-clock-progress" role="progressbar" :aria-valuenow="Math.round(hud.clockFraction * 100)" aria-valuemin="0" aria-valuemax="100" aria-label="本局時間剩餘百分比"><span :style="{ width: roundBarPercent }"></span></div>
      </div>
      <img class="compact-round-hourglass" :src="`${hud.icons}round-hourglass.svg`" alt="" aria-hidden="true" />
    </div>
    <div v-if="hud.finished" class="round-results" role="dialog" aria-modal="true" aria-label="挑戰結算" data-testid="cook-result">
      <div class="round-results-card">
        <span class="results-kicker">IINI KITCHEN · {{ hud.mode === 'challenge' ? 'CHALLENGE' : 'CASUAL' }}</span>
        <h2>{{ hud.mode === 'challenge' ? (hud.remaining > 0 ? '🏁 提早收工！' : '⏰ 時間到！') : '☕ 收工啦！' }}</h2>
        <p>這一局的合作成果</p>
        <div class="results-score">★ {{ hud.score }}</div>
        <div class="results-stats"><span>✓ 完成 <b>{{ hud.completed }}</b> 單</span><span v-if="hud.mode === 'challenge'">⌛ 逾時 <b>{{ hud.failed }}</b> 單</span><span>★ 最佳連續 <b>{{ hud.bestStreak }}</b> 單</span></div>
        <div class="results-actions"><button type="button" class="results-retry" @click="emit('again')">回準備室／再玩</button><button type="button" class="results-casual" @click="emit('close')">返回城市</button></div>
      </div>
    </div>
    <Transition name="tutorial-fade"><div v-if="hud.tutorial && !hud.alert" class="tutorial-card" role="status" data-testid="cook-tutorial">
      <span class="tutorial-label">✦ {{ hud.tutorial.label }}</span>
      <strong>{{ hud.tutorial.title }}</strong>
      <small class="tutorial-detail">{{ hud.tutorial.detail }}</small>
      <button type="button" class="tutorial-skip" aria-label="略過教學" @click="emit('skipTutorial')">×</button>
    </div></Transition>
    <Transition name="toast-pop"><div v-if="hud.alert" class="cooking-alert" :class="'cooking-alert-' + hud.alert.kind" role="status">
      <span aria-hidden="true">{{ hud.alert.kind === 'ready' ? '✓' : '!' }}</span><strong>{{ hud.alert.text }}</strong>
    </div></Transition>
    <Transition name="tutorial-fade"><div v-if="hud.plateNotice && !hud.finished && !hud.alert" class="plate-game-cue" role="status" aria-live="polite" :aria-label="hud.plateNotice.title + '：' + hud.plateNotice.detail">
      <img :src="`${hud.icons}hud/plate-${hud.plateNotice.station === 'sink' ? 'sink' : hud.plateNotice.station === 'return' ? 'return' : hud.plateNotice.station === 'table' ? 'table' : 'empty'}.svg`" alt="" class="plate-game-icon" />
      <span class="plate-game-copy"><strong>缺盤！</strong><small>{{ hud.plateNotice.short }}</small></span>
      <span v-if="hud.plateNotice.key" class="plate-game-key">{{ hud.plateNotice.key }}</span>
    </div></Transition>
    <Transition name="toast-pop"><div v-if="event && !hud.alert" :key="event.serial" class="event-toast" :class="'event-toast-' + event.kind" role="status">
      <strong>{{ event.kind === 'streak' ? '⚡' : '!' }} {{ event.title }}</strong><small>{{ event.detail }}</small>
    </div></Transition>
    <Transition name="toast-pop"><div v-if="toast && !hud.alert && !event" :key="toast.id" class="game-toast" :class="toast.ok ? 'game-toast-ok' : 'game-toast-error'" role="status">
      <span>{{ toast.ok ? '✓' : '!' }}</span><strong>{{ toast.message }}</strong><small v-if="!toast.ok">{{ toast.advice }}</small>
    </div></Transition>
    <div v-if="hud.atStaging && !hud.finished" class="staging-picker" role="group" aria-label="暫放區：選擇取放哪一格">
      <strong>暫放區 <small>選格後按 E 取放</small></strong>
      <div class="staging-picker-slots">
        <button v-for="(_, slot) in 2" :key="slot" type="button" class="staging-slot-button" :class="{ 'staging-slot-active': hud.stagingSlot === slot, 'staging-slot-empty': !hud.staging[slot] }" :aria-pressed="hud.stagingSlot === slot" :aria-label="`${slot === 0 ? '左' : '右'}格：${hud.staging[slot] ?? '空格'}`" @click="emit('pickSlot', slot)">
          <kbd>{{ slot + 4 }}</kbd><span class="staging-slot-name">{{ slot === 0 ? '左格' : '右格' }}</span><span class="staging-slot-content">{{ hud.staging[slot] ?? '空格' }}</span>
        </button>
      </div>
    </div>
    <div v-if="hud.action" class="station-prompt" role="status"><kbd>{{ hud.action.key }}</kbd><span>{{ hud.action.label }}</span></div>
    <div class="cook-tools">
      <button type="button" class="stage-icon-button" title="恢復預設鏡頭" aria-label="恢復預設鏡頭" @click="emit('resetCamera')">⌖</button>
      <button v-if="!hud.finished && canEnd" type="button" class="cook-end" :class="{ armed: armed === 'end' }" data-testid="cook-end" @click="confirmClick('end')">{{ armed === 'end' ? '確定結束這局？' : '結束這局' }}</button>
      <button v-if="!hud.finished" type="button" class="cook-leave" :class="{ armed: armed === 'leave' }" data-testid="cook-leave" @click="confirmClick('leave')">{{ armed === 'leave' ? '確定離開料理？' : '離開料理' }}</button>
      <button v-if="!hud.tutorial" type="button" class="cook-replay" @click="emit('replayTutorial')">↺ 重新觀看新手引導</button>
      <div class="cook-keys">WASD 移動 · E 拿取／放置／出餐<br>空白鍵 切菜／組裝／洗碗 · 4／5 暫放格<br>1～3 選訂單 · F 投擲 · Q 丟棄<br>右鍵拖曳轉視角 · 滾輪縮放</div>
    </div>
  </div>
</template>

<style scoped>
/* 城市：整片疊在場景上，按鈕才收點擊；訂單票改成浮在上方中間（原版是畫面上方一條獨立區塊） */
.cook-hud { position: absolute; inset: 0; pointer-events: none; z-index: 3; font-family: inherit; }
.cook-hud button { pointer-events: auto; }
.cook-hud .order-tickets { position: absolute; top: 10px; left: 50%; transform: translateX(-50%); max-width: calc(100% - 340px); z-index: 4; }
.cook-hud .station-prompt { bottom: 44px; }
.cook-hud .staging-picker { bottom: 92px; }
.cook-tools { position: absolute; right: 15px; top: 120px; display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
.stage-icon-button { width: 34px; height: 34px; border-radius: 9px; border: 1px solid #bfceb9; background: #fffdf4f2; color: #345340; font-size: 17px; cursor: pointer; }
.cook-keys { background: #fffdf4e6; border: 1px solid #bfceb9; border-radius: 9px; padding: 5px 8px; color: #345340; font-size: 11px; line-height: 1.5; text-align: right; }
.cook-end { border: 1px solid #7dbda0; background: #f1fbf4f2; color: #24563f; border-radius: 9px; padding: 6px 10px; cursor: pointer; font-size: 12px; font-weight: 700; }
.cook-end.armed, .cook-leave.armed { background: #a43f2e; border-color: #a43f2e; color: #fff; }
.cook-end:focus-visible { outline: 2px solid #f0b84a; outline-offset: 1px; }
.cook-hud .tutorial-card { top: 120px; left: 12px; pointer-events: auto; flex-wrap: wrap; }
.tutorial-detail { flex-basis: 100%; font-size: 11px; color: #e8f2ea; }
.cook-replay { border: 1px solid #bfceb9; background: #fffdf4f2; color: #345340; border-radius: 9px; padding: 4px 9px; cursor: pointer; font-size: 11px; }
.cook-leave { border: 1px solid #e08a7a; background: #fff4f1f2; color: #a43f2e; border-radius: 9px; padding: 6px 10px; cursor: pointer; font-size: 12px; font-weight: 700; }
.stage-icon-button:focus-visible, .cook-leave:focus-visible { outline: 2px solid #f0b84a; outline-offset: 1px; }
/* 以下照搬 v2.18 App.vue */
.order-tickets{min-height:95px;display:flex;align-items:stretch;gap:14px;padding:10px 15px;background:#fffef9;border:1px solid #e7d9ba;border-radius:15px;box-shadow:0 3px 12px #244b3720}
.hud-empty{font-size:13px;color:#88988d;align-self:center}
.station-prompt{position:absolute;bottom:16px;left:50%;transform:translateX(-50%);z-index:5;background:#244f41ed;color:#fff;border:1px solid #7dbda0;border-radius:11px;box-shadow:0 5px 20px #153f3545;display:flex;align-items:center;gap:9px;padding:7px 12px;white-space:nowrap;pointer-events:none;font-size:13px;font-weight:750}
.tutorial-card{position:absolute;left:12px;top:14px;z-index:4;display:flex;align-items:center;gap:9px;border-radius:10px;background:#fff9e8ef;border:1px solid #e8c67c;box-shadow:0 3px 13px #313b2730;padding:7px 8px 7px 10px;max-width:min(315px,47%);pointer-events:none}
.tutorial-label{font-size:10px;font-weight:850;color:#ad762b;white-space:nowrap}
.tutorial-card strong{font-size:12px;line-height:1.4;color:#476044}
.tutorial-skip{border:0;background:transparent;color:#997948;padding:0 3px;font-size:18px;pointer-events:auto}
.cooking-alert{position:absolute;right:15px;top:16px;display:flex;align-items:center;gap:8px;padding:8px 11px;background:#e8fbebf7;border:1px solid #5cbe82;border-radius:11px;z-index:6;color:#1e6342;box-shadow:0 3px 14px #15362730;font-size:13px}
.cooking-alert span{display:grid;place-items:center;border-radius:100%;background:#55b780;color:white;font-weight:900;width:24px;height:24px}
.cooking-alert-urgent{background:#ffedc4f7;border-color:#e5a148;color:#74430c;animation:alert-pulse .7s infinite alternate}
.cooking-alert-urgent span{background:#df9032}
.cooking-alert-burnt{background:#ffe6dff7;border-color:#d87454;color:#8d321a}
.cooking-alert-burnt span{background:#c45340}
@keyframes alert-pulse{to{filter:brightness(1.12)}}
.game-toast{position:absolute;right:15px;top:16px;z-index:7;padding:8px 11px;border-radius:9px;display:flex;gap:8px;align-items:center;max-width:280px;box-shadow:0 3px 14px #15362730;pointer-events:none}
.game-toast-ok{background:#ddf4e5f7;color:#2b7348;border:1px solid #93cba8}
.game-toast-error{background:#fff1ddf7;color:#81531d;border:1px solid #e6b367}
.game-toast>span{font-size:16px;font-weight:900}
.game-toast strong{font-size:12px;white-space:nowrap}
.game-toast small{font-size:11px;max-width:160px}
.tutorial-replay{font-size:11px;padding:7px;border:1px solid #e5d2a3;background:#fff7e6}
.tutorial-fade-enter-active,.tutorial-fade-leave-active,.toast-pop-enter-active,.toast-pop-leave-active{transition:opacity .16s}
.tutorial-fade-enter-from,.tutorial-fade-leave-to,.toast-pop-enter-from,.toast-pop-leave-to{opacity:0}
.staging-picker{position:absolute;bottom:60px;left:50%;transform:translateX(-50%);z-index:6;background:#fffdf4f2;border:1px solid #bfceb9;border-radius:13px;padding:10px;min-width:246px;box-shadow:0 5px 20px #22493730;color:#345340}
.player-shell .staging-picker{bottom:145px}
.staging-picker>strong{display:flex;justify-content:space-between;gap:12px;align-items:center;font-size:13px;margin-bottom:7px}
.staging-picker>strong small{font-size:10px;font-weight:500;color:#6e8071}
.staging-picker-slots{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.staging-slot-button{cursor:pointer;border:1px solid #b9cab8;border-radius:9px;background:#f0f5e9;color:#3d5b48;min-width:108px;min-height:54px;padding:5px 7px;display:grid;grid-template-columns:auto 1fr;align-items:center;gap:3px 6px;text-align:left;font-family:inherit}
.staging-slot-button kbd{width:23px;min-width:23px;min-height:23px;padding:2px;font-size:10px}
.staging-slot-name{font-size:12px;font-weight:800}
.staging-slot-content{grid-column:1 / -1;text-align:center;font-size:12px;font-weight:700}
.staging-slot-empty .staging-slot-content{color:#93a392;font-weight:500}
.staging-slot-active{background:#e2f3e5;border:2px solid #418f66;box-shadow:0 0 0 2px #bfe4c5}
.staging-slot-button:focus-visible{outline:3px solid #e5bd65;outline-offset:2px}
.order-tickets{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:12px;min-height:104px;align-items:stretch;}
.order-mini{appearance:none;border:2px solid #dce5d5;border-radius:13px;background:#fbfcf5;display:flex;flex:1 0 205px;gap:9px;align-items:center;min-width:0;position:relative;text-align:left;padding:8px;cursor:pointer;color:#355a44;transition:background .15s,border-color .15s;}
.order-mini:hover{border-color:#9acaab}
.order-mini-active{border-color:#4da578;background:#e9f6ed;box-shadow:inset 0 0 0 1px #b5dbbd;}
.order-mini:focus-visible{outline:3px solid #e5bd65;outline-offset:2px}
.order-finished-image{width:67px;height:67px;object-fit:contain;filter:drop-shadow(0 2px 2px #44554433)}
.order-mini-body{min-width:0;display:flex;flex-direction:column;gap:7px}
.order-mini-body>strong{font-size:13px;white-space:nowrap;}
.order-ingredients{display:flex;gap:4px;align-items:center;flex-wrap:wrap;}
.mini-ingredient{width:35px;height:43px;border:1px solid #dce6d4;border-radius:6px;background:#fff;display:flex;align-items:center;flex-direction:column;position:relative;}
.mini-ingredient img{height:28px;width:31px;object-fit:contain}
.mini-ingredient>span{font-size:9px;line-height:10px}
.mini-done{border-color:#68b888;background:#e5f8e8}
.ticket-selected{position:absolute;right:6px;top:4px;color:#3f9767;font-size:10px;font-weight:800;}
.round-results{position:absolute;inset:0;background:#183e34b8;z-index:18;display:grid;place-items:center;padding:15px}
.round-results-card{background:#fffdf4;border:4px solid #e0bd73;box-shadow:0 18px 45px #113e365c;border-radius:20px;text-align:center;padding:25px;max-width:430px;width:100%;color:#315842}
.results-kicker{font-size:11px;letter-spacing:.13em;font-weight:800;color:#71957f}
.round-results-card h2{font-size:27px;margin:10px 0 2px;color:#396f53}
.round-results-card p{font-size:13px;margin:0 0 14px}
.results-score{font-size:40px;font-weight:900;color:#bf8b31}
.results-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin:16px 0}
.results-stats span{display:flex;flex-direction:column;background:#edf4e9;border-radius:10px;padding:9px 3px;font-size:11px;gap:3px}
.results-stats b{font-size:21px}
.results-actions{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
.results-actions button{padding:10px 15px;border-radius:10px;cursor:pointer;font-family:inherit;font-weight:800;border:1px solid #77aa8d}
.results-retry{background:#4a9e74;color:white}
.results-casual{background:white;color:#437457}
.round-waiting{font-size:13px;padding:12px;background:#edf4e9;border-radius:8px}
/* v2.10: 《煮過頭》式簡單倒數，固定在 3D 遊戲場景右下角，不佔訂單區。 */
.compact-round-clock{
  position:absolute;right:15px;bottom:14px;z-index:9;
  display:flex;align-items:center;justify-content:space-between;gap:8px;
  width:166px;min-height:68px;padding:6px 8px 7px 12px;
  border:2px solid #76b1d7;border-radius:8px;
  background:linear-gradient(180deg,#468fb8 0%,#327aab 65%,#24688f 100%);
  box-shadow:0 4px 0 #175374,0 6px 16px #12354855;
  pointer-events:none;color:#fff;
}
.compact-round-clock-main{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.compact-round-clock-label{font-size:10px;line-height:1.05;letter-spacing:.07em;font-weight:750;color:#dceffa}
.compact-round-clock-digits{display:block;white-space:nowrap;font-size:27px;font-weight:950;letter-spacing:.02em;line-height:1.05;font-variant-numeric:tabular-nums;font-feature-settings:'tnum';text-shadow:0 2px 1px #1d4c70}
.compact-round-clock-progress{height:8px;width:100%;background:#245273;border:1px solid #2d5e7b;border-radius:2px;overflow:hidden}
.compact-round-clock-progress>span{display:block;height:100%;background:#72c84d;transition:width .8s linear,background-color .2s;min-width:0}
.compact-round-hourglass{width:27px;height:38px;flex:none;object-fit:contain;filter:drop-shadow(0 2px 1px #163b5377)}
.compact-round-clock-urgent{background:linear-gradient(180deg,#bb813f 0%,#a76629 100%);border-color:#eac272;box-shadow:0 4px 0 #7c491b,0 6px 16px #4d331a55}
.compact-round-clock-urgent .compact-round-clock-progress>span{background:#f6b943}
.compact-round-clock-critical{background:linear-gradient(180deg,#ba5146 0%,#953c38 100%);border-color:#f1a37c;box-shadow:0 4px 0 #6a2b2b,0 6px 16px #521c1c55;animation:compact-time-pulse .6s ease-in-out infinite alternate}
.compact-round-clock-critical .compact-round-clock-progress>span{background:#ff7c57}
@keyframes compact-time-pulse{from{filter:brightness(1)}to{filter:brightness(1.23)}}
/* 將既有音效、鏡頭工具往上移，避免覆蓋倒數與沙漏素材。 */
.stage:has(.compact-round-clock) .stage-tools{right:16px;bottom:100px;flex-direction:column}
.ticket-urgency-track{position:absolute;bottom:0;left:0;right:0;height:5px;background:#d4e0d1;border-radius:0 0 10px 10px;overflow:hidden}
.ticket-urgency-track>span{display:block;height:100%;background:#6ca888;transition:width .8s linear}
.ticket-urgency-urgent>span{background:#dd764b}
.ticket-progress-label{color:#9c6d40}
/* v2.12：保留廚房畫面，不在畫布外常駐多欄統計列。 */
.compact-score-hud{
  position:absolute;left:14px;bottom:14px;z-index:5;
  display:flex;align-items:center;gap:9px;min-height:59px;
  padding:7px 13px 8px;border:2px solid #76b1d7;border-radius:9px;
  background:linear-gradient(180deg,#448db6 0%,#2f739e 100%);
  box-shadow:0 4px 0 #1b5475,0 6px 15px #163b524a;
  color:#fff;pointer-events:none;
}
.compact-score-star{color:#ffe39e;font-size:27px;line-height:1;text-shadow:0 2px 1px #30617d}
.compact-score-done{color:#a4f0c7;font-size:23px;line-height:1;font-weight:950}
.compact-score-data{display:flex;flex-direction:column;gap:1px;min-width:30px}
.compact-score-data small{font-size:10px;font-weight:750;line-height:1.1;color:#dceffa}
.compact-score-data strong{font-size:23px;line-height:1.1;font-weight:950;font-variant-numeric:tabular-nums;font-feature-settings:'tnum'}
.compact-score-data em{font-size:12px;font-style:normal;font-weight:850}
.compact-score-divider{height:32px;width:1px;background:#a6cce0;opacity:.7;margin:0 2px}
.event-toast{position:absolute;right:15px;top:16px;z-index:7;display:flex;flex-direction:column;align-items:flex-start;
  gap:2px;padding:10px 13px;border-radius:10px;border:2px solid #f0d082;
  background:#fff3d5f7;box-shadow:0 4px 20px #183f3c3d;color:#805522;pointer-events:none}
.event-toast strong{font-size:17px;line-height:1.25;font-weight:900}
.event-toast small{font-size:11px;line-height:1.4}
.event-toast-late{background:#ffe9e0f7;border-color:#eab09a;color:#9d4930}
/* v2.14: game-world objective chip, NOT a persistent website notification. */
.plate-game-cue{
  position:absolute;left:15px;bottom:93px;z-index:6;pointer-events:none;
  display:flex;align-items:center;gap:9px;max-width:min(244px,66%);
  min-height:47px;padding:6px 10px 6px 7px;
  border:2px solid #e7b868;border-radius:9px;
  background:linear-gradient(180deg,#477c86f5 0%,#235260f7 100%);
  box-shadow:0 4px 0 #163c43,0 8px 14px #122b4050;
  color:#fff;transform:rotate(-.6deg);
}
.plate-game-cue::before{content:'';position:absolute;right:-2px;top:-2px;width:13px;height:12px;background:#f3c573;clip-path:polygon(0 0,100% 0,100% 100%)}
.plate-game-icon{width:39px;height:39px;flex:none;filter:drop-shadow(0 2px 1px #1839419f)}
.plate-game-copy{display:flex;flex:1;flex-direction:column;gap:0;min-width:0;white-space:nowrap}
.plate-game-copy strong{color:#fff0ac;font-size:17px;line-height:1.05;font-weight:950;letter-spacing:.05em;text-shadow:0 2px #1b4252}
.plate-game-copy small{color:#fff9e9;font-size:11px;font-weight:800;line-height:1.45;white-space:normal}
.plate-game-key{display:grid;place-items:center;min-width:35px;height:32px;flex:none;
  border:2px solid #e4d9ba;border-bottom-width:4px;border-radius:7px;
  background:#fff7dd;color:#315a61;font-size:12px;font-weight:1000}
/* Tutorial uses the same playful dark HUD material; no floating white dialog. */
.tutorial-card{background:linear-gradient(180deg,#477c86ef,#2b5d64f7)!important;border:2px solid #8bbeb6!important;
  border-radius:8px!important;box-shadow:0 3px 0 #21454c,0 7px 15px #183f404b!important;max-width:min(240px,46%)!important}
.tutorial-card strong{color:#fff8dc!important;font-weight:900}
.tutorial-label{color:#ffe29a!important}
.tutorial-skip{color:#f1ddb2!important}

</style>
