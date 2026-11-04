import { NEEDS_CONFIRM } from '@/sprints/filter';

/** 色票 id，順序與後端 `label.Colors` 一致；實際顏色是 App.vue 的 `--iini-label-<id>-bg／-fg`（淺深色各一組）。
 * 不含橘與紅：醒目只給「待確認」一個標籤（S42 既有邏輯，warning 加粗），一般標籤才不會看起來像它。 */
export const LABEL_PALETTE = ['blue', 'sky', 'teal', 'green', 'lime', 'purple', 'indigo', 'pink', 'brown', 'gray'] as const;
export type LabelColorId = (typeof LABEL_PALETTE)[number];

export const LABEL_COLOR_NAMES: Record<LabelColorId, string> = {
  blue: '藍', sky: '天藍', teal: '青', green: '綠', lime: '黃綠', purple: '紫', indigo: '靛', pink: '粉', brown: '棕', gray: '灰'
};

export function isLabelColor(id: string | undefined): id is LabelColorId {
  return !!id && (LABEL_PALETTE as readonly string[]).includes(id);
}

/** 沒人設過顏色的標籤用的預設色：中性灰（2026-11-03 使用者決定；優先度、狀態已經有很多顏色，標籤預設再各自上色會撞色又雜亂）。 */
export const DEFAULT_LABEL_COLOR: LabelColorId = 'gray';

/** 解析標籤要用的色票：待確認回 null（用 warning 加粗，不能自選）；有人設過就用設的；否則預設灰色。 */
export function resolveLabelColor(label: string, custom: Record<string, string>): LabelColorId | null {
  if (label === NEEDS_CONFIRM) return null;
  const set = custom[label];
  return isLabelColor(set) ? set : DEFAULT_LABEL_COLOR;
}

// 每個色票只建一次物件：標籤很多的頁面，每個標籤每次 render 都新建物件會讓 naive-ui 重算樣式。
// 這是共用的，呼叫端不能改它（型別標成唯讀）
type LabelColorVars = Readonly<{ color: string; textColor: string; borderColor: string }>;
const COLOR_VARS = Object.fromEntries(
  LABEL_PALETTE.map((id) => [id, { color: `var(--iini-label-${id}-bg)`, textColor: `var(--iini-label-${id}-fg)`, borderColor: 'transparent' }])
) as Record<LabelColorId, LabelColorVars>;

export const labelColorVars = (id: LabelColorId): LabelColorVars => COLOR_VARS[id];
