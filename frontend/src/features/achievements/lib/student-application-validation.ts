import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import type {
  ActiveCycleCriterion,
  StudentAchievement,
  StudyPlanData,
} from '@/features/achievements/types/achievement.types';
import { isAchievementBelowFloor } from '@/features/achievements/utils/criterion-floor';

export interface BelowFloorEvidence {
  achievementId: string;
  criterionCode: string;
  criterionName: string;
  floor: number;
  title: string;
}

export interface ApplicationStepValidation {
  /** A selected achievement that does not reach the criterion floor. */
  belowFloorEvidence: BelowFloorEvidence[];
  missingFormFields: string[];
  missingMandatoryCriteria: ActiveCycleCriterion[];
  studyPlanComplete: boolean;
  studyPlanDateErrors: string[];
  unchangedReturnedCriterion?: ActiveCycleCriterion;
}

/**
 * The single source for step 1 completeness. Both the field list and the
 * "is step 1 done" answer come from here, so they cannot disagree.
 */
export const REQUIRED_APPLICATION_FORM_FIELDS: ReadonlyArray<{
  key: keyof ApplicationFormData;
  label: string;
  type: 'text' | 'checkbox';
}> = [
  { key: 'fullName', label: 'Họ và tên', type: 'text' },
  { key: 'dateOfBirth', label: 'Ngày sinh', type: 'text' },
  { key: 'studentCode', label: 'MSSV', type: 'text' },
  { key: 'className', label: 'Lớp', type: 'text' },
  { key: 'cohortCode', label: 'Khóa học', type: 'text' },
  { key: 'majorName', label: 'Ngành', type: 'text' },
  { key: 'facultyName', label: 'Khoa / Viện', type: 'text' },
  { key: 'commitmentAccepted', label: 'Cam kết tính trung thực', type: 'checkbox' },
];

export function collectMissingFormFields(form: Partial<ApplicationFormData>): string[] {
  return REQUIRED_APPLICATION_FORM_FIELDS.filter((field) => {
    if (field.type === 'checkbox') {
      return !form[field.key];
    }
    return !String(form[field.key] ?? '').trim();
  }).map((field) => field.label);
}

export function validateApplicationSteps(input: {
  achievements: StudentAchievement[];
  applicationForm: Partial<ApplicationFormData>;
  criteria: ActiveCycleCriterion[];
  returnedCriteria?: ReadonlyArray<{ criterionCode: string; returnedIds: string[] }>;
  selections: Record<string, string[]>;
  studyPlan: StudyPlanData;
}): ApplicationStepValidation {
  const { achievements, applicationForm, criteria, returnedCriteria, selections, studyPlan } =
    input;
  // Dữ liệu nháp từ server có thể thiếu mảng (ví dụ studyPlan: {} khi sinh
  // viên chưa điền bước 3). Chuẩn hóa ở đây để trang hồ sơ không bao giờ crash.
  const achievementList = Array.isArray(achievements) ? achievements : [];
  const criteriaList = Array.isArray(criteria) ? criteria : [];
  const formData = applicationForm ?? {};
  const selectionMap = selections ?? {};
  const planItems = Array.isArray(studyPlan?.items) ? studyPlan.items : [];
  const achievementById = new Map(
    achievementList.map((achievement) => [achievement.id, achievement]),
  );
  const criterionByCode = new Map(criteriaList.map((criterion) => [criterion.code, criterion]));

  const belowFloorEvidence: BelowFloorEvidence[] = [];
  const satisfiedMandatory = new Set<string>();

  for (const [criterionCode, achievementIds] of Object.entries(selectionMap)) {
    const criterion = criterionByCode.get(criterionCode);
    if (!criterion) {
      continue;
    }
    for (const achievementId of achievementIds) {
      const achievement = achievementById.get(achievementId);
      if (!achievement) {
        continue;
      }
      const check = isAchievementBelowFloor(achievement, criterion);
      if (check.isBelow) {
        // Every selected achievement must clear the floor, optional criteria included.
        belowFloorEvidence.push({
          achievementId,
          criterionCode,
          criterionName: criterion.name,
          floor: check.floor,
          title: achievement.title,
        });
      } else if (criterion.isMandatory) {
        // A mandatory criterion needs at least one valid piece of evidence.
        satisfiedMandatory.add(criterionCode);
      }
    }
  }

  const missingMandatoryCriteria = criteriaList.filter(
    (criterion) => criterion.isMandatory && !satisfiedMandatory.has(criterion.code),
  );
  const unchangedReturned = returnedCriteria?.find(
    ({ criterionCode, returnedIds }) =>
      criterionByCode.has(criterionCode) &&
      selectionMap[criterionCode]?.some((id) => returnedIds.includes(id)),
  );

  const studyPlanDateErrors: string[] = [];
  for (const item of planItems) {
    if (item.startDate && item.endDate) {
      const start = new Date(item.startDate).getTime();
      const end = new Date(item.endDate).getTime();
      if (!isNaN(start) && !isNaN(end) && start > end) {
        studyPlanDateErrors.push(
          `Kế hoạch "${item.title || item.stage || 'học tập'}" có ngày bắt đầu lớn hơn ngày kết thúc.`,
        );
      }
    }
  }

  return {
    belowFloorEvidence,
    missingFormFields: collectMissingFormFields(formData),
    missingMandatoryCriteria,
    studyPlanComplete: planItems.some(
      (item) =>
        Boolean(item.goals?.trim()) ||
        Boolean(item.description?.trim()) ||
        Boolean(item.title?.trim()),
    ),
    studyPlanDateErrors,
    unchangedReturnedCriterion: unchangedReturned
      ? criterionByCode.get(unchangedReturned.criterionCode)
      : undefined,
  };
}

export type ApplicationValidationStep = 1 | 2 | 3;

export interface ApplicationValidationIssue {
  criterionCode?: string;
  message: string;
  step: ApplicationValidationStep;
}

function returnedCriterionIssue(
  criterion?: ActiveCycleCriterion,
): ApplicationValidationIssue | null {
  if (!criterion) {
    return null;
  }
  return {
    criterionCode: criterion.code,
    message: criterion.isMandatory
      ? `Hãy nộp minh chứng mới cho tiêu chí bắt buộc “${criterion.name}”.`
      : `Hãy nộp minh chứng mới cho “${criterion.name}” hoặc bỏ dấu chọn ở minh chứng hiện tại.`,
    step: 2,
  };
}

/**
 * Validates step by step so the user lands on the first step that still needs
 * work, in the same order the form is filled in.
 */
export function findFirstBlockingIssue(
  validation: ApplicationStepValidation,
): ApplicationValidationIssue | null {
  if (validation.missingFormFields.length > 0) {
    return {
      message: `Vui lòng hoàn thiện tất cả các trường bắt buộc trong Đơn xin xét tuyển: ${validation.missingFormFields.join(', ')}.`,
      step: 1,
    };
  }
  const returnedIssue = returnedCriterionIssue(validation.unchangedReturnedCriterion);
  if (returnedIssue) {
    return returnedIssue;
  }
  if (validation.missingMandatoryCriteria.length > 0) {
    return {
      message: `Còn thiếu tiêu chí bắt buộc hoặc minh chứng chưa đạt điểm sàn: ${validation.missingMandatoryCriteria
        .map((criterion) => criterion.name)
        .join(', ')}.`,
      step: 2,
    };
  }
  const belowFloor = validation.belowFloorEvidence[0];
  if (belowFloor) {
    return {
      criterionCode: belowFloor.criterionCode,
      message: `Tiêu chí "${belowFloor.criterionName}" có minh chứng "${belowFloor.title}" không đạt điểm sàn tối thiểu (${belowFloor.floor}). Vui lòng kiểm tra lại trước khi nộp.`,
      step: 2,
    };
  }
  if (!validation.studyPlanComplete) {
    return {
      message: 'Vui lòng thêm ít nhất một nội dung trong Kế hoạch học tập.',
      step: 3,
    };
  }
  if (validation.studyPlanDateErrors.length > 0) {
    return {
      message: validation.studyPlanDateErrors[0],
      step: 3,
    };
  }
  return null;
}

/** `handleNext` only checks the step the user is leaving. */
export function findBlockingIssueForStep(
  validation: ApplicationStepValidation,
  step: ApplicationValidationStep,
): ApplicationValidationIssue | null {
  if (step === 1 && validation.missingFormFields.length > 0) {
    return {
      message: `Vui lòng hoàn thiện các mục bắt buộc: ${validation.missingFormFields.join(', ')}.`,
      step: 1,
    };
  }
  if (step === 2) {
    const returnedIssue = returnedCriterionIssue(validation.unchangedReturnedCriterion);
    if (returnedIssue) {
      return returnedIssue;
    }
    if (validation.missingMandatoryCriteria.length > 0) {
      return {
        message: `Vui lòng chọn minh chứng đạt điểm sàn cho các tiêu chí bắt buộc: ${validation.missingMandatoryCriteria
          .map((criterion) => criterion.name)
          .join(', ')}.`,
        step: 2,
      };
    }
    const belowFloor = validation.belowFloorEvidence[0];
    if (belowFloor) {
      return {
        criterionCode: belowFloor.criterionCode,
        message: `Tiêu chí "${belowFloor.criterionName}" có minh chứng "${belowFloor.title}" không đạt điểm sàn tối thiểu (${belowFloor.floor}). Vui lòng bỏ chọn hoặc thay thế.`,
        step: 2,
      };
    }
  }
  if (step === 3) {
    if (!validation.studyPlanComplete) {
      return {
        message: 'Vui lòng thêm ít nhất một nội dung trong Kế hoạch học tập.',
        step: 3,
      };
    }
    if (validation.studyPlanDateErrors.length > 0) {
      return {
        message: validation.studyPlanDateErrors[0],
        step: 3,
      };
    }
  }
  return null;
}
