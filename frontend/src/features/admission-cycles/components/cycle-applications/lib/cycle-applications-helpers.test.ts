import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveInitialApplicationsEntryState } from '@/features/admission-cycles/components/cycle-applications/hooks/use-cycle-applications-return';
import { deriveCycleApplicationState } from '@/features/admission-cycles/components/cycle-applications/lib/cycle-application-item';
import {
  clearCycleApplicationsReturnState,
  consumeCycleApplicationsReturn,
  hasCycleApplicationsReturn,
  markCycleApplicationsReturn,
  peekCycleApplicationsReturnState,
  saveCycleApplicationsReturnState,
} from '@/features/admission-cycles/components/cycle-applications/lib/cycle-applications-helpers';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('cycle applications return state helpers', () => {
  beforeEach(() => {
    vi.stubGlobal('window', { sessionStorage: createMemoryStorage() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('saves, peeks without consuming, and clears full table state', () => {
    saveCycleApplicationsReturnState('cycle-1', {
      activeCycleTab: 'APPLICATIONS',
      appListTab: 'DECIDED',
      criterionFilterCode: 'GPA',
      methodFilter: 'PAPER',
      page: 3,
      pageSize: 50,
      searchQuery: 'Nguyen',
      sortAttrKey: 'score',
      sortDimension: 'score',
      sortDirection: 'desc',
      tableScrollTop: 420,
      windowScrollY: 180,
    });

    expect(hasCycleApplicationsReturn('cycle-1')).toBe(true);
    // Repeated peeks remain StrictMode-safe before unmount/mount effects finish.
    expect(peekCycleApplicationsReturnState('cycle-1')).toEqual({
      activeCycleTab: 'APPLICATIONS',
      appListTab: 'DECIDED',
      criterionFilterCode: 'GPA',
      methodFilter: 'PAPER',
      page: 3,
      pageSize: 50,
      searchQuery: 'Nguyen',
      sortAttrKey: 'score',
      sortDimension: 'score',
      sortDirection: 'desc',
      tableScrollTop: 420,
      windowScrollY: 180,
    });

    clearCycleApplicationsReturnState('cycle-1');
    expect(peekCycleApplicationsReturnState('cycle-1')).toBeNull();
    expect(hasCycleApplicationsReturn('cycle-1')).toBe(false);
  });

  it('remains compatible with legacy marker helper and rejects corrupt payloads', () => {
    markCycleApplicationsReturn('cycle-legacy');
    expect(peekCycleApplicationsReturnState('cycle-legacy')).toEqual({});
    expect(consumeCycleApplicationsReturn('cycle-legacy')).toBe(true);
    expect(consumeCycleApplicationsReturn('cycle-legacy')).toBe(false);

    window.sessionStorage.setItem('cycle:returnApps:bad-json', '{broken');
    expect(peekCycleApplicationsReturnState('bad-json')).toBeNull();

    window.sessionStorage.setItem(
      'cycle:returnApps:partial',
      JSON.stringify({
        appListTab: 'INVALID',
        page: 0,
        pageSize: -5,
        searchQuery: 'Lan',
        sortDimension: 'unknown',
        tableScrollTop: -10,
      }),
    );
    expect(peekCycleApplicationsReturnState('partial')).toEqual({
      searchQuery: 'Lan',
    });
  });

  it('lets explicit URL appTab override saved return state and resets page when group changes', () => {
    saveCycleApplicationsReturnState('cycle-2', {
      activeCycleTab: 'CRITERIA_APPRAISAL',
      appListTab: 'PENDING',
      page: 2,
      searchQuery: 'An',
    });

    const normalReturn = resolveInitialApplicationsEntryState('cycle-2', null, null);
    expect(normalReturn.initialActiveCycleTab).toBe('CRITERIA_APPRAISAL');
    expect(normalReturn.initialFilterState).toMatchObject({
      appListTab: 'PENDING',
      page: 2,
      searchQuery: 'An',
    });

    const explicitOverride = resolveInitialApplicationsEntryState('cycle-2', 'decided', null);
    expect(explicitOverride.initialFilterState).toMatchObject({
      appListTab: 'DECIDED',
      page: 1,
      searchQuery: 'An',
    });

    const criteriaOverride = resolveInitialApplicationsEntryState('cycle-2', null, 'criteria');
    expect(criteriaOverride.initialActiveCycleTab).toBe('CRITERIA_APPRAISAL');

    const allTabOverride = resolveInitialApplicationsEntryState('cycle-2', 'all', null);
    expect(allTabOverride.initialFilterState).toMatchObject({
      appListTab: 'ALL',
      page: 1,
      searchQuery: 'An',
    });
  });

  it('links directly to the filtered criterion form when in criterion filter mode', () => {
    const baseArgs = {
      app: { id: 'app-1', status: 'PENDING', submittedAt: '2026-11-30T10:00:00Z' },
      criterionSubmissionByAppId: new Map(),
      cycleId: 'cycle-1',
      hasUpdatePermission: true,
    };

    const unfiltered = deriveCycleApplicationState({
      ...baseArgs,
      criterionCode: 'GPA',
      isCriterionMode: false,
    });
    expect(unfiltered.detailHref).toBe('/dashboard/admission-cycles/cycle-1/applications/app-1');

    const filtered = deriveCycleApplicationState({
      ...baseArgs,
      criterionCode: 'GPA & TIN',
      isCriterionMode: true,
    });
    expect(filtered.detailHref).toBe(
      '/dashboard/admission-cycles/cycle-1/applications/app-1?criterion=GPA%20%26%20TIN&from=filter',
    );
  });

  it('derives student status dots aligned with reviewed/pending tabs for active and ended cycles', () => {
    const deriveFor = (app: Record<string, unknown>, isCycleEnded = false) =>
      deriveCycleApplicationState({
        app,
        criterionSubmissionByAppId: new Map(),
        cycleId: 'cycle-1',
        hasUpdatePermission: true,
        isCycleEnded,
        isCriterionMode: false,
      });

    expect(
      deriveFor({ id: '1', status: 'PENDING', submittedAt: '2026-11-30T10:00:00Z' }),
    ).toMatchObject({ dotClass: 'bg-amber-500', dotLabel: 'Chờ duyệt' });
    expect(
      deriveFor({ id: '2', status: 'NEEDS_SUPPLEMENT', submittedAt: '2026-11-30T10:00:00Z' }),
    ).toMatchObject({
      dotClass: 'bg-emerald-500',
      dotLabel: 'Đã duyệt (Cần bổ sung)',
    });
    expect(
      deriveFor({ id: '3', status: 'APPROVED', submittedAt: '2026-11-30T10:00:00Z' }),
    ).toMatchObject({
      dotClass: 'bg-emerald-500',
      dotLabel: 'Đã duyệt (Đạt)',
    });
    expect(
      deriveFor({ id: '4', status: 'REJECTED', submittedAt: '2026-11-30T10:00:00Z' }),
    ).toMatchObject({
      dotClass: 'bg-emerald-500',
      dotLabel: 'Đã duyệt (Không đạt)',
    });
    expect(deriveFor({ id: '5', status: 'DRAFT', submittedAt: null })).toMatchObject({
      dotClass: 'bg-slate-400',
      dotLabel: 'Chưa nộp',
    });

    expect(
      deriveFor({ id: '6', status: 'APPROVED', submittedAt: '2026-11-30T10:00:00Z' }, true),
    ).toMatchObject({
      dotClass: 'bg-emerald-500',
      dotLabel: 'Đạt',
    });
    expect(
      deriveFor({ id: '7', status: 'REJECTED', submittedAt: '2026-11-30T10:00:00Z' }, true),
    ).toMatchObject({
      dotClass: 'bg-rose-500',
      dotLabel: 'Không đạt',
    });
  });
});
