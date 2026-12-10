<script setup lang="ts">
// 實驗室：資料表（S193，使用者 2026-11-26：照情境換呈現方式；SQL 一步一步篩資料用表格比方塊直覺）。跟斜角方塊同一套風格與節奏：
// 表格彈出、列一列一列進來；換順序的列滑到新位置（TransitionGroup 的 move）；out＝被 WHERE 濾掉（劃線、淡掉）、cut＝被 LIMIT 截掉（上方一條虛線）、
// focus＝結果；hideCols 收起來的欄位寬度縮成 0；hlCol 那一欄用主色底；badge 是這一步的子句。
import type { TableScene } from './iso';

defineProps<{ scene: TableScene }>();
</script>

<template>
  <div class="table-stage">
    <div class="sheet">
      <div class="sheet-head">
        <span class="name"><svg v-if="!scene.plain" viewBox="0 0 16 16" aria-hidden="true"><ellipse cx="8" cy="4" rx="5.5" ry="2" /><path d="M2.5 4v8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2V4M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2" /></svg>{{ scene.name }}</span>
        <Transition name="badge" mode="out-in"><span v-if="scene.badge" :key="scene.badge" class="badge">{{ scene.badge }}</span></Transition>
      </div>
      <table>
        <thead>
          <tr>
            <th v-for="c in scene.columns" :key="c.key" :class="{ gone: scene.hideCols?.includes(c.key), hl: scene.hlCol === c.key }"><div class="cell">{{ c.label }}</div></th>
          </tr>
        </thead>
        <TransitionGroup tag="tbody" name="row" appear>
          <tr v-for="(r, i) in scene.rows" :key="r.id" :class="[r.state, { first: r.state === 'cut' && scene.rows[i - 1]?.state !== 'cut' }]" :style="{ '--i': i }">
            <td v-for="c in scene.columns" :key="c.key" :class="{ gone: scene.hideCols?.includes(c.key), hl: scene.hlCol === c.key }"><div class="cell">{{ r.cells[c.key] }}</div></td>
          </tr>
        </TransitionGroup>
      </table>
    </div>
  </div>
</template>

<style scoped>
.table-stage { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; padding: 12px; box-sizing: border-box; }
.sheet { border: 1.6px solid var(--lab-ink); border-radius: 12px; background: var(--lab-card); box-shadow: 5px 6px 0 var(--lab-face-right); overflow: hidden; animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both; max-width: 100%; }
.sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 14px; border-bottom: 1.6px solid var(--lab-ink); background: var(--lab-face-left); }
.name { display: inline-flex; align-items: center; gap: 6px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
.name svg { width: 16px; height: 16px; fill: none; stroke: var(--lab-ink); stroke-width: 1.4; }
.badge { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; font-weight: 600; padding: 3px 10px; border-radius: 6px; background: var(--lab-accent); color: #fff; }
.badge-enter-active { animation: pop 0.42s cubic-bezier(0.34, 1.56, 0.64, 1); }
.badge-leave-active { transition: opacity 0.15s; }
.badge-leave-to { opacity: 0; }
table { border-collapse: collapse; font-size: 14px; }
th, td { padding: 0; border-bottom: 1px solid var(--lab-line); text-align: left; transition: background 0.4s; }
.cell { padding: 9px 16px; max-width: 200px; white-space: nowrap; overflow: hidden; transition: max-width 0.5s cubic-bezier(0.4, 0, 0.2, 1), padding 0.5s, opacity 0.3s; }
th { font-size: 12px; letter-spacing: 0.06em; color: var(--lab-muted); font-weight: 700; }
.gone .cell { max-width: 0; padding-left: 0; padding-right: 0; opacity: 0; }
th.hl { color: var(--lab-accent); }
td.hl { background: var(--lab-accent-soft); font-weight: 700; }
td { font-variant-numeric: tabular-nums; }
tr.out td { opacity: 0.4; }
tr.out .cell { text-decoration: line-through; text-decoration-color: var(--lab-accent); text-decoration-thickness: 2px; }
tr.cut td { opacity: 0.3; }
tr.cut.first td { border-top: 2px dashed var(--lab-accent); }
tr.focus td:first-child { box-shadow: inset 4px 0 0 var(--lab-accent); }
/* 列：一列一列進來、換位置滑過去、被移掉的淡出 */
.row-enter-active { transition: opacity 0.4s, transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1); transition-delay: calc(var(--i) * 70ms + 150ms); }
.row-enter-from { opacity: 0; transform: translateY(-10px); }
.row-move { transition: transform 0.65s cubic-bezier(0.4, 0, 0.2, 1); }
.row-leave-active { transition: opacity 0.3s; position: absolute; }
.row-leave-to { opacity: 0; }
@keyframes pop { from { opacity: 0; transform: translateY(10px) scale(0.94); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .sheet, .badge-enter-active { animation: none; }
  .row-enter-active, .row-move, .row-leave-active, .cell { transition: none; }
}
</style>
