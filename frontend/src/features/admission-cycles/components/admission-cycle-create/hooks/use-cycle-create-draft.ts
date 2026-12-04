'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import type { AdmissionCycleType } from '@/features/admission-cycles/types/admission-cycle.types';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { notification } from '@/lib/notification';
import { toLocalDatetimeString } from '@/lib/utils';

export interface AdmissionCycleCreateDraft {
  allowPaperSubmission: boolean;
  applicationFormTemplateId: string;
  description: string;
  endDate: string;
  entryProgramId: string;
  entrySourceCycleId: string;
  isNameCustomized: boolean;
  name: string;
  programId: string;
  quota: string;
  rosterEnrollmentIds: string[];
  scoringRuleSetVersionId: string;
  startDate: string;
  studyPlanTemplateId: string;
  type: AdmissionCycleType;
}

interface SavedCycleCreateDraftRecord {
  draft: AdmissionCycleCreateDraft;
  savedAt: string;
}

interface CycleCreateDraftSetters {
  setAllowPaperSubmission: (val: boolean) => void;
  setApplicationFormTemplateId: (val: string) => void;
  setDescription: (val: string) => void;
  setEndDate: (val: string) => void;
  setIsNameCustomized: (val: boolean) => void;
  setName: (val: string) => void;
  setProgramId: (val: string) => void;
  setQuota: (val: string) => void;
  setRawStartDate: (val: string) => void;
  setRosterEnrollmentIds: (val: string[]) => void;
  setScoringRuleSetVersionId: (val: string) => void;
  setStudyPlanTemplateId: (val: string) => void;
  setType: (val: AdmissionCycleType) => void;
}

interface UseCycleCreateDraftParams {
  enabled: boolean;
  hasMultipleSelectableVersions?: boolean;
  initialType: AdmissionCycleType;
  onResetToDefaults?: () => void;
  paramProgramId: string;
  setters: CycleCreateDraftSetters;
  sourceCycleId: string;
  userId?: string | null;
  value: AdmissionCycleCreateDraft;
}

const SAVED_DRAFT_STORAGE_PREFIX = 'kstn_cycle_create_saved_draft:';

function getSavedDraftKey(userId: string, paramProgramId: string, sourceCycleId: string): string {
  return `${SAVED_DRAFT_STORAGE_PREFIX}${userId}:${paramProgramId || 'all'}:${sourceCycleId || 'none'}`;
}

function loadSavedDraftRecord(key: string): SavedCycleCreateDraftRecord | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<SavedCycleCreateDraftRecord>;
    if (!parsed?.draft || typeof parsed.savedAt !== 'string') {
      window.localStorage.removeItem(key);
      return null;
    }
    return { draft: parsed.draft, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

function writeSavedDraftRecord(key: string, record: SavedCycleCreateDraftRecord): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

function removeSavedDraftRecord(key: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal failures.
  }
}

function formatSavedTimeLabel(isoString: string | null): string | null {
  if (!isoString) {
    return null;
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function applyDraftToSetters(
  draft: AdmissionCycleCreateDraft,
  setters: CycleCreateDraftSetters,
): void {
  if (draft.type) {
    setters.setType(draft.type);
  }
  if (draft.programId) {
    setters.setProgramId(draft.programId);
  }
  if (draft.scoringRuleSetVersionId) {
    setters.setScoringRuleSetVersionId(draft.scoringRuleSetVersionId);
  }
  if (draft.name) {
    setters.setName(draft.name);
  }
  setters.setIsNameCustomized(Boolean(draft.isNameCustomized));
  if (draft.quota !== undefined) {
    setters.setQuota(draft.quota);
  }
  if (draft.description !== undefined) {
    setters.setDescription(draft.description);
  }
  if (draft.applicationFormTemplateId !== undefined) {
    setters.setApplicationFormTemplateId(draft.applicationFormTemplateId);
  }
  if (draft.studyPlanTemplateId !== undefined) {
    setters.setStudyPlanTemplateId(draft.studyPlanTemplateId);
  }
  if (typeof draft.allowPaperSubmission === 'boolean') {
    setters.setAllowPaperSubmission(draft.allowPaperSubmission);
  }
  if (draft.startDate) {
    setters.setRawStartDate(draft.startDate);
  }
  if (draft.endDate) {
    setters.setEndDate(draft.endDate);
  }
  if (Array.isArray(draft.rosterEnrollmentIds)) {
    setters.setRosterEnrollmentIds(draft.rosterEnrollmentIds);
  }
}

/** Clears any cached create-cycle draft on the active workspace tab before starting a fresh cycle. */
export function clearCycleCreateDraft(): void {
  const { activeTabId, clearFormDraft } = useWorkspaceTabsStore.getState();
  if (activeTabId) {
    clearFormDraft(activeTabId, 'admission-cycle-create');
  }
}

/**
 * Persists in-progress cycle creation state per workspace tab AND supports explicit persistent
 * "Lưu nháp" saves in per-user localStorage so partially configured forms survive leaving the page.
 */
export function useCycleCreateDraft({
  enabled,
  hasMultipleSelectableVersions = false,
  initialType,
  onResetToDefaults,
  paramProgramId,
  setters,
  sourceCycleId,
  userId,
  value,
}: UseCycleCreateDraftParams) {
  const hasUserChangedProgram = Boolean(value.programId && value.programId !== paramProgramId);

  const isDirty = Boolean(
    hasUserChangedProgram ||
    (hasMultipleSelectableVersions && Boolean(value.scoringRuleSetVersionId)) ||
    value.type !== initialType ||
    value.isNameCustomized ||
    (!paramProgramId && value.name.trim()) ||
    value.description.trim() ||
    value.applicationFormTemplateId ||
    value.studyPlanTemplateId ||
    !value.allowPaperSubmission ||
    value.rosterEnrollmentIds.length > 0,
  );

  const canSave = Boolean(
    userId &&
    (isDirty ||
      value.programId ||
      value.name.trim() ||
      value.quota ||
      value.scoringRuleSetVersionId),
  );

  const settersRef = useRef(setters);
  settersRef.current = setters;
  const resetRef = useRef(onResetToDefaults);
  resetRef.current = onResetToDefaults;

  const isHydrated = useWorkspaceTabsStore((state) => state.isHydrated);
  const tabDraft = useWorkspaceFormDraft<AdmissionCycleCreateDraft>({
    enabled,
    formKey: 'admission-cycle-create',
    isDirty,
    onRestore: (draft) => {
      const matchesEntryContext =
        typeof draft.entryProgramId === 'string' &&
        draft.entryProgramId === paramProgramId &&
        (draft.entrySourceCycleId ?? '') === sourceCycleId;

      if (!matchesEntryContext) {
        clearCycleCreateDraft();
        return;
      }

      applyDraftToSetters(draft, settersRef.current);
    },
    value,
  });

  const storageKey = userId ? getSavedDraftKey(userId, paramProgramId, sourceCycleId) : null;
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [lastSavedSerialized, setLastSavedSerialized] = useState<string | null>(null);
  const checkedStorageKeyRef = useRef<string | null>(null);
  const serializedValue = JSON.stringify(value);

  useEffect(() => {
    if (!enabled || !isHydrated || !storageKey) {
      return;
    }
    if (checkedStorageKeyRef.current === storageKey) {
      return;
    }
    checkedStorageKeyRef.current = storageKey;

    const record = loadSavedDraftRecord(storageKey);
    if (!record) {
      setSavedAt(null);
      setLastSavedSerialized(null);
      return;
    }

    const matchesEntryContext =
      typeof record.draft.entryProgramId === 'string' &&
      record.draft.entryProgramId === paramProgramId &&
      (record.draft.entrySourceCycleId ?? '') === sourceCycleId;

    if (!matchesEntryContext) {
      removeSavedDraftRecord(storageKey);
      return;
    }

    setSavedAt(record.savedAt);
    setLastSavedSerialized(JSON.stringify(record.draft));

    const activeTabId = tabDraft.activeTabId;
    const hasExistingTabDraft = Boolean(
      activeTabId &&
      useWorkspaceTabsStore.getState().drafts[activeTabId]?.['admission-cycle-create'],
    );
    if (!hasExistingTabDraft) {
      applyDraftToSetters(record.draft, settersRef.current);
    }
  }, [enabled, isHydrated, paramProgramId, sourceCycleId, storageKey, tabDraft.activeTabId]);

  const clearSaved = useCallback(() => {
    if (storageKey) {
      removeSavedDraftRecord(storageKey);
    }
    setSavedAt(null);
    setLastSavedSerialized(null);
  }, [storageKey]);

  const saveNow = useCallback(() => {
    if (!storageKey) {
      return;
    }
    const nowIso = new Date().toISOString();
    const ok = writeSavedDraftRecord(storageKey, { draft: value, savedAt: nowIso });
    if (!ok) {
      notification.error('Không thể lưu nháp trên trình duyệt này.');
      return;
    }
    if (tabDraft.activeTabId) {
      useWorkspaceTabsStore
        .getState()
        .setFormDraft(tabDraft.activeTabId, 'admission-cycle-create', value);
    }
    setSavedAt(nowIso);
    setLastSavedSerialized(serializedValue);
    notification.success('Đã lưu nháp cấu hình đợt xét duyệt.');
  }, [serializedValue, storageKey, tabDraft.activeTabId, value]);

  const discard = useCallback(() => {
    clearSaved();
    tabDraft.clearDraft();
    const now = new Date();
    const end = new Date(now);
    end.setDate(end.getDate() + 14);
    const s = settersRef.current;
    s.setType(initialType);
    s.setProgramId(paramProgramId);
    s.setScoringRuleSetVersionId('');
    s.setName('');
    s.setIsNameCustomized(false);
    s.setDescription('');
    s.setQuota('');
    s.setAllowPaperSubmission(true);
    s.setApplicationFormTemplateId('');
    s.setStudyPlanTemplateId('');
    s.setRosterEnrollmentIds([]);
    s.setRawStartDate(toLocalDatetimeString(now));
    s.setEndDate(toLocalDatetimeString(end));
    resetRef.current?.();
    notification.info('Đã xóa bản nháp đã lưu.');
  }, [clearSaved, initialType, paramProgramId, tabDraft]);

  const isSynced = Boolean(lastSavedSerialized && lastSavedSerialized === serializedValue);

  return {
    ...tabDraft,
    savedDraft: {
      canSave,
      clearSaved,
      discard,
      hasSaved: Boolean(savedAt),
      isSynced,
      savedAtLabel: formatSavedTimeLabel(savedAt),
      saveNow,
    },
  };
}
