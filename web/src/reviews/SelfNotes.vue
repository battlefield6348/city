<script setup lang="ts">
// 自評的「三、其他」（S150）：困難與支援、做得好、可以更好、想發展的方向，都是不評分的條列。
import type { ReviewSelf } from '@/api/reviews';
import BulletList from './BulletList.vue';
import { NOTE_LISTS } from './review';

const props = defineProps<{ self: ReviewSelf; readonly?: boolean }>();
const emit = defineEmits<{ 'update:self': [ReviewSelf] }>();
const [difficulties, didWell, couldImprove, direction] = NOTE_LISTS;
</script>

<template>
  <section class="rv-section">
    <h3>三、困難、自評與發展方向</h3>
    <p class="rv-hint">條列即可，每點一行，按「＋ 新增一點」再加；這幾項不評分。</p>
    <div class="rv-field">
      {{ difficulties!.label }}
      <bullet-list :items="self.difficulties" :readonly="readonly" testid="notes-difficulties" @update:items="(v: string[]) => emit('update:self', { ...props.self, difficulties: v })" />
    </div>
    <div class="rv-two">
      <div class="rv-field">
        {{ didWell!.label }}
        <bullet-list :items="self.did_well" :readonly="readonly" testid="notes-did_well" @update:items="(v: string[]) => emit('update:self', { ...props.self, did_well: v })" />
      </div>
      <div class="rv-field">
        {{ couldImprove!.label }}
        <bullet-list :items="self.could_improve" :readonly="readonly" testid="notes-could_improve" @update:items="(v: string[]) => emit('update:self', { ...props.self, could_improve: v })" />
      </div>
    </div>
    <div class="rv-field">
      {{ direction!.label }}
      <bullet-list :items="self.direction" :readonly="readonly" testid="notes-direction" @update:items="(v: string[]) => emit('update:self', { ...props.self, direction: v })" />
    </div>
    <!-- 頁面放這一區的附件（S151） -->
    <slot />
  </section>
</template>

<style scoped src="./reviewForm.css"></style>
