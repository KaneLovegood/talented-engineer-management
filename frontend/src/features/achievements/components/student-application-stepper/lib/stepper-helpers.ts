'use client';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import type {
  ApplicationFormPrefillResponse,
  StudentAchievement,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';

export interface SupplementGroup {
  criterionCode: string;
  criterionName: string;
  comments: string[];
  evidenceCount: number;
}

/**
 * Fallback values for empty form fields, in the order they are consulted: what
 * the prefill endpoint resolved, then the student's own profile. Callers only
 * apply these to fields the student has not filled in.
 */
export function collectPrefillDefaults(input: {
  prefill: ApplicationFormPrefillResponse | null;
  studentProfile: {
    className?: string | null;
    cohort?: string | null;
    dateOfBirth?: string | null;
    name?: string | null;
    phone?: string | null;
    placeOfBirth?: string | null;
    specialization?: string | null;
    studentCode?: string | null;
  } | null;
}): Partial<ApplicationFormData> {
  const { prefill, studentProfile } = input;
  const defaults: Partial<ApplicationFormData> = {};
  if (prefill) {
    for (const [key, field] of Object.entries(prefill)) {
      if (field?.value !== null && field?.value !== undefined) {
        (defaults as Record<string, unknown>)[key] = field.value;
      }
    }
  }
  const fromProfile: Array<[keyof ApplicationFormData, string | null | undefined]> = [
    ['fullName', studentProfile?.name],
    ['studentCode', studentProfile?.studentCode],
    ['cohortCode', studentProfile?.cohort],
    ['className', studentProfile?.className],
    ['phone', studentProfile?.phone],
    ['dateOfBirth', studentProfile?.dateOfBirth],
    ['placeOfBirth', studentProfile?.placeOfBirth],
    ['specialization', studentProfile?.specialization],
  ];
  for (const [key, value] of fromProfile) {
    if (!defaults[key] && value?.trim()) {
      (defaults as Record<string, unknown>)[key] = value.trim();
    }
  }
  // Khi đợt tuyển gán ngành "Kỹ thuật phần mềm" hoặc sinh viên học lớp DHKTPM thì
  // theo cơ cấu đào tạo: Ngành là "Công nghệ thông tin", Chuyên ngành là "Kỹ thuật phần mềm".
  if (
    (defaults.majorName === 'Kỹ thuật phần mềm' || defaults.className?.includes('KTPM')) &&
    !defaults.specialization
  ) {
    defaults.majorName = 'Công nghệ thông tin';
    defaults.specialization = 'Kỹ thuật phần mềm';
  }
  return defaults;
}

/**
 * Rebuilds a displayable achievement from the snapshot frozen into an application
 * link, so evidence keeps its shape even when the student deleted the original.
 */
export function achievementFromSnapshot(
  id: string,
  item: Record<string, unknown>,
): StudentAchievement {
  const snapshot = (item.snapshot ?? {}) as Record<string, unknown>;
  const files = (snapshot.files ?? []) as Array<Record<string, unknown>>;
  return {
    achievementType: {
      attributesSchema: [],
      code: '',
      description: '',
      id: (snapshot.achievementTypeId as string) ?? '',
      name: (snapshot.achievementTypeName as string) ?? 'Thành tích',
    },
    achievementYear: (snapshot.achievementYear as number | null) ?? null,
    attributes: (snapshot.attributes as Record<string, unknown>) ?? {},
    attributesSchemaVersion: snapshot.attributesSchemaVersion as number | undefined,
    createdAt: '',
    evidence: files.map((file, index) => ({
      documentType: '',
      fileId: (file.fileId as string) ?? '',
      id: `${id}-file-${index}`,
      mimeType: '',
      originalName: (file.originalName as string) ?? '',
      sizeBytes: 0,
      verificationStatus: 'PENDING',
    })),
    id,
    issuedDate: (snapshot.issuedDate as string) ?? '',
    issuer: (snapshot.issuer as string) ?? '',
    level: (snapshot.level as string | null) ?? null,
    locked: true,
    numericValue: (snapshot.numericValue as number | null) ?? null,
    reviewerComment: (item.reviewerComment as string | null) ?? null,
    sourceFlow: 'MANUAL',
    status: (item.reviewStatus as StudentAchievement['status']) ?? 'PENDING',
    textValue: (snapshot.textValue as string | null) ?? null,
    title: (snapshot.title as string) ?? 'Thành tích',
    updatedAt: '',
  };
}

// Nhóm các minh chứng bị giảng viên đánh dấu NEEDS_SUPPLEMENT theo từng
// tiêu chí để panel bổ sung hiển thị đúng tên tiêu chí + nhận xét.
export function buildSupplementGroups(
  application: StudentApplication | null,
  criteria: Array<{ code: string; name: string }>,
): SupplementGroup[] {
  const groups = new Map<string, SupplementGroup>();
  for (const selection of application?.selections ?? []) {
    const items = ((selection.items ?? []) as Array<Record<string, unknown>>).filter(
      (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
    );
    if (items.length === 0) {
      continue;
    }
    const fallbackName =
      criteria.find((criterion) => criterion.code === selection.criterionCode)?.name ??
      selection.criterionCode;
    const criterionName = String((selection.criterionName as string | undefined) ?? fallbackName);
    const comments = [
      ...new Set(
        items
          .map((item) => String((item.reviewerComment as string | null) ?? '').trim())
          .filter((comment) => comment.length > 0),
      ),
    ];
    groups.set(selection.criterionCode, {
      criterionCode: selection.criterionCode,
      criterionName,
      comments,
      evidenceCount: items.length,
    });
  }
  return [...groups.values()];
}
