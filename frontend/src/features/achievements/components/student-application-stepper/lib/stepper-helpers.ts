'use client';

import type { QueryClient } from '@tanstack/react-query';

import type { ApplicationFormData } from '@/features/achievements/components/application-form-fields';
import { achievementQueryKeys } from '@/features/achievements/hooks/achievements.queries';
import type {
  ApplicationFormPrefillResponse,
  StudentAchievement,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';

import type { ApplicationScreenAction, CachedApplicationDraft } from './stepper-types';

export interface SupplementGroup {
  criterionCode: string;
  criterionName: string;
  comments: string[];
  evidenceCount: number;
  returnedIds: string[];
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
 * Hủy trạng thái "đang sửa hồ sơ đã nộp" trong cache nháp (xóa cờ
 * `editingSubmitted` và các minh chứng chọn nộp lại) khi sinh viên bấm hủy sửa.
 */
export function clearDraftEditState(draftCacheKey: string | null): void {
  if (!draftCacheKey) {
    return;
  }
  try {
    const raw = localStorage.getItem(draftCacheKey);
    if (!raw) {
      return;
    }
    const parsed = JSON.parse(raw) as CachedApplicationDraft;
    delete parsed.editingSubmitted;
    delete parsed.explicitResubmitIds;
    localStorage.setItem(draftCacheKey, JSON.stringify(parsed));
  } catch {
    // ignore storage error
  }
}

export interface DeclaredRevisionMarker {
  baseDraftRevision?: number;
  draftRevision?: number;
}

/**
 * Resolve the revision this form may adopt after declaration writes from another
 * tab. Adoption is only safe when the writes form a contiguous chain from the
 * revision this form is based on up to the revision the server now holds: every
 * write in that chain only merged declared evidence. Any other write in between
 * (another tab saving the form) is not reflected in this form's fields, so the
 * form must keep its own revision and surface a conflict rather than overwrite.
 */
export function resolveDeclaredDraftRevision(
  currentRevision: number | undefined,
  serverRevision: number | undefined,
  markers: DeclaredRevisionMarker[],
): number | undefined {
  if (typeof currentRevision !== 'number' || typeof serverRevision !== 'number') {
    return undefined;
  }
  if (currentRevision === serverRevision) {
    return undefined;
  }
  const nextByBase = new Map<number, number>();
  for (const marker of markers) {
    if (typeof marker.baseDraftRevision === 'number' && typeof marker.draftRevision === 'number') {
      nextByBase.set(marker.baseDraftRevision, marker.draftRevision);
    }
  }
  const visited = new Set<number>([currentRevision]);
  let revision = currentRevision;
  while (revision !== serverRevision) {
    const next = nextByBase.get(revision);
    if (next === undefined || visited.has(next)) {
      return undefined;
    }
    visited.add(next);
    revision = next;
  }
  return revision;
}

/**
 * The declaration flow writes the draft from another tab, then hands the fresh
 * selections over through a marker. Once that refetch settles, adopt its
 * revision only when the marker proves the write's base and response, and no
 * unreconciled write happened in between.
 */
export function adoptDeclaredDraftRevision(input: {
  currentRevision: number | undefined;
  cycleId: string;
  dispatch: (action: ApplicationScreenAction) => void;
  markers: DeclaredRevisionMarker[];
  queryClient: QueryClient;
}): void {
  const serverRevision = input.queryClient.getQueryData<StudentApplication>(
    achievementQueryKeys.currentApplication(input.cycleId),
  )?.draftRevision;
  const revision = resolveDeclaredDraftRevision(
    input.currentRevision,
    serverRevision,
    input.markers,
  );
  if (typeof revision === 'number') {
    input.dispatch({ draftRevision: revision, type: 'draft_revision' });
  }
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

// Nhóm các minh chứng bị trả về theo tiêu chí để hiển thị nhận xét và yêu cầu nộp lại.
export function buildSupplementGroups(
  application: StudentApplication | null,
  criteria: Array<{ code: string; name: string }>,
): SupplementGroup[] {
  if (application?.status !== 'NEEDS_SUPPLEMENT') {
    return [];
  }
  const groups = new Map<string, SupplementGroup>();
  for (const selection of application.selections ?? []) {
    const items = ((selection.items ?? []) as Array<Record<string, unknown>>).filter(
      (item) => item.reviewStatus === 'NEEDS_SUPPLEMENT',
    );
    if (items.length === 0) {
      continue;
    }
    const criterionName =
      criteria.find((criterion) => criterion.code === selection.criterionCode)?.name ??
      (selection.criterionName === selection.criterionCode ? null : selection.criterionName) ??
      'Tiêu chí cần nộp lại';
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
      returnedIds: items
        .map((item) => String(item.sourceAchievementId ?? item.id ?? ''))
        .filter(Boolean),
    });
  }
  return [...groups.values()];
}

/**
 * Đưa toàn bộ tiêu chí bắt buộc lên đầu danh sách nhưng vẫn giữ nguyên thứ tự tương đối
 * bên trong nhóm bắt buộc và nhóm tùy chọn.
 */
export function sortCriteriaMandatoryFirst<T extends { isMandatory?: boolean }>(
  criteria: readonly T[],
): T[] {
  const mandatory: T[] = [];
  const optional: T[] = [];
  for (const criterion of criteria) {
    if (criterion.isMandatory) {
      mandatory.push(criterion);
    } else {
      optional.push(criterion);
    }
  }
  return [...mandatory, ...optional];
}
