<script setup lang="ts">
import type { Post } from './localMoment';
defineProps<{ post: Post }>();
defineEmits<{ vote: [option: number] }>();
</script>
<template>
  <div v-if="post.images?.length" class="photos" :class="{ multiple: post.images.length > 1 }">
    <img v-for="(src,i) in post.images" :key="src" :src="src" :alt="`${post.body.slice(0,32)} · 照片 ${i+1}`" loading="lazy">
  </div>
  <div v-if="post.poll?.length" class="poll" aria-label="貼文投票">
    <button v-for="(option,i) in post.poll" :key="option" type="button" :aria-pressed="post.vote===i" @click="$emit('vote',i)">{{ post.vote===i ? '✓ ' : '' }}{{ option }}</button>
    <small>{{ post.vote === undefined ? 0 : 1 }} 票</small>
  </div>
</template>
<style scoped>
.photos{display:flex;gap:5px;overflow-x:auto;scroll-snap-type:x mandatory;border-radius:12px}.photos img{width:100%;height:auto;align-self:start;flex:0 0 100%;scroll-snap-align:start;min-width:0}.multiple img{width:84%;flex-basis:84%}small,.review{font-size:11px;color:var(--secondary)}.poll{display:grid;gap:5px;margin-top:8px}.poll button{background:var(--panel);border:1px solid var(--rule);border-radius:9px;padding:8px;color:var(--ink);font:inherit;text-align:left;cursor:pointer}.poll button[aria-pressed=true]{border-color:var(--accent);color:var(--accent)}
</style>
