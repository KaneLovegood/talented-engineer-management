import {
  type AdmissionCycleType,
  type CreateAdmissionCycleInput,
  type CycleCreationOption,
  isRosterCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from '@/features/admission-cycles/types/application-form-template.types';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';

export function getScopeLabel(scope?: string | null): string {
  if (scope === 'SECTOR') {
    return 'Nội bộ ngành';
  }
  if (scope === 'DEPARTMENT') {
    return 'Khoa / Viện';
  }
  return 'Toàn trường';
}

export function getDefaultAcademicYear(): string {
  const year = new Date().getFullYear();
  return `${year}-${year + 1}`;
}

export function clampEligibleYear(value: unknown): number {
  const parsed = typeof value === 'string' ? Number(value) : (value as number);
  if (Number.isInteger(parsed) && (parsed as number) >= 1 && (parsed as number) <= 6) {
    return parsed as number;
  }
  return 1;
}

export function getSmartEligibleYear(program?: CycleCreationOption | null): number {
  return clampEligibleYear(program?.talentedEngineerYear ?? 1);
}

export function buildAutoCycleName(
  program: CycleCreationOption,
  cycleType: AdmissionCycleType,
  eligibleYear: number,
): string {
  if (cycleType === 'ADMISSION') {
    if (eligibleYear === 1) {
      return `Xét tuyển đầu vào Năm 1 - ${program.name}`;
    }
    return `Xét tuyển bổ sung Năm ${eligibleYear} - ${program.name}`;
  }

  if (cycleType === 'PROMOTION') {
    const currentYear = clampEligibleYear(program.talentedEngineerYear ?? 1);
    const nextYear = currentYear + 1;
    return `Xét lên lớp Năm ${currentYear} lên Năm ${nextYear} - ${program.name}`;
  }

  if (cycleType === 'COMPLETION') {
    return `Xét hoàn thành chương trình - ${program.name}`;
  }

  return `${REVIEW_CYCLE_TYPE_LABELS[cycleType]} - ${program.name}`;
}

export function filterTemplatesByProgramScope(
  items: TemplateLibraryItem[] | undefined,
  program?: { facultyCode: string; majorCode: string } | null,
): TemplateLibraryItem[] {
  return (items ?? []).filter((template) => {
    if (template.publicationScope === 'SCHOOL_WIDE') {
      return true;
    }
    if (template.publicationScope === 'DEPARTMENT') {
      return template.facultyCode === program?.facultyCode;
    }
    return template.majorCode === program?.majorCode;
  });
}

export function buildScoringCreateHref(
  program: {
    entryCohortCode: string;
    facultyCode: string;
    majorCode: string;
    name: string;
  } | null,
  type: AdmissionCycleType,
): string {
  if (!program) {
    return '/dashboard/scoring';
  }
  return `/dashboard/scoring?${new URLSearchParams({
    action: 'create',
    cohort: program.entryCohortCode?.replace(/^K/i, '') ?? '',
    description: `Bộ tiêu chí ${REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} áp dụng cho ${program.name}.`,
    facultyCode: program.facultyCode,
    majorCode: program.majorCode,
    name: `Bộ tiêu chí ${REVIEW_CYCLE_TYPE_LABELS[type]} - ${program.name}`,
    templateKind: type,
  }).toString()}`;
}

export interface BuildCreateCyclePayloadParams {
  academicYear: string;
  allowPaperSubmission: boolean;
  applicationFormTemplate?: TemplateLibraryItem;
  description: string;
  endDate: string;
  name: string;
  programId: string;
  quota: string;
  rosterEnrollmentIds: string[];
  scoringRuleSetVersionId: string;
  selectedProgram?: CycleCreationOption;
  sourceCycleId: string;
  startDate: string;
  studyPlanTemplate?: TemplateLibraryItem;
  type: AdmissionCycleType;
}

export type CreateCycleValidationResult =
  | { error: string; notifyError?: boolean; payload?: undefined }
  | { error: null; notifyError?: false; payload: CreateAdmissionCycleInput };

/** Validates Create form fields and constructs the API submission payload. */
export function buildCreateCyclePayload(
  params: BuildCreateCyclePayloadParams,
): CreateCycleValidationResult {
  const {
    academicYear,
    allowPaperSubmission,
    applicationFormTemplate,
    description,
    endDate,
    name,
    programId,
    quota,
    rosterEnrollmentIds,
    scoringRuleSetVersionId,
    selectedProgram,
    sourceCycleId,
    startDate,
    studyPlanTemplate,
    type,
  } = params;

  if (!programId) {
    return { error: 'Vui lòng chọn chương trình học.' };
  }
  if (!scoringRuleSetVersionId) {
    return { error: 'Vui lòng chọn bộ tiêu chí phù hợp với loại đợt xét duyệt.' };
  }
  if (!name.trim()) {
    return { error: 'Vui lòng nhập tên đợt xét duyệt.' };
  }

  const start = new Date(startDate).getTime();
  const end = new Date(endDate).getTime();
  if (!startDate || !endDate || Number.isNaN(start) || Number.isNaN(end)) {
    return { error: 'Vui lòng kiểm tra lại khung thời gian.' };
  }

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  if (start < todayStart.getTime()) {
    return {
      error: 'Thời gian bắt đầu không được ở trong quá khứ.',
      notifyError: true,
    };
  }
  if (start >= end) {
    return {
      error: 'Thời gian kết thúc không được trước hoặc trùng với thời gian bắt đầu.',
      notifyError: true,
    };
  }
  if (sourceCycleId && !rosterEnrollmentIds.length) {
    return { error: 'Vui lòng chọn sinh viên cần xét bổ sung.' };
  }

  const isRosterCycle = isRosterCycleType(type);
  const payload: CreateAdmissionCycleInput = {
    ...(sourceCycleId ? { rosterEnrollmentIds, sourceCycleId } : {}),
    academicYear: academicYear.trim(),
    allowPaperSubmission,
    ...(!isRosterCycle && (applicationFormTemplate || studyPlanTemplate)
      ? {
          applicationFormTemplate: {
            ...DEFAULT_KSTN_TEMPLATE_CONFIG,
            ...(applicationFormTemplate?.content ?? {}),
            ...(studyPlanTemplate
              ? { studyPlanTemplate: studyPlanTemplate.content.studyPlanTemplate }
              : {}),
          } as CreateAdmissionCycleInput['applicationFormTemplate'],
        }
      : {}),
    applicationEndAt: new Date(endDate).toISOString(),
    applicationStartAt: new Date(startDate).toISOString(),
    description: description.trim() || undefined,
    minimumRequiredScore: undefined,
    name: name.trim(),
    programId,
    reviewEndAt: new Date(endDate).toISOString(),
    reviewStartAt: new Date(startDate).toISOString(),
    scoringRuleSetVersionId,
    type,
    ...(isRosterCycle
      ? {}
      : {
          eligibleUniversityYear: getSmartEligibleYear(selectedProgram),
          quota: quota ? Number(quota) : undefined,
        }),
  };

  return { error: null, payload };
}
