import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue';
import { useAuthStore } from '@/stores/auth';
import { usePeopleStore } from '@/stores/people';
import { groupByProject, historyRows, sprintsInMonth, type HistoryRow } from './history';
import { fetchHistoryCatalog, fetchHistoryIssues } from './historyApi';

export function useSprintHistory() {
  const auth = useAuthStore();
  const people = usePeopleStore();
  const now = new Date();
  const month = ref(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const onlyMine = ref(auth.canEdit);
  const catalog = shallowRef<Awaited<ReturnType<typeof fetchHistoryCatalog>>>({ sprints: [], epics: [] });
  const rows = shallowRef<HistoryRow[]>([]);
  const loading = ref(true);
  const error = ref('');
  const monthSprints = computed(() => sprintsInMonth(catalog.value.sprints, month.value));
  const shown = computed(() => onlyMine.value ? rows.value.filter(r => r.assignee_id === auth.user?.id) : rows.value);
  const groups = computed(() => groupByProject(shown.value, catalog.value.epics));
  const totalPoints = computed(() => Math.round(groups.value.reduce((n, g) => n + g.points, 0) * 10) / 10);

  let request = 0;
  let loadingCatalog = false;
  async function refresh(includeCatalog: boolean) {
    const id = ++request;
    loading.value = true;
    error.value = '';
    try {
      if (includeCatalog) {
        loadingCatalog = true;
        const [next] = await Promise.all([fetchHistoryCatalog(), people.ensure()]);
        if (id !== request) return;
        catalog.value = next;
        loadingCatalog = false;
      }
      const sprints = monthSprints.value;
      const { parents, children } = await fetchHistoryIssues(sprints);
      if (id === request) rows.value = historyRows(sprints, parents, children);
    } catch (err) {
      if (id === request) error.value = (err as Error).message;
    } finally {
      if (id === request) {
        loadingCatalog = false;
        loading.value = false;
      }
    }
  }
  const load = () => refresh(true);
  // 目錄未回來時只記住最新月份。目錄讀完會使用當下的月份發出查詢。
  watch(month, () => { if (!loadingCatalog) void refresh(false); });
  onScopeDispose(() => { request++; });

  return { month, monthSprints, onlyMine, canEdit: computed(() => auth.canEdit), shown, groups, totalPoints, loading, error, load };
}
