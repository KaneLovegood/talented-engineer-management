import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DEFAULT_CANVAS_BLOCKS } from '@/features/admission-cycles/types/application-form-template.types';
import type { CreateRuleSetInput, ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import { getActivatePreconditionError } from './wizard-actions';
import {
  type AbruptLeaveSnapshot,
  createKeepaliveTrackingState,
  dispatchAbruptLeaveKeepalive,
  persistUnsavedOnUnmount,
} from './wizard-autosave-helpers';
import { loadStep1LocalDraft } from './wizard-draft-storage';
import {
  buildMetaSnapshotJson,
  buildMetaSnapshotJsonFromCreateInput,
  resolveInitialFormHydration,
} from './wizard-state-helpers';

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
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, String(value));
    },
  };
}

function makeSnapshot(overrides: Partial<AbruptLeaveSnapshot> = {}): AbruptLeaveSnapshot {
  const createInput: CreateRuleSetInput = {
    allowedCoordinatorIds: [],
    authorName: 'Admin',
    authorRole: 'Quản trị viên hệ thống',
    description: 'Mô tả',
    entryCohortCode: 'K21',
    majorCode: 'IT1',
    majorName: 'Khoa học máy tính',
    managingDepartment: 'Khoa CNTT',
    name: 'Bộ tiêu chí K21',
    publicationScope: 'DEPARTMENT',
    reuseCriterionIds: [],
    templateKind: 'ADMISSION',
  };
  return {
    baseFormTemplate: null,
    buildCreatePayload: () => createInput,
    buildStep1Draft: () => ({
      applicableCohort: '21',
      description: 'Mô tả',
      majorCode: 'IT1',
      majorName: 'Khoa học máy tính',
      managingDepartment: 'FIT',
      name: 'Bộ tiêu chí K21',
      publicationScope: 'DEPARTMENT',
      savedAt: '2026-11-25T10:00:00.000Z',
      sourceSignature: 'fresh',
      templateKind: 'ADMISSION',
    }),
    buildUpdatePayload: () => ({ name: 'Bộ tiêu chí K21' }),
    cleanedBlocks: null,
    currentFormJson: null,
    currentMetaJson: buildMetaSnapshotJsonFromCreateInput(createInput),
    hasUserOrSourceContent: true,
    isFormHydrated: false,
    isMetaHydrated: true,
    isStep1Valid: true,
    lastSavedFormJson: '',
    lastSavedMetaJson: '',
    ruleSetId: '',
    userId: 'user-1',
    versionId: '',
    versionUpdatedAt: null,
    ...overrides,
  };
}

describe('wizard-autosave-helpers & state checks', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = createMemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    vi.stubGlobal('localStorage', storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. keeps Step 1 local draft on visibilitychange until keepalive POST returns ok, then hydrates', async () => {
    const createdRuleSet: ScoringRuleSet = {
      id: 'rs-created-1',
      entryCohortCode: 'K21',
      name: 'Bộ tiêu chí K21',
      description: 'Mô tả',
      isActive: true,
      createdAt: '2026-11-25T10:00:00.000Z',
      updatedAt: '2026-11-25T10:00:00.000Z',
      latestVersion: {
        id: 'v1',
        ruleSetId: 'rs-created-1',
        versionNumber: 1,
        status: 'DRAFT',
        createdAt: '2026-11-25T10:00:00.000Z',
        updatedAt: '2026-11-25T10:00:00.000Z',
        publishedAt: null,
        archivedAt: null,
        isActive: true,
      },
    };
    let resolveFetch!: (res: Response) => void;
    const fetchMock = vi.fn<typeof fetch>(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        }),
    );
    const onKeepaliveCreated = vi.fn();
    const tracking = createKeepaliveTrackingState();
    const snapshot = makeSnapshot();

    dispatchAbruptLeaveKeepalive(snapshot, tracking, 'visibilitychange', {
      canApplyKeepaliveCreate: () => true,
      fetchImpl: fetchMock,
      onKeepaliveCreated,
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(tracking.inFlightCreate).not.toBeNull();
    expect(loadStep1LocalDraft('user-1', 'fresh')).not.toBeNull();

    // Subsequent pagehide clears local draft optimistically without sending a duplicate POST.
    dispatchAbruptLeaveKeepalive(snapshot, tracking, 'pagehide', {
      canApplyKeepaliveCreate: () => true,
      fetchImpl: fetchMock,
      onKeepaliveCreated,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(loadStep1LocalDraft('user-1', 'fresh')).toBeNull();

    resolveFetch({
      ok: true,
      json: async () => createdRuleSet,
    } as Response);
    const resolved = await tracking.inFlightCreate?.promise;

    expect(resolved?.created).toEqual(createdRuleSet);
    expect(tracking.inFlightCreate).toBeNull();
    expect(tracking.keepaliveCreatedResult?.created.id).toBe('rs-created-1');
    expect(onKeepaliveCreated).toHaveBeenCalledWith(createdRuleSet, snapshot.buildCreatePayload());

    persistUnsavedOnUnmount(snapshot, tracking);
    expect(loadStep1LocalDraft('user-1', 'fresh')).toBeNull();
  });

  it('2. preserves Step 1 local draft when visibilitychange keepalive POST fails', async () => {
    const fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve({ ok: false, status: 500 } as Response),
    );
    const onKeepaliveCreated = vi.fn();
    const tracking = createKeepaliveTrackingState();
    const snapshot = makeSnapshot();

    dispatchAbruptLeaveKeepalive(snapshot, tracking, 'visibilitychange', {
      canApplyKeepaliveCreate: () => true,
      fetchImpl: fetchMock,
      onKeepaliveCreated,
    });

    const result = await tracking.inFlightCreate?.promise;
    expect(result).toBeNull();
    expect(tracking.keepaliveCreatedResult).toBeNull();
    expect(onKeepaliveCreated).not.toHaveBeenCalled();
    expect(loadStep1LocalDraft('user-1', 'fresh')).not.toBeNull();
  });

  it('3. rejects older local form backups when timestamps are parseable even with timezone offset strings', () => {
    const result = resolveInitialFormHydration({
      assignableCriteria: [],
      backup: {
        baseUpdatedAt: '2026-11-25T10:00:00.000+07:00', // 03:00Z < 09:00Z
        blocks: [DEFAULT_CANVAS_BLOCKS[0]],
        savedAt: '2026-11-25T11:00:00.000+07:00', // 04:00Z < 09:00Z
      },
      defaultBlocks: DEFAULT_CANVAS_BLOCKS,
      savedBlocks: DEFAULT_CANVAS_BLOCKS,
      versionUpdatedAt: '2026-11-25T09:00:00.000Z',
    });

    expect(result.restoredFromBackup).toBe(false);
    expect(result.restoredBlocks).toBeNull();
    expect(result.shouldClearStaleBackup).toBe(true);
  });

  it('4. aligns buildMetaSnapshotJsonFromCreateInput with buildMetaSnapshotJson & validates activation preconditions', () => {
    const state = makeSnapshot().buildStep1Draft();
    const org = {
      effectiveDepartmentName: 'Khoa CNTT',
      effectiveFacultyCode: 'FIT',
      effectiveMajorCode: 'it1',
      effectiveMajorName: 'Khoa học máy tính',
      selectedFaculty: null,
      selectedMajor: null,
    };
    const fromState = buildMetaSnapshotJson({ org, state });
    const fromInput = buildMetaSnapshotJsonFromCreateInput({
      description: state.description,
      entryCohortCode: `K${state.applicableCohort}`,
      majorCode: 'it1',
      majorName: state.majorName,
      managingDepartment: 'Khoa CNTT',
      name: state.name,
      publicationScope: state.publicationScope,
      templateKind: state.templateKind,
    });

    expect(fromInput).toBe(fromState);
    expect(getActivatePreconditionError({ criteriaCount: 0, orphanedCodes: [] })).toContain(
      '1 tiêu chí',
    );
    expect(getActivatePreconditionError({ criteriaCount: 1, orphanedCodes: ['GPA'] })).toContain(
      'GPA',
    );
    expect(getActivatePreconditionError({ criteriaCount: 1, orphanedCodes: [] })).toBeNull();
  });
});
