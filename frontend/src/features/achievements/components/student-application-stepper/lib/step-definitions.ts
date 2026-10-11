import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import { applyEmptyFormDefaults } from '@/features/achievements/lib/student-application-prefill';
import type {
  StudentAchievement,
  StudentApplication,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';

export type ApplicationStep = 1 | 2 | 3 | 4;

export interface ApplicationScreenState {
  applicationForm: Partial<ApplicationFormData>;
  studyPlan: StudyPlanData;
  initialized: boolean;
  message: { error: boolean; text: string } | null;
  selections: Record<string, string[]>;
  step: ApplicationStep;
  submissionMethod: 'ONLINE' | 'PAPER';
}

export interface StudentApplicationStepperProps {
  achievements: StudentAchievement[];
  /**
   * Opens one exact attempt read-only. Without it the screen loads the current
   * attempt of the cycle, which is the only one that may be edited or submitted.
   */
  applicationId?: string;
  cycleId: string;
  initialTab?: 'CRITERIA_INFO' | 'APPLY_STEPPER';
  onApplicationChanged: () => Promise<void>;
}

export interface CachedApplicationDraft {
  applicationForm?: Partial<ApplicationFormData>;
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
      type: 'initialize';
    }
  | { criterionCode: string; ids: string[]; type: 'select' }
  | { criterionCode: string; ids: string[]; type: 'merge_select' }
  | { field: keyof ApplicationFormData; type: 'form_field'; value: unknown }
  | { form: Partial<ApplicationFormData>; type: 'form_prefill' }
  | { plan: StudyPlanData; type: 'study_plan' }
  | { message: ApplicationScreenState['message']; type: 'message' }
  | { step: ApplicationStep; type: 'step' };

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

      const basePlan: StudyPlanData = {
        ...state.studyPlan,
        ...(serverPlan ?? {}),
        items: Array.isArray(serverPlan?.items) ? serverPlan.items : [],
      };
      const mergedPlan: StudyPlanData = cached?.studyPlan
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

export const STEP_LABELS = [
  'Xác nhận thông tin',
  'Chọn thành tích',
  'Kế hoạch học tập',
  'Kiểm tra và nộp',
];

export const STEP_ID_BY_NUMBER: Record<ApplicationStep, string> = {
  1: 'personal-info',
  2: 'achievements',
  3: 'study-plan',
  4: 'review-submit',
};

export const STEP_NUMBER_BY_ID: Record<string, ApplicationStep> = {
  'personal-info': 1,
  achievements: 2,
  'study-plan': 3,
  'review-submit': 4,
};

export const STEP_LABEL_BY_ID: Record<string, string> = {
  'personal-info': 'Xác nhận thông tin',
  achievements: 'Chọn thành tích',
  'study-plan': 'Kế hoạch học tập',
  'review-submit': 'Kiểm tra và nộp',
};
