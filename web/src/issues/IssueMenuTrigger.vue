<script setup lang="ts">
import { useThemeVars } from 'naive-ui';
const themeVars = useThemeVars();
defineProps<{ disabled?: boolean; open?: boolean; label: string }>();
</script>
<template>
  <button type="button" class="issue-menu-trigger" :disabled="disabled" :aria-label="label" :aria-expanded="open" aria-haspopup="menu" @click.stop>
    <slot />
    <svg class="chevron" :style="{ color: themeVars.iconColor }" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M3.14645 5.64645C3.34171 5.45118 3.65829 5.45118 3.85355 5.64645L8 9.79289L12.1464 5.64645C12.3417 5.45118 12.6583 5.45118 12.8536 5.64645C13.0488 5.84171 13.0488 6.15829 12.8536 6.35355L8.35355 10.8536C8.15829 11.0488 7.84171 11.0488 7.64645 10.8536L3.14645 6.35355C2.95118 6.15829 2.95118 5.84171 3.14645 5.64645Z" /></svg>
  </button>
</template>
<style scoped>
.issue-menu-trigger {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  min-height: 28px;
  padding: 2px 5px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  white-space: nowrap;
}
.issue-menu-trigger:hover,
.issue-menu-trigger[aria-expanded="true"] { background: var(--iini-sunken); }
.issue-menu-trigger:focus-visible { outline: 2px solid var(--iini-accent); outline-offset: 1px; }
.issue-menu-trigger:disabled { opacity: .6; cursor: wait; }
.chevron { width: 16px; height: 16px; flex: 0 0 16px; }
</style>
