import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { CanvasDocumentBlock } from '@/features/admission-cycles/types/application-form-template.types';
import type { ScoringRuleSet } from '@/features/scoring/types/scoring.types';

import type { WizardFormBackupRecord, WizardStep, WizardStep1Draft } from './wizard.types';
import {
  buildSourceSignature,
  clearAllWizardLocalState,
  clearFormTemplateBackup,
  clearStep1LocalDraft,
  clearWizardStep,
  createKeepaliveCreateGuard,
  extractRuleSetFromKeepaliveResponse,
  getUtf8ByteLength,
  KEEPALIVE_MAX_BYTES,
  loadFormTemplateBackup,
  loadStep1LocalDraft,
  loadWizardStep,
  saveFormTemplateBackup,
  saveStep1LocalDraft,
  saveWizardStep,
  sendKeepaliveJson,
} from './wizard-draft-storage';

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

function installTestStorage(): Storage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.clear();
      return window.localStorage;
    }
  } catch {
    // Fall back to an in-memory stub in Node Vitest environment.
  }
  const memoryStorage = createMemoryStorage();
  if (typeof window === 'undefined') {
    vi.stubGlobal('window', { localStorage: memoryStorage });
  }
  vi.stubGlobal('localStorage', memoryStorage);
  return memoryStorage;
}

function makeStep1Draft(overrides: Partial<WizardStep1Draft> = {}): WizardStep1Draft {
  return {
    sourceSignature: 'fresh',
    name: 'Bộ tiêu chí KSTN K21',
    managingDepartment: 'FIT',
    majorCode: 'IT1',
    majorName: 'Khoa học máy tính',
    applicableCohort: '21',
    templateKind: 'ADMISSION',
    publicationScope: 'DEPARTMENT',
    description: 'Bản nháp bước 1',
    savedAt: '2026-11-25T10:00:00.000Z',
    ...overrides,
  };
}

function makeCanvasBlock(): CanvasDocumentBlock {
  return {
    id: 'block-1',
    type: 'TITLE',
    style: {
      align: 'center',
      fontSize: 16,
      fontWeight: 'bold',
      fontStyle: 'normal',
      textDecoration: 'none',
    },
    content: 'ĐƠN ĐĂNG KÝ XÉT TUYỂN',
  };
}

describe('wizard-draft-storage', () => {
  let storage: Storage;

  beforeEach(() => {
    storage = installTestStorage();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('1. isolates Step 1 drafts by userId and cleans up corrupted JSON', () => {
    const draft = makeStep1Draft();

    expect(saveStep1LocalDraft('user-a', draft)).toBe(true);
    expect(storage.getItem('kstn_scoring_wizard_step1:user-a')).not.toBeNull();
    expect(loadStep1LocalDraft('user-a', 'fresh')).toEqual(draft);
    expect(loadStep1LocalDraft('user-b', 'fresh')).toBeNull();
    expect(loadStep1LocalDraft(null, 'fresh')).toBeNull();
    expect(saveStep1LocalDraft(undefined, draft)).toBe(false);

    storage.setItem('kstn_scoring_wizard_step1:user-a', '{broken-json');
    expect(loadStep1LocalDraft('user-a', 'fresh')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_step1:user-a')).toBeNull();

    storage.setItem('kstn_scoring_wizard_step1:user-a', JSON.stringify({ name: 'invalid' }));
    expect(loadStep1LocalDraft('user-a', 'fresh')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_step1:user-a')).toBeNull();
  });

  it('2. checks sourceSignature so fresh drafts do not overwrite copy flows', () => {
    const freshDraft = makeStep1Draft({ sourceSignature: 'fresh' });
    saveStep1LocalDraft('user-a', freshDraft);

    expect(loadStep1LocalDraft('user-a', 'src:rs-1')).toBeNull();
    expect(loadStep1LocalDraft('user-a', 'fresh')).toEqual(freshDraft);

    expect(buildSourceSignature({})).toBe('fresh');
    expect(buildSourceSignature({ sourceRuleSetId: 'rs-1' })).toBe('src:rs-1');
    expect(buildSourceSignature({ systemTemplateId: 'sys-1' })).toBe('sys:sys-1');
    expect(buildSourceSignature({ libraryTemplateId: 'lib-1' })).toBe('lib:lib-1');

    clearStep1LocalDraft('user-a');
    expect(loadStep1LocalDraft('user-a', 'fresh')).toBeNull();
  });

  it('3. persists, validates (1 | 2 | 3 only), and clears wizard step per userId and ruleSetId', () => {
    saveWizardStep('user-a', 'rs-1', 2);

    expect(storage.getItem('kstn_scoring_wizard_step:user-a:rs-1')).toBe('2');
    expect(loadWizardStep('user-a', 'rs-1')).toBe(2);
    expect(loadWizardStep('user-b', 'rs-1')).toBeNull();

    saveWizardStep('user-a', 'rs-1', 4 as unknown as WizardStep);
    expect(loadWizardStep('user-a', 'rs-1')).toBe(2);

    storage.setItem('kstn_scoring_wizard_step:user-a:rs-1', '4');
    expect(loadWizardStep('user-a', 'rs-1')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_step:user-a:rs-1')).toBeNull();

    storage.setItem('kstn_scoring_wizard_step:user-a:rs-1', '"2"');
    expect(loadWizardStep('user-a', 'rs-1')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_step:user-a:rs-1')).toBeNull();

    saveWizardStep('user-a', 'rs-1', 3);
    expect(loadWizardStep('user-a', 'rs-1')).toBe(3);

    clearWizardStep('user-a', 'rs-1');
    expect(loadWizardStep('user-a', 'rs-1')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_step:user-a:rs-1')).toBeNull();
  });

  it('4. persists, loads, cleans corrupted entries, and clears form-template backups', () => {
    const record: WizardFormBackupRecord = {
      blocks: [makeCanvasBlock()],
      baseUpdatedAt: '2026-11-25T10:00:00.000Z',
      savedAt: '2026-11-25T10:02:00.000Z',
    };

    expect(saveFormTemplateBackup('user-a', 'v1', record)).toBe(true);
    expect(storage.getItem('kstn_scoring_wizard_form_backup:user-a:v1')).not.toBeNull();
    expect(loadFormTemplateBackup('user-a', 'v1')).toEqual(record);
    expect(loadFormTemplateBackup('user-b', 'v1')).toBeNull();

    storage.setItem('kstn_scoring_wizard_form_backup:user-a:v1', '{bad-json');
    expect(loadFormTemplateBackup('user-a', 'v1')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_form_backup:user-a:v1')).toBeNull();

    saveFormTemplateBackup('user-a', 'v1', record);
    clearFormTemplateBackup('user-a', 'v1');
    expect(loadFormTemplateBackup('user-a', 'v1')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_form_backup:user-a:v1')).toBeNull();
  });

  it('5. clears all wizard local state and handles storage write failures safely', () => {
    saveStep1LocalDraft('user-a', makeStep1Draft());
    saveWizardStep('user-a', 'rs-1', 2);
    saveFormTemplateBackup('user-a', 'v1', {
      blocks: [makeCanvasBlock()],
      baseUpdatedAt: null,
      savedAt: '2026-11-25T10:02:00.000Z',
    });

    clearAllWizardLocalState('user-a', { ruleSetId: 'rs-1', versionId: 'v1' });

    expect(storage.getItem('kstn_scoring_wizard_step1:user-a')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_step:user-a:rs-1')).toBeNull();
    expect(storage.getItem('kstn_scoring_wizard_form_backup:user-a:v1')).toBeNull();

    vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(saveStep1LocalDraft('user-a', makeStep1Draft())).toBe(false);
    expect(
      saveFormTemplateBackup('user-a', 'v1', {
        blocks: [],
        baseUpdatedAt: null,
        savedAt: '2026-11-25T10:03:00.000Z',
      }),
    ).toBe(false);
  });

  it('6. enforces KEEPALIVE_MAX_BYTES (60_000) in sendKeepaliveJson and returns Response | null', async () => {
    expect(KEEPALIVE_MAX_BYTES).toBe(60_000);
    expect(getUtf8ByteLength('abc')).toBe(3);
    expect(getUtf8ByteLength('ệ')).toBe(3);

    const okResponse = { ok: true, status: 200 } as Response;
    const fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(okResponse));
    const smallPayload = { applicationFormTemplate: { blocks: [makeCanvasBlock()] } };
    const expectedBody = JSON.stringify(smallPayload);

    const sent = await sendKeepaliveJson({
      url: '/api/scoring/versions/v1/form-template',
      method: 'PUT',
      payload: smallPayload,
      fetchImpl: fetchMock,
    });

    expect(sent).toBe(okResponse);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/scoring/versions/v1/form-template', {
      method: 'PUT',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: expectedBody,
    });

    fetchMock.mockClear();
    const wrapperLength = JSON.stringify({ data: '' }).length;
    const exactLimitPayload = { data: 'a'.repeat(KEEPALIVE_MAX_BYTES - wrapperLength) };
    expect(getUtf8ByteLength(JSON.stringify(exactLimitPayload))).toBe(KEEPALIVE_MAX_BYTES);
    expect(
      await sendKeepaliveJson({
        url: '/api/scoring/versions/v1/form-template',
        method: 'PUT',
        payload: exactLimitPayload,
        fetchImpl: fetchMock,
      }),
    ).toBe(okResponse);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockClear();
    const oversizedPayload = { data: 'a'.repeat(KEEPALIVE_MAX_BYTES - wrapperLength + 1) };
    expect(getUtf8ByteLength(JSON.stringify(oversizedPayload))).toBe(KEEPALIVE_MAX_BYTES + 1);
    expect(
      await sendKeepaliveJson({
        url: '/api/scoring/versions/v1/form-template',
        method: 'PUT',
        payload: oversizedPayload,
        fetchImpl: fetchMock,
      }),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    const multibyteOversized = { data: 'ệ'.repeat(20_001) };
    expect(JSON.stringify(multibyteOversized).length).toBeLessThan(KEEPALIVE_MAX_BYTES);
    expect(getUtf8ByteLength(JSON.stringify(multibyteOversized))).toBeGreaterThan(
      KEEPALIVE_MAX_BYTES,
    );
    expect(
      await sendKeepaliveJson({
        url: '/api/scoring/versions/v1/form-template',
        method: 'PUT',
        payload: multibyteOversized,
        fetchImpl: fetchMock,
      }),
    ).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    const failingFetch = vi.fn<typeof fetch>(() => Promise.reject(new Error('Network down')));
    expect(
      await sendKeepaliveJson({
        url: '/api/scoring/rule-sets',
        method: 'POST',
        payload: { name: 'Fails' },
        fetchImpl: failingFetch,
      }),
    ).toBeNull();

    vi.stubGlobal('fetch', fetchMock);
    expect(
      await sendKeepaliveJson({
        url: '/api/scoring/rule-sets',
        method: 'POST',
        payload: { name: 'Keepalive POST' },
      }),
    ).toBe(okResponse);
    expect(fetchMock).toHaveBeenCalledWith('/api/scoring/rule-sets', {
      method: 'POST',
      credentials: 'include',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Keepalive POST' }),
    });
  });

  it('7. tracks sent payload fingerprints in createKeepaliveCreateGuard', () => {
    const guard = createKeepaliveCreateGuard();

    expect(guard.canSend('fp-1')).toBe(true);
    guard.markSent('fp-1');
    expect(guard.canSend('fp-1')).toBe(false);
    expect(guard.canSend('fp-2')).toBe(true);
  });

  it('8. extracts ScoringRuleSet safely from direct and enveloped keepalive responses', async () => {
    const created: ScoringRuleSet = {
      id: 'rs-1',
      entryCohortCode: 'K21',
      name: 'Bộ tiêu chí K21',
      description: '',
      isActive: true,
      createdAt: '2026-11-25T10:00:00.000Z',
      updatedAt: '2026-11-25T10:00:00.000Z',
      latestVersion: null,
    };

    expect(
      await extractRuleSetFromKeepaliveResponse({
        ok: true,
        json: async () => created,
      } as Response),
    ).toEqual(created);

    expect(
      await extractRuleSetFromKeepaliveResponse({
        ok: true,
        json: async () => ({ data: created }),
      } as Response),
    ).toEqual(created);

    expect(
      await extractRuleSetFromKeepaliveResponse({
        ok: false,
        json: async () => created,
      } as Response),
    ).toBeNull();

    expect(
      await extractRuleSetFromKeepaliveResponse({
        ok: true,
        json: async () => {
          throw new Error('Empty body');
        },
      } as unknown as Response),
    ).toBeNull();

    expect(
      await extractRuleSetFromKeepaliveResponse({
        ok: true,
        json: async () => ({ message: 'missing id' }),
      } as Response),
    ).toBeNull();
  });
});
