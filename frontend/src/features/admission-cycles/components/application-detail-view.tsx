'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Download,
  Eye,
  FileText,
  GraduationCap,
  ListChecks,
  LoaderCircle,
  MessageSquarePlus,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EmptyState } from '@/components/ui/empty-state';
import { FilePreviewModal, type PreviewFile } from '@/components/ui/file-preview-modal';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import {
  getReviewerApplicationDetails,
  getReviewerApplicationRevision,
  reviewApplicationAchievement,
  updateReviewerApplicationStatus,
  updateSingleCriterionScore,
} from '@/features/achievements/api/achievements.api';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { resolveApplicationReviewOutcome } from '@/features/admission-cycles/lib/application-review-outcome';
import {
  APPLICATION_STATUS_LABELS,
  CRITERION_REVIEW_STATUS_LABELS,
} from '@/features/admission-cycles/lib/review-status-vocabulary';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import { InlineThreadBox } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/inline-thread-box';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

// Nhãn trạng thái dùng chung toàn cụm duyệt (xem review-status-vocabulary):
// cùng status code thì mọi màn hình hiển thị cùng một chữ.
const statusDisplayNames = APPLICATION_STATUS_LABELS;
const reviewStatusNames = CRITERION_REVIEW_STATUS_LABELS;

/** Một tiêu chí được coi là "đã xong" khi đã chốt 1 trong 3 trạng thái này. */
const DONE_REVIEW_STATUSES = ['APPROVED', 'REJECTED', 'NEEDS_SUPPLEMENT'];

function isDoneItem(item: { hasSubmission: boolean; reviewStatus: string }): boolean {
  return item.hasSubmission && DONE_REVIEW_STATUSES.includes(item.reviewStatus);
}

function isActionableItem(item: { hasSubmission: boolean; reviewStatus: string }): boolean {
  return item.hasSubmission && !isDoneItem(item);
}

/** Một bình luận nháp ghim vào trường/tệp của tiêu chí (chưa gửi cho sinh viên). */
interface FieldThread {
  fieldKey: string;
  fieldLabel: string;
  text: string;
  at: number;
}

function reviewStatusClass(status: string): string {
  if (status === 'APPROVED') {
    return 'border border-emerald-200 bg-emerald-50 text-emerald-700';
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return 'border border-amber-200 bg-amber-50 text-amber-700';
  }
  if (status === 'REJECTED') {
    return 'border border-rose-200 bg-rose-50 text-rose-700';
  }
  return 'border border-blue-200 bg-blue-50 text-blue-700';
}

export function ApplicationDetailView() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cycleId = (params?.cycleId as string) || '';
  const applicationId = (params?.applicationId as string) || '';

  const { canRead } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');

  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const detailQuery = useQuery({
    enabled: hasReadPermission && Boolean(applicationId),
    queryFn: () => getReviewerApplicationDetails(applicationId),
    queryKey: ['reviewer', 'application-detail', applicationId],
    // Bản đang duyệt không tự bị thay nội dung do background refetch; chỉ đổi
    // khi giảng viên bấm "Tải bản mới" có chủ đích.
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    staleTime: Number.POSITIVE_INFINITY,
  });

  // Kênh phát hiện bản nộp mới: poll mỗi 10s khi tab hiển thị; kiểm tra ngay
  // khi focus/reconnect. Không tự thay detail đang duyệt khi có bản mới.
  const revisionQuery = useQuery({
    enabled: hasReadPermission && Boolean(applicationId),
    queryFn: () => getReviewerApplicationRevision(applicationId),
    queryKey: ['reviewer', 'application-revision', applicationId],
    refetchInterval: 10_000,
    refetchIntervalInBackground: false,
    refetchOnReconnect: true,
    refetchOnWindowFocus: true,
  });

  // Revision của bản đang xem. Chỉ cập nhật khi bấm "Tải bản mới".
  const [viewedSubmissionRevision, setViewedSubmissionRevision] = useState<number | null>(null);
  const detail = detailQuery.data ?? null;
  useEffect(() => {
    if (
      detail &&
      viewedSubmissionRevision === null &&
      typeof detail.submissionRevision === 'number'
    ) {
      setViewedSubmissionRevision(detail.submissionRevision);
    }
  }, [detail, viewedSubmissionRevision]);
  const latestSubmissionRevision =
    revisionQuery.data?.submissionRevision ?? (detail as any)?.submissionRevision ?? null;
  const isStaleRevision =
    viewedSubmissionRevision !== null &&
    latestSubmissionRevision !== null &&
    latestSubmissionRevision > viewedSubmissionRevision;

  const [showLetter, setShowLetter] = useState(false);
  const [showPlan, setShowPlan] = useState(false);

  // Tiêu chí đang mở; tự chọn tiêu chí chờ thẩm định đầu tiên khi tải xong.
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [collapsedByUser, setCollapsedByUser] = useState(false);
  const [comment, setComment] = useState('');
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isLoadingFileId, setIsLoadingFileId] = useState<string | null>(null);

  // Thao tác thẩm định nằm dưới biểu mẫu của tiêu chí đang được chọn.
  const [commentMode, setCommentMode] = useState(false);
  const [activeAnnotateField, setActiveAnnotateField] = useState<{
    key: string;
    label: string;
  } | null>(null);
  const [composerText, setComposerText] = useState('');
  const [panelView, setPanelView] = useState<'menu' | 'accept' | 'supplement' | 'reject'>('menu');
  const [acceptScore, setAcceptScore] = useState(0);
  // Quyết định đang chờ xác nhận xóa bình luận nháp (còn threads mà bấm đạt/không đạt).
  const [pendingDecision, setPendingDecision] = useState<'APPROVED' | 'REJECTED' | null>(null);
  // Bình luận nháp theo từng tiêu chí (giữ lại khi lướt sang tiêu chí khác,
  // lưu local để tải lại trang vẫn còn, chỉ mất khi đã chốt ở nút Xong).
  const [fieldThreads, setFieldThreads] = useState<Record<string, FieldThread[]>>(() => {
    if (typeof window === 'undefined' || !applicationId) {
      return {};
    }
    try {
      const raw = localStorage.getItem(`kstn_comment_drafts:${applicationId}`);
      if (!raw) {
        return {};
      }
      const parsed: unknown = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return {};
      }
      const clean: Record<string, FieldThread[]> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (Array.isArray(value)) {
          clean[key] = value.filter(
            (item): item is FieldThread =>
              Boolean(item) &&
              typeof (item as FieldThread).text === 'string' &&
              typeof (item as FieldThread).fieldKey === 'string',
          );
        }
      }
      return clean;
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (!applicationId) {
      return;
    }
    try {
      const key = `kstn_comment_drafts:${applicationId}`;
      const entries = Object.entries(fieldThreads).filter(([, list]) => list.length > 0);
      if (entries.length === 0) {
        localStorage.removeItem(key);
      } else {
        localStorage.setItem(key, JSON.stringify(Object.fromEntries(entries)));
      }
    } catch {
      // Bỏ qua: nháp vẫn giữ trong state của phiên làm việc.
    }
  }, [fieldThreads, applicationId]);
  // Gắn cùng một form xét duyệt ngay dưới thẻ đang chọn, không nhân bản form theo từng tiêu chí.
  const [detailHost, setDetailHost] = useState<HTMLDivElement | null>(null);
  const [decisionHost, setDecisionHost] = useState<HTMLDivElement | null>(null);

  const cycle = cycleQuery.data ?? null;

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

  const selectedItem = useMemo(
    () => orderedCriteria.find((c: any) => c.criterion.code === selectedCode) ?? null,
    [orderedCriteria, selectedCode],
  );

  // Chỉ tự mở lần đầu; sau khi người dùng thu gọn thì giữ nguyên danh sách.
  useEffect(() => {
    if (selectedCode || collapsedByUser || orderedCriteria.length === 0) {
      return;
    }
    const submitted = orderedCriteria.filter((c: any) => c.hasSubmission);
    if (submitted.length === 0) {
      return;
    }
    const firstPending = submitted.find((c: any) => isActionableItem(c)) ?? submitted[0];
    if (firstPending) {
      setSelectedCode(firstPending.criterion.code);
    }
  }, [selectedCode, collapsedByUser, orderedCriteria]);

  /** Bấm thẻ đang mở để thu gọn; bấm thẻ khác để chuyển biểu mẫu. */
  const handleOpenCriterion = (code: string) => {
    if (selectedCode === code) {
      setCollapsedByUser(true);
      setSelectedCode(null);
    } else {
      setSelectedCode(code);
      setCollapsedByUser(false);
    }
  };

  const selectedCriterion = selectedItem?.criterion ?? null;
  const selectedAch = selectedItem?.matchedAch ?? null;
  const selectedSnap = selectedAch?.snapshot || {};
  const selectedComputed = selectedCriterion ? computedMap.get(selectedCriterion.code) : null;
  const autoScore = Number(selectedComputed?.score ?? selectedItem?.score ?? 0);
  const maxScore = Number(selectedCriterion?.maxScore ?? 10);
  const formAttributes: Record<string, unknown> = useMemo(() => {
    const attrs = selectedSnap.attributes;
    return attrs && typeof attrs === 'object' && !Array.isArray(attrs) ? attrs : {};
  }, [selectedSnap]);
  const evidenceFiles: any[] = useMemo(() => {
    const fromSnap = selectedSnap.files ?? selectedSnap.evidenceFiles ?? [];
    return Array.isArray(fromSnap) ? fromSnap : [];
  }, [selectedSnap]);

  const currentThreads = useMemo(
    () => (selectedCriterion ? (fieldThreads[selectedCriterion.code] ?? []) : []),
    [fieldThreads, selectedCriterion],
  );
  const annotateCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const t of currentThreads) {
      map[t.fieldKey] = (map[t.fieldKey] ?? 0) + 1;
    }
    return map;
  }, [currentThreads]);

  const threadsByField = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const t of currentThreads) {
      if (!map[t.fieldKey]) {
        map[t.fieldKey] = [];
      }
      map[t.fieldKey].push(t.text);
    }
    return map;
  }, [currentThreads]);

  // Con trỏ cây bút ở chế độ bình luận.
  const PEN_CURSOR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='26' height='26' viewBox='0 0 24 24' fill='none' stroke='%23b45309' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z'/%3E%3Cpath d='m15 5 4 4'/%3E%3C/svg%3E") 2 24, pointer`;

  // Đồng bộ ghi chú + chế độ điểm mỗi khi đổi tiêu chí hoặc dữ liệu mới về.
  useEffect(() => {
    setCommentMode(false);
    setPanelView('menu');
    setPendingDecision(null);
    setActiveAnnotateField(null);
    setComposerText('');
    if (!selectedItem?.matchedAch) {
      setComment('');
      return;
    }
    setComment(selectedItem.matchedAch.reviewerComment ?? '');
  }, [selectedCode, selectedItem?.matchedAch]);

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

  const [showFinishModal, setShowFinishModal] = useState(false);
  const [finishReason, setFinishReason] = useState('');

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
  // Tiêu chí tùy chọn không đạt chỉ bị trừ điểm, hiển thị riêng.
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
  const rejectedOptionalList: Array<{ code: string; name: string }> = submittedCriteria
    .filter((item: any) => item.reviewStatus === 'REJECTED' && !item.criterion.isMandatory)
    .map((item: any) => ({
      code: item.criterion.code as string,
      name: item.criterion.name as string,
    }));

  const finishReviewMutation = useMutation({
    mutationFn: async () => {
      // Lưu các bình luận nháp thành yêu cầu nộp lại từng tiêu chí trước,
      // rồi mới chốt trạng thái hồ sơ (backend chỉ tạo thông báo in-app,
      // không gửi mail cho sinh viên trong khâu duyệt).
      let guard = revisionGuard();
      for (const code of draftCodes) {
        const item = submittedCriteria.find((c: any) => c.criterion.code === code);
        const ach = item?.matchedAch;
        if (!ach) {
          continue;
        }
        const lines = (fieldThreads[code] ?? []).map(
          (t) => `[Trường "${t.fieldLabel}"]: ${t.text}`,
        );
        await reviewApplicationAchievement(
          applicationId,
          ach.sourceAchievementId,
          'NEEDS_SUPPLEMENT',
          lines.join('\n'),
          guard,
        );
        const latest = await getReviewerApplicationRevision(applicationId);
        guard = {
          expectedReviewRevision: latest.reviewRevision,
          expectedSubmissionRevision: latest.submissionRevision,
        };
      }
      return updateReviewerApplicationStatus(
        applicationId,
        reviewOutcome.decision,
        undefined,
        undefined,
        finishReason.trim() || reviewOutcome.reason || undefined,
        guard,
      );
    },
    onSuccess: () => {
      setShowFinishModal(false);
      setFieldThreads({});
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', applicationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success(
        reviewOutcome.decision === 'REJECTED'
          ? 'Đã kết luận hồ sơ Không đạt do có tiêu chí bắt buộc không đạt.'
          : needsSupplementFinish
            ? 'Đã gửi yêu cầu nộp lại cho sinh viên.'
            : rejectedOptionalList.length > 0
              ? `Đã duyệt Đạt, đã trừ điểm ${rejectedOptionalList.length} tiêu chí tùy chọn không đạt.`
              : 'Đã chuyển hồ sơ sang tab Đã duyệt.',
      );
      router.push(`/dashboard/admission-cycles/${cycleId}/applications?appTab=decided`);
    },
    onError: (err) => {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
        notification.error('Hồ sơ vừa thay đổi. Tải bản mới để tiếp tục duyệt.');
        return;
      }
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const handleFinishClick = () => {
    if (guardStaleRevision()) {
      return;
    }
    // Các quyết định không đạt hoặc yêu cầu nộp lại cần được xác nhận trước khi chốt.
    if (reviewOutcome.decision !== 'APPROVED') {
      setShowFinishModal(true);
      return;
    }
    finishReviewMutation.mutate();
  };

  const invalidateDetail = () => {
    void queryClient.invalidateQueries({
      queryKey: ['reviewer', 'application-detail', applicationId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['reviewer', 'applications', cycleId],
    });
    void queryClient.invalidateQueries({
      queryKey: admissionCycleQueryKeys.applications(cycleId),
    });
  };

  /** Revision client đã xem, gửi kèm mọi thao tác duyệt/chốt để chống ghi đè. */
  const revisionGuard = (): {
    expectedReviewRevision?: number;
    expectedSubmissionRevision?: number;
  } => ({
    expectedReviewRevision: (detail as any)?.reviewRevision,
    expectedSubmissionRevision: viewedSubmissionRevision ?? (detail as any)?.submissionRevision,
  });

  const isRevisionConflict = (err: unknown): boolean => {
    const code = (err as { response?: { data?: { code?: string } } })?.response?.data?.code;
    return code === 'APPLICATION_SUBMISSION_CHANGED' || code === 'APPLICATION_REVIEW_CHANGED';
  };

  /** Lỗi mạng không được diễn giải là đang xem bản mới nhất. */
  const revisionOnline = !revisionQuery.isError;

  /** Chặn thao tác dựa trên bản cũ; lỗi 409 cũng kích hoạt cùng banner. */
  const guardStaleRevision = (): boolean => {
    if (isStaleRevision) {
      notification.error('Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.');
      return true;
    }
    return false;
  };

  const handleRevisionConflict = () => {
    void revisionQuery.refetch();
  };

  /**
   * Tải bản mới có chủ đích: chỉ lúc này detail mới bị thay. Giữ nháp cho dòng
   * fingerprint không đổi, cảnh báo nháp ở dòng đã đổi thay vì tự gắn sang
   * minh chứng mới.
   */
  const reloadNewRevision = async () => {
    try {
      const previousAchievements: any[] = (detail as any)?.achievements ?? [];
      const previousFingerprint = new Map(
        previousAchievements.map((ach: any) => [
          String(ach.id),
          String(ach.contentFingerprint ?? ''),
        ]),
      );
      const fresh = await getReviewerApplicationDetails(applicationId);
      queryClient.setQueryData(['reviewer', 'application-detail', applicationId], fresh);
      const freshRevision =
        typeof fresh?.submissionRevision === 'number' ? fresh.submissionRevision : null;
      if (freshRevision !== null) {
        setViewedSubmissionRevision(freshRevision);
      }
      const changedCriteria = new Set<string>();
      for (const ach of (fresh?.achievements ?? []) as any[]) {
        const previous = previousFingerprint.get(String(ach.id));
        if (previous !== undefined && previous !== String(ach.contentFingerprint ?? '')) {
          const criterion = (fresh?.criteria ?? []).find((c: any) => c.code === ach.criterionCode);
          changedCriteria.add(criterion?.name ?? ach.criterionCode);
        }
      }
      if (changedCriteria.size > 0) {
        notification.warning(
          `Bản mới đã thay đổi minh chứng ở: ${[...changedCriteria].join(', ')}. Kiểm tra lại nhận xét nháp trước khi duyệt.`,
        );
      } else {
        notification.success('Đã tải bản mới nhất của hồ sơ.');
      }
      await queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      await queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
    } catch {
      notification.error('Không tải được bản mới. Vui lòng thử lại.');
    }
  };

  const handlePanelBack = () => {
    setPanelView('menu');
    setPendingDecision(null);
    if (commentMode) {
      setCommentMode(false);
      setActiveAnnotateField(null);
      setComposerText('');
    }
  };

  const handleConfirmAccept = async () => {
    if (!selectedAch || !detail || !selectedCriterion) {
      return;
    }
    if (guardStaleRevision()) {
      return;
    }
    setDecisionBusy('APPROVED');
    try {
      const normalized = Math.min(maxScore, Math.max(0, Number(acceptScore) || 0));
      if (normalized !== autoScore) {
        await updateSingleCriterionScore(detail.id, selectedCriterion.code, {
          score: normalized,
          isAutoScored: false,
        });
      }
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'APPROVED',
        comment.trim() || undefined,
        revisionGuard(),
      );
      notification.success('Đã duyệt minh chứng Đạt.');
      clearCurrentThreads();
      setPanelView('menu');
      // Ở yên tại chỗ: giữ nguyên tiêu chí đang xem, dropdown tự đẩy mục vừa
      // xong xuống cuối kèm ký hiệu ✓ ở lần render kế tiếp.
      invalidateDetail();
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!selectedAch || !detail || !comment.trim()) {
      return;
    }
    if (guardStaleRevision()) {
      return;
    }
    setDecisionBusy('REJECTED');
    try {
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'REJECTED',
        comment.trim() || undefined,
        revisionGuard(),
      );
      notification.success('Đã đánh dấu minh chứng Không đạt.');
      clearCurrentThreads();
      setPanelView('menu');
      invalidateDetail();
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleConfirmSupplement = async () => {
    if (!selectedAch || !detail || !comment.trim()) {
      return;
    }
    if (guardStaleRevision()) {
      return;
    }
    setDecisionBusy('NEEDS_SUPPLEMENT');
    try {
      const fieldReasons = currentThreads.map(
        (thread) => `[Trường "${thread.fieldLabel}"]: ${thread.text}`,
      );
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'NEEDS_SUPPLEMENT',
        [comment.trim(), ...fieldReasons].join('\n'),
        revisionGuard(),
      );
      notification.success('Đã yêu cầu sinh viên nộp lại minh chứng.');
      clearCurrentThreads();
      setPanelView('menu');
      invalidateDetail();
    } catch (err) {
      if (isRevisionConflict(err)) {
        handleRevisionConflict();
      }
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể yêu cầu nộp lại.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  /** Bấm đạt/không đạt ở menu: còn bình luận nháp thì hỏi xác nhận xóa trước. */
  const handleMenuDecision = (decision: 'APPROVED' | 'REJECTED') => {
    if (currentThreads.length > 0) {
      setPendingDecision(decision);
      return;
    }
    if (decision === 'APPROVED') {
      setAcceptScore(autoScore);
      setPanelView('accept');
    } else {
      setComment('');
      setPanelView('reject');
    }
  };

  const handleProceedPendingDecision = () => {
    if (pendingDecision === 'APPROVED') {
      setAcceptScore(autoScore);
      setPanelView('accept');
    } else if (pendingDecision === 'REJECTED') {
      setPanelView('reject');
    }
    setPendingDecision(null);
  };

  /** Chấm đạt/không đạt sẽ xóa bình luận nháp của tiêu chí (đã xác nhận ở menu). */
  const clearCurrentThreads = () => {
    if (!selectedCriterion) {
      return;
    }
    const code = selectedCriterion.code;
    setFieldThreads((prev) => {
      if (!prev[code]) {
        return prev;
      }
      const next = { ...prev };
      delete next[code];
      return next;
    });
  };

  const handleAnnotateField = (field: { key: string; label: string }) => {
    setCommentMode(true);
    if (activeAnnotateField?.key !== field.key) {
      setComposerText('');
    }
    setActiveAnnotateField(field);
  };

  const handleCancelComposer = () => {
    setActiveAnnotateField(null);
    setComposerText('');
  };

  /** Xóa bình luận inline của 1 trường/tệp (index trong danh sách của trường đó). */
  const handleDeleteFieldThread = (fieldKey: string, indexInField: number) => {
    if (!selectedCriterion) {
      return;
    }
    const code = selectedCriterion.code;
    let seen = -1;
    setFieldThreads((prev) => ({
      ...prev,
      [code]: (prev[code] ?? []).filter((t) => {
        if (t.fieldKey !== fieldKey) {
          return true;
        }
        seen += 1;
        return seen !== indexInField;
      }),
    }));
  };

  const handleSaveThread = () => {
    if (!selectedCriterion || !activeAnnotateField || !composerText.trim()) {
      return;
    }
    const code = selectedCriterion.code;
    setFieldThreads((prev) => ({
      ...prev,
      [code]: [
        ...(prev[code] ?? []),
        {
          fieldKey: activeAnnotateField.key,
          fieldLabel: activeAnnotateField.label,
          text: composerText.trim(),
          at: Date.now(),
        },
      ],
    }));
    setActiveAnnotateField(null);
    setComposerText('');
  };

  const handleDeleteThread = (index: number) => {
    if (!selectedCriterion) {
      return;
    }
    const code = selectedCriterion.code;
    setFieldThreads((prev) => ({
      ...prev,
      [code]: (prev[code] ?? []).filter((_, i) => i !== index),
    }));
  };

  const handlePreviewFile = async (file: { fileId: string; originalName: string }) => {
    try {
      setIsLoadingFileId(file.fileId);
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      setPreviewFile({ fileId: file.fileId, originalName: file.originalName, url });
    } catch {
      notification.error('Không thể tải tệp minh chứng để xem trước. Vui lòng thử lại.');
    } finally {
      setIsLoadingFileId(null);
    }
  };

  const handleDownloadFile = async (file: { fileId: string; originalName: string }) => {
    try {
      const response = await apiClient.get<Blob>(`/achievement-evidence/${file.fileId}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.originalName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      notification.error('Không thể tải tệp minh chứng xuống. Vui lòng thử lại.');
    }
  };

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

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (detailQuery.isPending || cycleQuery.isPending) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải chi tiết hồ sơ..." />
        </div>
      </main>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không thể tải chi tiết hồ sơ</h2>
            <p role="alert" className="mt-1 text-xs text-slate-500">
              {getApiErrorMessage(detailQuery.error, {
                fallback: 'Hồ sơ không tồn tại hoặc bạn không có quyền truy cập.',
              })}
            </p>
            <div className="mt-4 flex justify-center">
              <BackButton
                fallbackUrl={`/dashboard/admission-cycles/${cycleId}/applications`}
                title="Quay lại danh sách hồ sơ"
              />
            </div>
          </div>
        </div>
      </main>
    );
  }

  const form = detail.applicationForm ?? {};
  const fullName = form.fullName || detail.studentName || 'Sinh viên';
  const cycleName = cycle?.name || detail.cycleName || '';
  const studentMetaParts = [
    detail.studentCode ? `MSSV: ${detail.studentCode}` : null,
    form.className ? `Lớp: ${form.className}` : null,
    form.cohortCode ? `Khóa: ${form.cohortCode}` : null,
  ].filter(Boolean) as string[];

  return (
    <main className="bg-bg text-fg min-h-dvh transition-[padding-left] duration-200 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-20 pb-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <BackButton
              fallbackUrl={`/dashboard/admission-cycles/${cycleId}/applications`}
              title="Quay lại danh sách hồ sơ"
              className="size-8 rounded-lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                {cycleName ? <span className="font-medium text-slate-600">{cycleName}</span> : null}
                {cycleName && studentMetaParts.length > 0 ? <span>·</span> : null}
                {studentMetaParts.length > 0 ? (
                  <span className="font-mono text-slate-600">{studentMetaParts.join(' · ')}</span>
                ) : null}
              </div>
              <h1 className="mt-0.5 truncate text-base font-bold text-slate-900 sm:text-lg">
                Chi tiết hồ sơ: <span className="text-accent font-semibold">{fullName}</span>
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <span
              title={`Tạm tính (gồm cả tiêu chí chưa đạt): ${previewTotalScore.toFixed(2)}đ. Điểm đạt chỉ cộng tiêu chí Đạt.`}
              className="inline-flex items-center rounded-lg border border-blue-200/80 bg-blue-50/70 px-2 py-1 font-mono text-xs font-bold text-[#1a428a]"
            >
              Điểm đạt: {validTotalScore.toFixed(2)}đ
            </span>
            {deductedPoints > 0 ? (
              <span
                title="Điểm tạm trừ do có tiêu chí Không đạt / Cần bổ sung (0đ). Sẽ cộng lại khi bổ sung và được duyệt Đạt."
                className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-500"
              >
                Tạm trừ {deductedPoints.toFixed(2)}đ
              </span>
            ) : null}
            <span
              title={
                progressPill
                  ? 'Trạng thái tổng hợp theo kết quả duyệt từng tiêu chí'
                  : 'Trạng thái hồ sơ'
              }
              className={`inline-flex items-center rounded-lg border px-2 py-1 text-xs font-semibold ${
                progressPill
                  ? progressPill.className
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {progressPill
                ? progressPill.label
                : statusDisplayNames[detail.status] || detail.status}
            </span>
            {(detail.resubmitCount ?? 0) > 0 && (
              <span
                title={`Sinh viên đã sửa và nộp lại hồ sơ này ${detail.resubmitCount} lần${
                  detail.lastResubmittedAt
                    ? `, lần cuối lúc ${formatDateTime(detail.lastResubmittedAt)}`
                    : ''
                }.`}
                className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-800"
              >
                Hồ sơ nộp lại
                {(detail.resubmitCount ?? 0) > 1 ? ` (lần ${detail.resubmitCount})` : ''}
              </span>
            )}
            <Button
              type="button"
              disabled={!canFinishReview || isStaleRevision || finishReviewMutation.isPending}
              onClick={handleFinishClick}
              title={
                isStaleRevision
                  ? 'Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.'
                  : hasCommentDrafts
                    ? `Còn ${currentThreadsTotal} bình luận nháp — nhấn Xong để xem lại và gửi`
                    : 'Hoàn tất thẩm định hồ sơ'
              }
              className="bg-accent hover:bg-accent-strong h-8 cursor-pointer px-4 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
            >
              {finishReviewMutation.isPending ? 'Đang xử lý...' : 'Xong'}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                title="Tài liệu giấy"
                aria-label="Tài liệu giấy"
                className="text-accent border-accent/30 hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 text-xs font-semibold transition-colors"
              >
                <FileText className="size-4" />
                Tài liệu giấy
                <ChevronDown className="size-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="bottom" align="end" className="w-56">
                <DropdownMenuItem onClick={() => setShowLetter(true)}>
                  <FileText className="text-accent size-3.5" />
                  <span>Đơn xét tuyển</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setShowPlan(true)}>
                  <GraduationCap className="size-3.5 text-emerald-600" />
                  <span>Kế hoạch học tập</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* Body: danh sách thẻ tiêu chí, bấm Duyệt để mở form xét bên dưới. */}
        {revisionOnline && isStaleRevision && (
          <div
            role="alert"
            className="mb-4 flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="font-medium">
              Sinh viên đã cập nhật hồ sơ. Tải bản mới để tiếp tục duyệt.
            </p>
            <Button
              type="button"
              onClick={() => void reloadNewRevision()}
              className="shrink-0 cursor-pointer bg-amber-600 font-semibold text-white hover:bg-amber-700"
            >
              Tải bản mới
            </Button>
          </div>
        )}
        <div className="mt-4">
          <div>
            {/* Viewer tiêu chí */}
            <section
              aria-label="Thẩm định từng tiêu chí sinh viên đã nộp"
              className="rounded-xl border border-slate-200/90 bg-white shadow-xs"
            >
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <h2 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-700 uppercase">
                  <Award className="text-accent size-4" />
                  Tiêu chí đã nộp ({submittedCount})
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                    Đã xong {doneCount}/{submittedCount}
                  </span>
                  <span>Nộp lúc: {formatDateTime(detail.submittedAt)}</span>
                </div>
              </div>

              {/* Bấm trực tiếp thẻ tiêu chí để mở biểu mẫu xét bên dưới */}
              {submittedCount > 0 && (
                <div className="p-4 sm:p-5">
                  <ul aria-label="Danh sách tiêu chí" className="space-y-2.5">
                    {submittedCriteria.map((item: any) => {
                      const code = item.criterion.code as string;
                      const isActive = code === selectedCode;
                      const done = isDoneItem(item);
                      const draftCount = (fieldThreads[code] ?? []).length;
                      const statusKey = item.reviewStatus;
                      return (
                        <li key={item.criterion.id || code}>
                          <button
                            type="button"
                            onClick={() => handleOpenCriterion(code)}
                            aria-expanded={isActive}
                            aria-controls={isActive ? 'criterion-detail' : undefined}
                            className={`focus-visible:outline-accent flex w-full cursor-pointer flex-wrap items-center gap-3 rounded-xl border bg-white px-3 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 sm:px-4 ${
                              isActive
                                ? 'border-accent'
                                : 'hover:border-accent/40 border-slate-200/90'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                                item.criterion.isMandatory
                                  ? 'bg-rose-50 text-rose-600'
                                  : 'bg-blue-50 text-[#1a428a]'
                              }`}
                            >
                              <FileText className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1 basis-48">
                              <span className="flex flex-wrap items-center gap-2">
                                <span
                                  className="text-sm font-bold text-slate-900"
                                  title={item.criterion.name}
                                >
                                  {item.criterion.name}
                                </span>
                                {item.criterion.isMandatory ? (
                                  <span className="rounded-md border border-rose-300 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                                    Bắt buộc
                                  </span>
                                ) : (
                                  <span className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                                    Tùy chọn
                                  </span>
                                )}
                                {done ? (
                                  <CheckCircle2
                                    className="size-4 shrink-0 text-emerald-600"
                                    aria-label="Đã xong"
                                  />
                                ) : null}
                                {draftCount > 0 ? (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                    {draftCount} nháp
                                  </span>
                                ) : null}
                              </span>
                              <span className="mt-0.5 block truncate text-[11px] text-slate-500">
                                Điểm tối đa: {item.criterion.maxScore}đ
                                {item.title ? ` · Đã nộp: ${item.title}` : ''}
                              </span>
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${reviewStatusClass(statusKey)}`}
                            >
                              {reviewStatusNames[statusKey] || statusKey}
                            </span>
                            {item.matchedAch?.isResubmitted === true && (
                              <span
                                title="Thành tích này đã được sinh viên nộp lại và đang chờ duyệt lại"
                                className="rounded-full border border-violet-300 bg-violet-50 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-violet-800"
                              >
                                Nộp lại
                              </span>
                            )}
                            <span
                              title={
                                item.reviewStatus === 'APPROVED'
                                  ? `Hệ thống chấm: ${Number(item.rawScore ?? item.score).toFixed(2)}đ`
                                  : `Tạm trừ điểm (hệ thống chấm ${Number(item.rawScore ?? 0).toFixed(2)}đ). Sẽ cộng lại khi bổ sung và được duyệt Đạt.`
                              }
                              className="font-mono text-sm font-bold text-slate-900"
                            >
                              {Number(item.score).toFixed(2)}đ
                              {item.reviewStatus !== 'APPROVED' &&
                              Number(item.rawScore ?? 0) > 0 ? (
                                <span className="ml-1 text-[11px] font-medium text-slate-400 line-through">
                                  {Number(item.rawScore).toFixed(2)}đ
                                </span>
                              ) : null}
                            </span>
                          </button>
                          {isActive && <div ref={setDetailHost} />}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {submittedCount === 0 && (
                <div className="border-t border-slate-100 p-4 sm:p-6">
                  <EmptyState
                    variant="dashed"
                    icon={<ListChecks className="size-6" />}
                    title="Sinh viên chưa nộp minh chứng"
                    description="Hồ sơ này chưa có minh chứng nào được nộp."
                  />
                </div>
              )}
              {selectedItem?.hasSubmission &&
                detailHost &&
                createPortal(
                  <div
                    id="criterion-detail"
                    className="mt-3 min-w-0 scroll-mt-20 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:p-6"
                  >
                    <div className="mx-auto w-full max-w-4xl space-y-4">
                      {/* Biểu mẫu sinh viên đã điền */}
                      <section
                        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
                        style={commentMode ? { cursor: PEN_CURSOR } : undefined}
                      >
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {selectedSnap.title || selectedSnap.name || 'Minh chứng đã nộp'}
                        </p>
                        {commentMode && (
                          <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] leading-relaxed text-blue-800">
                            <Pencil className="size-3.5 shrink-0" />
                            <span>
                              Chế độ bình luận — trỏ bút vào trường hoặc tệp cần góp ý rồi bấm để
                              ghim bình luận
                              {currentThreads.length > 0 ? ` (${currentThreads.length} nháp)` : ''}.
                            </span>
                          </div>
                        )}
                        <div className="mt-4">
                          {selectedCriterion?.inputSchema?.length ? (
                            <CriterionFormRenderer
                              mode="readonly"
                              fields={selectedCriterion.inputSchema}
                              values={formAttributes}
                              hideFileQuestions
                              annotationMode={commentMode}
                              annotatedFieldKeys={annotateCounts}
                              activeFieldKey={activeAnnotateField?.key}
                              onAnnotateField={handleAnnotateField}
                              composerFieldKey={activeAnnotateField?.key ?? null}
                              composerText={composerText}
                              onComposerTextChange={setComposerText}
                              onComposerSave={handleSaveThread}
                              onComposerCancel={handleCancelComposer}
                              threadsByField={threadsByField}
                              onDeleteThread={handleDeleteFieldThread}
                            />
                          ) : (
                            <div className="grid gap-2 text-xs sm:grid-cols-2">
                              {Object.entries(formAttributes).map(([key, value]) => (
                                <div
                                  key={key}
                                  className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2"
                                >
                                  <span className="font-medium text-slate-500">{key}:</span>
                                  <span className="text-right font-semibold text-slate-800">
                                    {String(value)}
                                  </span>
                                </div>
                              ))}
                              {Object.keys(formAttributes).length === 0 && (
                                <p className="text-slate-400 italic">
                                  Không có trường dữ liệu nào.
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Tệp minh chứng */}
                        <div className="mt-5 border-t border-slate-100 pt-4">
                          <h4 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                            Tệp minh chứng đính kèm ({evidenceFiles.length})
                          </h4>
                          {evidenceFiles.length === 0 ? (
                            <p className="mt-2 text-xs text-slate-400 italic">
                              Không có tệp minh chứng đính kèm.
                            </p>
                          ) : (
                            <div className="mt-2 grid gap-2 sm:grid-cols-2">
                              {evidenceFiles.map((file: any) => {
                                const fileId = file.fileId || file.id;
                                const fileName =
                                  file.originalName || file.name || 'Minh chứng đính kèm';
                                if (!fileId) {
                                  return null;
                                }
                                const fileFieldKey = `file:${fileId}`;
                                const fileFieldLabel = `Tệp "${fileName}"`;
                                const fileThreadList = threadsByField[fileFieldKey] ?? [];
                                const isFileComposerOpen =
                                  activeAnnotateField?.key === fileFieldKey;
                                const openFileComposer = () =>
                                  handleAnnotateField({ key: fileFieldKey, label: fileFieldLabel });
                                return (
                                  <div key={fileId}>
                                    <div
                                      onClick={commentMode ? openFileComposer : undefined}
                                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition-colors ${
                                        isFileComposerOpen
                                          ? 'border-amber-400 bg-amber-50/50 ring-2 ring-amber-300'
                                          : fileThreadList.length > 0
                                            ? 'border-amber-300 bg-amber-50/40'
                                            : 'border-slate-200 bg-slate-50/60'
                                      }${
                                        commentMode &&
                                        !isFileComposerOpen &&
                                        fileThreadList.length === 0
                                          ? 'hover:border-blue-400 hover:ring-1 hover:ring-blue-200'
                                          : ''
                                      }`}
                                    >
                                      <div className="flex min-w-0 items-center gap-2">
                                        <FileText className="text-accent size-4 shrink-0" />
                                        <span
                                          className="truncate font-medium text-slate-800"
                                          title={fileName}
                                        >
                                          {fileName}
                                        </span>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        {commentMode ? (
                                          <button
                                            type="button"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              openFileComposer();
                                            }}
                                            title={`Bình luận về ${fileFieldLabel}`}
                                            aria-label={`Bình luận về ${fileFieldLabel}`}
                                            className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-400 transition-colors hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
                                          >
                                            <Pencil className="size-3.5" />
                                            {fileThreadList.length > 0 && (
                                              <span className="absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-0.5 text-[9px] font-bold text-white">
                                                {fileThreadList.length}
                                              </span>
                                            )}
                                          </button>
                                        ) : (
                                          fileThreadList.length > 0 && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                openFileComposer();
                                              }}
                                              title={`Xem ${fileThreadList.length} bình luận về ${fileFieldLabel}`}
                                              aria-label={`Xem ${fileThreadList.length} bình luận về ${fileFieldLabel}`}
                                              className="relative grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border border-amber-300 bg-amber-50 text-amber-700 transition-colors hover:bg-amber-100"
                                            >
                                              <Eye className="size-3.5" />
                                              <span className="absolute -top-1.5 -right-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-amber-500 px-0.5 text-[9px] font-bold text-white">
                                                {fileThreadList.length}
                                              </span>
                                            </button>
                                          )
                                        )}
                                        <button
                                          type="button"
                                          disabled={isLoadingFileId === fileId}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void handlePreviewFile({
                                              fileId,
                                              originalName: fileName,
                                            });
                                          }}
                                          className="text-accent hover:border-accent-line hover:bg-accent-soft grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white transition-colors disabled:opacity-50"
                                          title="Xem trực tiếp tệp"
                                          aria-label={`Xem trực tiếp tệp ${fileName}`}
                                        >
                                          {isLoadingFileId === fileId ? (
                                            <LoaderCircle className="text-accent size-3.5 animate-spin" />
                                          ) : (
                                            <Eye className="size-3.5" />
                                          )}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            void handleDownloadFile({
                                              fileId,
                                              originalName: fileName,
                                            });
                                          }}
                                          className="grid size-7 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                          title="Tải về"
                                          aria-label={`Tải tệp ${fileName} về`}
                                        >
                                          <Download className="size-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                    {commentMode &&
                                      (fileThreadList.length > 0 || isFileComposerOpen) && (
                                        <div className="mt-1.5 rounded-xl border border-amber-200 bg-amber-50/40 p-2">
                                          <InlineThreadBox
                                            threads={fileThreadList}
                                            composerOpen={isFileComposerOpen}
                                            composerText={composerText}
                                            composerPlaceholder={`Bình luận về ${fileFieldLabel}...`}
                                            composerLabel={`Bình luận về ${fileFieldLabel}`}
                                            className="mt-0 border-t-0 pt-0"
                                            onComposerTextChange={setComposerText}
                                            onComposerSave={handleSaveThread}
                                            onComposerCancel={handleCancelComposer}
                                            onDeleteThread={(i) =>
                                              handleDeleteFieldThread(fileFieldKey, i)
                                            }
                                          />
                                        </div>
                                      )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </section>

                      <div ref={setDecisionHost} />
                    </div>
                  </div>,
                  detailHost,
                )}
            </section>
          </div>
        </div>
      </div>

      {/* Các quyết định được gắn trực tiếp ở cuối biểu mẫu tiêu chí đang chọn. */}
      {selectedItem?.hasSubmission &&
        selectedCriterion &&
        decisionHost &&
        createPortal(
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-1.5">
                {(commentMode || panelView !== 'menu') && (
                  <button
                    type="button"
                    onClick={handlePanelBack}
                    title="Quay lại"
                    aria-label="Quay lại"
                    className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-slate-500 hover:bg-slate-200/70 hover:text-slate-800"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                )}
                <p className="truncate text-xs font-bold text-slate-800">
                  {commentMode
                    ? 'Bình luận từng trường'
                    : pendingDecision
                      ? 'Xác nhận'
                      : panelView === 'accept'
                        ? 'Đạt'
                        : panelView === 'supplement'
                          ? 'Cần bổ sung'
                          : panelView === 'reject'
                            ? 'Không đạt (0đ)'
                            : 'Duyệt tiêu chí'}
                </p>
              </div>
            </div>

            <div className="space-y-3 p-4">
              {commentMode ? (
                <>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    Trỏ bút vào trường hoặc tệp cần góp ý rồi bấm để ghim bình luận ngay bên dưới.
                    Bình luận được lưu nháp trên form — nhấn Xong để gửi cho sinh viên.
                  </p>

                  {selectedAch?.reviewerComment && currentThreads.length === 0 && (
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <p className="text-[11px] font-bold text-slate-500">
                        Phản hồi đã gửi trước đó
                      </p>
                      <p className="mt-1 text-xs whitespace-pre-line text-slate-700">
                        {selectedAch.reviewerComment}
                      </p>
                    </div>
                  )}

                  {currentThreads.length > 0 && (
                    <div className="space-y-2">
                      {currentThreads.map((t, i) => (
                        <div
                          key={`${t.fieldKey}-${t.at}`}
                          className="rounded-xl border border-slate-200 p-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[11px] font-bold text-amber-700">
                              {t.fieldLabel}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteThread(i)}
                              title="Xóa bình luận này"
                              aria-label={`Xóa bình luận về trường ${t.fieldLabel}`}
                              className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                          <p className="mt-1 text-xs whitespace-pre-line text-slate-700">
                            {t.text}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {currentThreads.length === 0 && (
                    <p className="rounded-xl border border-dashed border-slate-300 px-3 py-2.5 text-center text-[11px] text-slate-400">
                      Chưa có bình luận nào — trỏ bút vào trường hoặc tệp cần góp ý trong biểu mẫu
                      rồi bấm để ghim.
                    </p>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    disabled={currentThreads.length === 0}
                    onClick={() => {
                      // Chỉ lưu nháp trên form (không gửi ngay); chốt ở nút Xong.
                      setCommentMode(false);
                      setActiveAnnotateField(null);
                      setComposerText('');
                    }}
                    className="bg-accent hover:bg-accent-strong w-full cursor-pointer text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Save className="mr-1.5 size-3.5" />
                    Lưu bình luận
                    {currentThreads.length > 0 ? ` (${currentThreads.length})` : ''}
                  </Button>
                </>
              ) : panelView === 'accept' ? (
                <>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    Điểm cho tiêu chí này lấy theo điểm hệ thống chấm, có thể sửa lại theo ý kiến cá
                    nhân.
                  </p>
                  <div className="flex flex-wrap items-end gap-3 text-xs">
                    <div>
                      <input
                        id="criterion-accept-score"
                        type="number"
                        min={0}
                        max={maxScore}
                        step={0.1}
                        value={acceptScore}
                        onChange={(e) =>
                          setAcceptScore(
                            Math.min(maxScore, Math.max(0, Number(e.target.value) || 0)),
                          )
                        }
                        className="text-accent focus:border-accent h-10 w-28 rounded-lg border border-slate-300 bg-white px-2 font-mono text-sm font-bold focus:outline-none"
                      />
                    </div>
                    <span className="pb-3 text-slate-500">/ {maxScore}đ</span>
                    <span className="text-accent ml-auto font-mono text-[11px] font-bold">
                      Hệ thống chấm: {autoScore.toFixed(2)}đ
                    </span>
                  </div>
                  <div>
                    <label
                      htmlFor="criterion-accept-note"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Ghi chú cho sinh viên (không bắt buộc)
                    </label>
                    <textarea
                      id="criterion-accept-note"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={2}
                      placeholder="Nhập ghi chú cho sinh viên..."
                      className="focus:border-accent w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={decisionBusy !== null}
                      onClick={() => setPanelView('menu')}
                      className="cursor-pointer text-xs font-semibold"
                    >
                      Quay lại
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={decisionBusy !== null}
                      onClick={() => void handleConfirmAccept()}
                      className="cursor-pointer bg-emerald-600/90 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      {decisionBusy === 'APPROVED' && (
                        <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                      )}
                      <CheckCircle2 className="mr-1.5 size-3.5" /> Xác nhận đạt
                    </Button>
                  </div>
                </>
              ) : panelView === 'supplement' ? (
                <>
                  <div>
                    <label
                      htmlFor="criterion-supplement-reason"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Lý do yêu cầu nộp lại <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="criterion-supplement-reason"
                      required
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                      rows={3}
                      placeholder="Nêu nội dung sinh viên cần bổ sung hoặc sửa lại..."
                      className="focus:border-accent w-full rounded-lg border border-slate-200 p-2 text-sm text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={decisionBusy !== null}
                      onClick={() => setPanelView('menu')}
                    >
                      Hủy
                    </Button>
                    <Button
                      type="button"
                      disabled={decisionBusy !== null || !comment.trim()}
                      onClick={() => void handleConfirmSupplement()}
                      className="bg-amber-600 text-white hover:bg-amber-700"
                    >
                      {decisionBusy === 'NEEDS_SUPPLEMENT' && (
                        <LoaderCircle className="size-4 animate-spin" />
                      )}
                      Xác nhận yêu cầu nộp lại
                    </Button>
                  </div>
                </>
              ) : panelView === 'reject' ? (
                <>
                  <p className="text-xs leading-relaxed text-slate-700">
                    Minh chứng sẽ bị tính 0 điểm sau khi xác nhận. Tiêu chí bắt buộc không đạt sẽ
                    khiến cả hồ sơ Không đạt, tiêu chí tùy chọn chỉ bị trừ điểm.
                  </p>
                  <div>
                    <label
                      htmlFor="criterion-reject-note"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Lý do không đạt cho sinh viên <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="criterion-reject-note"
                      required
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      rows={2}
                      placeholder="Nhập lý do không đạt..."
                      className="focus:border-accent w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-900 focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={decisionBusy !== null}
                      onClick={() => setPanelView('menu')}
                      className="cursor-pointer text-xs font-semibold"
                    >
                      Hủy
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={decisionBusy !== null || !comment.trim()}
                      onClick={() => void handleConfirmReject()}
                      className="cursor-pointer border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      {decisionBusy === 'REJECTED' && (
                        <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                      )}
                      Xác nhận không đạt
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  {pendingDecision ? (
                    <>
                      <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
                        Còn {currentThreads.length} bình luận nháp.{' '}
                        {pendingDecision === 'APPROVED' ? 'Duyệt Đạt' : 'Chấm Không đạt'} sẽ{' '}
                        <strong>xóa</strong> các bình luận này.
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setPendingDecision(null)}
                          className="cursor-pointer text-xs font-semibold"
                        >
                          Quay lại
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleProceedPendingDecision}
                          className={`cursor-pointer text-xs font-semibold text-white ${
                            pendingDecision === 'APPROVED'
                              ? 'bg-emerald-600/90 hover:bg-emerald-700'
                              : 'bg-rose-600/90 hover:bg-rose-700'
                          }`}
                        >
                          Vẫn {pendingDecision === 'APPROVED' ? 'duyệt Đạt' : 'chấm Không đạt'}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            decisionBusy !== null || selectedAch?.reviewStatus === 'APPROVED'
                          }
                          onClick={() => handleMenuDecision('APPROVED')}
                          className="h-10 border-emerald-300 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-800"
                        >
                          Đạt
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            decisionBusy !== null || selectedAch?.reviewStatus === 'APPROVED'
                          }
                          onClick={() => {
                            setComment('');
                            setPanelView('supplement');
                          }}
                          className="h-10 border-amber-300 text-amber-800 hover:bg-amber-50 hover:text-amber-800"
                        >
                          Cần bổ sung
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={
                            decisionBusy !== null || selectedAch?.reviewStatus === 'APPROVED'
                          }
                          onClick={() => handleMenuDecision('REJECTED')}
                          className="h-10 border-rose-300 text-rose-800 hover:bg-rose-50 hover:text-rose-800"
                        >
                          Không đạt
                        </Button>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={decisionBusy !== null}
                        onClick={() => setCommentMode(true)}
                        className="text-accent h-8 px-2 text-xs"
                      >
                        <MessageSquarePlus className="size-4" />
                        Bình luận từng trường
                        {currentThreads.length > 0 ? ` (${currentThreads.length} nháp)` : ''}
                      </Button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>,
          decisionHost,
        )}

      {/* Xác nhận và lý do chung trước khi chốt hồ sơ không đạt / cần nộp lại. */}
      <ConfirmationModal
        isOpen={showFinishModal}
        onClose={() => {
          if (!finishReviewMutation.isPending) {
            setShowFinishModal(false);
          }
        }}
        onConfirm={() => finishReviewMutation.mutate()}
        variant={reviewOutcome.decision === 'REJECTED' ? 'danger' : 'warning'}
        title={
          reviewOutcome.decision === 'REJECTED'
            ? 'Xác nhận hồ sơ không đạt'
            : 'Xác nhận yêu cầu nộp lại'
        }
        description={
          reviewOutcome.decision === 'REJECTED'
            ? `Có ${rejectedMandatoryList.length} tiêu chí BẮT BUỘC không đạt. Xác nhận sẽ kết luận hồ sơ không đạt.`
            : `Có ${supplementList.length} tiêu chí cần nộp lại. Xác nhận sẽ gửi yêu cầu bổ sung cho sinh viên.`
        }
        confirmText={reviewOutcome.decision === 'REJECTED' ? 'Kết luận không đạt' : 'Đồng ý'}
        confirmDisabled={!finishReason.trim() && !reviewOutcome.reason}
        isLoading={finishReviewMutation.isPending}
        maxWidth="lg"
      >
        <div className="space-y-2">
          {(reviewOutcome.decision === 'REJECTED' ? rejectedMandatoryList : supplementList).map(
            (item) => (
              <div
                key={item.code}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <span className="truncate font-semibold text-slate-800">{item.name}</span>
                <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                  {reviewOutcome.decision === 'REJECTED'
                    ? 'Bắt buộc · Không đạt'
                    : item.threadCount > 0
                      ? `${item.threadCount} bình luận`
                      : 'Đã yêu cầu'}
                </span>
              </div>
            ),
          )}
          {reviewOutcome.decision === 'REJECTED' && rejectedOptionalList.length > 0 ? (
            <p className="text-[11px] text-slate-500">
              Ngoài ra có {rejectedOptionalList.length} tiêu chí tùy chọn không đạt (
              {rejectedOptionalList.map((item) => item.name).join(', ')}) — các tiêu chí này chỉ bị
              trừ điểm, không ảnh hưởng kết luận không đạt do tiêu chí bắt buộc.
            </p>
          ) : null}
          <div>
            <label
              htmlFor="finish-reason"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Lý do chung (để trống nếu đã có lý do từng tiêu chí)
            </label>
            <textarea
              id="finish-reason"
              value={finishReason}
              onChange={(e) => setFinishReason(e.target.value)}
              rows={2}
              placeholder="Nhập lý do chung gửi kèm cho sinh viên..."
              className="focus:border-accent w-full rounded-lg border border-slate-200 p-2 text-xs text-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </ConfirmationModal>

      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />

      {/* Modal xem đơn xét tuyển */}
      {showLetter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <FileText className="text-accent size-4" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Đơn xin xét tuyển — {fullName}
                  </h3>
                  <p className="text-[11px] text-slate-500">MSSV: {detail.studentCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLetter(false)}
                aria-label="Đóng đơn xét tuyển"
                className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
              <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                <KstnApplicationLetterPreview
                  achievements={letterAchievements as any}
                  applicationForm={detail.applicationForm as any}
                  cycle={{ ...cycle, criteria: detail.criteria } as any}
                  readOnly
                  selections={selections}
                  submittedAt={detail.submittedAt}
                />
              </div>
            </div>
            <div className="flex items-center justify-end border-t border-slate-200 bg-white px-5 py-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowLetter(false)}
                className="h-7.5 text-xs font-semibold"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal xem kế hoạch học tập */}
      {showPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[95vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="size-4 text-emerald-600" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Bản kế hoạch học tập — {fullName}
                  </h3>
                  <p className="text-[11px] text-slate-500">MSSV: {detail.studentCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPlan(false)}
                aria-label="Đóng kế hoạch học tập"
                className="grid size-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
              <div className="mx-auto max-w-[850px] rounded-xl bg-white p-6 shadow-md sm:p-8">
                <StudyPlanDocument
                  defaultAcademicYear={cycle?.academicYear}
                  defaultProgramName={cycle?.name}
                  studentCode={detail.studentCode}
                  studentName={fullName}
                  studyPlan={detail.studyPlan as unknown as StudyPlanData}
                  submittedAt={detail.submittedAt}
                />
              </div>
            </div>
            <div className="flex items-center justify-end border-t border-slate-200 bg-white px-5 py-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPlan(false)}
                className="h-7.5 text-xs font-semibold"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
