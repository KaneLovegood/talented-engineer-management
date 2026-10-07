'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import { useEffect, useMemo, useRef, useState } from 'react';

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
import { Select } from '@/components/ui/select';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import {
  getReviewerApplicationDetails,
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
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CriterionFormRenderer } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/criterion-form-renderer';
import { InlineThreadBox } from '@/features/scoring/components/scoring-criteria/criterion/form-builder/inline-thread-box';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { formatDateTime } from '@/lib/utils';

const statusDisplayNames: Record<string, string> = {
  APPROVED: 'Đã duyệt',
  AWAITING_SUBMISSION: 'Chưa nộp',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  PENDING: 'Đang chờ duyệt',
  REJECTED: 'Không đạt',
  SCORED: 'Đã chấm điểm',
  SUBMITTED: 'Đang chờ duyệt',
  UNDER_REVIEW: 'Đang thẩm định',
};

const reviewStatusNames: Record<string, string> = {
  APPROVED: 'Đã duyệt đạt',
  NEEDS_SUPPLEMENT: 'Cần bổ sung',
  NOT_SUBMITTED: 'Chưa khai báo',
  PENDING: 'Chờ thẩm định',
  REJECTED: 'Không đạt',
};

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
  });

  const [showLetter, setShowLetter] = useState(false);
  const [showPlan, setShowPlan] = useState(false);

  // Viewer state: lần đầu vào chưa chọn gì → hiện trang trống.
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [decisionBusy, setDecisionBusy] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isLoadingFileId, setIsLoadingFileId] = useState<string | null>(null);

  // Cụm chấm nổi: 1 nút bút đi theo màn hình, gom điểm + duyệt + bình luận từng trường.
  const [reviewPanelOpen, setReviewPanelOpen] = useState(false);
  const [commentMode, setCommentMode] = useState(false);
  const [activeAnnotateField, setActiveAnnotateField] = useState<{
    key: string;
    label: string;
  } | null>(null);
  const [composerText, setComposerText] = useState('');
  // Màn hình panel: menu 3 lựa chọn, xác nhận đạt (kèm sửa điểm), xác nhận từ chối.
  const [panelView, setPanelView] = useState<'menu' | 'accept' | 'reject'>('menu');
  const [acceptScore, setAcceptScore] = useState(0);
  // Quyết định đang chờ xác nhận xóa bình luận nháp (còn threads mà bấm đạt/từ chối).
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
  // Vị trí kéo-thả của nút bút (null = mặc định giữa cạnh phải màn hình).
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const fabDragRef = useRef<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const fabJustDraggedRef = useRef(false);

  const detail = detailQuery.data ?? null;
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
    return detail.criteria.map((crit: any) => {
      const matchedAch = (detail.achievements ?? []).find(
        (a: any) => a.criterionCode === crit.code,
      );
      const computed = computedMap.get(crit.code);
      return {
        criterion: crit,
        matchedAch,
        reviewStatus: matchedAch?.reviewStatus ?? 'PENDING',
        hasSubmission: Boolean(matchedAch),
        score: computed ? Number(computed.score ?? 0) : 0,
        title: matchedAch?.snapshot?.title || matchedAch?.achievementTypeName || '',
      };
    });
  }, [detail, computedMap]);

  // Chưa xong giữ nguyên thứ tự, đã xong đẩy xuống cuối dropdown kèm ký hiệu ✓.
  const orderedCriteria = useMemo(
    () => [
      ...submittedCriteria.filter((c: any) => !isDoneItem(c)),
      ...submittedCriteria.filter((c: any) => isDoneItem(c)),
    ],
    [submittedCriteria],
  );

  const submittedCount = submittedCriteria.filter((c: any) => c.hasSubmission).length;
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
  const allDecidedOrDraft =
    submittedCount > 0 &&
    submittedCriteria
      .filter((c: any) => c.hasSubmission)
      .every((c: any) => isDoneItem(c) || draftCodes.includes(c.criterion.code));

  const selectedItem = useMemo(
    () => orderedCriteria.find((c: any) => c.criterion.code === selectedCode) ?? null,
    [orderedCriteria, selectedCode],
  );
  const selectedIndex = selectedItem
    ? orderedCriteria.findIndex((c: any) => c.criterion.code === selectedCode)
    : -1;

  // Mũi tên chỉ lướt giữa các tiêu chí CHƯA xong (có bài nộp). Đã xong chỉ xem
  // lại khi người dùng tự bấm vào dropdown.
  const prevItem =
    selectedIndex > 0
      ? ([...orderedCriteria]
          .slice(0, selectedIndex)
          .reverse()
          .find((c: any) => isActionableItem(c)) ?? null)
      : null;
  const nextItem =
    orderedCriteria.find((c: any, idx: number) => idx > selectedIndex && isActionableItem(c)) ??
    null;

  const selectedCriterion = selectedItem?.criterion ?? null;
  const selectedAch = selectedItem?.matchedAch ?? null;
  const selectedSnap = selectedAch?.snapshot || {};
  const selectedReviewStatus: string = selectedItem?.reviewStatus ?? 'PENDING';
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
    setReviewPanelOpen(false);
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

  const allSubmittedApproved =
    submittedCount > 0 &&
    submittedCriteria
      .filter((c: any) => c.hasSubmission)
      .every((c: any) => c.reviewStatus === 'APPROVED');
  const hasResubmissionRequest = submittedCriteria.some(
    (c: any) => c.reviewStatus === 'NEEDS_SUPPLEMENT',
  );
  const hasRejectedCriterion = submittedCriteria.some((c: any) => c.reviewStatus === 'REJECTED');
  // Trạng thái tổng hợp theo tiến độ duyệt từng tiêu chí (hiển thị ở header).
  const progressPill = hasRejectedCriterion
    ? { label: 'Từ chối', className: 'border-rose-200 bg-rose-50 text-rose-700' }
    : hasResubmissionRequest
      ? { label: 'Cần bổ sung', className: 'border-amber-200 bg-amber-50 text-amber-700' }
      : allSubmittedApproved
        ? { label: 'Hợp lệ', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
        : null;
  const canFinishReview =
    allSubmittedApproved || hasResubmissionRequest || (hasCommentDrafts && allDecidedOrDraft);
  const needsSupplementFinish = hasResubmissionRequest || hasCommentDrafts;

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

  const finishReviewMutation = useMutation({
    mutationFn: async () => {
      // Lưu các bình luận nháp thành yêu cầu nộp lại từng tiêu chí trước,
      // rồi mới chốt trạng thái hồ sơ (backend gửi mail nền cho sinh viên).
      // Chạy song song thay vì nối tiếp để giảm N round-trip còn ~1.
      await Promise.all(
        draftCodes.map((code: string) => {
          const item = submittedCriteria.find((c: any) => c.criterion.code === code);
          const ach = item?.matchedAch;
          if (!ach) {
            return Promise.resolve();
          }
          const lines = (fieldThreads[code] ?? []).map(
            (t) => `[Trường "${t.fieldLabel}"]: ${t.text}`,
          );
          return reviewApplicationAchievement(
            applicationId,
            ach.sourceAchievementId,
            'NEEDS_SUPPLEMENT',
            lines.join('\n'),
          );
        }),
      );
      return updateReviewerApplicationStatus(
        applicationId,
        needsSupplementFinish ? 'NEEDS_SUPPLEMENT' : 'APPROVED',
        undefined,
        undefined,
        undefined,
        finishReason.trim() || undefined,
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
        needsSupplementFinish
          ? 'Đã gửi yêu cầu bổ sung cho sinh viên qua mail.'
          : 'Đã chuyển hồ sơ sang tab Hợp lệ.',
      );
      router.push(
        `/dashboard/admission-cycles/${cycleId}/applications?appTab=${needsSupplementFinish ? 'supplement' : 'valid'}`,
      );
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

  const handleFinishClick = () => {
    // Có yêu cầu bổ sung lại thì mở modal xác nhận gửi mail trước khi chốt.
    if (needsSupplementFinish) {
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
      );
      notification.success('Đã duyệt minh chứng hợp lệ.');
      clearCurrentThreads();
      setReviewPanelOpen(false);
      setPanelView('menu');
      // Ở yên tại chỗ: giữ nguyên tiêu chí đang xem, dropdown tự đẩy mục vừa
      // xong xuống cuối kèm ký hiệu ✓ ở lần render kế tiếp.
      invalidateDetail();
    } catch (err) {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!selectedAch || !detail) {
      return;
    }
    setDecisionBusy('REJECTED');
    try {
      await reviewApplicationAchievement(
        detail.id,
        selectedAch.sourceAchievementId,
        'REJECTED',
        comment.trim() || undefined,
      );
      notification.success('Đã đánh dấu minh chứng không hợp lệ.');
      clearCurrentThreads();
      setReviewPanelOpen(false);
      setPanelView('menu');
      invalidateDetail();
    } catch (err) {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể lưu kết quả thẩm định.' }));
    } finally {
      setDecisionBusy(null);
    }
  };

  const clampFabPos = (x: number, y: number) => ({
    x: Math.min(Math.max(28, x), window.innerWidth - 28),
    y: Math.min(Math.max(70, y), window.innerHeight - 28),
  });

  const handleFabPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const origin = fabPos ?? {
      x: window.innerWidth - 40,
      y: window.innerHeight / 2,
    };
    fabDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: origin.x,
      origY: origin.y,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleFabPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = fabDragRef.current;
    if (!drag) {
      return;
    }
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
    }
    if (drag.moved) {
      setFabPos(clampFabPos(drag.origX + dx, drag.origY + dy));
    }
  };

  const handleFabPointerUp = () => {
    fabJustDraggedRef.current = fabDragRef.current?.moved ?? false;
    fabDragRef.current = null;
  };

  const handleFabClick = () => {
    // Kết thúc kéo-thả cũng sinh sự kiện click: bỏ qua để panel không tự bật/tắt.
    if (fabJustDraggedRef.current) {
      fabJustDraggedRef.current = false;
      return;
    }
    setReviewPanelOpen((v) => {
      if (!v) {
        setPanelView('menu');
        setPendingDecision(null);
      }
      return !v;
    });
  };

  /** Bấm đạt/từ chối ở menu: còn bình luận nháp thì hỏi xác nhận xóa trước. */
  const handleMenuDecision = (decision: 'APPROVED' | 'REJECTED') => {
    if (currentThreads.length > 0) {
      setPendingDecision(decision);
      return;
    }
    if (decision === 'APPROVED') {
      setAcceptScore(autoScore);
      setPanelView('accept');
    } else {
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

  /** Chấm đạt/từ chối sẽ xóa bình luận nháp của tiêu chí (đã xác nhận ở menu). */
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

  // Panel chấm mở kế bên nút bút (mặc định bên trái nút, theo vị trí kéo-thả).
  const viewportWidth = typeof window === 'undefined' ? 0 : window.innerWidth;
  const reviewPanelStyle =
    fabPos && viewportWidth > 0
      ? {
          right: Math.min(
            Math.max(8, viewportWidth - fabPos.x + 12),
            Math.max(8, viewportWidth - 348),
          ),
          top: fabPos.y,
        }
      : undefined;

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
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải chi tiết hồ sơ..." />
        </div>
      </main>
    );
  }

  if (detailQuery.isError || !detail) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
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
    <main className="bg-bg text-fg min-h-dvh transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto w-full max-w-[1440px] px-4 pt-20 pb-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <BackButton
              fallbackUrl={`/dashboard/admission-cycles/${cycleId}/applications`}
              title="Quay lại danh sách hồ sơ"
            />
            <div className="min-w-0">
              {cycleName ? (
                <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">
                  {cycleName}
                </p>
              ) : null}
              <h1 className="text-accent mt-0.5 truncate text-xl font-bold tracking-tight sm:text-2xl">
                Chi tiết hồ sơ — {fullName}
              </h1>
              {studentMetaParts.length > 0 ? (
                <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm">
                  {studentMetaParts.join(' · ')}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <span className="rounded-full bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#1a428a]">
              Hệ thống chấm: {Number(detail.totalScore ?? 0).toFixed(2)}đ
            </span>
            <span
              title={
                progressPill
                  ? 'Trạng thái tổng hợp theo kết quả duyệt từng tiêu chí'
                  : 'Trạng thái hồ sơ'
              }
              className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                progressPill
                  ? progressPill.className
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {progressPill
                ? progressPill.label
                : statusDisplayNames[detail.status] || detail.status}
            </span>
            <Button
              type="button"
              disabled={!canFinishReview || finishReviewMutation.isPending}
              onClick={handleFinishClick}
              title={
                hasCommentDrafts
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
                title="Tài liệu hồ sơ"
                aria-label="Tài liệu hồ sơ"
                className="text-accent border-accent/30 hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 text-xs font-semibold transition-colors"
              >
                <FileText className="size-4" />
                Tài liệu hồ sơ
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

        {/* Body: viewer thẩm định inline. Trang scroll tự nhiên, thanh chọn tiêu chí dính trên cùng. */}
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
                  Tiêu chí đã nộp ({submittedCount}/{submittedCriteria.length})
                </h2>
                <div className="flex items-center gap-2 text-[11px] text-slate-500">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold text-slate-600">
                    Đã xong {doneCount}/{submittedCount}
                  </span>
                  <span>Nộp lúc: {formatDateTime(detail.submittedAt)}</span>
                </div>
              </div>

              {/* Thanh chọn tiêu chí + mũi tên lướt giữa các tiêu chí chưa xong */}
              <div className="sticky top-16 z-10 flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    disabled={!prevItem}
                    onClick={() => prevItem && setSelectedCode(prevItem.criterion.code)}
                    title={
                      prevItem
                        ? `Tiêu chí chưa xong trước đó: ${prevItem.criterion.name}`
                        : 'Không còn tiêu chí chưa xong phía trước'
                    }
                    aria-label="Xem tiêu chí chưa xong trước đó"
                    className="text-accent hover:border-accent/40 hover:bg-accent/5 grid size-9 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    disabled={!nextItem}
                    onClick={() => nextItem && setSelectedCode(nextItem.criterion.code)}
                    title={
                      nextItem
                        ? `Tiêu chí chưa xong kế tiếp: ${nextItem.criterion.name}`
                        : 'Không còn tiêu chí chưa xong kế tiếp'
                    }
                    aria-label="Xem tiêu chí chưa xong kế tiếp"
                    className="text-accent hover:border-accent/40 hover:bg-accent/5 grid size-9 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white transition-colors disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
                <div className="min-w-0 flex-none">
                  <label htmlFor="criterion-viewer-select" className="sr-only">
                    Chọn tiêu chí để xem biểu mẫu sinh viên đã nộp
                  </label>
                  <Select
                    id="criterion-viewer-select"
                    value={selectedCode ?? ''}
                    onChange={(e) => setSelectedCode(e.target.value || null)}
                    className="h-10 w-auto max-w-[min(560px,100%)] min-w-64 cursor-pointer text-xs font-semibold"
                  >
                    <option value="">Hãy chọn tiêu chí để xem...</option>
                    {orderedCriteria
                      .filter((item: any) => item.hasSubmission)
                      .map((item: any) => {
                        const done = isDoneItem(item);
                        const statusText = item.hasSubmission
                          ? reviewStatusNames[item.reviewStatus] || item.reviewStatus
                          : 'Chưa khai báo';
                        return (
                          <option
                            key={item.criterion.id || item.criterion.code}
                            value={item.criterion.code}
                          >
                            {done ? '✓ ' : ''}
                            {item.criterion.name}
                            {item.criterion.isMandatory ? ' (Bắt buộc)' : ''} — {statusText}
                          </option>
                        );
                      })}
                  </Select>
                </div>
              </div>

              <div className="space-y-4 p-4 sm:p-6">
                {!selectedItem ? (
                  <EmptyState
                    variant="dashed"
                    icon={<ListChecks className="size-6" />}
                    title="Hãy chọn tiêu chí để xem"
                    description="Chọn một tiêu chí trong danh sách dropdown ở trên để xem biểu mẫu sinh viên đã nhập. Dùng hai nút mũi tên để lướt nhanh giữa các tiêu chí chưa xong mà không cần mở tab mới."
                  />
                ) : !selectedItem.hasSubmission ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                    Sinh viên chưa khai báo minh chứng cho tiêu chí “{selectedCriterion.name}”.
                  </div>
                ) : (
                  <div className="mx-auto w-full max-w-4xl space-y-4">
                    {/* Thông tin tiêu chí đang xem */}
                    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            {selectedCriterion.name}
                          </h3>
                          {selectedCriterion.isMandatory ? (
                            <span className="rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                              Bắt buộc
                            </span>
                          ) : (
                            <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                              Tùy chọn
                            </span>
                          )}
                          {isDoneItem(selectedItem) ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="size-3" /> Đã xong
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          Điểm tối đa: {selectedCriterion.maxScore}đ
                          {selectedItem.title ? ` · Đã nộp: ${selectedItem.title}` : ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${reviewStatusClass(selectedReviewStatus)}`}
                      >
                        {reviewStatusNames[selectedReviewStatus] || selectedReviewStatus}
                      </span>
                      <span className="text-accent font-mono text-sm font-bold">
                        {Number(selectedItem.score).toFixed(2)}đ
                      </span>
                    </div>

                    {/* Biểu mẫu sinh viên đã điền */}
                    <section
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5"
                      style={commentMode ? { cursor: PEN_CURSOR } : undefined}
                    >
                      <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                        Biểu mẫu sinh viên đã nộp
                      </h3>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {selectedSnap.title || selectedSnap.name || 'Minh chứng đã nộp'}
                      </p>
                      {commentMode && (
                        <div className="mt-3 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-[11px] leading-relaxed text-blue-800">
                          <Pencil className="size-3.5 shrink-0" />
                          <span>
                            Chế độ bình luận — trỏ bút vào trường hoặc tệp cần góp ý rồi bấm để ghim
                            bình luận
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
                              <p className="text-slate-400 italic">Không có trường dữ liệu nào.</p>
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
                              const isFileComposerOpen = activeAnnotateField?.key === fileFieldKey;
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

                    {/* Chấm + bình luận nằm ở nút bút nổi giữa cạnh phải màn hình */}
                    <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-4 py-3 text-center text-[11px] leading-relaxed text-slate-500">
                      Dùng nút cây bút ở giữa cạnh phải màn hình để chấm điểm, duyệt đạt/từ chối
                      hoặc ghim bình luận vào từng trường cần bổ sung.
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Nút bút nổi giữa cạnh phải màn hình: gom chấm điểm + duyệt + bình luận */}
      {selectedItem?.hasSubmission && selectedCriterion && (
        <>
          <div
            className={`fixed z-40 ${fabPos ? '' : 'top-1/2 right-4 -translate-y-1/2'}`}
            style={
              fabPos
                ? { left: fabPos.x, top: fabPos.y, transform: 'translate(-50%, -50%)' }
                : undefined
            }
          >
            <button
              type="button"
              onClick={handleFabClick}
              onPointerDown={handleFabPointerDown}
              onPointerMove={handleFabPointerMove}
              onPointerUp={handleFabPointerUp}
              onPointerCancel={handleFabPointerUp}
              title="Công cụ chấm tiêu chí này (kéo để di chuyển)"
              aria-label={reviewPanelOpen ? 'Đóng công cụ chấm' : 'Mở công cụ chấm tiêu chí này'}
              className={`relative grid size-12 cursor-grab touch-none place-items-center rounded-full text-white shadow-lg transition-colors active:cursor-grabbing ${
                commentMode ? 'bg-amber-500 hover:bg-amber-600' : 'bg-accent hover:bg-accent-strong'
              }`}
            >
              <Pencil className="size-5" />
              {currentThreads.length > 0 && (
                <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">
                  {currentThreads.length}
                </span>
              )}
            </button>
          </div>

          {reviewPanelOpen && (
            <div
              style={reviewPanelStyle}
              className="fixed top-1/2 right-16 z-40 w-[min(340px,calc(100vw-5.5rem))] -translate-y-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
            >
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
                          ? 'Chấm đạt'
                          : panelView === 'reject'
                            ? 'Từ chối'
                            : `Chấm: ${selectedCriterion.name}`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReviewPanelOpen(false)}
                  aria-label="Đóng công cụ chấm"
                  className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="max-h-[70vh] space-y-3 overflow-y-auto p-4">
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
                        setReviewPanelOpen(false);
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
                      Điểm cho tiêu chí này — mặc định lấy điểm hệ thống chấm, có thể sửa lại.
                    </p>
                    <div className="flex items-center gap-2 text-xs">
                      <input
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
                        className="text-accent focus:border-accent h-9 w-24 rounded-lg border border-slate-300 bg-white px-2 font-mono text-sm font-bold focus:outline-none"
                        aria-label="Điểm duyệt đạt cho tiêu chí"
                      />
                      <span className="text-slate-500">/ {maxScore}đ</span>
                      <span className="text-accent ml-auto font-mono text-[11px] font-bold">
                        Hệ thống: {autoScore.toFixed(2)}đ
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
                ) : panelView === 'reject' ? (
                  <>
                    <p className="text-xs leading-relaxed text-slate-700">
                      Xác nhận từ chối minh chứng này? Tiêu chí sẽ được đánh dấu{' '}
                      <strong>không hợp lệ</strong> (✓) và chuyển xuống cuối danh sách.
                    </p>
                    <div>
                      <label
                        htmlFor="criterion-reject-note"
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Lý do từ chối cho sinh viên (không bắt buộc)
                      </label>
                      <textarea
                        id="criterion-reject-note"
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        rows={2}
                        placeholder="Nhập lý do từ chối..."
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
                        disabled={decisionBusy !== null}
                        onClick={() => void handleConfirmReject()}
                        className="cursor-pointer border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                      >
                        {decisionBusy === 'REJECTED' && (
                          <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                        )}
                        Xác nhận từ chối
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    {pendingDecision ? (
                      <>
                        <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
                          Còn {currentThreads.length} bình luận nháp.{' '}
                          {pendingDecision === 'APPROVED' ? 'Chấm đạt' : 'Từ chối'} sẽ{' '}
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
                            Vẫn {pendingDecision === 'APPROVED' ? 'chấm đạt' : 'từ chối'}
                          </Button>
                        </div>
                      </>
                    ) : (
                      <div className="grid gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={decisionBusy !== null}
                          onClick={() => handleMenuDecision('APPROVED')}
                          className="cursor-pointer bg-emerald-600/90 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="mr-1.5 size-3.5" /> Chấm đạt
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={decisionBusy !== null}
                          onClick={() => {
                            setCommentMode(true);
                            setReviewPanelOpen(false);
                          }}
                          className="w-full cursor-pointer border-amber-300 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                        >
                          <MessageSquarePlus className="mr-1.5 size-3.5" />
                          Bình luận từng trường
                          {currentThreads.length > 0 ? ` (${currentThreads.length})` : ''}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={decisionBusy !== null}
                          onClick={() => handleMenuDecision('REJECTED')}
                          className="cursor-pointer border-rose-300 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          Từ chối
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal xác nhận Xong khi đang có yêu cầu bổ sung lại */}
      <ConfirmationModal
        isOpen={showFinishModal}
        onClose={() => {
          if (!finishReviewMutation.isPending) {
            setShowFinishModal(false);
          }
        }}
        onConfirm={() => finishReviewMutation.mutate()}
        variant="warning"
        title="Xác nhận hoàn tất thẩm định"
        description={`Đang có yêu cầu bổ sung lại ở ${supplementList.length} tiêu chí. Nhấn Đồng ý sẽ lưu các bình luận, gửi mail cho sinh viên kèm danh sách cần bổ sung và chuyển hồ sơ thành chờ bổ sung.`}
        confirmText="Đồng ý"
        isLoading={finishReviewMutation.isPending}
        maxWidth="lg"
      >
        <div className="space-y-2">
          {supplementList.map((item) => (
            <div
              key={item.code}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
            >
              <span className="truncate font-semibold text-slate-800">{item.name}</span>
              <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                {item.threadCount > 0 ? `${item.threadCount} bình luận` : 'Đã yêu cầu'}
              </span>
            </div>
          ))}
          <div>
            <label
              htmlFor="finish-reason"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Lý do chung (không bắt buộc)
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
