<script setup lang="ts">
import { computed } from 'vue';
import { colorOf } from '@/city/userColors';
import { usePeopleStore } from '@/stores/people';
const props = defineProps<{ personId: number | null; label?: string }>();
const people = usePeopleStore();
const color = computed(() => props.personId === null ? 'var(--iini-text-muted)' : colorOf({
  id: props.personId,
  color: people.people.find((p) => p.id === props.personId)?.color ?? null
}));
</script>

<template>
  <span class="person-label" :data-person-id="personId">
    <span class="person-dot" :style="{ backgroundColor: color }" aria-hidden="true" />
    <span class="person-name" :title="label ?? people.nameOf(personId)">{{ label ?? people.nameOf(personId) }}</span>
  </span>
</template>

<style scoped>
.person-label { display: inline-flex; align-items: center; gap: 7px; max-width: 100%; min-width: 0; vertical-align: middle; }
.person-dot { width: 12px; height: 12px; flex: 0 0 12px; box-sizing: border-box; border-radius: 50%; border: 1px solid var(--iini-border); }
.person-name { min-width: 0; flex: 1 1 auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
