<script setup lang="ts">
// 手機觸控操作（只有 TOUCH 裝置、走路假鎖時才掛）：不另寫一套玩法，全部轉成場景本來就收的輸入——
// 左半邊拖曳是搖桿（送 WASD／Shift 鍵盤事件），右半邊拖曳轉頭（送帶 movementX/Y 的 mousemove，PointerLockControls 與開車繞看都照收），
// 按鈕送對應的鍵（空白鍵、E、F、V、T），攻擊走 CityScene.touchButton（等同滑鼠左鍵）。
// `drag` 的按鈕按住時手指拖曳也送 mousemove：「武器」＝按住 Tab 開選盤、往方向拖選；「叫車／掃把／馬」＝按住 C 開叫車輪盤；「右鍵」＝狙擊鏡／鉤索，魔法城叫「畫符」，按住拖曳畫符、放開施法。
import { onBeforeUnmount, reactive, ref } from 'vue';
import type { CityScene } from './CityScene';
import { cityRuntime } from './cityRuntime';

const props = defineProps<{ scene: CityScene }>();

const STICK_R = 48; // 搖桿可推的半徑（像素）
const DEAD = 0.35; // 推不到這個比例不算那個方向
const LOOK_GAIN = 2; // 手指移動 1 像素當滑鼠移動幾像素

// 排成右下角一個扇形（`at` 是 class，位置寫在樣式）：大拇指最常按的攻擊最大、在最角落（2026-12-10 使用者實機截圖：六顆一樣大擠在中段很難按）
const BUTTONS = [
  { label: '攻擊', at: 'fire', mouse: 0 },
  { label: '跳', at: 'jump', code: 'Space', key: ' ' },
  { label: 'E', at: 'use', code: 'KeyE', key: 'e' },
  { label: 'F', at: 'car', code: 'KeyF', key: 'f' },
  { label: 'V', at: 'view', code: 'KeyV', key: 'v' },
  { label: '📱', at: 'phone', code: 'KeyT', key: 't' },
  { label: '武器', at: 'arms', code: 'Tab', key: 'Tab', drag: true },
  // 按住 C 叫車輪盤（魔法城放開就騎上掃把）：F 只能上旁邊已經有的，手機原本叫不出來（2026-12-18 使用者）
  { label: cityRuntime.theme.broom ? '掃把' : cityRuntime.theme.walled ? '馬' : '叫車', at: 'summon', code: 'KeyC', key: 'c', drag: true },
  { label: cityRuntime.theme.wand ? '畫符' : '右鍵', at: 'aim', mouse: 2, drag: true }
] as const;
type Button = (typeof BUTTONS)[number];

const stick = ref<{ id: number; x: number; y: number } | null>(null);
const knob = reactive({ x: 0, y: 0 });
const held = new Set<string>(); // 搖桿目前按著的鍵
let look: { id: number; x: number; y: number } | null = null;
const mice = new Set<number>(); // 按著的滑鼠鍵（攻擊 0、右鍵 2）
const drags = new Map<number, { x: number; y: number }>(); // 按著 drag 按鈕的手指上一點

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
    mouseMove(e.clientX - look.x, e.clientY - look.y);
    look.x = e.clientX;
    look.y = e.clientY;
  }
}

function mouseMove(dx: number, dy: number) {
  const m = new MouseEvent('mousemove');
  // 建構子的 movementX 有些行動瀏覽器不收，直接定義
  Object.defineProperties(m, { movementX: { value: dx * LOOK_GAIN }, movementY: { value: dy * LOOK_GAIN } });
  document.dispatchEvent(m);
}

function dragButton(e: PointerEvent) {
  const at = drags.get(e.pointerId);
  if (!at) return;
  mouseMove(e.clientX - at.x, e.clientY - at.y);
  at.x = e.clientX;
  at.y = e.clientY;
}

function up(e: PointerEvent) {
  if (stick.value?.id === e.pointerId) {
    stick.value = null;
    setStick(0, 0);
  } else if (look?.id === e.pointerId) look = null;
}

function press(b: Button, on: boolean, e: PointerEvent) {
  if (on) (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  if ('drag' in b) {
    if (on) drags.set(e.pointerId, { x: e.clientX, y: e.clientY });
    else drags.delete(e.pointerId);
  }
  if ('mouse' in b) {
    if (mice.has(b.mouse) === on) return;
    if (on) mice.add(b.mouse);
    else mice.delete(b.mouse);
    props.scene.touchButton(b.mouse, on);
  } else key(on ? 'keydown' : 'keyup', b.code, b.key);
}

// 被收起來（開手機、死掉、回俯瞰）時放開所有按著的，不然人一直往前走、一直開槍
onBeforeUnmount(() => {
  setStick(0, 0);
  for (const m of mice) props.scene.touchButton(m, false);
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
    <!-- 沒按的時候左下角固定畫一個淡淡的搖桿，告訴人按哪裡；左半邊任何地方按下去，搖桿就移到手指那裡 -->
    <div class="stick" :class="{ 'stick--idle': !stick }" :style="stick ? { left: `${stick.x}px`, top: `${stick.y}px` } : undefined">
      <div class="knob" :style="{ transform: `translate(${knob.x}px, ${knob.y}px)` }" />
    </div>
    <div class="buttons">
      <button
        v-for="b in BUTTONS"
        :key="b.label"
        type="button"
        :class="b.at"
        :aria-label="b.label"
        @pointerdown.stop="press(b, true, $event)"
        @pointermove.stop="dragButton"
        @pointerup.stop="press(b, false, $event)"
        @pointercancel.stop="press(b, false, $event)"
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
  -webkit-touch-callout: none; /* iOS 長按不跳放大鏡、選單 */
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
.stick--idle {
  left: 84px;
  bottom: 36px;
  margin: 0 0 -48px -48px;
  opacity: 0.5;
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
  bottom: 12px;
  width: 200px;
  height: 190px;
  pointer-events: none; /* 只有按鈕本身收手指，扇形中間的空白照樣能拖曳轉頭 */
}
/* 直向：讓開下方中間的武器標籤與血條 */
@media (orientation: portrait) {
  .buttons {
    bottom: 56px;
  }
}
.buttons button {
  position: absolute;
  width: 50px;
  height: 50px;
  padding: 0;
  border-radius: 50%;
  border: 2px solid #ffffff55;
  background: #10141c99;
  color: #fff;
  font-size: 15px;
  touch-action: none;
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
}
.buttons .fire { width: 72px; height: 72px; right: 0; bottom: 0; background: #a8323acc; font-size: 17px; }
.buttons .jump { right: 84px; bottom: 2px; }
.buttons .use { right: 6px; bottom: 84px; }
.buttons .car { right: 70px; bottom: 66px; }
.buttons .view { width: 40px; height: 40px; right: 146px; bottom: 8px; font-size: 13px; }
.buttons .phone { width: 40px; height: 40px; right: 12px; bottom: 146px; font-size: 13px; }
.buttons .arms { right: 130px; bottom: 58px; font-size: 13px; }
.buttons .aim { right: 64px; bottom: 128px; font-size: 13px; }
.buttons .summon { right: 130px; bottom: 118px; font-size: 13px; }
.buttons button:active {
  filter: brightness(1.4);
}
</style>
