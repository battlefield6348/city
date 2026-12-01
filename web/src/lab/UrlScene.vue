<script setup lang="ts">
// 實驗室：網址列（S193，使用者 2026-11-26 說網址拆解不適合用方塊）。跟斜角方塊同一套風格與節奏：
// 網址列先彈出來 → 拆開（split）或合起來（join）→ 底下的括號一條一條畫出來 → 名字標籤依序彈出。
// focus 那塊用主色斜線底；ghost 是網址上看不到但存在的（例如 https 預設的 :443），用虛線框。
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { tryUrl, type UrlScene } from './iso';

const props = defineProps<{ scene: UrlScene }>();
// 有標籤的幾塊一上一下交錯（第 1、3…塊的標籤往下多一層），相鄰的短塊（:443、/）說明才不會疊在一起
const level = (i: number) => parts.value.slice(0, i).filter((p) => p.label).length % 2;
// 最左、最右那塊的說明往內對齊，不然會超出畫布被切掉
const edge = (i: number) => { const l = parts.value.map((p, k) => (p.label ? k : -1)).filter((k) => k >= 0); return i === l[0] ? 'edge-l' : i === l[l.length - 1] ? 'edge-r' : ''; };
// play：自己換協定／主機／埠號（使用者 2026-12-01），role 那幾塊照 tryUrl 改字與說明
const proto = ref<'http' | 'https'>('https');
const host = ref<'domain' | 'ip'>('domain');
const port = ref('');
const domain = computed(() => props.scene.parts.find((p) => p.role === 'host')?.text ?? '');
const tried = computed(() => tryUrl(proto.value, host.value, port.value, domain.value));
const parts = computed(() => props.scene.play ? props.scene.parts.map((p) => p.role ? { ...p, ...tried.value[p.role] } : p) : props.scene.parts);
const split = ref(false); // 現在是拆開的嗎
const shown = ref(false); // 括號與標籤出來了沒
let timers: ReturnType<typeof setTimeout>[] = [];
const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function play() {
  timers.forEach(clearTimeout);
  const join = props.scene.mode === 'join';
  if (reduce) { split.value = !join; shown.value = true; return; }
  split.value = join; // join 從拆開開始、split 從完整一條開始
  shown.value = join;
  timers = [setTimeout(() => { split.value = !join; }, 450), setTimeout(() => { shown.value = true; }, join ? 0 : 750)];
}
onMounted(play);
watch(() => props.scene, () => { proto.value = 'https'; host.value = 'domain'; port.value = ''; play(); });
onBeforeUnmount(() => timers.forEach(clearTimeout));
</script>

<template>
  <div class="url-stage" :class="{ split, shown }">
    <div class="bar">
      <span class="dots" aria-hidden="true"><i /><i /><i /></span>
      <svg class="lock" :class="{ off: scene.play && !tried.lock }" viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5 7V5a3 3 0 0 1 6 0v2" /></svg>
      <span class="parts">
        <span v-for="(p, i) in parts" :key="`${i}:${p.role ?? p.text}`" class="part" :class="[edge(i), { focus: p.focus, ghost: p.ghost, labelled: !!p.label }]" :style="{ '--i': i, '--lv': level(i) }">
          <span class="txt">{{ p.text }}</span>
          <template v-if="p.label">
            <span class="brace" />
            <span class="stem" />
            <span class="below">
              <span class="pill">{{ p.label }}</span>
              <span v-if="p.note" class="note">{{ p.note }}</span>
            </span>
          </template>
        </span>
      </span>
    </div>
    <p v-if="scene.caption && !scene.play" class="caption">{{ scene.caption }}</p>
    <div v-else-if="scene.play" class="try">
      <div class="ctrls">
        <span class="seg" role="group" aria-label="協定"><button v-for="v in (['https', 'http'] as const)" :key="v" type="button" :class="{ on: proto === v }" @click="proto = v">{{ v }}</button></span>
        <span class="seg" role="group" aria-label="主機"><button type="button" :class="{ on: host === 'domain' }" @click="host = 'domain'">網域</button><button type="button" :class="{ on: host === 'ip' }" @click="host = 'ip'">IP</button></span>
        <label class="port">埠號 <input v-model="port" inputmode="numeric" maxlength="5" :placeholder="proto === 'https' ? '443' : '80'" /></label>
      </div>
      <p class="href"><code>{{ tried.href }}</code></p>
      <p class="caption" :class="{ warn: tried.warn }">{{ tried.warn || '連得上：瀏覽器會照這個網址送出請求' }}</p>
    </div>
  </div>
</template>

<style scoped>
.url-stage { container-type: inline-size; width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 190px; padding: 0 12px 60px; box-sizing: border-box; }
.bar {
  display: flex; align-items: center; gap: 12px; max-width: 100%; padding: 14px 18px; border: 1.6px solid var(--lab-ink); border-radius: 12px;
  background: var(--lab-card); box-shadow: 5px 6px 0 var(--lab-face-right);
  animation: pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) both;
}
.dots { display: flex; gap: 5px; flex: none; }
.dots i { width: 9px; height: 9px; border-radius: 50%; border: 1.4px solid var(--lab-ink); background: var(--lab-face-top); }
.dots i:first-child { background: var(--lab-accent); }
.lock { width: 16px; height: 16px; flex: none; fill: none; stroke: var(--lab-ink); stroke-width: 1.5; }
.parts { display: flex; align-items: center; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: clamp(11px, 2.6cqi, 19px); } /* 照畫布寬，不照視窗寬：長網域在 1400 寬也會超出（2026-12-01 實測） */
.part { position: relative; display: inline-flex; transition: margin 0.6s cubic-bezier(0.4, 0, 0.2, 1); }
.split .part.labelled { margin: 0 9px; }
.txt { padding: 4px 3px; border-radius: 5px; border: 1.5px solid transparent; white-space: nowrap; transition: background 0.4s, border-color 0.4s; }
.split .labelled .txt { border-color: var(--lab-ink); background: var(--lab-face-top); }
.split .focus .txt { color: #fff; background: repeating-linear-gradient(45deg, var(--lab-accent) 0 6px, color-mix(in srgb, var(--lab-accent) 78%, #000) 6px 8px); border-color: var(--lab-ink); }
.ghost .txt { color: var(--lab-muted); }
.split .ghost .txt { border-style: dashed; background: transparent; }
/* 括號：兩端往上翹的細線，從中間往兩邊畫出來 */
.brace {
  position: absolute; left: 4px; right: 4px; top: calc(100% + 10px); height: 10px; border: 2px solid var(--lab-ink); border-top: 0; border-radius: 0 0 6px 6px;
  transform: scaleX(0); transform-origin: center; transition: transform 0.4s cubic-bezier(0.4, 0, 0.2, 1); transition-delay: calc(var(--i) * 110ms);
}
.focus .brace { border-color: var(--lab-accent); }
.below {
  position: absolute; left: 50%; top: calc(100% + 26px + var(--lv) * 62px); display: flex; flex-direction: column; align-items: center; gap: 6px; width: max-content; max-width: 170px;
  transform: translate(-50%, 8px) scale(0.6); opacity: 0; transition: transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1), opacity 0.3s; transition-delay: calc(var(--i) * 110ms + 150ms);
}
.stem {
  position: absolute; left: calc(50% - 1px); top: calc(100% + 20px); width: 2px; height: calc(6px + var(--lv) * 62px); background: var(--lab-ink);
  transform: scaleY(0); transform-origin: top; transition: transform 0.3s; transition-delay: calc(var(--i) * 110ms + 120ms);
}
.shown .stem { transform: scaleY(1); }
.focus .stem { background: var(--lab-accent); }
.shown .brace { transform: scaleX(1); }
.shown .below { transform: translate(-50%, 0); opacity: 1; }
.edge-l .below { left: 0; align-items: flex-start; transform: translate(0, 8px) scale(0.6); }
.edge-r .below { left: auto; right: 0; align-items: flex-end; transform: translate(0, 8px) scale(0.6); }
.shown .edge-l .below, .shown .edge-r .below { transform: none; }
.edge-l .note { text-align: left; }
.edge-r .note { text-align: right; }
.pill { font-family: inherit; font-size: 13px; font-weight: 600; padding: 3px 10px; border-radius: 6px; border: 1.4px solid var(--lab-ink); background: var(--lab-card); color: var(--lab-ink); white-space: nowrap; }
.focus .pill { background: var(--lab-accent); border-color: var(--lab-accent); color: #fff; }
.note { font-family: system-ui, sans-serif; font-size: 12px; line-height: 1.4; color: var(--lab-muted); text-align: center; white-space: normal; }
.caption { margin: 0; font-size: 13px; color: var(--lab-muted); }
.caption.warn { color: var(--lab-accent); font-weight: 600; }
.lock { transition: opacity 0.3s; }
.lock.off { opacity: 0.15; }
.try { display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; }
.ctrls { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 10px; }
.seg { display: inline-flex; border: 1.4px solid var(--lab-ink); border-radius: 7px; overflow: hidden; }
.seg button { font: 600 13px ui-monospace, SFMono-Regular, Menlo, monospace; padding: 4px 12px; border: 0; background: var(--lab-card); color: var(--lab-ink); cursor: pointer; }
.seg button + button { border-left: 1.4px solid var(--lab-ink); }
.seg button.on { background: var(--lab-accent); color: #fff; }
.seg button:focus-visible, .port input:focus-visible { outline: 2px solid var(--lab-accent); outline-offset: 2px; }
.port { font-size: 13px; color: var(--lab-muted); display: inline-flex; align-items: center; gap: 6px; }
.port input { width: 64px; font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; padding: 4px 6px; border: 1.4px solid var(--lab-ink); border-radius: 6px; background: var(--lab-card); color: var(--lab-ink); }
.href { margin: 0; font-size: 13px; }
.href code { color: var(--lab-ink); }
@keyframes pop { from { opacity: 0; transform: translateY(10px) scale(0.92); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .bar { animation: none; }
  .part, .brace, .below, .txt, .stem { transition: none; }
}
</style>
