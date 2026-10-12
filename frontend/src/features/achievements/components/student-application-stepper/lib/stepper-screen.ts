'use client';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import type {
  ApplicationScreenAction,
  ApplicationScreenState,
  ApplicationStep,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import { applyEmptyFormDefaults } from '@/features/achievements/lib/student-application-prefill';

export const initialScreenState: ApplicationScreenState = {
  applicationForm: {},
  studyPlan: {
    programName: '',
    academicYear: '',
    cohortCode: '',
    studyGoals: '',
    items: [],
  },
  initialized: false,
  message: null,
  selections: {},
  step: 1,
  submissionMethod: 'ONLINE',
};

export function applicationScreenReducer(
  state: ApplicationScreenState,
  action: ApplicationScreenAction,
): ApplicationScreenState {
  switch (action.type) {
    case 'initialize': {
      const app = action.application;
      const serverPlan = app.studyPlan;
      const cached = action.cachedDraft;

      const baseForm = (app.applicationForm ??
        state.applicationForm) as Partial<ApplicationFormData>;
      const mergedForm = cached?.applicationForm
        ? { ...baseForm, ...cached.applicationForm }
        : baseForm;

      const serverSelections = Object.fromEntries(
        (app.selections ?? []).map((item) => [item.criterionCode, item.achievementIds]),
      );
      const mergedSelections = cached?.selections
        ? { ...serverSelections, ...cached.selections }
        : serverSelections;

      const basePlan = {
        ...state.studyPlan,
        ...(serverPlan ?? {}),
        items: Array.isArray(serverPlan?.items) ? serverPlan.items : [],
      };
      const mergedPlan = cached?.studyPlan
        ? {
            ...basePlan,
            ...cached.studyPlan,
            items:
              Array.isArray(cached.studyPlan.items) && cached.studyPlan.items.length > 0
                ? cached.studyPlan.items
                : basePlan.items,
          }
        : basePlan;

      return {
        ...state,
        applicationForm: mergedForm as Record<string, unknown>,
        initialized: true,
        selections: mergedSelections,
        studyPlan: mergedPlan,
        submissionMethod: cached?.submissionMethod ?? app.submissionMethod ?? 'ONLINE',
      };
    }
    case 'form_prefill': {
      // Late prefill must never overwrite what the student already typed.
      const merged = applyEmptyFormDefaults(state.applicationForm, action.form);
      if (merged === state.applicationForm) {
        return state;
      }
      return { ...state, applicationForm: merged };
    }
    case 'form_field':
      return {
        ...state,
        applicationForm: {
          ...state.applicationForm,
          [action.field]: action.value,
        },
      };
    case 'study_plan':
      return {
        ...state,
        studyPlan: {
          ...action.plan,
          items: Array.isArray(action.plan?.items) ? action.plan.items : [],
        },
      };
    case 'message':
      return { ...state, message: action.message };
    case 'select':
      return {
        ...state,
        selections: {
          ...state.selections,
          [action.criterionCode]: action.ids,
        },
      };
    case 'merge_select': {
      // Chỉ cộng thêm id mới (từ tab nộp minh chứng), không bao giờ xóa lựa chọn hiện có.
      const previous = state.selections[action.criterionCode] ?? [];
      const next = [...previous, ...action.ids.filter((id) => !previous.includes(id))];
      if (next.length === previous.length) {
        return state;
      }
      return {
        ...state,
        selections: {
          ...state.selections,
          [action.criterionCode]: next,
        },
      };
    }
    case 'step':
      return { ...state, step: Math.max(1, Math.min(4, action.step)) as ApplicationStep };
  }
}
