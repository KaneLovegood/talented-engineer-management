'use client';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import type {
  StudentApplication,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';

export type ApplicationStep = 1 | 2 | 3 | 4;

export interface ApplicationScreenState {
  applicationForm: Partial<ApplicationFormData>;
  /**
   * Revision of the server draft this form was loaded from, updated only after
   * this screen writes successfully. It travels with the form so a refetch from
   * another tab can never make an old form overwrite a newer draft.
   */
  draftRevision?: number;
  studyPlan: StudyPlanData;
  initialized: boolean;
  message: { error: boolean; text: string } | null;
  selections: Record<string, string[]>;
  step: ApplicationStep;
  submissionMethod: 'ONLINE' | 'PAPER';
}

export interface CachedApplicationDraft {
  editingSubmitted?: boolean;
  explicitResubmitIds?: string[];
  applicationStatus?: string;
  applicationForm?: Partial<ApplicationFormData>;
  /** Draft revision the cached data was based on; null/absent for legacy caches. */
  draftRevision?: number;
  selections?: Record<string, string[]>;
  step?: ApplicationStep;
  studyPlan?: StudyPlanData;
  submissionMethod?: 'ONLINE' | 'PAPER';
  savedAt?: number;
}

export type ApplicationScreenAction =
  | {
      application: StudentApplication;
      cachedDraft?: CachedApplicationDraft | null;
      useDraft?: boolean;
      type: 'initialize';
    }
  | { criterionCode: string; ids: string[]; type: 'select' }
  | { criterionCode: string; ids: string[]; type: 'merge_select' }
  | { field: keyof ApplicationFormData; type: 'form_field'; value: unknown }
  | { draftRevision: number; type: 'draft_revision' }
  | { form: Partial<ApplicationFormData>; type: 'form_prefill' }
  | { plan: StudyPlanData; type: 'study_plan' }
  | { message: ApplicationScreenState['message']; type: 'message' }
  | { step: ApplicationStep; type: 'step' };
