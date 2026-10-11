import {
  type AdmissionCycleType,
  type CycleCreationOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';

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
