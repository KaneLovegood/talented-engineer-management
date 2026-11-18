'use client';

import type { EffectiveClassItem } from '@/features/programs/components/program-create/lib/program-create-utils';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';

export interface ProgramCreateDraftState {
  facultyCode: string;
  majorCode: string;
  entryCohortNumber: string;
  talentedEngineerYear: string;
  name: string;
  isNameCustomized: boolean;
  customCode: string | null;
  description: string;
  isDescriptionCustomized: boolean;
  hasQuickFilledDescription: boolean;
  classCount: number;
  customClasses: EffectiveClassItem[];
  isClassCodesCustomized: boolean;
}

interface UseProgramCreateDraftParams {
  enabled: boolean;
  value: ProgramCreateDraftState;
  setters: {
    setFacultyCode: (val: string) => void;
    setMajorCode: (val: string) => void;
    setEntryCohortNumber: (val: string) => void;
    setTalentedEngineerYear: (val: string) => void;
    setName: (val: string) => void;
    setIsNameCustomized: (val: boolean) => void;
    setCustomCode: (val: string | null) => void;
    setDescription: (val: string) => void;
    setIsDescriptionCustomized: (val: boolean) => void;
    setHasQuickFilledDescription: (val: boolean) => void;
    setClassCount: (val: number) => void;
    setCustomClasses: (val: EffectiveClassItem[]) => void;
    setIsClassCodesCustomized: (val: boolean) => void;
  };
}

export function useProgramCreateDraft({ enabled, value, setters }: UseProgramCreateDraftParams) {
  const isDirty = Boolean(
    value.facultyCode ||
    value.majorCode ||
    value.entryCohortNumber.trim() ||
    value.name.trim() ||
    value.customCode !== null ||
    value.description.trim() ||
    value.isClassCodesCustomized,
  );

  const { clearDraft } = useWorkspaceFormDraft<ProgramCreateDraftState>({
    formKey: 'program-create',
    enabled,
    isDirty,
    value,
    onRestore: (draft) => {
      if (draft.facultyCode !== undefined) {
        setters.setFacultyCode(draft.facultyCode);
      }
      if (draft.majorCode !== undefined) {
        setters.setMajorCode(draft.majorCode);
      }
      if (draft.entryCohortNumber !== undefined) {
        setters.setEntryCohortNumber(draft.entryCohortNumber);
      }
      if (draft.talentedEngineerYear !== undefined) {
        setters.setTalentedEngineerYear(draft.talentedEngineerYear);
      }
      if (draft.name !== undefined) {
        setters.setName(draft.name);
      }
      if (typeof draft.isNameCustomized === 'boolean') {
        setters.setIsNameCustomized(draft.isNameCustomized);
      }
      if (draft.customCode !== undefined) {
        setters.setCustomCode(draft.customCode);
      }
      if (draft.description !== undefined) {
        setters.setDescription(draft.description);
      }
      if (typeof draft.isDescriptionCustomized === 'boolean') {
        setters.setIsDescriptionCustomized(draft.isDescriptionCustomized);
      }
      if (typeof draft.hasQuickFilledDescription === 'boolean') {
        setters.setHasQuickFilledDescription(draft.hasQuickFilledDescription);
      }
      if (typeof draft.classCount === 'number' && draft.classCount >= 1) {
        setters.setClassCount(draft.classCount);
      }
      if (Array.isArray(draft.customClasses)) {
        setters.setCustomClasses(draft.customClasses);
      }
      if (typeof draft.isClassCodesCustomized === 'boolean') {
        setters.setIsClassCodesCustomized(draft.isClassCodesCustomized);
      }
    },
  });

  return { clearDraft };
}
