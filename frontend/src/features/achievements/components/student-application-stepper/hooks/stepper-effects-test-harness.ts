import type * as ReactQuery from '@tanstack/react-query';
import type * as React from 'react';
import { afterEach, beforeEach, vi } from 'vitest';

import { useStepperEffects } from '@/features/achievements/components/student-application-stepper/hooks/use-stepper-effects';
import {
  applicationScreenReducer,
  initialScreenState,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-screen';

// Run the hook's effects without a browser while keeping the form reducer and
// profile mapping real, so assertions cover the resulting student information.
const { effects, queryClient, scheduler } = vi.hoisted(() => ({
  effects: [] as Array<() => unknown>,
  queryClient: {
    getQueryData: vi.fn((): { draftRevision: number } | undefined => undefined),
    invalidateQueries: () => Promise.resolve(),
  },
  scheduler: {
    dependencies: [] as Array<readonly unknown[] | undefined>,
    index: 0,
    refIndex: 0,
    refs: [] as Array<{ current: unknown }>,
  },
}));
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof React>()),
  useEffect: (effect: () => unknown, dependencies?: readonly unknown[]) => {
    const index = scheduler.index++;
    const previous = scheduler.dependencies[index];
    scheduler.dependencies[index] = dependencies;
    if (
      !dependencies ||
      !previous ||
      dependencies.some((value, i) => !Object.is(value, previous[i]))
    ) {
      effects.push(effect);
    }
  },
  // Keep refs across renders, the way React does: the initialization guard is
  // only meaningful when the same ref object survives a re-render.
  useRef: (initialValue: unknown) => {
    const index = scheduler.refIndex++;
    scheduler.refs[index] ??= { current: initialValue };
    return scheduler.refs[index];
  },
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQuery>()),
  useQueryClient: () => queryClient,
}));
vi.mock('@/features/achievements/components/achievement-selector', () => ({
  isAchievementMatchingCriterion: () => false,
}));

type EffectArgs = Parameters<typeof useStepperEffects>[0];

export function createScreen(overrides: Partial<EffectArgs> = {}) {
  let screen = initialScreenState;
  const dispatched: Array<Parameters<EffectArgs['dispatch']>[0]> = [];
  const args: EffectArgs = {
    activeTab: 'APPLY_STEPPER',
    application: { applicationForm: {}, selections: [], status: 'DRAFT' },
    applicationCriteria: [],
    applicationForm: screen.applicationForm,
    applicationQueryIsSuccess: true,
    canEditSubmitted: false,
    cycle: null,
    cycleId: 'cycle-1',
    dispatch: (action) => {
      dispatched.push(action);
      screen = applicationScreenReducer(screen, action);
    },
    draftCacheKey: null,
    draftRevision: screen.draftRevision,
    editingSubmitted: false,
    effectiveAchievements: [],
    explicitResubmitIds: [],
    isHistory: false,
    prefill: null,
    profileIsLoading: false,
    readOnly: false,
    screenInitialized: screen.initialized,
    selections: screen.selections,
    setActiveTab: () => {},
    setEditingSubmitted: () => {},
    setExpandedCriteria: () => {},
    setExplicitResubmitIds: () => {},
    step: screen.step,
    studentProfile: {
      className: 'DHHTTT18A',
      dateOfBirth: '2004-01-01',
      phone: '0900000000',
    },
    studyPlan: screen.studyPlan,
    submissionMethod: 'ONLINE',
    ...overrides,
  };
  return {
    dispatched,
    getState: () => screen,
    render(overrides: Partial<EffectArgs> = {}) {
      effects.length = 0;
      scheduler.index = 0;
      scheduler.refIndex = 0;
      // eslint-disable-next-line react-hooks/rules-of-hooks -- React scheduling is supplied by the test harness.
      useStepperEffects({
        ...args,
        ...overrides,
        applicationForm: screen.applicationForm,
        draftRevision: screen.draftRevision,
        screenInitialized: screen.initialized,
        selections: screen.selections,
        studyPlan: screen.studyPlan,
      });
      const cleanups = effects.map((effect) => effect());
      for (const cleanup of cleanups) {
        if (typeof cleanup === 'function') {
          cleanup();
        }
      }
      return screen;
    },
  };
}

beforeEach(() => {
  scheduler.dependencies = [];
  scheduler.index = 0;
  scheduler.refIndex = 0;
  scheduler.refs = [];
  queryClient.getQueryData.mockReset();
  queryClient.getQueryData.mockReturnValue(undefined);
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    removeItem: (key: string) => storage.delete(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.stubGlobal('window', new EventTarget());
});

afterEach(() => vi.unstubAllGlobals());

export { queryClient };
