<script setup lang="ts">
// 改裝展示畫面（S201 面板；S224 2026-12-01 使用者附賽車遊戲改裝畫面：展示鏡頭繞車、左邊類別、右邊選項、‹ › 換車款）。
// 展廳轉盤旁按 E 打開；點了馬上預覽在轉盤上那台（只有自己看得到），每款車各存一份（carMod.ts，存在這台電腦），
// 儲存後這款變成我的車；取消或 Esc 不存。鏡頭在場景（拖曳畫面繞著車轉）。
import { computed, reactive, ref, watch } from 'vue';
import { MY_VEHICLES } from './myVehicle';
import { CAMBERS, HEIGHTS, LIGHTS, NEON_FX, NEONS, PAINTS, RIM_STYLES, RIMS, SPOILERS, STOCK_MOD, TINTS, WHEEL_SIZES, sameMod, type CarMod } from './carMod';

const props = defineProps<{ mods: Record<string, CarMod>; vehicle: string }>();
const emit = defineEmits<{ preview: [vehicle: string, mod: CarMod]; save: [vehicle: string, mod: CarMod]; close: [] }>();

const list = MY_VEHICLES;
const index = ref(Math.max(0, list.findIndex((v) => v.name === props.vehicle)));
const current = computed(() => list[index.value]!);
// 每款各一份草稿（換車款再換回來，剛剛改的還在）
const drafts = reactive<Record<string, CarMod>>({});
const saved = (name: string): CarMod => ({ ...STOCK_MOD, ...(props.mods[name] ?? {}) });
// 要回傳 reactive 那份（drafts[name]），不能用 ??= 的回傳值（那是原始物件，改了不會觸發預覽）
const draftOf = (name: string) => {
  if (!drafts[name]) drafts[name] = saved(name);
  return drafts[name]!;
};
const draft = computed(() => draftOf(current.value.name));
watch([index, draft], () => emit('preview', current.value.name, { ...draft.value }), { deep: true, immediate: true });

const step = (d: number) => (index.value = (index.value + d + list.length) % list.length);

type Tab = 'paint' | 'rim' | 'stance' | 'aero' | 'light' | 'glass' | 'neon';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'paint', label: '車身', icon: '🎨' },
  { key: 'rim', label: '輪框', icon: '⚙️' },
  { key: 'stance', label: '懸吊', icon: '🛞' },
  { key: 'aero', label: '空力', icon: '🏁' },
  { key: 'light', label: '燈光', icon: '💡' },
  { key: 'glass', label: '車窗', icon: '🪟' },
  { key: 'neon', label: '霓虹', icon: '✨' }
];
const tab = ref<Tab>('paint');
// 兩輪的（摩托車、NSR）模型是一整塊：輪框、懸吊、空力沒作用（S224 審查），只留車身、燈光、車窗、霓虹
const TWO_WHEEL = ['motorcycle', 'nsr250r'];
const tabs = computed(() => (TWO_WHEEL.includes(current.value.name) ? TABS.filter((t) => !['rim', 'stance', 'aero'].includes(t.key)) : TABS));
watch(tabs, (ts) => { if (!ts.some((t) => t.key === tab.value)) tab.value = 'paint'; });
const dirty = computed(() => !sameMod(draft.value, saved(current.value.name)) || current.value.name !== props.vehicle);
</script>

<template>
  <div class="car-mod" role="dialog" aria-label="改裝我的車" data-testid="car-mod">
    <div class="car-mod-top">
      <button type="button" class="arrow" aria-label="上一款" data-testid="car-mod-prev" @click="step(-1)">‹</button>
      <div class="car-name">
        <div class="car-name-label">{{ current.label }}</div>
        <div class="car-name-sub">{{ index + 1 }} / {{ list.length }} · 拖曳畫面繞著車看</div>
      </div>
      <button type="button" class="arrow" aria-label="下一款" data-testid="car-mod-next" @click="step(1)">›</button>
    </div>

    <nav class="car-mod-tabs" aria-label="改裝類別">
      <button v-for="t in tabs" :key="t.key" type="button" class="tab" :class="{ on: tab === t.key }" :data-testid="`car-mod-tab-${t.key}`" @click="tab = t.key">
        <span class="tab-icon" aria-hidden="true">{{ t.icon }}</span>{{ t.label }}
      </button>
    </nav>

    <section class="car-mod-panel">
      <template v-if="tab === 'paint'">
        <div class="group-label">車身烤漆</div>
        <div class="swatches">
          <button type="button" class="chip" :class="{ picked: !draft.paint }" data-testid="car-mod-paint-stock" @click="draft.paint = null">原廠</button>
          <button v-for="p in PAINTS" :key="p.hex" type="button" class="swatch" :class="{ picked: draft.paint === p.hex }" :title="p.name" :aria-label="p.name" :style="{ background: p.hex }" :data-testid="`car-mod-paint-${p.hex.slice(1)}`" @click="draft.paint = p.hex" />
        </div>
      </template>
      <template v-else-if="tab === 'rim'">
        <div class="group-label">輪框造型</div>
        <div class="chips">
          <button v-for="r in RIM_STYLES" :key="r.value" type="button" class="chip" :class="{ picked: draft.rimStyle === r.value }" :data-testid="`car-mod-rimstyle-${r.value}`" @click="draft.rimStyle = r.value">{{ r.name }}</button>
        </div>
        <div class="group-label">輪框顏色{{ draft.rimStyle !== 'stock' ? '（只有原廠輪框能換色）' : '' }}</div>
        <div class="swatches" :class="{ off: draft.rimStyle !== 'stock' }">
          <button type="button" class="chip" :class="{ picked: !draft.rim }" data-testid="car-mod-rim-stock" @click="draft.rim = null">原廠</button>
          <button v-for="r in RIMS" :key="r.hex" type="button" class="swatch" :class="{ picked: draft.rim === r.hex }" :title="r.name" :aria-label="r.name" :style="{ background: r.hex }" :data-testid="`car-mod-rim-${r.hex.slice(1)}`" @click="draft.rim = r.hex" />
        </div>
        <div class="group-label">輪框尺寸</div>
        <div class="chips">
          <button v-for="w in WHEEL_SIZES" :key="w.value" type="button" class="chip" :class="{ picked: draft.wheel === w.value }" :data-testid="`car-mod-wheel-${w.value}`" @click="draft.wheel = w.value">{{ w.name }}</button>
        </div>
      </template>
      <template v-else-if="tab === 'stance'">
        <div class="group-label">車身高度</div>
        <div class="chips">
          <button v-for="h in HEIGHTS" :key="h.value" type="button" class="chip" :class="{ picked: draft.height === h.value }" :data-testid="`car-mod-height-${h.value}`" @click="draft.height = h.value">{{ h.name }}</button>
        </div>
        <div class="group-label">外傾角（八字）</div>
        <div class="chips">
          <button v-for="c in CAMBERS" :key="c.value" type="button" class="chip" :class="{ picked: draft.camber === c.value }" :data-testid="`car-mod-camber-${c.value}`" @click="draft.camber = c.value">{{ c.name }}</button>
        </div>
      </template>
      <template v-else-if="tab === 'aero'">
        <div class="group-label">尾翼</div>
        <div class="chips">
          <button v-for="sp in SPOILERS" :key="sp.name" type="button" class="chip" :class="{ picked: draft.spoiler === sp.value }" :data-testid="`car-mod-spoiler-${sp.value ?? 'none'}`" @click="draft.spoiler = sp.value">{{ sp.name }}</button>
        </div>
        <p class="note">尾翼跟車身同色，沒有烤漆是碳纖黑。</p>
      </template>
      <template v-else-if="tab === 'light'">
        <div class="group-label">大燈顏色</div>
        <div class="chips">
          <button v-for="l in LIGHTS" :key="l.name" type="button" class="chip" :class="{ picked: draft.light === l.hex }" :data-testid="`car-mod-light-${l.hex?.slice(1) ?? 'stock'}`" @click="draft.light = l.hex">
            <span v-if="l.hex" class="dot" :style="{ background: l.hex }" />{{ l.name }}
          </button>
        </div>
      </template>
      <template v-else-if="tab === 'glass'">
        <div class="group-label">隔熱紙</div>
        <div class="chips">
          <button v-for="t in TINTS" :key="t.value" type="button" class="chip" :class="{ picked: draft.tint === t.value }" :data-testid="`car-mod-tint-${t.value}`" @click="draft.tint = t.value">{{ t.name }}</button>
        </div>
      </template>
      <template v-else>
        <div class="group-label">底盤霓虹燈</div>
        <div class="swatches">
          <button type="button" class="chip" :class="{ picked: !draft.neon }" data-testid="car-mod-neon-off" @click="draft.neon = null">關</button>
          <button v-for="n in NEONS" :key="n.hex" type="button" class="swatch" :class="{ picked: draft.neon === n.hex }" :title="n.name" :aria-label="n.name" :style="{ background: n.hex, boxShadow: `0 0 8px ${n.hex}` }" :data-testid="`car-mod-neon-${n.hex.slice(1)}`" @click="draft.neon = n.hex" />
        </div>
        <div class="group-label">效果</div>
        <div class="chips">
          <button v-for="f in NEON_FX" :key="f.value" type="button" class="chip" :class="{ picked: draft.neonFx === f.value }" :disabled="!draft.neon" :data-testid="`car-mod-fx-${f.value}`" @click="draft.neonFx = f.value">{{ f.name }}</button>
        </div>
      </template>
      <p class="note">只有你自己看得到。儲存後這款就是你的車，按 C 叫出來也是這個樣子。</p>
    </section>

    <div class="car-mod-actions">
      <button type="button" class="btn" data-testid="car-mod-reset" @click="Object.assign(draft, STOCK_MOD)">回原廠</button>
      <span class="spacer" />
      <button type="button" class="btn" data-testid="car-mod-cancel" @click="emit('close')">取消（Esc）</button>
      <button type="button" class="btn primary" :disabled="!dirty" data-testid="car-mod-save" @click="emit('save', current.name, { ...draft })">儲存</button>
    </div>
  </div>
</template>

<style scoped>
/* 城市 HUD：固定深底白字（不跟深淺主題）。中間留給車：上方車款列置中、類別在左、選項在右、按鈕在右下 */
.car-mod { position: absolute; inset: 0; pointer-events: none; z-index: 5; color: #f3f4f6; }
.car-mod > * { pointer-events: auto; }
.car-mod-top {
  position: absolute; top: 52px; left: 50%; transform: translateX(-50%);
  display: flex; align-items: center; gap: 10px; padding: 6px 10px; border-radius: 12px;
  background: linear-gradient(90deg, rgba(16, 18, 24, 0.2), rgba(16, 18, 24, 0.85), rgba(16, 18, 24, 0.2));
}
.arrow { width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.35); background: rgba(255, 255, 255, 0.08); color: #fff; font-size: 24px; line-height: 1; cursor: pointer; }
.arrow:hover { background: rgba(255, 255, 255, 0.18); }
.car-name { min-width: 180px; text-align: center; }
.car-name-label { font-size: 18px; font-weight: 700; letter-spacing: 1px; }
.car-name-sub { font-size: 11px; color: #cbd5e1; }
.car-mod-tabs {
  position: absolute; left: 16px; top: 50%; transform: translateY(-50%);
  display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 12px; background: rgba(16, 18, 24, 0.82);
}
.tab { display: flex; flex-direction: column; align-items: center; gap: 2px; width: 64px; padding: 8px 4px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: #e5e7eb; font-size: 12px; cursor: pointer; }
.tab-icon { font-size: 18px; }
.tab.on { background: linear-gradient(135deg, #c8102e, #8a0b20); border-color: #ff5a6e; color: #fff; }
.tab:focus-visible, .chip:focus-visible, .swatch:focus-visible, .btn:focus-visible, .arrow:focus-visible { outline: 2px solid #93c5fd; outline-offset: 1px; }
.car-mod-panel {
  position: absolute; right: 16px; top: 50%; transform: translateY(-50%);
  width: 280px; max-width: calc(100% - 140px); padding: 14px 16px; border-radius: 12px; background: rgba(16, 18, 24, 0.86); box-shadow: 0 6px 24px rgba(0, 0, 0, 0.4);
}
.group-label { font-size: 13px; margin: 4px 0 8px; color: #e5e7eb; }
.swatches.off { opacity: 0.35; pointer-events: none; }
.swatches, .chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
.swatch { width: 28px; height: 28px; border-radius: 6px; border: 2px solid rgba(255, 255, 255, 0.25); cursor: pointer; padding: 0; }
.chip { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.25); background: #374151; color: #f3f4f6; font-size: 12px; cursor: pointer; }
.chip:disabled { opacity: 0.4; cursor: default; }
.dot { width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 6px currentColor; }
.swatch.picked, .chip.picked { border-color: #fbbf24; outline: 2px solid #fbbf24; outline-offset: 1px; }
.note { margin: 6px 0 0; font-size: 11px; color: #94a3b8; line-height: 1.5; }
.car-mod-actions { position: absolute; right: 16px; bottom: 20px; display: flex; gap: 8px; width: 312px; max-width: calc(100% - 32px); }
.spacer { flex: 1; }
.btn { padding: 7px 14px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.3); background: rgba(16, 18, 24, 0.85); color: #f3f4f6; cursor: pointer; font-size: 13px; }
.btn.primary { background: #c8102e; border-color: #c8102e; font-weight: 700; }
.btn:disabled { opacity: 0.5; cursor: default; }
@media (max-width: 640px) {
  .car-mod-tabs { top: auto; bottom: 70px; transform: none; flex-direction: row; left: 8px; right: 8px; overflow-x: auto; }
  .car-mod-panel { top: 70px; transform: none; right: 8px; left: 8px; width: auto; max-width: none; }
}
</style>
