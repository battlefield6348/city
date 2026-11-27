<script setup lang="ts">
// 景點航線的換座位平面圖（S205，使用者要像航空公司選位那樣的飛機平面圖）：機頭朝上、每排 3-3-3（A B C｜D E F｜H J K），
// 機身外形、機翼與引擎畫在對應的排兩側；只有靠窗的 A、K 選得到（窗外才看得到風景），中間與走道位灰色。
import { nextTick, onMounted, ref } from 'vue';
import { SEATS } from './flight/cabin';

const props = defineProps<{ seat: string }>();
const emit = defineEmits<{ pick: [id: string] }>();

const ROW_H = 26; // 每排高度（px），機翼位置照它算
const rows = Array.from(new Set(SEATS.map((s) => s.row))).map((row) => ({
  row,
  a: SEATS.find((s) => s.row === row && s.side === -1)!,
  k: SEATS.find((s) => s.row === row && s.side === 1)!,
  wing: SEATS.find((s) => s.row === row)!.overWing
}));
const wingRows = rows.filter((r) => r.wing);
const wingTop = rows.indexOf(wingRows[0]!) * ROW_H;
const wingH = wingRows.length * ROW_H;
const list = ref<HTMLElement | null>(null);

onMounted(async () => {
  await nextTick();
  list.value?.querySelector<HTMLElement>('[aria-checked="true"]')?.scrollIntoView({ block: 'center' });
});
</script>

<template>
  <div class="seatmap" role="radiogroup" aria-label="選靠窗座位" data-testid="flight-seatmap">
    <p class="seatmap-tip">機頭朝上 · <b>K</b> 右窗（富士山這側） · <b>A</b> 左窗 · 灰色不能選</p>
    <div ref="list" class="seatmap-scroll">
      <div class="plane">
        <div class="nose"><span class="cockpit" /></div>
        <div class="cabin" :style="{ '--row-h': `${ROW_H}px` }">
          <div class="wing left" :style="{ top: `${wingTop}px`, height: `${wingH}px` }"><span class="engine" /></div>
          <div class="wing right" :style="{ top: `${wingTop}px`, height: `${wingH}px` }"><span class="engine" /></div>
          <div class="letters" aria-hidden="true"><span>A</span><span>B</span><span>C</span><i /><span>D</span><span>E</span><span>F</span><i /><span>H</span><span>J</span><span>K</span></div>
          <div v-for="r in rows" :key="r.row" class="row" :class="{ over: r.wing }">
            <button type="button" role="radio" class="seat win" :aria-checked="props.seat === r.a.id" :aria-label="`${r.a.id} 左窗`" :data-testid="`flight-seat-${r.a.id}`" @click="emit('pick', r.a.id)">A</button>
            <span class="seat" /><span class="seat" />
            <em>{{ r.row }}</em>
            <span class="seat" /><span class="seat" /><span class="seat" />
            <em>{{ r.row }}</em>
            <span class="seat" /><span class="seat" />
            <button type="button" role="radio" class="seat win" :aria-checked="props.seat === r.k.id" :aria-label="`${r.k.id} 右窗`" :data-testid="`flight-seat-${r.k.id}`" @click="emit('pick', r.k.id)">K</button>
          </div>
        </div>
        <div class="tail" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.seatmap { width: 300px; padding: 10px 10px 0; border-radius: 12px; background: rgba(20, 24, 32, 0.95); color: #fff; }
.seatmap-tip { margin: 0 0 8px; font-size: 12px; color: #b9c4d8; }
.seatmap-tip b { color: #ffd23f; }
.seatmap-scroll { max-height: min(70vh, 640px); overflow-y: auto; overflow-x: hidden; padding: 0 0 12px; }
.plane { position: relative; width: 196px; margin: 0 auto; }
/* 機身：機鼻半橢圓、機艙直筒、機尾收尖，左右兩邊各外推一點給機翼 */
.nose { height: 90px; border-radius: 50% 50% 0 0 / 100% 100% 0 0; background: #e9ecf1; position: relative; }
.cockpit { position: absolute; left: 50%; top: 26px; width: 60px; height: 16px; transform: translateX(-50%); border-radius: 50% 50% 0 0; background: #4a5a74; }
.cabin { position: relative; background: #e9ecf1; padding: 4px 8px 8px; }
.tail { height: 110px; background: #e9ecf1; clip-path: polygon(0 0, 100% 0, 62% 100%, 38% 100%); }
.wing { position: absolute; width: 46px; background: #c7ccd4; z-index: -1; }
.wing.left { right: 100%; clip-path: polygon(100% 0, 100% 70%, 0 100%, 0 82%); }
.wing.right { left: 100%; clip-path: polygon(0 0, 0 70%, 100% 100%, 100% 82%); }
.engine { position: absolute; top: 14%; width: 12px; height: 28px; border-radius: 6px; background: #5d636c; }
.wing.left .engine { right: 16px; }
.wing.right .engine { left: 16px; }
.letters, .row { display: grid; grid-template-columns: repeat(3, 15px) 11px repeat(3, 15px) 11px repeat(3, 15px); gap: 2px; justify-content: center; align-items: center; }
.letters { margin-bottom: 4px; font-size: 10px; color: #6b7686; text-align: center; }
.row { height: var(--row-h); }
.row.over { background: rgba(80, 130, 220, 0.16); }
.row em { font-style: normal; font-size: 9px; color: #8b95a5; text-align: center; }
.seat { display: block; width: 15px; height: 19px; border-radius: 5px 5px 3px 3px; background: #c4c9d1; }
.seat.win { border: 0; padding: 0; font: 700 9px/19px sans-serif; color: #fff; background: #2f5ea8; cursor: pointer; }
.seat.win:hover, .seat.win:focus-visible { background: #4a7bd0; outline: 2px solid #fff; outline-offset: 1px; }
.seat.win[aria-checked='true'] { background: #ffd23f; color: #1a1c21; }
</style>
