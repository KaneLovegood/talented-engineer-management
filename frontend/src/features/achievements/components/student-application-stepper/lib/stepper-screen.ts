'use client';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import type {
  ApplicationScreenAction,
  ApplicationScreenState,
  ApplicationStep,
} from '@/features/achievements/components/student-application-stepper/lib/stepper-types';
import {
  getApplicationDraftSelections,
  singleAchievementIds,
} from '@/features/achievements/lib/application-draft-selections';
import { applyEmptyFormDefaults } from '@/features/achievements/lib/student-application-prefill';

import { hasCachedDraftRevision } from './stepper-draft-cache';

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

// Mỗi tiêu chí chỉ được giữ tối đa 1 thành tích (chặn dữ liệu cũ/lỗi
// từ server, cache nháp hay hành động cũ còn lưu nhiều id).
const capSingleSelection = singleAchievementIds;

export function applicationScreenReducer(
  state: ApplicationScreenState,
  action: ApplicationScreenAction,
): ApplicationScreenState {
  switch (action.type) {
    case 'initialize': {
      const app = action.application;
      const serverPlan = app.studyPlan;
      const useDraft = action.useDraft !== false;
      const cached =
        useDraft && hasCachedDraftRevision(action.cachedDraft) ? action.cachedDraft : null;
      // Restore the data and its base revision as a pair: a cached form may be
      // based on an older server revision than the one currently fetched.
      const cachedRevision = cached?.draftRevision;
      const draftRevision = typeof cachedRevision === 'number' ? cachedRevision : app.draftRevision;

      const baseForm = ((useDraft ? app.draft?.applicationForm : null) ??
        app.applicationForm ??
        state.applicationForm) as Partial<ApplicationFormData>;
      const mergedForm = cached?.applicationForm
        ? { ...baseForm, ...cached.applicationForm }
        : baseForm;

      const serverSelections = Object.fromEntries(
        (useDraft ? getApplicationDraftSelections(app) : (app.selections ?? [])).map((item) => [
          item.criterionCode,
          item.achievementIds,
        ]),
      );
      const merged = cached?.selections
        ? { ...serverSelections, ...cached.selections }
        : serverSelections;
      const mergedSelections = Object.fromEntries(
        Object.entries(merged).map(([code, ids]) => [
          code,
          useDraft ? capSingleSelection(ids as string[]) : ids,
        ]),
      );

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
        draftRevision,
        initialized: true,
        selections: mergedSelections,
        studyPlan: mergedPlan,
        submissionMethod: cached?.submissionMethod ?? app.submissionMethod ?? 'ONLINE',
      };
    }
    case 'draft_revision':
      return { ...state, draftRevision: action.draftRevision };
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
          [action.criterionCode]: capSingleSelection(action.ids),
        },
      };
    case 'merge_select': {
      // A newly declared item replaces this criterion's previous selection.
      const previous = state.selections[action.criterionCode] ?? [];
      const next = capSingleSelection(action.ids);
      if (next.length === 0 || (previous.length === 1 && previous[0] === next[0])) {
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
