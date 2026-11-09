import { ref } from 'vue';
export const activeTour = ref<string | null>(null);
export type Tutorial = 'introduction' | 'issues' | 'backlog' | 'deployment';
export const requestedTour = ref<Tutorial>('introduction');
export const introductionRequest = ref(0);
export function requestTutorial(scope: Tutorial) { requestedTour.value = scope; introductionRequest.value++; }
export function requestIntroduction() { requestTutorial('introduction'); }
