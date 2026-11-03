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

/** 沒人設過顏色時的自動配色：名稱相同一定同色。 */
export function autoLabelColor(label: string): LabelColorId {
  let hash = 0;
  for (const char of label) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return LABEL_PALETTE[hash % LABEL_PALETTE.length]!;
}

/** 解析標籤要用的色票：待確認回 null（用 warning 加粗，不能自選）；有人設過就用設的；否則自動配色。 */
export function resolveLabelColor(label: string, custom: Record<string, string>): LabelColorId | null {
  if (label === NEEDS_CONFIRM) return null;
  const set = custom[label];
  return isLabelColor(set) ? set : autoLabelColor(label);
}

export function labelColorVars(id: LabelColorId) {
  return { color: `var(--iini-label-${id}-bg)`, textColor: `var(--iini-label-${id}-fg)`, borderColor: 'transparent' };
}
