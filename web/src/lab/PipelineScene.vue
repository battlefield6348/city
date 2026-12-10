<script setup lang="ts">
// 實驗室：GitLab pipeline 畫面（S247，分享 06）。一欄一個階段、一格一個 job，顏色與圖示照 GitLab（綠勾通過、紅叉失敗、藍色轉圈執行中、灰 ▶ 手動、淡掉的略過）。
// 換步驟時元件沿用，同一格換狀態用顏色過場、圖示彈一下；欄依序彈出；hl 那格外圈一直擴散。
// pickable（練習）：每格是按鈕，點了 emit pick 給外面顯示 log，picked 那格加框。
import type { JobState, PipeScene } from './iso';

defineProps<{ scene: PipeScene; pickable?: boolean; picked?: string }>();
const emit = defineEmits<{ pick: [id: string] }>();
const ICON: Record<JobState, string> = { passed: '✓', failed: '✕', running: '', pending: '', manual: '▶', skipped: '»' };
const STATE: Record<JobState, string> = { passed: '通過', failed: '失敗', running: '執行中', pending: '等待中', manual: '手動', skipped: '略過' };
</script>

<template>
  <div class="pipe-stage">
    <div class="pipe">
      <div class="head">
        <span class="ref"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="4" cy="3.5" r="1.8" /><circle cx="4" cy="12.5" r="1.8" /><circle cx="12" cy="5.5" r="1.8" /><path d="M4 5.3v5.4M12 7.3c0 2.5-4 2.5-7 4" /></svg>{{ scene.ref }}</span>
        <Transition name="fade" mode="out-in"><span v-if="scene.note" :key="scene.note" class="note">{{ scene.note }}</span></Transition>
      </div>
      <TransitionGroup tag="div" name="col" class="cols" appear>
        <section v-for="(st, i) in scene.stages" :key="st.name" class="col" :style="{ '--i': i }">
          <h5>{{ st.name }}</h5>
          <component
            :is="pickable ? 'button' : 'div'"
            v-for="j in st.jobs"
            :key="j.id"
            :type="pickable ? 'button' : undefined"
            class="job"
            :class="[j.state, { hl: j.hl, picked: picked === j.id }]"
            :aria-label="`${j.name}：${STATE[j.state]}`"
            @click="pickable && emit('pick', j.id)"
          >
            <Transition name="icon" mode="out-in"><span :key="j.state" class="ic" aria-hidden="true">{{ ICON[j.state] }}</span></Transition>
            <span class="name">{{ j.name }}</span>
          </component>
        </section>
      </TransitionGroup>
      <div class="legend" aria-hidden="true">
        <span v-for="s in (['passed', 'failed', 'running', 'manual', 'skipped'] as const)" :key="s" class="lg" :class="s"><span class="ic">{{ ICON[s] }}</span>{{ STATE[s] }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.pipe-stage { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; padding: 12px; box-sizing: border-box; --ok: #2f9e5e; --bad: #d6402f; --run: #2f7fd6; }
.pipe { width: min(100%, 680px); border: 1.6px solid var(--lab-ink); border-radius: 12px; background: var(--lab-card); box-shadow: 5px 6px 0 var(--lab-face-right); padding: 14px 18px 12px; animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
.ref { display: inline-flex; align-items: center; gap: 6px; font: 600 13px ui-monospace, SFMono-Regular, Menlo, monospace; padding: 3px 10px; border-radius: 6px; background: var(--lab-zone); border: 1px solid var(--lab-line); }
.ref svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.4; }
.note { font-size: 13px; color: var(--lab-muted); }
.cols { display: flex; gap: 34px; overflow-x: auto; padding: 4px 4px 8px; }
.col { position: relative; flex: none; display: flex; flex-direction: column; gap: 8px; min-width: 128px; }
.col + .col::before { content: ''; position: absolute; left: -34px; width: 34px; top: 45px; border-top: 2px solid var(--lab-line); } /* 欄跟欄之間的線，對齊第一格中間 */
h5 { margin: 0 0 2px; font-size: 12px; letter-spacing: 0.06em; color: var(--lab-muted); text-transform: none; }
.job {
  display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 6px; border-radius: 999px; border: 1.6px solid var(--lab-line); background: var(--lab-bg);
  font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--lab-ink); text-align: left; position: relative;
  transition: border-color 0.4s, opacity 0.4s, box-shadow 0.3s;
}
button.job { cursor: pointer; }
button.job:hover { border-color: var(--lab-ink); }
button.job:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 2px; }
.job.picked { box-shadow: 0 0 0 3px var(--lab-accent-soft); border-color: var(--lab-accent); }
.ic { flex: none; width: 20px; height: 20px; border-radius: 50%; display: inline-grid; place-items: center; font: 700 11px system-ui, sans-serif; color: #fff; background: var(--lab-muted); box-sizing: border-box; transition: background 0.4s; }
.passed .ic { background: var(--ok); }
.failed .ic { background: var(--bad); }
.failed.job { border-color: var(--bad); }
.running .ic { background: none; border: 2.5px solid var(--run); border-right-color: transparent; animation: spin 0.9s linear infinite; }
.pending .ic { background: none; border: 2px dashed var(--lab-muted); }
.manual .ic { font-size: 9px; }
.skipped.job { opacity: 0.5; border-style: dashed; }
.job.hl::after { content: ''; position: absolute; inset: -2px; border-radius: inherit; border: 2px solid var(--lab-accent); animation: ring 1.6s ease-out infinite; pointer-events: none; }
.legend { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--lab-line); font-size: 12px; color: var(--lab-muted); }
.lg { display: inline-flex; align-items: center; gap: 5px; }
.lg .ic { width: 15px; height: 15px; font-size: 9px; }
.lg.manual .ic { font-size: 7px; }
.lg.skipped { opacity: 0.6; }
.col-enter-active { transition: opacity 0.35s, transform 0.35s cubic-bezier(0.34, 1.56, 0.64, 1); transition-delay: calc(var(--i) * 160ms + 150ms); }
.col-enter-from { opacity: 0; transform: translateY(10px); }
.col-leave-active { display: none; }
.icon-enter-active { transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1); }
.icon-enter-from { transform: scale(0.3); }
.icon-leave-active { transition: transform 0.12s; }
.icon-leave-to { transform: scale(0.3); }
.fade-enter-active, .fade-leave-active { transition: opacity 0.25s; }
.fade-enter-from, .fade-leave-to { opacity: 0; }
@keyframes spin { to { transform: rotate(360deg); } }
@keyframes ring { from { opacity: 0.9; transform: scale(1); } to { opacity: 0; transform: scale(1.12, 1.4); } }
@keyframes pop { from { opacity: 0; transform: translateY(10px) scale(0.94); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .pipe, .job.hl::after { animation: none; }
  .running .ic { animation-duration: 3s; }
  .col-enter-active, .icon-enter-active, .icon-leave-active { transition: none; }
}
</style>
