import { inject, onBeforeUnmount, onMounted, type InjectionKey } from 'vue';

export type BackHandler = () => boolean;
export const peachBackKey: InjectionKey<(handler: BackHandler) => () => void> = Symbol('PeachOS back');

export function usePeachBack(handler: BackHandler) {
  const register = inject(peachBackKey, null);
  let unbind: (() => void) | undefined;
  onMounted(() => { unbind = register?.(handler); });
  onBeforeUnmount(() => unbind?.());
}
