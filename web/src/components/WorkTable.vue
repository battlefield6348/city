<script setup lang="ts" generic="T extends { key: string }">
import { NSpin } from 'naive-ui';
import './workTable.css';
export interface WorkColumn { key: string; title: string; width?: string; align?: 'left' | 'center'; fixed?: boolean }
defineProps<{ columns: WorkColumn[]; rows: T[]; loading?: boolean; minWidth?: number; empty?: string }>();
</script>
<template>
  <n-spin :show="loading">
    <p class="work-table-mobile-hint">表格可左右滑動，查看其他欄位。</p>
    <div class="work-table-scroll" tabindex="0" aria-label="工作表格，可左右捲動">
      <div class="work-table" role="table" :style="{ minWidth: `${minWidth ?? 680}px` }">
        <div class="work-table-row work-table-head table-grid" role="row" :style="{ gridTemplateColumns: columns.map(c => c.width ?? 'minmax(0, 1fr)').join(' ') }">
          <div v-for="column in columns" :key="column.key" role="columnheader" class="table-cell" :class="{ 'table-fixed': column.fixed, 'table-center': column.align === 'center' }"><slot name="header" :column="column">{{ column.title }}</slot></div>
        </div>
        <div v-if="!rows.length" class="work-table-row table-empty" role="row"><div role="cell">{{ empty ?? '沒有符合的工單' }}</div></div>
        <div v-for="row in rows" :key="row.key" class="work-table-row table-grid" role="row" :data-key="row.key" :style="{ gridTemplateColumns: columns.map(c => c.width ?? 'minmax(0, 1fr)').join(' ') }">
          <div v-for="column in columns" :key="column.key" role="cell" class="table-cell" :class="{ 'table-fixed': column.fixed, 'table-center': column.align === 'center' }"><slot name="cell" :column="column" :row="row" /></div>
        </div>
      </div>
    </div>
  </n-spin>
</template>
<style scoped>
.work-table-mobile-hint { display: none; }
@media (max-width: 700px) { .work-table-mobile-hint { display: block; margin: 0 0 8px; color: var(--iini-text-muted); font-size: 12px; } }
.table-grid { display: grid; gap: 8px; align-items: center; }
.table-cell { min-width: 0; overflow-wrap: anywhere; }
.table-center { text-align: center; }
.table-fixed { position: sticky; left: 0; z-index: 1; background: var(--iini-page); }
.work-table-head .table-fixed, .work-table-row:hover .table-fixed { background: var(--iini-sunken); }
.table-empty { display: flex; align-items: center; justify-content: center; color: var(--iini-text-muted); }
</style>
