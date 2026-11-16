<script setup lang="ts">
// OEMI 等級定義表（S148）：填評分的地方都放一份，照使用者給的定義與例子。
import OemiTag from './OemiTag.vue';
import { OEMI_GRADES, OEMI_META } from './review';
</script>

<template>
  <table class="oemi-guide">
    <thead><tr><th>等級</th><th>定義</th><th>例子</th></tr></thead>
    <tbody>
      <tr v-for="g in OEMI_GRADES" :key="g">
        <td><oemi-tag :grade="g" /></td>
        <td>{{ OEMI_META[g].definition }}</td>
        <td>{{ OEMI_META[g].example }}</td>
      </tr>
    </tbody>
  </table>
  <p class="oemi-guide-note">M 是正面評價，代表穩定可靠、達到期望。每個評分都要寫依據（具體事例）。</p>
</template>

<style scoped>
.oemi-guide { width: 100%; border-collapse: collapse; font-size: 13px; }
.oemi-guide th, .oemi-guide td { border: 1px solid var(--iini-border); padding: 6px 8px; text-align: left; vertical-align: top; }
.oemi-guide th { background: var(--iini-sunken); font-weight: 600; }
.oemi-guide td:first-child { white-space: nowrap; }
.oemi-guide-note { margin: 6px 0 0; font-size: 12px; color: var(--iini-text-muted); }
</style>
