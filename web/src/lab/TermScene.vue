<script setup lang="ts">
// 實驗室：終端機畫面（S246，使用者 2026-12-10：動畫照需要換，不一定都是方塊）。docker ps／logs／exec 這種「打指令、看輸出」的步驟用它：
// 視窗彈出、每一行依序出現（--i 錯開），指令行像打字一樣由左往右跑出來；前後兩步相同位置、相同內容的行沿用不重播（key 是「第幾行:內容」）；
// hl 這一步要看的那行（主色底）、dim 不重要的輸出（淡掉）；prompt 換成容器裡的提示字元（例如 / #）。
import type { TermScene } from './iso';

defineProps<{ scene: TermScene }>();
</script>

<template>
  <div class="term-stage">
    <div class="win">
      <div class="bar"><i /><i /><i /><span class="title">{{ scene.title }}</span></div>
      <TransitionGroup tag="div" name="line" class="body" appear>
        <div v-for="(l, i) in scene.lines" :key="`${i}:${l.t}`" class="line" :class="{ cmd: l.cmd, hl: l.hl, dim: l.dim }" :style="{ '--i': i, '--n': l.t.length }">
          <span v-if="l.cmd" class="ps">{{ l.prompt ?? '$' }}</span><span class="txt">{{ l.t || ' ' }}</span>
        </div>
      </TransitionGroup>
    </div>
  </div>
</template>

<style scoped>
.term-stage { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; padding: 12px; box-sizing: border-box; }
.win { width: min(100%, 640px); border: 1.6px solid var(--lab-ink); border-radius: 12px; overflow: hidden; background: var(--lab-code); box-shadow: 5px 6px 0 var(--lab-face-right); animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both; }
.bar { display: flex; align-items: center; gap: 6px; padding: 8px 12px; background: var(--lab-face-left); border-bottom: 1.6px solid var(--lab-ink); }
.bar i { width: 10px; height: 10px; border-radius: 50%; background: var(--lab-line); border: 1px solid var(--lab-muted); }
.bar i:first-child { background: var(--lab-accent); border-color: var(--lab-accent); }
.title { margin-left: 6px; font-size: 12px; font-weight: 700; color: var(--lab-muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.body { padding: 12px 0; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; line-height: 1.7; color: #e9e2da; min-height: 120px; }
.line { display: flex; padding: 0 16px; white-space: pre-wrap; overflow-wrap: anywhere; transition: background 0.4s, opacity 0.4s; } /* 長輸出換行，不切掉 */
.line.cmd { color: #fff; font-weight: 600; }
.ps { flex: none; color: #f0a08f; margin-right: 8px; }
.line.hl { background: rgba(217, 96, 74, 0.32); }
.line.dim { opacity: 0.45; }
/* 一行一行出現；指令行另外由左往右揭開（steps 像打字；換行的長指令也適用） */
.line-enter-active { transition: opacity 0.25s; transition-delay: calc(var(--i) * 140ms + 200ms); }
.line-enter-from { opacity: 0; }
.line-enter-active.cmd .txt { animation: type calc(min(var(--n), 60) * 28ms) steps(min(var(--n), 60)) both; animation-delay: calc(var(--i) * 140ms + 200ms); }
.line-leave-active { display: none; }
@keyframes type { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
@keyframes pop { from { opacity: 0; transform: translateY(10px) scale(0.94); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .win, .line-enter-active.cmd .txt { animation: none; }
  .line-enter-active, .line { transition: none; }
}
</style>
