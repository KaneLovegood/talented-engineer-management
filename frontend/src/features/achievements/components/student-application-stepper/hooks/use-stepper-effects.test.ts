import type * as ReactQuery from '@tanstack/react-query';
import type * as React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useStepperEffects } from '@/features/achievements/components/student-application-stepper/hooks/use-stepper-effects';
import {
  applicationScreenReducer,
  initialScreenState,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-screen';

// Run the hook's effects without a browser while keeping the form reducer and
// profile mapping real, so assertions cover the resulting student information.
const { effects, scheduler } = vi.hoisted(() => ({
  effects: [] as Array<() => unknown>,
  scheduler: { index: 0, dependencies: [] as Array<readonly unknown[] | undefined> },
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
  useRef: (current: unknown) => ({ current }),
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof ReactQuery>()),
  useQueryClient: () => ({}),
}));
vi.mock('@/features/achievements/components/achievement-selector', () => ({
  isAchievementMatchingCriterion: () => false,
}));

type EffectArgs = Parameters<typeof useStepperEffects>[0];

function createScreen(overrides: Partial<EffectArgs> = {}) {
  let screen = initialScreenState;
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
      screen = applicationScreenReducer(screen, action);
    },
    draftCacheKey: null,
    editingSubmitted: false,
    effectiveAchievements: [],
    isHistory: false,
    prefill: null,
    profileIsLoading: false,
    readOnly: false,
    screenInitialized: screen.initialized,
    selections: screen.selections,
    setActiveTab: () => {},
    setEditingSubmitted: () => {},
    setExpandedCriteria: () => {},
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
    render() {
      effects.length = 0;
      scheduler.index = 0;
      // eslint-disable-next-line react-hooks/rules-of-hooks -- React scheduling is supplied by the test harness.
      useStepperEffects({
        ...args,
        applicationForm: screen.applicationForm,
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
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    removeItem: (key: string) => storage.delete(key),
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.stubGlobal('window', new EventTarget());
});

afterEach(() => vi.unstubAllGlobals());

describe('application screen initialization', () => {
  it('initializes a loaded draft and fills its empty fields from the profile', () => {
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Saved student', studentCode: '22680001' },
        selections: [],
        status: 'DRAFT',
      },
    });

    expect(screen.render().initialized).toBe(true);
    expect(screen.render().applicationForm).toMatchObject({
      className: 'DHHTTT18A',
      dateOfBirth: '2004-01-01',
      fullName: 'Saved student',
      phone: '0900000000',
      studentCode: '22680001',
    });
    expect(screen.render().applicationForm.className).toBe('DHHTTT18A');
  });

  it.each([false, true])(
    'does not initialize without a loaded application (success=%s)',
    (success) => {
      const screen = createScreen({ application: null, applicationQueryIsSuccess: success });

      expect(screen.render().initialized).toBe(false);
      expect(screen.render().applicationForm).toEqual({});
    },
  );

  it('does not initialize from cached query data while the request is unsuccessful', () => {
    const screen = createScreen({ applicationQueryIsSuccess: false });

    expect(screen.render().initialized).toBe(false);
    expect(screen.render().applicationForm).toEqual({});
  });

  it('restores a newer local draft before filling missing profile information', () => {
    localStorage.setItem(
      'draft-1',
      JSON.stringify({ applicationForm: { fullName: 'Local student' }, savedAt: 2000 }),
    );
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Server student' },
        lastSavedAt: new Date(1000).toISOString(),
        selections: [],
        status: 'DRAFT',
      },
      draftCacheKey: 'draft-1',
    });

    screen.render();
    expect(screen.render().applicationForm).toMatchObject({
      className: 'DHHTTT18A',
      fullName: 'Local student',
    });
  });

  it('loads a historical form without filling it from the current profile', () => {
    const screen = createScreen({
      application: {
        applicationForm: { fullName: 'Historical student' },
        selections: [],
        status: 'PENDING',
      },
      isHistory: true,
      readOnly: true,
    });

    expect(screen.render().initialized).toBe(true);
    expect(screen.render().applicationForm).toEqual({ fullName: 'Historical student' });
  });
});
