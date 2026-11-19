<script setup lang="ts">
defineProps<{ show: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();
const src = `/tv-media/${encodeURIComponent('快逃.jpg')}`;
</script>

<template>
  <div v-if="show" class="pc-backdrop" @click.self="emit('close')">
    <div class="pc-frame">
      <header class="pc-bar">
        <span>電腦</span>
        <button type="button" @click="emit('close')">×</button>
      </header>
      <img class="pc-pic" :src="src" alt="快逃" />
    </div>
  </div>
</template>

<style scoped>
.pc-backdrop {
  position: absolute;
  inset: 0;
  z-index: 26;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
}

.pc-frame {
  width: min(860px, 94vw);
  background: #111;
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.45);
}

.pc-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 32px;
  padding: 0 8px 0 12px;
  background: #1e293b;
  color: #f8fafc;
  font-family: "Microsoft JhengHei", sans-serif;
}

.pc-bar button {
  width: 28px;
  height: 22px;
  border: 0;
  background: transparent;
  color: #f8fafc;
  font-size: 18px;
  cursor: pointer;
}

.pc-pic {
  display: block;
  width: 100%;
  max-height: 78vh;
  object-fit: contain;
  background: #000;
}
</style>
