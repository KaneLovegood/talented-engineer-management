'use client';

import { useMemo } from 'react';

import {
  type FieldThread,
  isDoneItem,
} from '@/features/admission-cycles/components/application-detail/lib/detail-helpers';
import { resolveApplicationReviewOutcome } from '@/features/admission-cycles/lib/application-review-outcome';

interface UseReviewDerivedArgs {
  detail: any;
  fieldThreads: Record<string, FieldThread[]>;
}

// Dữ liệu dẫn xuất thẩm định (tiêu chí, điểm, tiến độ, kết luận),
// tách từ application-detail-view.tsx (không đổi logic).
export function useReviewDerived({ detail, fieldThreads }: UseReviewDerivedArgs) {
  const computedMap = useMemo(() => {
    const map = new Map<string, any>();
    for (const row of (detail as any)?.computedBreakdown ?? []) {
      map.set(row.criterionCode, row);
    }
    return map;
  }, [detail]);

  const submittedCriteria = useMemo(() => {
    if (!detail?.criteria) {
      return [];
    }
    return detail.criteria
      .map((crit: any) => {
        const matchedAch = (detail.achievements ?? []).find(
          (a: any) => a.criterionCode === crit.code,
        );
        const computed = computedMap.get(crit.code);
        const reviewStatus = matchedAch?.reviewStatus ?? 'PENDING';
        const rawScore = computed ? Number(computed.score ?? 0) : 0;
        // Tiêu chí Không đạt / Cần bổ sung thì tạm trừ điểm (0đ). Khi sinh
        // viên bổ sung và được duyệt Đạt, điểm được cộng lại ở lần chấm FINAL.
        const effectiveScore = reviewStatus === 'APPROVED' ? rawScore : 0;
        return {
          criterion: crit,
          matchedAch,
          reviewStatus,
          hasSubmission: Boolean(matchedAch),
          score: effectiveScore,
          rawScore,
          title: matchedAch?.snapshot?.title || matchedAch?.achievementTypeName || '',
        };
      })
      .filter((item: any) => item.hasSubmission);
  }, [detail, computedMap]);

  // Chưa xong giữ nguyên thứ tự, đã xong đẩy xuống cuối dropdown kèm ký hiệu ✓.
  const orderedCriteria = useMemo(
    () => [
      ...submittedCriteria.filter((c: any) => !isDoneItem(c)),
      ...submittedCriteria.filter((c: any) => isDoneItem(c)),
    ],
    [submittedCriteria],
  );

  const submittedCount = submittedCriteria.length;
  const doneCount = submittedCriteria.filter((c: any) => isDoneItem(c)).length;

  // Tiêu chí đang giữ bình luận nháp (chưa gửi cho sinh viên).
  const draftCodes = useMemo(
    () =>
      submittedCriteria
        .filter((c: any) => (fieldThreads[c.criterion.code] ?? []).length > 0)
        .map((c: any) => c.criterion.code as string),
    [submittedCriteria, fieldThreads],
  );
  const hasCommentDrafts = draftCodes.length > 0;
  const currentThreadsTotal = useMemo(
    () => Object.values(fieldThreads).reduce((total, list) => total + list.length, 0),
    [fieldThreads],
  );
  const reviewOutcome = useMemo(
    () =>
      resolveApplicationReviewOutcome(
        submittedCriteria.map((item: any) => ({
          code: item.criterion.code as string,
          isMandatory: Boolean(item.criterion.isMandatory),
          reviewStatus: item.reviewStatus as string,
          reviewerComment: item.matchedAch?.reviewerComment as string | null | undefined,
        })),
        draftCodes,
        draftCodes.flatMap((code: string) =>
          (fieldThreads[code] ?? []).map((thread) => `[${thread.fieldLabel}]: ${thread.text}`),
        ),
      ),
    [submittedCriteria, draftCodes, fieldThreads],
  );

  // Điểm hiển thị: điểm đạt (chỉ cộng tiêu chí Đạt) và tạm tính PREVIEW
  // (cộng cả tiêu chí chưa đạt). Tiêu chí Không đạt/Cần bổ sung = 0đ.
  const validTotalScore = useMemo(
    () => submittedCriteria.reduce((sum: number, c: any) => sum + Number(c.score ?? 0), 0),
    [submittedCriteria],
  );
  const previewTotalScore = useMemo(
    () => submittedCriteria.reduce((sum: number, c: any) => sum + Number(c.rawScore ?? 0), 0),
    [submittedCriteria],
  );
  const deductedPoints = Math.max(0, previewTotalScore - validTotalScore);

  const hasResubmissionRequest = submittedCriteria.some(
    (c: any) => c.reviewStatus === 'NEEDS_SUPPLEMENT',
  );
  const hasMandatoryRejection = submittedCriteria.some(
    (c: any) => c.reviewStatus === 'REJECTED' && Boolean(c.criterion.isMandatory),
  );
  const allMandatoryApproved =
    submittedCount > 0 &&
    submittedCriteria
      .filter((c: any) => c.hasSubmission && Boolean(c.criterion.isMandatory))
      .every((c: any) => c.reviewStatus === 'APPROVED');
  const allSubmittedApproved =
    submittedCount > 0 &&
    submittedCriteria
      .filter((c: any) => c.hasSubmission)
      .every((c: any) => c.reviewStatus === 'APPROVED');
  // Pill header chỉ phản ánh tiến độ, không thay thế status hồ sơ:
  // - Cần bổ sung > Bắt buộc không đạt > Đạt (kể cả khi tùy chọn bị trừ điểm).
  const progressPill = hasResubmissionRequest
    ? { label: 'Cần bổ sung', className: 'border-amber-200 bg-amber-50 text-amber-700' }
    : hasMandatoryRejection
      ? { label: 'Không đạt', className: 'border-rose-200 bg-rose-50 text-rose-700' }
      : allSubmittedApproved || (allMandatoryApproved && !hasResubmissionRequest)
        ? { label: 'Đạt', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
        : null;
  const canFinishReview = reviewOutcome.canFinish;
  const needsSupplementFinish = reviewOutcome.decision === 'NEEDS_SUPPLEMENT';

  // Tiêu chí sẽ hiển thị trong modal xác nhận Xong (đã yêu cầu + sắp yêu cầu).
  const supplementList = useMemo<Array<{ code: string; name: string; threadCount: number }>>(
    () =>
      submittedCriteria
        .filter(
          (c: any) =>
            c.hasSubmission &&
            (c.reviewStatus === 'NEEDS_SUPPLEMENT' || draftCodes.includes(c.criterion.code)),
        )
        .map((c: any) => ({
          code: c.criterion.code as string,
          name: c.criterion.name as string,
          threadCount: (fieldThreads[c.criterion.code] ?? []).length,
        })),
    [submittedCriteria, draftCodes, fieldThreads],
  );
  // Chỉ tiêu chí BẮT BUỘC không đạt mới đưa vào danh sách kết luận hồ sơ không đạt.
  const rejectedMandatoryList: Array<{ code: string; name: string; threadCount: number }> =
    submittedCriteria
      .filter(
        (item: any) => item.reviewStatus === 'REJECTED' && Boolean(item.criterion.isMandatory),
      )
      .map((item: any) => ({
        code: item.criterion.code as string,
        name: item.criterion.name as string,
        threadCount: 0,
      }));
  // Tiêu chí tùy chọn không đạt chỉ bị trừ điểm, hiển thị riêng.
  const rejectedOptionalList: Array<{ code: string; name: string }> = submittedCriteria
    .filter((item: any) => item.reviewStatus === 'REJECTED' && !item.criterion.isMandatory)
    .map((item: any) => ({
      code: item.criterion.code as string,
      name: item.criterion.name as string,
    }));

  const selections = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const ach of (detail?.achievements ?? []) as any[]) {
      if (ach.criterionCode) {
        if (!map[ach.criterionCode]) {
          map[ach.criterionCode] = [];
        }
        map[ach.criterionCode].push(ach.id);
      }
    }
    return map;
  }, [detail]);

  const letterAchievements = useMemo(
    () =>
      ((detail?.achievements ?? []) as any[]).map((ach: any) => {
        const snap = ach.snapshot || {};
        return {
          ...snap,
          id: ach.id,
          attributes: snap.attributes || {},
          achievementType: snap.achievementType || {
            code: snap.achievementTypeCode || '',
          },
          issuer: snap.issuer ?? '',
          level: snap.level ?? null,
          numericValue: snap.numericValue ?? null,
          textValue: snap.textValue ?? null,
          title: snap.title || ach.achievementTypeName || 'Thành tích',
        };
      }),
    [detail],
  );

  return {
    allMandatoryApproved,
    allSubmittedApproved,
    canFinishReview,
    computedMap,
    currentThreadsTotal,
    deductedPoints,
    doneCount,
    draftCodes,
    hasCommentDrafts,
    hasMandatoryRejection,
    hasResubmissionRequest,
    letterAchievements,
    needsSupplementFinish,
    orderedCriteria,
    previewTotalScore,
    progressPill,
    rejectedMandatoryList,
    rejectedOptionalList,
    reviewOutcome,
    selections,
    submittedCount,
    submittedCriteria,
    supplementList,
    validTotalScore,
  };
}

export type ReviewDerived = ReturnType<typeof useReviewDerived>;
