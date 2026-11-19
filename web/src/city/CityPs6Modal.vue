<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton } from 'naive-ui';
import type { LootBag, OwnedLoot } from './costco';

const props = defineProps<{
  show: boolean;
  bag: LootBag;
  owned: OwnedLoot;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'go-costco'): void;
}>();

const hasPs5 = computed(() => props.owned.ps5 || props.bag.ps5);
const hasGta6 = computed(() => props.owned.gta6 || props.bag.gta6);
const unlocked = computed(() => hasPs5.value && hasGta6.value);

const previewMode = ref(false);
const screen = ref<'remote' | 'show' | 'game'>('remote');
const activeScene = ref<'sunset' | 'night' | 'chase'>('sunset');
const tvCanvas = ref<HTMLCanvasElement | null>(null);
const showCanvas = ref<HTMLCanvasElement | null>(null);
const channel = ref(0);
const channels = ['新聞', '氣象', '綜藝'];

let raf = 0;
let startAt = 0;

function drawFrame(now: number) {
  const c = tvCanvas.value;
  if (!c) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  const t = (now - startAt) / 1000;
  const w = c.width;
  const h = c.height;

  // 1. 罪惡城市（Vice City）天空漸層
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  if (activeScene.value === 'sunset') {
    sky.addColorStop(0, '#16072c');
    sky.addColorStop(0.38, '#6a1b9a');
    sky.addColorStop(0.72, '#ec407a');
    sky.addColorStop(1, '#ffab40');
  } else if (activeScene.value === 'night') {
    sky.addColorStop(0, '#040716');
    sky.addColorStop(0.5, '#12183b');
    sky.addColorStop(0.85, '#311b92');
    sky.addColorStop(1, '#00e5ff');
  } else {
    const flash = Math.sin(t * 14) > 0;
    sky.addColorStop(0, flash ? '#2b0614' : '#06122b');
    sky.addColorStop(0.55, '#1f1135');
    sky.addColorStop(1, flash ? '#ff1744' : '#2979ff');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.68);

  // 2. 落日／霓虹巨日（含水平百葉切線）
  const sunY = h * 0.44 + Math.sin(t * 0.8) * 4;
  const sunGrad = ctx.createLinearGradient(0, sunY - 72, 0, sunY + 72);
  sunGrad.addColorStop(0, '#ffee58');
  sunGrad.addColorStop(0.5, '#ff7043');
  sunGrad.addColorStop(1, '#ec407a');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(w * 0.5, sunY, 72, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = activeScene.value === 'night' ? '#12183b' : '#3d1053';
  for (let i = 0; i < 6; i++) {
    const sy = sunY + 12 + i * 10;
    ctx.fillRect(w * 0.5 - 74, sy, 148, 2 + i * 0.7);
  }

  // 3. 遠方邁阿密天際線剪影與霓虹窗
  const horizon = h * 0.64;
  for (let i = 0; i < 22; i++) {
    const bx = ((i * 52 - (t * 18) % 52) + w + 52) % (w + 52) - 52;
    const bh = 38 + ((i * 43) % 78);
    ctx.fillStyle = '#110622';
    ctx.fillRect(bx, horizon - bh, 38, bh);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 229, 255, 0.55)' : 'rgba(255, 64, 129, 0.55)';
    for (let wy = horizon - bh + 8; wy < horizon - 8; wy += 10) {
      ctx.fillRect(bx + 6, wy, 8, 4);
      ctx.fillRect(bx + 20, wy, 8, 4);
    }
  }

  // 4. 海濱公路與合成波透視格線
  const roadGrad = ctx.createLinearGradient(0, horizon, 0, h);
  roadGrad.addColorStop(0, '#160829');
  roadGrad.addColorStop(1, '#090314');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, horizon, w, h - horizon);

  ctx.strokeStyle = activeScene.value === 'chase' ? 'rgba(255, 23, 68, 0.45)' : 'rgba(0, 229, 255, 0.38)';
  ctx.lineWidth = 1.5;
  for (let i = -8; i <= 8; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.5 + i * 18, horizon);
    ctx.lineTo(w * 0.5 + i * 110, h);
    ctx.stroke();
  }
  const offset = (t * 3.2) % 1;
  for (let r = 0; r < 7; r++) {
    const p = (r + offset) / 7;
    const ry = horizon + Math.pow(p, 1.8) * (h - horizon);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
  }

  // 5. 兩側棕櫚樹剪影高速掠過
  for (let i = 0; i < 6; i++) {
    const p = ((t * 0.65 + i / 6) % 1);
    const scale = 0.25 + p * 1.1;
    const py = horizon + p * (h - horizon) * 0.85;
    for (const side of [-1, 1]) {
      const px = w * 0.5 + side * (95 + p * 290);
      ctx.strokeStyle = '#07020d';
      ctx.lineWidth = 6 * scale;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo(px - side * 12 * scale, py - 55 * scale, px - side * 4 * scale, py - 95 * scale);
      ctx.stroke();
      for (const a of [-2.4, -1.8, -1.2, -0.6, -0.2]) {
        const ang = side > 0 ? a : Math.PI - a;
        ctx.beginPath();
        ctx.moveTo(px - side * 4 * scale, py - 95 * scale);
        ctx.lineTo(
          px - side * 4 * scale + Math.cos(ang) * 34 * scale,
          py - 95 * scale + Math.sin(ang) * 26 * scale
        );
        ctx.stroke();
      }
    }
  }

  // 6. 主角敞篷跑車背影（隨路面微幅晃動）
  const carX = w * 0.5 + Math.sin(t * 2.2) * 22;
  const carY = h * 0.82 + Math.cos(t * 5) * 1.5;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.ellipse(carX, carY + 22, 74, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // 車身
  ctx.fillStyle = '#e91e63';
  ctx.beginPath();
  ctx.roundRect(carX - 64, carY - 14, 128, 28, 8);
  ctx.fill();
  ctx.fillStyle = '#ad1457';
  ctx.beginPath();
  ctx.roundRect(carX - 44, carY - 30, 88, 18, 6);
  ctx.fill();

  // 尾燈光暈
  ctx.fillStyle = '#ff1744';
  ctx.shadowColor = '#ff1744';
  ctx.shadowBlur = 14;
  ctx.fillRect(carX - 56, carY - 6, 26, 8);
  ctx.fillRect(carX + 30, carY - 6, 26, 8);
  ctx.shadowBlur = 0;

  // 車牌「VICE 6」
  ctx.fillStyle = '#fff59d';
  ctx.fillRect(carX - 18, carY - 5, 36, 11);
  ctx.fillStyle = '#1a237e';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('VICE 6', carX, carY + 3);

  // 7. 頂部標題與六星通緝／FPS 資訊
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ff007f';
  ctx.shadowBlur = 18;
  ctx.font = '900 44px Impact, "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRAND THEFT AUTO VI', w * 0.5, 62);
  ctx.shadowBlur = 0;

  ctx.fillStyle = '#80d8ff';
  ctx.font = 'bold 15px "Segoe UI", "Microsoft JhengHei", sans-serif';
  ctx.fillText('LEONIDA · VICE CITY BEACH · PS6 PRO 8K RAY TRACING', w * 0.5, 88);

  const stars = activeScene.value === 'chase' ? '★★★★★★' : '★★★★★☆';
  ctx.fillStyle = '#ffd54f';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(stars, w - 22, 36);

  ctx.fillStyle = '#69f0ae';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('PS6 OS v2.0 · 120 FPS · HDR ON', 20, 32);

  if (props.show && screen.value === 'game') raf = requestAnimationFrame(drawFrame);
}

function startLoop() {
  cancelAnimationFrame(raf);
  startAt = performance.now();
  raf = requestAnimationFrame(drawFrame);
}

watch(
  () => props.show,
  (open) => {
    if (open) {
      screen.value = 'remote';
      previewMode.value = false;
      cancelAnimationFrame(raf);
    } else {
      cancelAnimationFrame(raf);
    }
  }
);

function drawShow(now: number) {
  const c = showCanvas.value;
  if (!c) return;
  const ctx = c.getContext('2d');
  if (!ctx) return;
  const t = (now - startAt) / 1000;
  const w = c.width;
  const h = c.height;
  ctx.fillStyle = '#070707';
  ctx.fillRect(0, 0, w, h);
  if (channel.value === 1) {
    const bars = ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'];
    bars.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect((w / bars.length) * i, 0, w / bars.length + 1, h * 0.72);
    });
  }
  const rows = channel.value === 2 ? 2 : 3;
  for (let y = 0; y < h; y += rows) {
    const n = Math.random();
    const v = Math.floor(n * (channel.value === 2 ? 255 : 190));
    ctx.globalAlpha = channel.value === 1 ? 0.45 : 0.9;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect((Math.random() - 0.5) * 8, y, w, rows - 0.4);
  }
  ctx.globalAlpha = 1;
  const tear = ((t * 90) % (h + 30)) - 15;
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, tear, w, channel.value === 2 ? 28 : 14);
  if (Math.sin(t * 17) > 0.65) {
    ctx.fillStyle = 'rgba(80, 220, 255, 0.25)';
    ctx.fillRect(0, tear + 20, w, 6);
  }
  ctx.fillStyle = '#f4f4f5';
  ctx.font = '700 34px "Microsoft JhengHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const jitter = Math.sin(t * 37) * 3;
  ctx.fillText('無訊號', w / 2 + jitter, h * 0.46);
  ctx.font = '16px "Microsoft JhengHei", sans-serif';
  ctx.fillStyle = '#e4e4e7';
  ctx.fillText(`CH ${channel.value + 1}`, w / 2, h * 0.46 + 36);
  drawTvHand(ctx, w, h);
  if (props.show && screen.value === 'show') raf = requestAnimationFrame(drawShow);
}

function drawTvHand(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.translate(w - 210, h - 30);
  ctx.rotate(-0.42);
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 12;
  const skin = ctx.createLinearGradient(-40, -40, 80, 120);
  skin.addColorStop(0, '#f8d3b6');
  skin.addColorStop(1, '#d7a07c');
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(78, 108, 62, 86, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(18, 28, 58, 42, 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  const body = ctx.createLinearGradient(-36, -190, 40, 40);
  body.addColorStop(0, '#ffffff');
  body.addColorStop(0.5, '#f4f4f5');
  body.addColorStop(1, '#d4d4d8');
  ctx.fillStyle = body;
  rounded(ctx, -34, -188, 72, 236, 36);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const [color, y, r] of [['#fb923c', -150, 16], ['#e5e7eb', -104, 15], ['#d4d4d8', -62, 10]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(2, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.arc(-2, y - 4, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#efc3a2';
  for (let i = 0; i < 4; i++) {
    rounded(ctx, 24, -156 + i * 42, 28, 34, 12);
    ctx.fill();
  }
  ctx.fillStyle = '#e8b48f';
  ctx.beginPath();
  ctx.ellipse(-28, -8, 18, 36, -0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function rounded(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function onShowClick(e: MouseEvent) {
  const c = showCanvas.value;
  if (!c) return;
  const box = c.getBoundingClientRect();
  const x = ((e.clientX - box.left) / box.width) * c.width;
  const y = ((e.clientY - box.top) / box.height) * c.height;
  const dx = x - (c.width - 210);
  const dy = y - (c.height - 30);
  const a = 0.42;
  const lx = dx * Math.cos(a) - dy * Math.sin(a);
  const ly = dx * Math.sin(a) + dy * Math.cos(a);
  if (Math.hypot(lx - 2, ly + 150) < 22) channel.value = (channel.value + 1) % channels.length;
  else if (Math.hypot(lx - 2, ly + 104) < 20) channel.value = (channel.value + channels.length - 1) % channels.length;
}

function onTvKey(e: KeyboardEvent) {
  if (!props.show || screen.value !== 'show') return;
  if (e.code === 'ArrowRight') channel.value = (channel.value + 1) % channels.length;
  if (e.code === 'ArrowLeft') channel.value = (channel.value + channels.length - 1) % channels.length;
}

watch(screen, (next) => {
  cancelAnimationFrame(raf);
  if (!props.show) return;
  if (next === 'game') setTimeout(startLoop, 30);
  if (next === 'show') setTimeout(() => { startAt = performance.now(); raf = requestAnimationFrame(drawShow); }, 30);
});

onMounted(() => {
  window.addEventListener('keydown', onTvKey);
  if (props.show && screen.value === 'game') startLoop();
});

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onTvKey);
  cancelAnimationFrame(raf);
});
</script>

<template>
  <div v-if="show" class="ps6-backdrop" data-testid="city-ps6-modal" @click.self="emit('close')">
    <div class="ps6-tv-frame" :class="{ 'is-tv': screen === 'show' }">
      <!-- 頂部 PS6 系統資訊列 -->
      <header v-if="screen !== 'show'" class="ps6-header">
        <div class="ps6-brand">
          <span class="ps6-badge">遙控器</span>
          <span class="ps6-title">{{ screen === 'game' ? '打遊戲' : '選擇要看的內容' }}</span>
        </div>
        <n-button v-if="screen !== 'remote'" size="small" quaternary @click="screen = 'remote'">返回遙控器</n-button>
        <n-button size="small" quaternary @click="emit('close')">關閉 (Esc)</n-button>
      </header>

      <div v-if="screen === 'remote'" class="remote-menu">
        <button type="button" class="remote-key" @click="screen = 'show'">看電視節目</button>
        <button type="button" class="remote-key" @click="screen = 'game'">打遊戲</button>
      </div>

      <div v-else-if="screen === 'show'" class="tv-watch">
        <canvas ref="showCanvas" width="960" height="540" class="ps6-canvas" @click="onShowClick" />
        <div class="tv-float">
          <button type="button" @click="screen = 'remote'">返回</button>
          <button type="button" @click="emit('close')">關閉</button>
        </div>
      </div>

      <!-- 打遊戲：已解鎖（或預覽模式）播放《GTA 6》畫面 -->
      <div v-else-if="unlocked || previewMode" class="ps6-screen-wrap">
        <canvas ref="tvCanvas" width="800" height="420" class="ps6-canvas" />
        <div class="ps6-controls">
          <div class="ps6-scene-tabs">
            <n-button
              size="small"
              :type="activeScene === 'sunset' ? 'primary' : 'default'"
              @click="activeScene = 'sunset'"
            >
              🌴 罪惡城市夕陽兜風
            </n-button>
            <n-button
              size="small"
              :type="activeScene === 'night' ? 'primary' : 'default'"
              @click="activeScene = 'night'"
            >
              🌙 海洋大道霓虹夜色
            </n-button>
            <n-button
              size="small"
              :type="activeScene === 'chase' ? 'error' : 'default'"
              @click="activeScene = 'chase'"
            >
              🚓 六星警網飛車追逐
            </n-button>
          </div>
          <div class="ps6-status-note">
            <template v-if="bag.unpaid">
              ⚠️ 你身上的商品還沒結帳！也可以直接帶回家放在客廳玩！
            </template>
            <template v-else-if="unlocked">
              🎉 恭喜完成好市多搶購任務！正坐在市中心電玩小屋沙發上暢玩《GTA 6》！
            </template>
            <template v-else>
              👀 目前為搶先預覽畫面，可隨時瞬移去郊區好市多親自搶購！
            </template>
          </div>
        </div>
      </div>

      <!-- 尚未湊齊 PS5 與《GTA 6》時的任務引導畫面 -->
      <div v-else class="ps6-locked">
        <div class="ps6-locked-icon">🛒 🎮 💿</div>
        <div class="ps6-locked-title">電視櫃還缺少 PS5 主機或《GTA 6》首發遊戲片！</div>
        <p class="ps6-locked-desc">
          郊區外環旁的<strong>【好市多 Costco 大賣場】</strong>剛進貨一批限量
          <strong>PS5 Pro 主機</strong>與<strong>《GTA 6》首發光碟</strong>！
        </p>
        <ol class="ps6-steps">
          <li>前往郊區外環旁的<strong>好市多（Costco）</strong>走進大型倉儲賣場逛街</li>
          <li>在中央促銷棧板按 <code>E</code> 搶購（或從還沒結帳的民眾手中按 <code>E</code> 搶過來！）</li>
          <li>去出口收銀台排隊按 <code>E</code> 結帳，或直接抱著衝出大門<strong>「零元購」</strong>（小心觸發 3 星警察通緝！）</li>
          <li>帶回市中心市政廣場旁的<strong>電玩小屋</strong>坐上沙發開機！</li>
        </ol>
        <div class="ps6-locked-actions">
          <n-button type="primary" size="large" @click="emit('go-costco')">
            🚗 立即前往郊區【好市多 Costco】搶購
          </n-button>
          <n-button size="large" secondary @click="previewMode = true; startLoop()">
            📺 先看《GTA 6》PS6 電視畫面預覽
          </n-button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ps6-backdrop {
  position: absolute;
  inset: 0;
  z-index: 25;
  background: rgba(6, 8, 18, 0.82);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.ps6-tv-frame.is-tv {
  width: min(1080px, 96vw);
  padding: 0;
  background: #0c0a09;
  border: 16px solid #1c1917;
  border-radius: 10px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.78);
}

.ps6-tv-frame {
  width: min(860px, 96vw);
  background: linear-gradient(145deg, #0d1124, #171c36);
  border: 3px solid #2b3566;
  border-radius: 18px;
  box-shadow:
    0 24px 70px rgba(0, 0, 0, 0.78),
    0 0 38px rgba(0, 174, 255, 0.25);
  padding: 16px 20px 20px;
  color: #f4f6ff;
}

.ps6-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}

.ps6-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ps6-badge {
  background: linear-gradient(135deg, #0052d4, #4364f7, #6fb1fc);
  color: #fff;
  font-weight: 900;
  font-size: 14px;
  padding: 3px 10px;
  border-radius: 6px;
  letter-spacing: 1px;
}

.ps6-title {
  font-weight: 700;
  font-size: 15px;
}

.ps6-inventory {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.loot-pill {
  font-size: 12px;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 82, 82, 0.18);
  border: 1px solid rgba(255, 82, 82, 0.45);
  color: #ff8a80;
}

.loot-pill--ok {
  background: rgba(0, 230, 118, 0.16);
  border-color: rgba(0, 230, 118, 0.45);
  color: #69f0ae;
}

.loot-pill--wanted {
  background: rgba(255, 23, 68, 0.25);
  border-color: #ff1744;
  color: #ff80ab;
  font-weight: 700;
}

.loot-pill--paid {
  background: rgba(41, 182, 246, 0.2);
  border-color: #29b6f6;
  color: #81d4fa;
}

.ps6-screen-wrap {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ps6-canvas {
  width: 100%;
  height: auto;
  aspect-ratio: 800 / 420;
  border-radius: 12px;
  border: 2px solid rgba(255, 255, 255, 0.16);
  background: #080412;
  display: block;
}

.ps6-controls {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.ps6-scene-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.ps6-status-note {
  font-size: 13px;
  color: #b3e5fc;
}

.ps6-locked {
  padding: 28px 18px 16px;
  text-align: center;
}

.ps6-locked-icon {
  font-size: 42px;
  margin-bottom: 8px;
}

.ps6-locked-title {
  margin: 0 0 10px;
  font-size: 21px;
  font-weight: 700;
  color: #fff;
}

.ps6-locked-desc {
  margin: 0 auto 16px;
  max-width: 620px;
  color: #cfd8dc;
  line-height: 1.6;
}

.ps6-steps {
  text-align: left;
  max-width: 580px;
  margin: 0 auto 22px;
  padding-left: 22px;
  line-height: 1.85;
  color: #e0f7fa;
  font-size: 14px;
}

.ps6-locked-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
}

.remote-menu {
  display: flex;
  gap: 16px;
  justify-content: center;
  padding: 48px 12px 36px;
}

.remote-key {
  min-width: 180px;
  padding: 22px 18px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: #12182e;
  color: #f8fafc;
  font-size: 18px;
  font-weight: 700;
  cursor: pointer;
}

.remote-key:hover {
  border-color: #7dd3fc;
}

.tv-show {
  margin-top: 18px;
  padding: 28px 22px 32px;
  border-radius: 12px;
  background: linear-gradient(180deg, #1e3a5f, #0f172a);
}

.tv-show-kicker {
  color: #fde68a;
  font-size: 13px;
  letter-spacing: 0.08em;
}

.tv-show-title {
  margin: 8px 0 12px;
  font-size: 28px;
  font-weight: 800;
}

.tv-watch {
  position: relative;
  margin-top: 0;
  overflow: hidden;
}

.tv-watch .ps6-canvas {
  border: 0;
  border-radius: 0;
  aspect-ratio: 16 / 9;
  cursor: default;
}

.tv-float {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 2;
  display: flex;
  gap: 8px;
}

.tv-float button {
  border: 0;
  border-radius: 999px;
  padding: 6px 12px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  cursor: pointer;
}

</style>

