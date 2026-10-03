'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Award,
  ChevronDown,
  ExternalLink,
  FileCheck2,
  FileText,
  GraduationCap,
  X,
} from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import {
  getReviewerApplicationDetails,
  updateReviewerApplicationStatus,
} from '@/features/achievements/api/achievements.api';
import { KstnApplicationLetterPreview } from '@/features/achievements/components/kstn-application-letter-preview';
import { StudyPlanDocument } from '@/features/achievements/components/study-plan-document';
import type { StudyPlanData } from '@/features/achievements/types/achievement.types';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { openEvidenceReviewTab } from '@/features/scoring/utils/evidence-review-tab';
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

  const submittedCount = submittedCriteria.filter((c: any) => c.hasSubmission).length;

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
  const canFinishReview = allSubmittedApproved || hasResubmissionRequest;

  const finishReviewMutation = useMutation({
    mutationFn: () =>
      updateReviewerApplicationStatus(
        applicationId,
        hasResubmissionRequest ? 'NEEDS_SUPPLEMENT' : 'APPROVED',
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'application-detail', applicationId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['reviewer', 'applications', cycleId],
      });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      notification.success('Đã chuyển hồ sơ sang tab Đã duyệt.');
      router.push(`/dashboard/admission-cycles/${cycleId}/applications?appTab=decided`);
    },
    onError: (err) => {
      notification.error(admissionCycleErrorMessage(err));
    },
  });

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

  return (
    <main className="bg-bg text-fg flex h-dvh flex-col overflow-hidden transition-[padding-left] duration-200 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col px-4 pt-20 pb-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <BackButton
              fallbackUrl={`/dashboard/admission-cycles/${cycleId}/applications`}
              title="Quay lại danh sách hồ sơ"
            />
            <div className="min-w-0">
              <h1 className="text-accent truncate text-xl font-bold tracking-tight sm:text-2xl">
                Chi tiết hồ sơ — {fullName}
              </h1>
              <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm">
                {cycle?.name || detail.cycleName || ''} · MSSV: {detail.studentCode || ''}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#1a428a]">
              Hệ thống chấm: {Number(detail.totalScore ?? 0).toFixed(2)}đ
            </span>
            <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
              {statusDisplayNames[detail.status] || detail.status}
            </span>
          </div>
        </div>

        {/* Body: danh sách ở giữa + thanh thông tin cá nhân bên phải. Trang không scroll,
            chỉ danh sách tiêu chí scroll trong. */}
        <div className="mt-4 min-h-0 flex-1 overflow-y-auto lg:overflow-hidden">
          <div className="grid min-h-0 gap-4 lg:h-full lg:grid-cols-1 lg:grid-rows-[minmax(0,1fr)_auto]">
            {/* Danh sách tiêu chí đã nộp */}
            <section
              aria-label="Danh sách tiêu chí sinh viên đã nộp"
              className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs"
            >
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <h2 className="flex items-center gap-2 text-xs font-bold tracking-wider text-slate-700 uppercase">
                  <Award className="text-accent size-4" />
                  Tiêu chí đã nộp ({submittedCount}/{submittedCriteria.length})
                </h2>
                <span className="text-[11px] text-slate-500">
                  Nộp lúc: {formatDateTime(detail.submittedAt)}
                </span>
              </div>

              <div className="no-scrollbar min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
                {submittedCriteria.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                    Sinh viên chưa nộp tiêu chí nào.
                  </div>
                ) : (
                  submittedCriteria.map(
                    ({
                      criterion: crit,
                      matchedAch,
                      reviewStatus,
                      hasSubmission,
                      score,
                      title,
                    }: any) => (
                      <article
                        key={crit.id || crit.code}
                        className={`rounded-2xl border bg-white p-4 shadow-2xs ${
                          crit.isMandatory
                            ? 'border-slate-300 ring-1 ring-rose-100'
                            : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-3">
                          <span
                            className={`rounded-lg p-2 ${
                              crit.isMandatory
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-accent-soft text-accent'
                            }`}
                          >
                            <FileCheck2 className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-bold text-slate-900">{crit.name}</h3>
                              {crit.isMandatory ? (
                                <span className="rounded-md border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold tracking-wide text-rose-700 uppercase">
                                  Bắt buộc
                                </span>
                              ) : (
                                <span className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                                  Tùy chọn
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              Điểm tối đa: {crit.maxScore}đ{title ? ` · Đã nộp: ${title}` : ''}
                            </p>
                          </div>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${reviewStatusClass(hasSubmission ? reviewStatus : 'NOT_SUBMITTED')}`}
                          >
                            {hasSubmission
                              ? reviewStatusNames[reviewStatus] || reviewStatus
                              : crit.isMandatory
                                ? 'Chưa khai báo (Bắt buộc)'
                                : 'Chưa khai báo'}
                          </span>
                          <span className="text-accent font-mono text-sm font-bold">
                            {hasSubmission ? `${Number(score).toFixed(2)}đ` : '—'}
                          </span>
                          <button
                            type="button"
                            disabled={!matchedAch}
                            onClick={() =>
                              openEvidenceReviewTab({
                                appId: detail.id,
                                criterionCode: crit.code,
                                cycleName: detail.cycleName,
                                sourceAchievementId: matchedAch.sourceAchievementId,
                                studentCode: detail.studentCode,
                                studentName: detail.studentName,
                              })
                            }
                            className="text-accent hover:border-accent/40 hover:bg-accent/5 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <ExternalLink className="size-3.5" />
                            <span>Duyệt</span>
                          </button>
                        </div>
                      </article>
                    ),
                  )
                )}
              </div>
            </section>

            <div className="flex shrink-0 items-center justify-end gap-2">
              <Button
                type="button"
                disabled={!canFinishReview || finishReviewMutation.isPending}
                onClick={() => finishReviewMutation.mutate()}
                className="bg-accent hover:bg-accent-strong h-9 cursor-pointer px-4 text-xs font-semibold text-white shadow-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                {finishReviewMutation.isPending ? 'Đang xử lý...' : 'Xong'}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  type="button"
                  title="Tài liệu hồ sơ"
                  aria-label="Tài liệu hồ sơ"
                  className="text-accent border-accent/30 hover:bg-accent/5 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border bg-white px-4 text-xs font-semibold transition-colors"
                >
                  <FileText className="size-4" />
                  Tài liệu hồ sơ
                  <ChevronDown className="size-3.5" />
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="end" className="w-56">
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
        </div>
      </div>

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
