<script setup lang="ts">
// 筆記本的手寫區（S171）：滑鼠／觸控在紙上寫（按住拖曳才算筆畫；沒拖曳的一下發 tap，給上層換成打字），筆畫記成 0～1000 的座標——長寬用同一個比例尺（手寫區較長那邊是 1000），畫回來不變形。
import { onMounted, ref } from 'vue';

const props = withDefaults(defineProps<{ ink?: string }>(), { ink: '#1e3a8a' });
const emit = defineEmits<{ stroke: []; tap: [] }>();
const canvas = ref<HTMLCanvasElement | null>(null);
let strokes: number[][] = [];
let drawing = false;

const SCALE = 1000;
function fit() {
  const c = canvas.value;
  if (!c) return;
  const dpr = window.devicePixelRatio || 1;
  c.width = Math.round(c.clientWidth * dpr);
  c.height = Math.round(c.clientHeight * dpr);
  redraw();
}
function line(ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = props.ink;
  ctx.lineWidth = 2.4 * (window.devicePixelRatio || 1);
  ctx.lineCap = ctx.lineJoin = 'round';
}
function redraw() {
  const c = canvas.value!;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  line(ctx);
  const k = unit(c);
  for (const s of strokes) {
    ctx.beginPath();
    for (let i = 0; i < s.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](s[i]! * k, s[i + 1]! * k);
    if (s.length === 2) ctx.lineTo(s[0]! * k + 0.5, s[1]! * k);
    ctx.stroke();
  }
}
const unit = (c: { width: number; height: number }) => Math.max(c.width, c.height) / SCALE; // 一個座標單位是幾像素
function at(e: PointerEvent) {
  const r = canvas.value!.getBoundingClientRect();
  const k = unit(r);
  const clamp = (v: number) => Math.round(Math.min(SCALE, Math.max(0, v / k)));
  return [clamp(e.clientX - r.left), clamp(e.clientY - r.top)] as const;
}
let start: { x: number; y: number; ink: boolean } | null = null; // 這一下從哪按下、按下前紙上有沒有筆跡
const TAP = 4; // 移動不到幾像素算點一下
function down(e: PointerEvent) {
  canvas.value!.setPointerCapture(e.pointerId);
  drawing = true;
  start = { x: e.clientX, y: e.clientY, ink: strokes.length > 0 };
  strokes.push([...at(e)]);
}
function up(e: PointerEvent) {
  if (!drawing) return;
  drawing = false;
  const tap = !!start && Math.hypot(e.clientX - start.x, e.clientY - start.y) < TAP;
  // 點一下：還沒寫字時是要打字（丟掉這一點）；已經在手寫了就是一個點（i、句點）
  if (tap && !start!.ink) strokes.pop();
  else emit('stroke');
  redraw();
  if (tap) emit('tap');
}
function move(e: PointerEvent) {
  if (!drawing) return;
  const s = strokes[strokes.length - 1]!;
  const [x, y] = at(e);
  if (x === s[s.length - 2] && y === s[s.length - 1]) return;
  const c = canvas.value!;
  const ctx = c.getContext('2d')!;
  line(ctx);
  const k = unit(c);
  ctx.beginPath();
  ctx.moveTo(s[s.length - 2]! * k, s[s.length - 1]! * k);
  ctx.lineTo(x * k, y * k);
  ctx.stroke();
  s.push(x, y);
}
function clear() {
  strokes = [];
  redraw();
}
onMounted(fit);
defineExpose({
  clear,
  strokes: () => strokes.map((s) => [...s])
});
</script>

<template>
  <canvas
    ref="canvas"
    class="notebook-pad"
    aria-label="手寫區"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="drawing = false"
  />
</template>

<style scoped>
.notebook-pad { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: text; }
</style>
