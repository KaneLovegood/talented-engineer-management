'use client';

import type { AdmissionCycleType } from '@/features/admission-cycles/types/admission-cycle.types';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';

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

interface UseCycleCreateDraftParams {
  enabled: boolean;
  initialType: AdmissionCycleType;
  paramProgramId: string;
  sourceCycleId: string;
  value: AdmissionCycleCreateDraft;
  setters: {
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
  };
}

/** Clears any cached create-cycle draft on the active workspace tab before starting a fresh cycle. */
export function clearCycleCreateDraft(): void {
  const { activeTabId, clearFormDraft } = useWorkspaceTabsStore.getState();
  if (activeTabId) {
    clearFormDraft(activeTabId, 'admission-cycle-create');
  }
}

/**
 * Persists in-progress cycle creation state per workspace tab, scoped to the exact entry context
 * (`paramProgramId` + `sourceCycleId`) so drafts from a program detail shortcut never leak when
 * opening "Tạo đợt xét tuyển" from the cycle list or a different program.
 */
export function useCycleCreateDraft({
  enabled,
  initialType,
  paramProgramId,
  setters,
  sourceCycleId,
  value,
}: UseCycleCreateDraftParams) {
  const hasUserChangedProgram = Boolean(value.programId && value.programId !== paramProgramId);

  const isDirty = Boolean(
    hasUserChangedProgram ||
    value.type !== initialType ||
    value.isNameCustomized ||
    (!paramProgramId && value.name.trim()) ||
    value.description.trim() ||
    value.applicationFormTemplateId ||
    value.studyPlanTemplateId ||
    !value.allowPaperSubmission ||
    value.rosterEnrollmentIds.length > 0,
  );

  return useWorkspaceFormDraft<AdmissionCycleCreateDraft>({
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
    },
    value,
  });
}
