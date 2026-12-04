import type { QueryClient } from '@tanstack/react-query';
import type { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';

import {
  createAdmissionCycle,
  getCycleCreationOptions,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  buildAutoCycleName,
  getDefaultAcademicYear,
  getSmartEligibleYear,
} from '@/features/admission-cycles/components/admission-cycle-create/lib/cycle-create-utils';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { updateProgramStatus } from '@/features/programs/api/programs.api';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type { CreatedProgram } from '@/features/programs/types/programs.types';
import { MAX_WORKSPACE_TABS } from '@/features/workspace-tabs/types';
import { useWorkspaceTabsStore } from '@/features/workspace-tabs/workspace-tabs.store';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export interface EffectiveClassItem {
  capacity: string;
  code: string;
}

export interface ProgramCreatePayloadOverrides {
  classes?: Array<{ capacity: string; code: string }>;
  code?: string;
  description?: string;
  entryCohortNumber?: string;
  name?: string;
}

export function deriveClassCodePrefix(majorName?: string): string {
  if (!majorName) {
    return '';
  }
  const abbreviation = majorName
    .replace(/[Đđ]/g, (letter) => (letter === 'Đ' ? 'D' : 'd'))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  return abbreviation ? `DH${abbreviation}` : '';
}

export function generateDefaultClassCode(
  classCodePrefix: string,
  cohortNumber: string,
  index: number,
): string {
  if (!classCodePrefix || !cohortNumber) {
    return '';
  }
  const letter = String.fromCharCode(65 + index);
  return `${classCodePrefix}${cohortNumber}${letter}KSTN`;
}

export function buildProgramAutoName(majorName?: string, cohortNumber?: string): string {
  if (!majorName || !cohortNumber) {
    return '';
  }
  const cleanCohort = cohortNumber.trim().replace(/^K/i, '');
  if (!cleanCohort) {
    return '';
  }
  return `Kỹ Sư Tài Năng - ${majorName} - K${cleanCohort}`;
}

export function buildProgramAutoDescription(params: {
  facultyName?: string;
  majorName?: string;
  cohortNumber?: string;
}): string {
  const { facultyName, majorName, cohortNumber } = params;
  const cleanCohort = cohortNumber ? cohortNumber.trim().replace(/^K/i, '') : '';
  const cohortPart = cleanCohort ? `khóa K${cleanCohort}` : '';
  const majorPart = majorName ? `ngành ${majorName}` : '';
  const facultyPart = facultyName ? `thuộc ${facultyName}` : '';

  const subject = [majorPart, cohortPart, facultyPart].filter(Boolean).join(', ');

  if (!subject) {
    return 'Chương trình đào tạo Kỹ sư Tài năng (KSTN) chất lượng cao. Đào tạo các kỹ sư xuất sắc với trình độ chuyên môn cao, năng lực nghiên cứu và sáng tạo công nghệ vượt trội.';
  }

  return `Chương trình đào tạo Kỹ sư Tài năng ${subject}. Đào tạo các kỹ sư xuất sắc với trình độ chuyên môn cao, năng lực nghiên cứu và sáng tạo công nghệ vượt trội.`;
}

export function computeSuggestedClassCodes(
  count: number,
  classCodePrefix: string,
  cohortNumber: string,
): string[] {
  if (count < 1 || count > 26 || !classCodePrefix || !cohortNumber) {
    return [];
  }
  return Array.from({ length: count }, (_, i) =>
    generateDefaultClassCode(classCodePrefix, cohortNumber, i),
  );
}

export function computeEffectiveClasses(params: {
  classCount: number;
  classCodePrefix: string;
  cohortNumber: string;
  customClasses: EffectiveClassItem[];
  isCustomized: boolean;
}): EffectiveClassItem[] {
  const { classCount, classCodePrefix, cohortNumber, customClasses, isCustomized } = params;
  if (classCount < 1 || classCount > 26) {
    return [];
  }
  return Array.from({ length: classCount }, (_, i) => {
    const custom = customClasses[i];
    return {
      capacity: custom?.capacity ?? '20',
      code:
        isCustomized && custom?.code
          ? custom.code
          : generateDefaultClassCode(classCodePrefix, cohortNumber, i),
    };
  });
}

export function formatClassItems(params: {
  classCodePrefix: string;
  classCount: number;
  cohortNumber: string;
  existingClasses: EffectiveClassItem[];
}): EffectiveClassItem[] {
  const { classCodePrefix, classCount, cohortNumber, existingClasses } = params;
  return Array.from({ length: classCount }, (_, i) => ({
    capacity: existingClasses[i]?.capacity ?? '20',
    code: generateDefaultClassCode(classCodePrefix, cohortNumber, i),
  }));
}

export function computeEffectiveFacultyCode(params: {
  faculties?: Array<{ code: string; name: string }>;
  facultyCode: string;
  isSystemAdministrator: boolean;
  userFacultyCodes?: readonly string[];
}): string {
  const { faculties, facultyCode, isSystemAdministrator, userFacultyCodes } = params;
  if (facultyCode) {
    return facultyCode;
  }
  if (!faculties?.length) {
    return '';
  }

  if (isSystemAdministrator) {
    const fit = faculties.find(
      (f) => f.code === 'FIT' || f.name.toLowerCase().includes('công nghệ thông tin'),
    );
    return fit?.code ?? faculties[0]?.code ?? '';
  }

  const userFacCode = userFacultyCodes?.[0];
  const match = faculties.find(
    (f) =>
      (userFacCode && f.code === userFacCode) ||
      f.code === 'FIT' ||
      f.name.toLowerCase().includes('công nghệ thông tin'),
  );
  return match?.code ?? faculties[0]?.code ?? 'FIT';
}

interface ValidateRulesParams {
  code: string;
  effectiveClasses: EffectiveClassItem[];
  effectiveFacultyCode: string;
  entryCohortNumber: string;
  existingCodes?: string[];
  majorCode: string;
  name: string;
}

export function validateProgramCreationRules(params: ValidateRulesParams): string | null {
  const {
    code,
    effectiveClasses,
    effectiveFacultyCode,
    entryCohortNumber,
    existingCodes,
    majorCode,
    name,
  } = params;

  if (!name.trim()) {
    return 'Vui lòng nhập tên chương trình.';
  }
  if (!effectiveFacultyCode) {
    return 'Vui lòng chọn khoa / đơn vị quản lý.';
  }
  if (!majorCode) {
    return 'Vui lòng chọn ngành áp dụng.';
  }
  if (!/^[1-9][0-9]*$/.test(entryCohortNumber)) {
    return 'Vui lòng nhập khóa áp dụng hợp lệ (ví dụ: 21).';
  }

  const normalizedCode = code.trim().toUpperCase();
  if (!normalizedCode) {
    return 'Vui lòng nhập mã chương trình.';
  }
  if (existingCodes?.some((c) => c.toUpperCase() === normalizedCode)) {
    return `Mã chương trình "${normalizedCode}" đã tồn tại trên hệ thống.`;
  }

  if (!effectiveClasses.length || effectiveClasses.length > 26) {
    return 'Chương trình cần có từ 1 đến 26 lớp học.';
  }

  const CLASS_CODE_PATTERN = /^[A-Z0-9]+(?:[_-][A-Z0-9]+)*$/;
  for (let i = 0; i < effectiveClasses.length; i++) {
    const classCode = effectiveClasses[i]?.code.trim();
    if (
      !classCode ||
      classCode.length < 2 ||
      classCode.length > 50 ||
      !CLASS_CODE_PATTERN.test(classCode)
    ) {
      return `Mã lớp thứ ${i + 1} ("${classCode || ''}") không hợp lệ. Chỉ gồm chữ in hoa, số, dấu gạch dưới và gạch nối (2-50 ký tự).`;
    }
    const capacity = Number(effectiveClasses[i]?.capacity);
    if (!effectiveClasses[i]?.capacity.trim() || !Number.isInteger(capacity) || capacity < 1) {
      return `Sĩ số lớp thứ ${i + 1} phải là số nguyên dương.`;
    }
  }

  const normalizedClassCodes = effectiveClasses.map(({ code: c }) => c.trim().toUpperCase());
  if (new Set(normalizedClassCodes).size !== normalizedClassCodes.length) {
    return 'Mã các lớp học không được trùng nhau.';
  }

  return null;
}

interface CreateWithDraftCycleParams {
  created: CreatedProgram;
  queryClient: QueryClient;
  router: AppRouterInstance;
  totalCapacity: number;
}

interface OpenDraftCycleInWorkspaceTabParams {
  cycleEditHref: string;
  programDetailHref: string;
  router: AppRouterInstance;
}

/**
 * Transitions the current workspace tab from program creation to the newly created program detail
 * and opens the newly created draft admission cycle in a sibling child tab right beside it so the
 * user can quickly switch back to the program tab.
 */
export function openDraftCycleInWorkspaceTab({
  cycleEditHref,
  programDetailHref,
  router,
}: OpenDraftCycleInWorkspaceTabParams): void {
  const workspaceStore = useWorkspaceTabsStore.getState();

  if (workspaceStore.isHydrated && workspaceStore.tabs.length > 0) {
    if (workspaceStore.tabs.length >= MAX_WORKSPACE_TABS) {
      notification.warning(
        `Đã đạt tối đa ${MAX_WORKSPACE_TABS} tab đang mở. Đang chuyển sang đợt xét tuyển trong tab hiện tại.`,
      );
      router.push(cycleEditHref);
      router.refresh();
      return;
    }

    const parentTabId = workspaceStore.activeTabId.length > 0 ? workspaceStore.activeTabId : null;
    workspaceStore.syncActiveTabRoute(programDetailHref);
    workspaceStore.openNewTab(cycleEditHref, {
      activate: true,
      insertAfterActive: true,
      openerTabId: parentTabId,
    });
  }

  router.push(cycleEditHref);
  router.refresh();
}

export async function createProgramWithDraftCycleAction({
  created,
  queryClient,
  router,
  totalCapacity,
}: CreateWithDraftCycleParams) {
  try {
    await updateProgramStatus(created.id, 'ACTIVE');
    await queryClient.invalidateQueries({ queryKey: programQueryKeys.all });

    const cycleOptions = await getCycleCreationOptions({
      programId: created.id,
      type: 'ADMISSION',
    });
    const programOption = cycleOptions.find((item) => item.id === created.id) ?? null;
    const scoringVersion =
      programOption?.scoringRuleSetVersions.find((version) => version.selectable !== false) ?? null;

    if (!programOption || !scoringVersion) {
      notification.warning(
        'Đã tạo và kích hoạt chương trình, nhưng chưa có bộ tiêu chí khả dụng để tạo đợt xét tuyển nháp. Vui lòng tạo bộ tiêu chí trước.',
      );
      router.push(`/dashboard/programs/${created.id}`);
      router.refresh();
      return;
    }

    const applicationStartAt = new Date(Date.now() + 5 * 60 * 1000);
    const applicationEndAt = new Date(applicationStartAt);
    applicationEndAt.setDate(applicationEndAt.getDate() + 14);
    const eligibleUniversityYear = getSmartEligibleYear(programOption);

    const cycle = await createAdmissionCycle({
      academicYear: getDefaultAcademicYear(),
      allowPaperSubmission: true,
      applicationEndAt: applicationEndAt.toISOString(),
      applicationStartAt: applicationStartAt.toISOString(),
      eligibleUniversityYear,
      name: buildAutoCycleName(programOption, 'ADMISSION', eligibleUniversityYear),
      programId: created.id,
      quota: totalCapacity > 0 ? totalCapacity : undefined,
      reviewEndAt: applicationEndAt.toISOString(),
      reviewStartAt: applicationStartAt.toISOString(),
      scoringRuleSetVersionId: scoringVersion.id,
      type: 'ADMISSION',
    });

    await queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
    notification.success(
      'Đã tạo chương trình, kích hoạt và tạo đợt xét tuyển nháp. Hãy cấu hình thêm cho đợt này.',
    );
    openDraftCycleInWorkspaceTab({
      cycleEditHref: `/dashboard/admission-cycles/${cycle.id}/edit`,
      programDetailHref: `/dashboard/programs/${created.id}`,
      router,
    });
  } catch (cause) {
    notification.error(
      getApiErrorMessage(cause, {
        fallback: 'Chương trình đã được tạo nhưng chưa thể tạo đợt xét tuyển nháp.',
      }),
    );
    router.push(`/dashboard/programs/${created.id}`);
    router.refresh();
  }
}

export function scrollAndFocusMismatchedField(field: string): void {
  const elementIdMap: Record<string, string> = {
    classes: 'program-classes-section',
    code: 'program-code-input',
    cohort: 'program-cohort-input',
    description: 'program-description-card',
    name: 'program-name-input',
  };
  const elementId = elementIdMap[field];
  const el = elementId ? document.getElementById(elementId) : null;
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const focusTarget =
      el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement
        ? el
        : el.querySelector('input, textarea');
    if (focusTarget instanceof HTMLElement) {
      focusTarget.focus();
    }
  }
}
