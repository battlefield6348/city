<script setup lang="ts">
// 手機觸控操作（只有 TOUCH 裝置、走路假鎖時才掛）：不另寫一套玩法，全部轉成場景本來就收的輸入——
// 左半邊拖曳是搖桿（送 WASD／Shift 鍵盤事件），右半邊拖曳轉頭（送帶 movementX/Y 的 mousemove，PointerLockControls 與開車繞看都照收），
// 按鈕送對應的鍵（空白鍵、E、F、V、T），攻擊走 CityScene.touchButton（等同滑鼠左鍵）。
import { onBeforeUnmount, reactive, ref } from 'vue';
import type { CityScene } from './CityScene';

const props = defineProps<{ scene: CityScene }>();

const STICK_R = 48; // 搖桿可推的半徑（像素）
const DEAD = 0.35; // 推不到這個比例不算那個方向
const LOOK_GAIN = 2.5; // 手指移動 1 像素當滑鼠移動幾像素

const BUTTONS = [
  { label: '攻擊', mouse: 0 },
  { label: '跳', code: 'Space', key: ' ' },
  { label: 'E', code: 'KeyE', key: 'e' },
  { label: 'F', code: 'KeyF', key: 'f' },
  { label: 'V', code: 'KeyV', key: 'v' },
  { label: '📱', code: 'KeyT', key: 't' }
] as const;
type Button = (typeof BUTTONS)[number];

const stick = ref<{ id: number; x: number; y: number } | null>(null);
const knob = reactive({ x: 0, y: 0 });
const held = new Set<string>(); // 搖桿目前按著的鍵
let look: { id: number; x: number; y: number } | null = null;
let attacking = false;

function key(type: 'keydown' | 'keyup', code: string, k = code) {
  // shiftKey 要照搖桿是否推到底：場景的 updateShiftKeys 收到 shiftKey false 的其他鍵會把 Shift 放掉（跑到一半換方向、按按鈕就停跑）
  window.dispatchEvent(new KeyboardEvent(type, { code, key: k, bubbles: true, shiftKey: held.has('ShiftLeft') }));
}

function setStick(dx: number, dy: number) {
  const len = Math.hypot(dx, dy);
  const s = len > STICK_R ? STICK_R / len : 1;
  knob.x = dx * s;
  knob.y = dy * s;
  const want = new Set<string>();
  if (knob.y < -DEAD * STICK_R) want.add('KeyW');
  if (knob.y > DEAD * STICK_R) want.add('KeyS');
  if (knob.x < -DEAD * STICK_R) want.add('KeyA');
  if (knob.x > DEAD * STICK_R) want.add('KeyD');
  if (len >= STICK_R * 0.95) want.add('ShiftLeft'); // 推到底跑步（開車時 Shift 沒作用）
  for (const c of held) if (!want.has(c)) { held.delete(c); key('keyup', c); }
  for (const c of want) if (!held.has(c)) { held.add(c); key('keydown', c); }
}

function down(e: PointerEvent) {
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
  const x = e.clientX - box.left;
  const y = e.clientY - box.top;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  if (x < box.width * 0.45 && !stick.value) stick.value = { id: e.pointerId, x, y };
  else if (!look) look = { id: e.pointerId, x: e.clientX, y: e.clientY };
}

function move(e: PointerEvent) {
  if (stick.value?.id === e.pointerId) {
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setStick(e.clientX - box.left - stick.value.x, e.clientY - box.top - stick.value.y);
  } else if (look?.id === e.pointerId) {
    const m = new MouseEvent('mousemove');
    // 建構子的 movementX 有些行動瀏覽器不收，直接定義
    Object.defineProperties(m, {
      movementX: { value: (e.clientX - look.x) * LOOK_GAIN },
      movementY: { value: (e.clientY - look.y) * LOOK_GAIN }
    });
    look.x = e.clientX;
    look.y = e.clientY;
    document.dispatchEvent(m);
  }
}

function up(e: PointerEvent) {
  if (stick.value?.id === e.pointerId) {
    stick.value = null;
    setStick(0, 0);
  } else if (look?.id === e.pointerId) look = null;
}

function press(b: Button, on: boolean, e?: PointerEvent) {
  if (e) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  if ('mouse' in b) {
    if (attacking === on) return;
    attacking = on;
    props.scene.touchButton(b.mouse, on);
  } else key(on ? 'keydown' : 'keyup', b.code, b.key);
}

// 被收起來（開手機、死掉、回俯瞰）時放開所有按著的，不然人一直往前走、一直開槍
onBeforeUnmount(() => {
  setStick(0, 0);
  if (attacking) props.scene.touchButton(0, false);
  for (const b of BUTTONS) if (!('mouse' in b)) key('keyup', b.code, b.key);
});
</script>

<template>
  <div
    class="touch"
    data-testid="city-touch"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @contextmenu.prevent
  >
    <div v-if="stick" class="stick" :style="{ left: `${stick.x}px`, top: `${stick.y}px` }">
      <div class="knob" :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }" />
    </div>
    <div class="buttons">
      <button
        v-for="b in BUTTONS"
        :key="b.label"
        type="button"
        :class="{ fire: 'mouse' in b }"
        :aria-label="b.label"
        @pointerdown.stop="press(b, true, $event)"
        @pointerup.stop="press(b, false)"
        @pointercancel.stop="press(b, false)"
      >
        {{ b.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.touch {
  /* 上面三成留給右上工具列、擊殺通知；z-index 3 蓋過城市標籤層（1）與小地圖（2），搖桿才看得到、收得到手指 */
  position: absolute;
  inset: 30% 0 0 0;
  z-index: 3;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
}
.stick {
  position: absolute;
  width: 96px;
  height: 96px;
  margin: -48px 0 0 -48px;
  border-radius: 50%;
  background: #ffffff22;
  border: 2px solid #ffffff55;
  pointer-events: none;
}
.knob {
  position: absolute;
  left: 28px;
  top: 28px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #ffffffaa;
}
.buttons {
  position: absolute;
  right: 12px;
  bottom: 64px; /* 讓開下方中間的武器標籤與血條 */
  display: grid;
  grid-template-columns: repeat(3, 52px);
  gap: 8px;
}
.buttons button {
  height: 52px;
  border-radius: 50%;
  border: 2px solid #ffffff66;
  background: #10141ccc;
  color: #fff;
  font-size: 15px;
  touch-action: none;
}
.buttons button.fire {
  background: #a8323acc;
}
.buttons button:active {
  filter: brightness(1.4);
}
</style>
