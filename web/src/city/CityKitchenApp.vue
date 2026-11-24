<script setup lang="ts">
import { computed, ref } from 'vue';
import type { useHomeCookingRoom } from './useHomeCookingRoom';
import type { RoundMode } from './homeCookingRules';

const props = defineProps<{
  kitchen: ReturnType<typeof useHomeCookingRoom>;
  me: number | null;
  peers: number[];
  nameOf: (id: number) => string;
  /** 單人料理中（S186）：手機上也有結束、離開的按鈕。 */
  soloActive?: boolean;
}>();
const emit = defineEmits<{ end: []; leave: [] }>();
const mode = ref<RoundMode>('casual');
const minutes = ref(4);
const room = props.kitchen.room;
const invitation = props.kitchen.invitation;
const kitchenBusy = props.kitchen.kitchenBusy;
const isHost = computed(() => room.value?.state.hostId === room.value?.player && !!room.value);
const ready = computed(() => room.value?.state.players.find(member => member.id === room.value?.player)?.ready);
</script>

<template>
  <section class="kitchen-app">
    <h3>住家料理</h3>
    <template v-if="room">
      <p>{{ room.state.phase === 'lobby' ? '等待開局' : room.state.phase === 'playing' ? '料理中，前往住家廚房' : '本局結算，回廚房查看分數' }}</p>
      <ul>
        <li v-for="member in room.state.players" :key="member.id">
          {{ member.id === room.player ? '你' : member.name }} · {{ member.ready ? '已準備' : '尚未準備' }}
        </li>
      </ul>
      <template v-if="room.state.phase === 'lobby'">
        <template v-if="isHost">
          <button v-for="id in peers.filter(id => !room?.state.players.some(m => m.id === String(kitchen.accountOf(id))))" :key="id" @click="kitchen.invite(id)">邀請 {{ nameOf(id) }}</button>
          <button :disabled="room.state.players.length < 2 || room.state.players.some(m => !m.ready)" @click="kitchen.start()">開始料理</button>
        </template>
        <button v-else @click="kitchen.ready()">{{ ready ? '取消準備' : '我準備好了' }}</button>
      </template>
      <p v-if="room.state.phase === 'finished'">{{ room.state.score }} 分 · {{ room.state.completed }} 單 · 逾時 {{ room.state.failed }} 單 · 最佳連續 {{ room.state.bestStreak }} 單</p>
      <button v-if="isHost && room.state.phase === 'playing' && room.state.mode === 'casual'" @click="kitchen.finish()">收工結算</button>
      <button @click="kitchen.leave()">離開房間</button>
    </template>
    <template v-else-if="soloActive">
      <p>單人料理中</p>
      <button @click="emit('end')">結束這局（看結算）</button>
      <button @click="emit('leave')">離開料理</button>
    </template>
    <template v-else>
      <p v-if="kitchenBusy?.busy" class="kitchen-busy" data-testid="kitchen-busy">住家廚房使用中：{{ kitchenBusy.host || '有人' }} 正在{{ kitchenBusy.solo ? '單人料理' : kitchenBusy.phase === 'lobby' ? '準備開局' : '多人料理' }}。同時只能開一局，等他們結束再開。</p>
      <button v-if="invitation" @click="kitchen.join()">接受 {{ nameOf(invitation.host) }} 的邀請</button>
      <label>模式 <select v-model="mode"><option value="casual">悠閒料理</option><option value="challenge">限時挑戰</option></select></label>
      <label v-if="mode === 'challenge'">時間
        <select v-model.number="minutes"><option v-for="n in [3, 4, 5]" :key="n" :value="n">{{ n }} 分鐘</option></select>
      </label>
      <button :disabled="!!kitchenBusy?.busy" @click="kitchen.solo(mode, minutes)">開始單人料理</button>
      <button :disabled="me === null || !!kitchenBusy?.busy" @click="kitchen.create(mode, minutes)">建立多人房間</button>
    </template>
    <p>在住家一樓走進地面光圈。E 互動，長按空白鍵加工，F 投放，Q 丟棄，1–3 選訂單。</p>
  </section>
</template>

<style scoped>
.kitchen-app { display: grid; gap: 10px; padding: 16px; }
.kitchen-app h3, .kitchen-app p { margin: 0; }
.kitchen-app button { padding: 8px 12px; border: 1px solid #739d8c; border-radius: 8px; background: #edf7ee; color: #234c39; }
.kitchen-app button:disabled { opacity: .55; }
.kitchen-busy { color: #b45309; font-size: 13px; }
</style>
