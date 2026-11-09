import { readStore, writeStore } from '@/issues/safeStorage';
export interface TourProgress { status: 'in_progress' | 'completed' | 'skipped'; step: number }
export function readProgress(key: string): TourProgress | null {
  const raw = readStore(key);
  // S109 stored completion as a single 1. Preserve that history.
  if (raw === '1') return { status: 'completed', step: 0 };
  try {
    const value = JSON.parse(raw ?? 'null');
    if (!value || !['in_progress', 'completed', 'skipped'].includes(value.status) || !Number.isInteger(value.step) || value.step < 0) return null;
    return { status: value.status, step: value.step };
  } catch { return null; }
}
export function saveProgress(key: string, status: TourProgress['status'], step: number) { writeStore(key, JSON.stringify({ status, step })); }
