<script setup lang="ts">
// 改裝展示畫面（S201 面板；S224 展示鏡頭繞車、‹ › 換車款；S226 2026-12-02 使用者附賽車遊戲改裝畫面改版型：
// 右上一格格圖示選類別、底下說明卡、畫面底部一排選項卡片、右下按鈕；左上車輛資訊與光線切換〔看漆面在各種光線下的樣子〕）。
// 展廳轉盤旁按 E 打開；點了馬上預覽在轉盤上那台（只有自己看得到），每款車各存一份（carMod.ts，存在這台電腦），
// 儲存後這款變成我的車；取消或 Esc 不存。鏡頭在場景（拖曳畫面繞著車轉）。只做外觀（使用者 2026-12-02 再確認：性能不做）。
import { computed, reactive, ref, watch } from 'vue';
import { isMoto, MY_VEHICLES } from './myVehicle';
import { CAMBERS, FINISHES, HEIGHTS, LIGHTS, LIVERIES, BOXES, NEON_FX, NEONS, PAINTS, RIM_STYLES, RIMS, SEATS, SPOILERS, STOCK_MOD, TINTS, WHEEL_SIZES, WRAPS, sameMod, type CarMod, type ModSupport } from './carMod';

// support：這款車能改哪些（場景照模型零件算，S226 後續）；沒給或回 null（模型還沒載好）就照車款判斷兩輪、其他全開
const props = defineProps<{ mods: Record<string, CarMod>; vehicle: string; support?: (name: string) => ModSupport | null }>();
const emit = defineEmits<{ preview: [vehicle: string, mod: CarMod]; save: [vehicle: string, mod: CarMod]; close: []; light: [minute: number | null]; focus: [tab: string, auto: boolean] }>();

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

// 一個類別有幾個「項目」（slot），每個項目一排選項卡片
type Key = keyof CarMod;
type Opt = { name: string; value: unknown; color?: string; glow?: boolean; desc?: string };
// custom：最後多一張「自訂」卡片，點了開調色盤（S226，色票以外的顏色）
type Slot = { key: Key; label: string; desc: string; options: Opt[]; off?: (d: CarMod) => string | null; custom?: boolean };
type Tab = 'paint' | 'rim' | 'stance' | 'aero' | 'light' | 'glass' | 'neon' | 'seat' | 'frame' | 'box';
const colors = (list: { name: string; hex: string }[], stock: string, glow = false): Opt[] => [{ name: stock, value: null }, ...list.map((c) => ({ name: c.name, value: c.hex, color: c.hex, glow }))];
const FINISH_DESC: Record<string, string> = {
  stock: '模型原本的樣子，不加反光。',
  gloss: '多一層透明清漆，迎著陽光有一道亮光。',
  metallic: '反光帶著車身的顏色，高光裡有亮片在閃。',
  pearl: '換個角度看，顏色會微微偏移。',
  satin: '柔和的大片高光，介於亮面與消光之間。',
  matte: '完全不反光，顏色稍微偏灰。'
};
const LIVERY_DESC: Record<string, string> = {
  none: '不畫拉花。',
  twotone: '車身下半段換成第二色。',
  stripes: '從車頭經過車頂到車尾的兩條賽車條紋。',
  side: '車身側面一條橫向飾條。',
  hood: '車頭那一段換成第二色。'
};
const WRAP_DESC: Record<string, string> = {
  none: '不貼膜。',
  chrome: '像鏡子一樣反射天空；有烤漆就是那個顏色的電鍍。',
  chameleon: '換個角度在紫、青、金之間變色。',
  carbon: '黑色斜紋碳纖維，帶一層亮面。',
  camo: '叢林四色迷彩，不反光。'
};
type Cat = { key: Tab; label: string; icon: string; slots: Slot[] };
const CAR_CATS: Cat[] = [
  { key: 'paint', label: '車身', icon: '🎨', slots: [
    { key: 'paint', label: '烤漆', desc: '整片車身換成這個顏色；機車只上在車殼。最後一張可以自己調顏色。', options: colors(PAINTS, '原廠'), custom: true },
    { key: 'finish', label: '漆面', desc: '漆面質感，白天晚上反光會跟著變；左上可以切光線看。', options: FINISHES.map((f) => ({ name: f.name, value: f.value, desc: FINISH_DESC[f.value] })), off: (d) => (d.wrap !== 'none' ? '貼了膜，漆面看不到' : null) },
    { key: 'livery', label: '拉花', desc: '用第二色畫拉花；先在「第二色」選顏色才看得到。', options: LIVERIES.map((l) => ({ name: l.name, value: l.value, desc: LIVERY_DESC[l.value] })) },
    { key: 'paint2', label: '第二色', desc: '拉花用的顏色。', options: colors(PAINTS, '無'), custom: true, off: (d) => (d.livery === 'none' ? '先選一種拉花' : null) },
    { key: 'wrap', label: '貼膜', desc: '整台包膜，蓋過烤漆的漆面；拉花照樣畫在上面。', options: WRAPS.map((w) => ({ name: w.name, value: w.value, desc: WRAP_DESC[w.value] })) }
  ] },
  { key: 'rim', label: '輪框', icon: '⚙️', slots: [
    { key: 'rimStyle', label: '造型', desc: '換成整組改裝輪框。', options: RIM_STYLES.map((r) => ({ name: r.name, value: r.value })) },
    { key: 'rim', label: '顏色', desc: '原廠輪框的顏色。', options: colors(RIMS, '原廠'), off: (d) => (d.rimStyle !== 'stock' ? '只有原廠輪框能換色' : null) },
    { key: 'wheel', label: '尺寸', desc: '輪框大小，車身跟著抬高。', options: WHEEL_SIZES.map((w) => ({ name: w.name, value: w.value })) }
  ] },
  { key: 'stance', label: '懸吊', icon: '🛞', slots: [
    { key: 'height', label: '車身高度', desc: '趴低或墊高。', options: HEIGHTS.map((h) => ({ name: h.name, value: h.value })) },
    { key: 'camber', label: '外傾角', desc: '輪子上緣往內倒的八字。', options: CAMBERS.map((c) => ({ name: c.name, value: c.value })) }
  ] },
  { key: 'aero', label: '空力', icon: '🏁', slots: [{ key: 'spoiler', label: '尾翼', desc: '尾翼跟車身同色，沒有烤漆是碳纖黑。', options: SPOILERS.map((s) => ({ name: s.name, value: s.value })) }] },
  { key: 'light', label: '燈光', icon: '💡', slots: [{ key: 'light', label: '大燈', desc: '大燈的顏色。', options: LIGHTS.map((l) => ({ name: l.name, value: l.hex, color: l.hex ?? undefined, glow: true })) }] },
  { key: 'glass', label: '車窗', icon: '🪟', slots: [{ key: 'tint', label: '隔熱紙', desc: '車窗深淺。', options: TINTS.map((t) => ({ name: t.name, value: t.value })) }] },
  { key: 'neon', label: '霓虹', icon: '✨', slots: [
    { key: 'neon', label: '顏色', desc: '底盤霓虹燈。', options: colors(NEONS, '關', true) },
    { key: 'neonFx', label: '效果', desc: '恆亮、呼吸或跑馬換色。', options: NEON_FX.map((f) => ({ name: f.name, value: f.value })), off: (d) => (d.neon ? null : '先選霓虹燈顏色') }
  ] }
];
// 機車自己的類別（2026-12-02 使用者：機車應該有各自的零件可以改）：車身照汽車那套（只上車殼）、座墊、車架／輪框、大燈光色加光暈、底盤霓虹
const BIKE_CATS: Cat[] = [
  CAR_CATS[0]!,
  { key: 'seat', label: '座墊', icon: '💺', slots: [{ key: 'seat', label: '座墊', desc: '座墊皮革的顏色。', options: colors(SEATS, '原廠'), custom: true }] },
  { key: 'frame', label: '車架', icon: '🔧', slots: [{ key: 'rim', label: '車架／輪框', desc: '車架、避震、輪框這些金屬件一起換色（輪胎不變）。', options: colors(RIMS, '原廠'), custom: true }] },
  { key: 'box', label: '配件', icon: '🧳', slots: [{ key: 'box', label: '置物', desc: '後座裝箱子或籃子；外送箱只是顏色，不接單。', options: BOXES.map((b) => ({ name: b.name, value: b.value })) }] },
  { key: 'light', label: '燈光', icon: '💡', slots: [{ key: 'light', label: '大燈', desc: '大燈光色，車頭一團光暈、前面路面照一片同色的光。', options: LIGHTS.map((l) => ({ name: l.name, value: l.hex, color: l.hex ?? undefined, glow: true })) }] },
  CAR_CATS.find((c) => c.key === 'neon')!
];
// 兩輪的（摩托車、NSR）模型是一整塊：輪框、懸吊、空力沒作用（S224 審查），格子打叉
const support = computed<ModSupport | null>(() => props.support?.(current.value.name) ?? null);
const bike = computed(() => support.value?.bike ?? isMoto(current.value.name));
const CATS = computed(() => (bike.value ? BIKE_CATS : CAR_CATS));
// 汽車鎖起來的類別與原因（照模型零件）；機車的類別本來就只列改得到的
const lockReason = (key: Tab): string | null => {
  const s = support.value;
  if (bike.value || !s) return null;
  if ((key === 'stance' || key === 'rim') && !s.wheels) return '這款的輪子跟車身連在一起，換不了';
  if (key === 'aero' && !s.spoiler) return '這款找不到裝尾翼的位置';
  if (key === 'glass' && !s.glass) return '這款沒有分開的車窗';
  if (key === 'light' && !s.light) return '這款的大燈畫在車身上，換不了顏色';
  return null;
};
const locked = (key: Tab) => !!lockReason(key);
const tab = ref<Tab>('paint');
const slotIdx = ref(0);
const cat = computed(() => CATS.value.find((c) => c.key === tab.value) ?? CATS.value[0]!);
const slot = computed(() => cat.value.slots[slotIdx.value] ?? cat.value.slots[0]!);
watch(tab, () => (slotIdx.value = 0));
watch(current, () => { if (locked(tab.value) || !CATS.value.some((c) => c.key === tab.value)) tab.value = 'paint'; });

const valueOf = (key: Key) => draft.value[key] as unknown;
const pick = (key: Key, v: unknown) => ((draft.value as Record<Key, unknown>)[key] = v);
const listed = computed(() => slot.value.options.find((o) => o.value === valueOf(slot.value.key)));
// 自訂顏色：值是顏色、但不在色票裡
const customPicked = computed(() => !!slot.value.custom && !listed.value && typeof valueOf(slot.value.key) === 'string');
const picked = computed<Opt>(() => listed.value ?? (customPicked.value ? { name: `自訂 ${String(valueOf(slot.value.key))}`, value: valueOf(slot.value.key) } : slot.value.options[0]!));
const installed = (o: Opt) => o.value === (saved(current.value.name)[slot.value.key] as unknown);
const offReason = computed(() => slot.value.off?.(draft.value) ?? null);

// 改裝清單：跟原廠不一樣的項目
const changes = computed(() =>
  CATS.value.flatMap((c) => (locked(c.key) ? [] : c.slots.filter((s) => draft.value[s.key] !== STOCK_MOD[s.key]).map((s) => ({ cat: c.label, slot: s.label, name: s.options.find((o) => o.value === draft.value[s.key])?.name ?? (s.custom ? `自訂 ${String(draft.value[s.key])}` : '—') }))))
);
const showList = ref(false);
const dirty = computed(() => !sameMod(draft.value, saved(current.value.name)) || current.value.name !== props.vehicle);

// 光線（只是看的，關掉面板就回到現在的時間）
const LIGHTINGS: { name: string; minute: number | null }[] = [
  { name: '現在', minute: null },
  { name: '早晨', minute: 7 * 60 + 30 },
  { name: '正午', minute: 12 * 60 },
  { name: '黃昏', minute: 17 * 60 + 50 },
  { name: '夜晚', minute: 22 * 60 }
];
const lighting = ref<number | null>(null);
watch(lighting, (m) => emit('light', m));
// 鏡頭（S226）：選類別鏡頭轉到那個部位；自動旋轉預設關（使用者：一般改車畫面車是停著的）
const autoSpin = ref(false);
watch([tab, autoSpin], () => emit('focus', tab.value, autoSpin.value), { immediate: true });

// 底部卡片列：一次排得下就不捲，排不下用 ‹ › 捲
const strip = ref<HTMLElement | null>(null);
const scrollStrip = (d: number) => strip.value?.scrollBy({ left: d * 300, behavior: 'smooth' });
</script>

<template>
  <div class="car-mod" role="dialog" aria-label="改裝我的車" data-testid="car-mod">
    <header class="car-mod-head">
      <span class="badge">🔧 改裝</span>
      <div class="switcher">
        <button type="button" class="arrow" aria-label="上一款" data-testid="car-mod-prev" @click="step(-1)">‹</button>
        <div class="car-name">
          <div class="car-name-label">{{ current.label }}</div>
          <div class="car-name-sub">{{ index + 1 }} / {{ list.length }}</div>
        </div>
        <button type="button" class="arrow" aria-label="下一款" data-testid="car-mod-next" @click="step(1)">›</button>
      </div>
    </header>
    <button type="button" class="close" aria-label="關閉（Esc）" data-testid="car-mod-cancel" @click="emit('close')">✕</button>

    <section class="card info-card">
      <div class="card-title">車輛</div>
      <dl class="rows">
        <div><dt>類型</dt><dd>{{ bike ? '機車' : '汽車' }}</dd></div>
        <div><dt>已改裝</dt><dd>{{ changes.length }} 項</dd></div>
      </dl>
      <div class="card-title sub">光線</div>
      <div class="lightings">
        <button v-for="l in LIGHTINGS" :key="l.name" type="button" class="mini" :class="{ on: lighting === l.minute }" :data-testid="`car-mod-lighting-${l.minute ?? 'now'}`" @click="lighting = l.minute">{{ l.name }}</button>
      </div>
      <div class="card-title sub">鏡頭</div>
      <div class="lightings">
        <button type="button" class="mini" :class="{ on: autoSpin }" :aria-pressed="autoSpin" data-testid="car-mod-autospin" @click="autoSpin = !autoSpin">自動旋轉</button>
      </div>
      <p class="hint">拖曳畫面繞著車看；選類別鏡頭會轉到那個部位</p>
    </section>

    <section class="card side">
      <div class="card-title">改裝選項 <b>{{ cat.label }}</b></div>
      <div class="grid" role="tablist" aria-label="改裝類別">
        <button v-for="c in CATS" :key="c.key" type="button" role="tab" class="cell" :class="{ on: tab === c.key, x: locked(c.key) }" :aria-selected="tab === c.key" :disabled="locked(c.key)" :title="lockReason(c.key) ? `${c.label}（${lockReason(c.key)}）` : c.label" :data-testid="`car-mod-tab-${c.key}`" @click="tab = c.key">
          <span class="cell-icon" aria-hidden="true">{{ locked(c.key) ? '✕' : c.icon }}</span>
          <span class="cell-label">{{ c.label }}</span>
        </button>
        <span class="cell x" aria-hidden="true"><span class="cell-icon">✕</span></span>
      </div>
      <div v-if="cat.slots.length > 1" class="slots">
        <button v-for="(s, i) in cat.slots" :key="s.key" type="button" class="mini" :class="{ on: slotIdx === i }" :data-testid="`car-mod-slot-${s.key}`" @click="slotIdx = i">{{ s.label }}</button>
      </div>
      <div class="detail">
        <div class="detail-name">{{ slot.label }}・{{ picked.name }}</div>
        <p class="detail-desc">{{ picked.desc ?? slot.desc }}</p>
        <p v-if="offReason" class="detail-off">{{ offReason }}</p>
        <p class="detail-foot">只有你自己看得到。儲存後這款就是你的車，按 C 叫出來也是這個樣子。</p>
      </div>
    </section>

    <section class="strip-wrap" :class="{ off: offReason }" :aria-label="`${slot.label}選項`">
      <button type="button" class="strip-arrow" aria-label="往左" @click="scrollStrip(-1)">‹</button>
      <div ref="strip" class="strip">
        <button v-for="o in slot.options" :key="String(o.value)" type="button" class="opt" :class="{ picked: picked === o }" :disabled="!!offReason" :data-testid="`car-mod-${slot.key}-${o.value === null ? 'stock' : String(o.value).replace('#', '')}`" @click="pick(slot.key, o.value)">
          <span v-if="o.color" class="opt-swatch" :style="{ background: o.color, boxShadow: o.glow ? `0 0 10px ${o.color}` : undefined }" />
          <span v-else class="opt-icon" aria-hidden="true">{{ cat.icon }}</span>
          <span class="opt-name">{{ o.name }}</span>
          <span v-if="installed(o)" class="opt-badge">已裝</span>
        </button>
        <label v-if="slot.custom" class="opt" :class="{ picked: customPicked, off: !!offReason }" :data-testid="`car-mod-${slot.key}-custom`">
          <span class="opt-swatch custom" :style="{ background: customPicked ? String(valueOf(slot.key)) : undefined }" />
          <span class="opt-name">自訂</span>
          <input type="color" class="opt-color" :value="customPicked ? String(valueOf(slot.key)) : '#888888'" :disabled="!!offReason" :aria-label="`自訂${slot.label}`" @input="pick(slot.key, ($event.target as HTMLInputElement).value.toLowerCase())" />
        </label>
      </div>
      <button type="button" class="strip-arrow" aria-label="往右" @click="scrollStrip(1)">›</button>
    </section>

    <div class="actions">
      <div class="actions-row">
        <button type="button" class="btn" data-testid="car-mod-reset" @click="Object.assign(draft, STOCK_MOD)">回原廠</button>
        <button type="button" class="btn" :class="{ on: showList }" data-testid="car-mod-list" @click="showList = !showList">改裝清單</button>
      </div>
      <button type="button" class="btn primary" :disabled="!dirty" data-testid="car-mod-save" @click="emit('save', current.name, { ...draft })">儲存</button>
    </div>

    <section v-if="showList" class="card list-card" data-testid="car-mod-changes">
      <div class="card-title">改裝清單 · {{ current.label }}</div>
      <p v-if="!changes.length" class="hint">全部原廠</p>
      <ul v-else>
        <li v-for="c in changes" :key="c.cat + c.slot"><span>{{ c.cat }}・{{ c.slot }}</span><b>{{ c.name }}</b></li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
/* 城市 HUD：固定深底白字（不跟深淺主題）。車在中間最大：左上車輛資訊、右上類別格與說明、底部一排選項卡、右下按鈕 */
.car-mod { position: absolute; inset: 0; pointer-events: none; z-index: 5; color: #f3f4f6; --pink: #ff4f9a; --panel: rgba(20, 22, 30, 0.86); }
.car-mod > * { pointer-events: auto; }
.car-mod-head { position: absolute; top: 52px; left: 16px; display: flex; align-items: center; gap: 12px; }
.badge { padding: 7px 16px; border-radius: 999px; background: var(--panel); font-weight: 700; letter-spacing: 1px; border-left: 3px solid var(--pink); }
.switcher { display: flex; align-items: center; gap: 8px; padding: 4px 8px; border-radius: 999px; background: var(--panel); }
.arrow { width: 32px; height: 32px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.35); background: rgba(255, 255, 255, 0.08); color: #fff; font-size: 20px; line-height: 1; cursor: pointer; }
.arrow:hover { background: rgba(255, 255, 255, 0.18); }
.car-name { min-width: 140px; text-align: center; }
.car-name-label { font-size: 16px; font-weight: 700; }
.car-name-sub { font-size: 11px; color: #cbd5e1; }
.close { position: absolute; top: 52px; right: 16px; width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.3); background: var(--panel); color: #fff; font-size: 16px; cursor: pointer; }

.card { background: var(--panel); border-radius: 10px; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.4); padding: 10px 12px; }
.card-title { font-size: 13px; font-weight: 700; padding-left: 8px; border-left: 3px solid var(--pink); margin-bottom: 8px; }
.card-title.sub { margin-top: 10px; }
.card-title b { color: #fff; margin-left: 4px; }
.info-card { position: absolute; top: 104px; left: 16px; width: 220px; }
.rows { margin: 0; }
.rows div { display: flex; justify-content: space-between; font-size: 12px; padding: 3px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
.rows dt { color: #cbd5e1; }
.rows dd { margin: 0; }
.lightings, .slots { display: flex; flex-wrap: wrap; gap: 5px; }
.slots { margin: 10px 0 2px; }
.mini { padding: 4px 9px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.25); background: rgba(255, 255, 255, 0.06); color: #e5e7eb; font-size: 12px; cursor: pointer; }
.mini.on { background: var(--pink); border-color: var(--pink); color: #fff; }
.hint { margin: 8px 0 0; font-size: 11px; color: #94a3b8; }

.side { position: absolute; top: 52px; right: 64px; width: 284px; }
.grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.cell { aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border-radius: 8px; border: 2px solid transparent; background: #f1f3f6; color: #1f2937; cursor: pointer; padding: 0; }
.cell-icon { font-size: 22px; line-height: 1; }
.cell-label { font-size: 11px; }
.cell.on { border-color: var(--pink); box-shadow: 0 0 0 2px rgba(255, 79, 154, 0.35); }
.cell.x { background: rgba(255, 255, 255, 0.12); color: rgba(255, 255, 255, 0.45); cursor: default; }
.detail { margin-top: 10px; padding-top: 8px; border-top: 1px solid rgba(255, 255, 255, 0.12); }
.detail-name { font-size: 15px; font-weight: 700; }
.detail-desc { margin: 6px 0 0; font-size: 12px; line-height: 1.6; color: #e2e8f0; min-height: 38px; }
.detail-off { margin: 4px 0 0; font-size: 12px; color: #fbbf24; }
.detail-foot { margin: 8px 0 0; font-size: 11px; color: #94a3b8; line-height: 1.5; }

.strip-wrap { position: absolute; left: 16px; bottom: 20px; right: 240px; display: flex; align-items: center; gap: 6px; }
.strip-wrap.off .strip { opacity: 0.4; }
.strip { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 4px; }
.strip::-webkit-scrollbar { display: none; }
.strip-arrow { flex: none; width: 30px; height: 64px; border-radius: 6px; border: 1px solid rgba(255, 255, 255, 0.25); background: var(--panel); color: #fff; font-size: 20px; cursor: pointer; }
.opt { position: relative; flex: none; width: 96px; height: 78px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; border-radius: 8px; border: 2px solid rgba(255, 255, 255, 0.15); background: rgba(20, 22, 30, 0.9); color: #f3f4f6; cursor: pointer; padding: 4px; }
.opt:disabled { cursor: default; }
.opt.picked { border-color: var(--pink); box-shadow: 0 0 0 2px rgba(255, 79, 154, 0.35); }
.opt-swatch { width: 34px; height: 34px; border-radius: 6px; border: 2px solid rgba(255, 255, 255, 0.3); }
.opt-swatch.custom { background: conic-gradient(red, yellow, lime, cyan, blue, magenta, red); }
.opt-color { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; height: 100%; }
.opt.off { opacity: 0.6; cursor: default; }
.opt-icon { font-size: 26px; line-height: 1; }
.opt-name { font-size: 12px; }
.opt-badge { position: absolute; top: 3px; right: 3px; padding: 0 4px; border-radius: 4px; background: var(--pink); font-size: 10px; }

.actions { position: absolute; right: 16px; bottom: 20px; width: 210px; display: flex; flex-direction: column; gap: 6px; }
.actions-row { display: flex; gap: 6px; }
.actions-row .btn { flex: 1; }
.btn { padding: 9px 12px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, 0.35); background: #eef0f3; color: #1f2937; cursor: pointer; font-size: 13px; font-weight: 600; }
.btn.on { background: #fff; outline: 2px solid var(--pink); }
.btn.primary { background: var(--pink); border-color: var(--pink); color: #fff; font-weight: 700; }
.btn:disabled { opacity: 0.5; cursor: default; }
.list-card { position: absolute; right: 16px; bottom: 120px; width: 210px; max-height: 40vh; overflow: auto; }
.list-card ul { list-style: none; margin: 0; padding: 0; }
.list-card li { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; padding: 4px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.08); }
.list-card li span { color: #cbd5e1; }

.cell:focus-visible, .opt:focus-visible, .btn:focus-visible, .arrow:focus-visible, .mini:focus-visible, .close:focus-visible, .strip-arrow:focus-visible { outline: 2px solid #93c5fd; outline-offset: 1px; }
@media (max-width: 760px) {
  .info-card { display: none; }
  .side { top: 100px; right: 8px; left: 8px; width: auto; }
  .strip-wrap { right: 8px; left: 8px; bottom: 110px; }
  .actions { right: 8px; left: 8px; width: auto; }
  .list-card { right: 8px; left: 8px; width: auto; bottom: 200px; }
}
</style>
