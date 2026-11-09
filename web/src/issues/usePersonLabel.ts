import { computed, h } from 'vue';
import { NTag, type SelectOption, type SelectRenderTag } from 'naive-ui';
import { useAuthStore } from '@/stores/auth';
import PersonLabel from './PersonLabel.vue';
import { usePeopleStore } from '@/stores/people';

/** Naive UI 的選項、單選值與多選標籤共用相同的姓名及帳號色。 */
export function usePersonLabel() {
  const auth = useAuthStore();
  const people = usePeopleStore();
  const assigneeFilterOptions = computed(() => [
    ...(auth.canEdit ? [{ label: '我的', value: 'me' as const }] : []),
    { label: '未指派', value: 'none' as const },
    ...people.filterOptions
  ]);
  const renderPersonLabel = (option: SelectOption) => option.value === 'self' ? String(option.label ?? '') : h(PersonLabel, {
    personId: typeof option.value === 'number' ? option.value : option.value === 'me' ? auth.user?.id ?? null : null,
    label: String(option.label ?? '')
  });
  const renderPersonTag: SelectRenderTag = ({ option, handleClose }) => h(NTag, {
    size: 'small', closable: true,
    onClose: (event: MouseEvent) => { event.stopPropagation(); handleClose(); }
  }, () => renderPersonLabel(option));
  return { renderPersonLabel, renderPersonTag, assigneeFilterOptions };
}
