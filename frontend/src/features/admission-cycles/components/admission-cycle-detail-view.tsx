'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  Edit,
  ExternalLink,
  LoaderCircle,
  Menu,
  Pause,
  PenTool,
  Play,
  Search,
  StopCircle,
  Trash2,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { getReviewerApplications } from '@/features/achievements/api/achievements.api';
import {
  admissionCycleErrorMessage,
  deleteAdmissionCycle,
  updateAdmissionCycle,
  updateAdmissionCycleIntakePaused,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  ADMISSION_CYCLE_STATUS_LABELS,
  AdmissionCycleStatusBadge,
  getAdmissionCycleStatusOptions,
  IntakePausedBadge,
} from '@/features/admission-cycles/components/admission-cycle-status-badge';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
  cycleApplicationsQueryOptions,
  cycleCreationOptionsQueryOptions,
  cycleEndSummaryQueryOptions,
  cycleRosterPreviewQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleStatus,
  isRosterCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
  type UpdateAdmissionCycleInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import { notification } from '@/lib/notification';
import { cn, formatDateTime, toLocalDatetimeString } from '@/lib/utils';

interface AdmissionCycleDetailViewProps {
  initialEditMode?: boolean;
}

export function AdmissionCycleDetailView({
  initialEditMode = false,
}: AdmissionCycleDetailViewProps = {}) {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const cycleId = (params?.cycleId as string) || '';

  const { canRead, canUpdate, user, isSystemAdmin } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');

  // Queries
  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const cycleApplicationsQuery = useQuery(
    cycleApplicationsQueryOptions(cycleId, hasReadPermission),
  );
  const reviewerAppsQuery = useQuery({
    enabled: hasReadPermission && Boolean(cycleId),
    queryFn: () => getReviewerApplications(cycleId),
    queryKey: ['reviewer', 'applications', cycleId],
  });
  const programsQuery = useQuery(programsQueryOptions());

  const cycle = cycleQuery.data;
  const program = programsQuery.data?.find((p) => p.id === cycle?.programId);
  const isRosterCycle = cycle ? isRosterCycleType(cycle.type) : false;

  const { data: cycleOptions = [] } = useQuery(
    cycleCreationOptionsQueryOptions(
      { academicYear: cycle?.academicYear, programId: cycle?.programId, type: cycle?.type },
      Boolean(cycle?.academicYear) && Boolean(cycle?.type),
    ),
  );

  const selectedProgramOption = cycleOptions.find((opt) => opt.id === cycle?.programId);
  const availableScoringVersions = selectedProgramOption?.scoringRuleSetVersions ?? [];

  const rosterPreviewQuery = useQuery(
    cycleRosterPreviewQueryOptions(
      cycle?.programId ?? '',
      isRosterCycle && cycle?.status === 'DRAFT',
    ),
  );

  const applications = useMemo(() => {
    const reviewerList = reviewerAppsQuery.data ?? [];
    if (reviewerList.length > 0) {
      return reviewerList;
    }
    return cycleApplicationsQuery.data ?? [];
  }, [reviewerAppsQuery.data, cycleApplicationsQuery.data]);

  const isMajorHead = user?.roleCodes?.includes('MAJOR_HEAD') ?? false;
  const isCoordinator = user?.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') ?? false;
  const canManageCycle = (isSystemAdmin || isMajorHead || isCoordinator) && hasUpdatePermission;
  const canDeleteCycle =
    isSystemAdmin ||
    (isMajorHead &&
      (!program?.majorCode ||
        !user?.majorCodes?.length ||
        user.majorCodes.includes(program.majorCode)));

  // Editing state
  const [isEditing, setIsEditing] = useState(initialEditMode);
  const hasInitializedRef = useRef(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [quota, setQuota] = useState('');
  const [allowPaperSubmission, setAllowPaperSubmission] = useState(true);
  const [scoringRuleSetVersionId, setScoringRuleSetVersionId] = useState('');
  const [replacementReason, setReplacementReason] = useState('');
  const [criteriaSearch, setCriteriaSearch] = useState('');
  const [eligibleUniversityYear, setEligibleUniversityYear] = useState('');
  const [status, setStatus] = useState<AdmissionCycleStatus>('DRAFT');

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Sync state when cycle loads
  useEffect(() => {
    if (cycle && (!hasInitializedRef.current || !isEditing)) {
      hasInitializedRef.current = true;
      setName(cycle.name);
      setDescription(cycle.description ?? '');
      setQuota(cycle.quota !== null && cycle.quota !== undefined ? String(cycle.quota) : '');
      setEligibleUniversityYear(
        cycle.eligibleUniversityYear !== null &&
          cycle.eligibleUniversityYear !== undefined &&
          Number.isInteger(cycle.eligibleUniversityYear)
          ? String(cycle.eligibleUniversityYear)
          : '',
      );
      setAllowPaperSubmission(cycle.allowPaperSubmission ?? true);
      setScoringRuleSetVersionId(cycle.scoringRuleSetVersionId ?? '');
      setReplacementReason('');
      setStatus(cycle.status);
      setStartDate(toLocalDatetimeString(cycle.applicationStartAt));
      setEndDate(toLocalDatetimeString(cycle.applicationEndAt));
    }
  }, [cycle, isEditing]);

  const activeCriteriaVersion = useMemo(() => {
    return availableScoringVersions.find((v) => v.id === cycle?.scoringRuleSetVersionId);
  }, [availableScoringVersions, cycle?.scoringRuleSetVersionId]);

  const filteredVersions = useMemo(() => {
    if (!criteriaSearch.trim()) {
      return availableScoringVersions;
    }
    const query = criteriaSearch.toLowerCase();
    return availableScoringVersions.filter(
      (v) =>
        v.name.toLowerCase().includes(query) || `v${v.versionNumber}`.toLowerCase().includes(query),
    );
  }, [availableScoringVersions, criteriaSearch]);

  // Lifecycle & Delete Dialogs
  const [statusTarget, setStatusTarget] = useState<AdmissionCycleStatus | null>(null);
  const [pendingEditPayload, setPendingEditPayload] = useState<UpdateAdmissionCycleInput | null>(
    null,
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteAdminReason, setDeleteAdminReason] = useState('');
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);

  const canEditCycle = hasUpdatePermission && cycle?.status === 'DRAFT';
  const statusOptions = getAdmissionCycleStatusOptions(cycle?.status ?? 'DRAFT');

  const endSummaryQuery = useQuery({
    ...cycleEndSummaryQueryOptions(cycleId),
    enabled: isEndModalOpen && Boolean(cycleId),
  });

  const intakePausedMutation = useMutation({
    mutationFn: (paused: boolean) => updateAdmissionCycleIntakePaused(cycleId, paused),
    onError: (error: any) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success(
        updated.intakePaused
          ? 'Đã tạm dừng nhận hồ sơ cho đợt này.'
          : 'Đã tiếp tục nhận hồ sơ cho đợt này.',
      );
    },
  });

  useEffect(() => {
    if (cycle && initialEditMode && !canEditCycle) {
      notification.error('Đợt xét duyệt này không thể chỉnh sửa.');
      router.push(`/dashboard/admission-cycles/${cycleId}`);
    }
  }, [cycle, initialEditMode, canEditCycle, cycleId, router]);

  // Mutations
  const editMutation = useMutation({
    mutationFn: (input: UpdateAdmissionCycleInput) => updateAdmissionCycle(cycleId, input),
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.applications(cycleId),
      });
      void queryClient.invalidateQueries({ queryKey: scoringQueryKeys.all });
      setStatus(updated.status);
      notification.success('Đã cập nhật thông tin đợt xét duyệt.');
      setIsEditing(false);
      if (initialEditMode) {
        router.push(`/dashboard/admission-cycles/${cycleId}`);
      }
    },
  });

  const statusMutation = useMutation({
    mutationFn: (status: AdmissionCycleStatus) => updateAdmissionCycleStatus(cycleId, status),
    onError: (error: any) => {
      notification.error(admissionCycleErrorMessage(error));
      setStatusTarget(null);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      setStatus(updated.status);
      notification.success('Đã cập nhật trạng thái đợt xét duyệt.');
      setStatusTarget(null);
      setIsEndModalOpen(false);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (reason?: string) => deleteAdmissionCycle(cycleId, reason),
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
      setIsDeleteModalOpen(false);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã xóa đợt xét duyệt thành công.');
      setIsDeleteModalOpen(false);
      setDeleteAdminReason('');
      router.push('/dashboard/admission-cycles');
    },
  });

  function handleCancelEdit() {
    if (initialEditMode) {
      if (cycle) {
        setStatus(cycle.status);
      }
      router.push(`/dashboard/admission-cycles/${cycleId}`);
      return;
    }
    setIsEditing(false);
    if (cycle) {
      setName(cycle.name);
      setDescription(cycle.description ?? '');
      setQuota(cycle.quota !== null && cycle.quota !== undefined ? String(cycle.quota) : '');
      setEligibleUniversityYear(
        cycle.eligibleUniversityYear !== null &&
          cycle.eligibleUniversityYear !== undefined &&
          Number.isInteger(cycle.eligibleUniversityYear)
          ? String(cycle.eligibleUniversityYear)
          : '',
      );
      setAllowPaperSubmission(cycle.allowPaperSubmission ?? true);
      setScoringRuleSetVersionId(cycle.scoringRuleSetVersionId ?? '');
      setReplacementReason('');
      setStatus(cycle.status);
      setStartDate(toLocalDatetimeString(cycle.applicationStartAt));
      setEndDate(toLocalDatetimeString(cycle.applicationEndAt));
    }
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!cycle) {
      return;
    }

    if (!name.trim()) {
      notification.error('Vui lòng nhập tên đợt xét duyệt.');
      return;
    }

    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();

    if (isNaN(start) || isNaN(end)) {
      notification.error('Vui lòng kiểm tra lại khung thời gian.');
      return;
    }
    if (start >= end) {
      notification.error('Thời gian bắt đầu phải trước thời gian kết thúc.');
      return;
    }

    const isChangingCriteriaVersion =
      cycle.status === 'DRAFT' &&
      Boolean(scoringRuleSetVersionId) &&
      scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId;

    if (isChangingCriteriaVersion && !replacementReason.trim()) {
      notification.error('Vui lòng nhập lý do thay đổi phiên bản bộ tiêu chí.');
      return;
    }

    const payload: UpdateAdmissionCycleInput = {
      allowPaperSubmission,
      applicationEndAt: new Date(endDate).toISOString(),
      applicationStartAt: new Date(startDate).toISOString(),
      description: description.trim() || undefined,
      ...(cycle && !isRosterCycleType(cycle.type) && eligibleUniversityYear
        ? { eligibleUniversityYear: Number(eligibleUniversityYear) }
        : {}),
      name: name.trim(),
      quota: quota ? Number(quota) : undefined,
      reviewEndAt: new Date(endDate).toISOString(),
      reviewStartAt: new Date(startDate).toISOString(),
      status,
    };

    if (isChangingCriteriaVersion) {
      payload.scoringRuleSetVersionId = scoringRuleSetVersionId;
      payload.currentScoringRuleSetVersionId = cycle.scoringRuleSetVersionId;
      payload.replacementReason = replacementReason.trim();
    }

    if (status !== cycle.status) {
      setStatusTarget(status);
      setPendingEditPayload(payload);
      return;
    }
    editMutation.mutate(payload);
  }

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (cycleQuery.isLoading) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải thông tin đợt xét duyệt..." />
        </div>
      </main>
    );
  }

  if (!cycle) {
    return (
      <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xs">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không tìm thấy đợt xét duyệt</h2>
            <p className="mt-1 text-xs text-slate-500">
              Đợt xét duyệt không tồn tại hoặc bạn không có quyền truy cập.
            </p>
            <div className="mt-4">
              <Link href="/dashboard/admission-cycles">
                <Button variant="outline">
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg mt-16 flex min-h-[calc(100dvh-4rem)] flex-col justify-center py-6 transition-[padding-left] duration-200 sm:py-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto w-full max-w-[1360px] space-y-5 px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="bg-accent/10 text-accent grid size-9 place-items-center rounded-xl sm:size-10">
              <Calendar className="size-4.5 sm:size-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-accent text-lg font-bold tracking-tight sm:text-2xl">
                  {isEditing ? 'Chỉnh sửa đợt xét duyệt' : 'Chi tiết đợt xét duyệt'}
                </h1>
                {isEditing ? (
                  <div className="flex flex-col gap-0.5">
                    <label
                      className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase"
                      htmlFor="cycle-status"
                    >
                      Trạng thái
                    </label>
                    <select
                      id="cycle-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as AdmissionCycleStatus)}
                      className="focus:border-accent focus:ring-accent h-8 rounded-full border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 outline-none focus:ring-1"
                    >
                      {statusOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <AdmissionCycleStatusBadge status={cycle.status} />
                    {cycle.status === 'IN_PROGRESS' && cycle.intakePaused && <IntakePausedBadge />}
                  </div>
                )}
                <span className="rounded-md border border-slate-200 bg-slate-100/80 px-2 py-0.5 text-xs font-semibold text-slate-700">
                  Năm học: {cycle.academicYear}
                </span>
                <span className="rounded-md border border-blue-200 bg-blue-50/80 px-2 py-0.5 text-xs font-semibold text-blue-800">
                  Đợt {cycle.roundNumber}
                </span>
                {!isRosterCycle &&
                  cycle.eligibleUniversityYear !== null &&
                  cycle.eligibleUniversityYear !== undefined && (
                    <span className="rounded-md border border-emerald-200 bg-emerald-50/80 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                      Năm {cycle.eligibleUniversityYear}
                    </span>
                  )}
              </div>
            </div>
          </div>

          {!isEditing ? (
            <div key="view-mode-actions" className="flex shrink-0 items-center gap-2">
              <BackButton key="btn-view-back" fallbackUrl="/dashboard/admission-cycles" />

              <DropdownMenu>
                <DropdownMenuTrigger
                  type="button"
                  aria-label="Menu thao tác"
                  title="Menu thao tác"
                  className="hover:text-accent hover:border-accent-line border-line bg-surface text-fg-muted hover:bg-surface-2 focus-visible:ring-ring grid size-9 cursor-pointer place-items-center rounded-lg border shadow-2xs transition-colors outline-none focus-visible:ring-1"
                >
                  <Menu className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent side="bottom" align="end" className="min-w-[220px]">
                  {canEditCycle && (
                    <DropdownMenuItem onClick={() => setIsEditing(true)}>
                      <Edit className="size-4" aria-hidden="true" />
                      <span>Chỉnh sửa đợt xét duyệt</span>
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuItem
                    onClick={() =>
                      router.push(`/dashboard/admission-cycles/${cycleId}/applications`)
                    }
                  >
                    <Users className="size-4" aria-hidden="true" />
                    <span className="flex-1">Danh sách hồ sơ sinh viên</span>
                    {applications.length > 0 && (
                      <span className="bg-accent/10 text-accent rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold">
                        {applications.length}
                      </span>
                    )}
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    onClick={() => router.push(`/dashboard/admission-cycles/${cycleId}/template`)}
                  >
                    <PenTool className="size-4" aria-hidden="true" />
                    <span>Thiết kế mẫu đơn xét tuyển (Canvas)</span>
                  </DropdownMenuItem>

                  {((hasUpdatePermission && cycle.status === 'DRAFT') ||
                    (canManageCycle && cycle.status === 'IN_PROGRESS')) && (
                    <DropdownMenuSeparator />
                  )}

                  {hasUpdatePermission && cycle.status === 'DRAFT' && (
                    <DropdownMenuItem onClick={() => setStatusTarget('IN_PROGRESS')}>
                      <Play className="size-4 text-emerald-600" aria-hidden="true" />
                      <span className="font-medium text-emerald-700">Bắt đầu đợt</span>
                    </DropdownMenuItem>
                  )}

                  {canManageCycle && cycle.status === 'IN_PROGRESS' && (
                    <>
                      <DropdownMenuItem
                        disabled={intakePausedMutation.isPending}
                        onClick={() => intakePausedMutation.mutate(!cycle.intakePaused)}
                      >
                        {cycle.intakePaused ? (
                          <>
                            <Play className="size-4 text-blue-600" aria-hidden="true" />
                            <span className="font-medium text-blue-700">Tiếp tục nhận hồ sơ</span>
                          </>
                        ) : (
                          <>
                            <Pause className="size-4 text-amber-600" aria-hidden="true" />
                            <span className="font-medium text-amber-700">Tạm dừng nhận hồ sơ</span>
                          </>
                        )}
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setIsEndModalOpen(true)}>
                        <StopCircle className="size-4 text-rose-600" aria-hidden="true" />
                        <span className="font-medium text-rose-700">Kết thúc đợt</span>
                      </DropdownMenuItem>
                    </>
                  )}

                  {canDeleteCycle && cycle.status !== 'ENDED' && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        destructive
                        onClick={() => {
                          setDeleteAdminReason('');
                          setIsDeleteModalOpen(true);
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                        <span>Xóa đợt xét tuyển</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div key="edit-mode-actions" className="flex shrink-0 items-center gap-2">
              <Button
                key="btn-edit-cancel"
                type="button"
                variant="outline"
                disabled={editMutation.isPending}
                onClick={handleCancelEdit}
                className="h-8.5 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:h-9 sm:px-3.5 sm:text-sm"
              >
                Hủy
              </Button>
              <Button
                key="btn-edit-save"
                type="button"
                disabled={editMutation.isPending}
                onClick={handleSaveEdit}
                className="bg-accent hover:bg-accent-strong h-8.5 px-3.5 text-xs font-semibold text-white shadow-2xs sm:h-9 sm:px-4 sm:text-sm"
              >
                {editMutation.isPending && (
                  <LoaderCircle className="mr-1.5 size-3.5 animate-spin" />
                )}
                {editMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </div>
          )}
        </div>

        {/* 2-COLUMN BALANCED MINIMALIST FORM (MIRRORS ADMISSIONCYCLECREATEVIEW) */}
        <form id="detail-cycle-form" onSubmit={handleSaveEdit} className="mt-5">
          <div className="grid grid-cols-1 items-stretch gap-5 sm:gap-6 lg:grid-cols-12">
            {/* Left Column: Thông tin cơ bản (7 cols) */}
            <div className="flex h-full flex-col lg:col-span-7">
              <div
                className={`flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6 ${
                  isRosterCycle && program ? '' : 'h-full'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
                      Thông tin cơ bản
                    </h2>
                  </div>

                  <div className="mt-4 space-y-4 sm:space-y-4.5">
                    {/* Row 1: Chương trình & Loại đợt */}
                    <div className="grid gap-4 sm:grid-cols-3">
                      <div
                        className={
                          isRosterCycle ? 'min-w-0 sm:col-span-1' : 'min-w-0 sm:col-span-2'
                        }
                      >
                        <label
                          className="block text-xs font-semibold text-slate-700 uppercase"
                          htmlFor="cycle-program"
                        >
                          ÁP DỤNG CHO CHƯƠNG TRÌNH HỌC
                        </label>
                        <div
                          title={
                            program
                              ? `${program.name} (${program.entryCohortCode})`
                              : cycle.programId
                          }
                          className="bg-bg mt-1.5 flex h-10 min-w-0 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800"
                        >
                          <span className="truncate">
                            {program
                              ? `${program.name} (${program.entryCohortCode})`
                              : cycle.programId}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label
                          className="block text-xs font-semibold text-slate-700 uppercase"
                          htmlFor="cycle-type"
                        >
                          LOẠI ĐỢT XÉT DUYỆT
                        </label>
                        <div className="bg-bg mt-1.5 flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                          {REVIEW_CYCLE_TYPE_LABELS[cycle.type] || cycle.type}
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Tên & Chỉ tiêu */}
                    <div
                      className={`grid gap-4 ${isRosterCycle ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}
                    >
                      <div className="min-w-0 sm:col-span-2">
                        <label
                          className="block text-xs font-semibold text-slate-700 uppercase"
                          htmlFor="cycle-name"
                        >
                          TÊN ĐỢT XÉT DUYỆT {isEditing && <span className="text-rose-600">*</span>}
                        </label>
                        {isEditing ? (
                          <input
                            id="cycle-name"
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 outline-none"
                          />
                        ) : (
                          <div
                            title={name || cycle.name}
                            className="bg-bg mt-1.5 flex h-10 min-w-0 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-semibold text-slate-900"
                          >
                            <span className="truncate">{name || cycle.name}</span>
                          </div>
                        )}
                      </div>

                      {!isRosterCycle && (
                        <div>
                          <label
                            className="block text-xs font-semibold text-slate-700 uppercase"
                            htmlFor="cycle-quota"
                          >
                            CHỈ TIÊU TUYỂN (SV)
                          </label>
                          {isEditing ? (
                            <input
                              id="cycle-quota"
                              type="number"
                              min={1}
                              value={quota}
                              onChange={(e) => setQuota(e.target.value)}
                              placeholder="Không giới hạn"
                              className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none"
                            />
                          ) : (
                            <div className="bg-bg mt-1.5 flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                              {cycle.quota ? `${cycle.quota} sinh viên` : 'Không giới hạn'}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {!isRosterCycle && (
                      <div>
                        <label
                          className="block text-xs font-semibold text-slate-700 uppercase"
                          htmlFor="cycle-eligible-year"
                        >
                          NĂM ĐẠI HỌC ĐƯỢC XÉT TUYỂN
                        </label>
                        {isEditing ? (
                          <>
                            <select
                              id="cycle-eligible-year"
                              value={eligibleUniversityYear}
                              onChange={(e) => setEligibleUniversityYear(e.target.value)}
                              className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none"
                            >
                              <option value="">-- Chọn Năm 1, Năm 2, Năm 3... --</option>
                              {[1, 2, 3, 4, 5, 6].map((yearOption) => (
                                <option key={yearOption} value={String(yearOption)}>
                                  Năm {yearOption}
                                </option>
                              ))}
                            </select>
                            <p className="mt-1 text-[11px] text-slate-500">
                              Áp dụng cho đợt tuyển đầu vào: Năm 1, Năm 2, Năm 3 (hoặc năm cao hơn).
                            </p>
                          </>
                        ) : (
                          <div className="bg-bg mt-1.5 flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                            {cycle.eligibleUniversityYear !== null &&
                            cycle.eligibleUniversityYear !== undefined
                              ? `Năm ${cycle.eligibleUniversityYear}`
                              : 'Chưa cấu hình'}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Mô tả / ghi chú */}
                    <div>
                      <label
                        className="block text-xs font-semibold text-slate-700 uppercase"
                        htmlFor="cycle-note"
                      >
                        MÔ TẢ / GHI CHÚ
                      </label>
                      {isEditing ? (
                        <textarea
                          id="cycle-note"
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          rows={3}
                          placeholder="Thông tin thêm về đối tượng, điều kiện hoặc ghi chú..."
                          className="focus:border-accent mt-1.5 w-full rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900 outline-none"
                        />
                      ) : (
                        <div className="bg-bg mt-1.5 min-h-[96px] rounded-lg border border-slate-200/80 p-3 text-sm text-slate-800">
                          {cycle.description ? (
                            cycle.description
                          ) : (
                            <span className="text-slate-400 italic">
                              Chưa có mô tả cho đợt xét duyệt này.
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Paper submission */}
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 uppercase">
                        HÌNH THỨC NỘP HỒ SƠ
                      </label>
                      {isEditing ? (
                        <div className="mt-1.5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
                          <input
                            type="checkbox"
                            id="allowPaperSubmission"
                            checked={allowPaperSubmission}
                            onChange={(e) => setAllowPaperSubmission(e.target.checked)}
                            className="text-accent focus:ring-accent size-4 rounded border-slate-300"
                          />
                          <label
                            htmlFor="allowPaperSubmission"
                            className="cursor-pointer text-xs leading-relaxed text-slate-700 sm:text-sm"
                          >
                            <span className="font-bold text-slate-900">
                              Cho phép nộp hồ sơ giấy tại Khoa:
                            </span>{' '}
                            Sinh viên có thể in đơn và nộp trực tiếp tại Văn phòng Khoa để cán bộ
                            tiếp nhận.
                          </label>
                        </div>
                      ) : (
                        <div className="bg-bg mt-1.5 flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                          {cycle.allowPaperSubmission
                            ? 'Cho phép cả nộp trực tuyến và hồ sơ giấy tại Khoa'
                            : 'Chỉ tiếp nhận hồ sơ trực tuyến'}
                        </div>
                      )}
                    </div>

                    {/* Roster Preview (chỉ khi là đợt Roster) */}
                    {isRosterCycle && program && (
                      <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3.5 text-xs sm:text-sm">
                        <div className="text-accent flex items-center gap-2 font-bold">
                          <Users className="size-4" />
                          Danh sách sinh viên được xét duyệt
                          {!rosterPreviewQuery.isPending &&
                            ` (${rosterPreviewQuery.data?.length ?? 0})`}
                        </div>
                        {rosterPreviewQuery.isPending ? (
                          <p className="mt-1.5 text-slate-600">Đang tải danh sách sinh viên...</p>
                        ) : rosterPreviewQuery.isError ? (
                          <p className="mt-1.5 text-rose-700">
                            Không tải được danh sách sinh viên.
                          </p>
                        ) : (rosterPreviewQuery.data?.length ?? 0) === 0 ? (
                          <p className="mt-1.5 text-amber-800">
                            Chương trình chưa có sinh viên đang học.
                          </p>
                        ) : (
                          <ul className="mt-2.5 max-h-32 space-y-1.5 overflow-y-auto pr-1">
                            {rosterPreviewQuery.data?.map((entry) => (
                              <li
                                key={entry.enrollmentId}
                                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700"
                              >
                                <span className="truncate font-medium">
                                  {entry.studentName ?? entry.studentId}
                                </span>
                                <span className="shrink-0 font-mono text-[11px] text-slate-500">
                                  {entry.studentCode ?? '—'}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Bộ tiêu chí & Khung thời gian (5 cols) */}
            <div className="flex h-full flex-col gap-5 lg:col-span-5">
              {/* Card 1: Bộ tiêu chí áp dụng */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
                    Bộ tiêu chí áp dụng
                  </h2>
                </div>

                <div className="mt-3">
                  {!isEditing || cycle.status !== 'DRAFT' ? (
                    /* Display Mode: Active Criteria Version Card */
                    <div className="space-y-3">
                      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2.5">
                            <span className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
                              <BookOpenCheck className="size-4" />
                            </span>
                            <div>
                              <h3 className="text-sm font-bold text-slate-900">
                                {cycle.scoringRuleSetName ||
                                  activeCriteriaVersion?.name ||
                                  'Bộ tiêu chí xét tuyển'}
                              </h3>
                              <p className="mt-0.5 text-xs text-slate-500">
                                Phiên bản v
                                {cycle.scoringRuleSetVersionNumber ??
                                  activeCriteriaVersion?.versionNumber ??
                                  1}{' '}
                                ·{' '}
                                {cycle.criterionCount ??
                                  activeCriteriaVersion?.criterionCount ??
                                  '—'}{' '}
                                tiêu chí
                              </p>
                            </div>
                          </div>
                        </div>

                        {activeCriteriaVersion?.publicationScope && (
                          <div className="mt-3 border-t border-slate-200/60 pt-2.5 text-xs text-slate-500">
                            Phạm vi công bố:{' '}
                            <span className="font-semibold text-slate-800">
                              {activeCriteriaVersion.publicationScope === 'SECTOR'
                                ? 'Nội bộ ngành'
                                : activeCriteriaVersion.publicationScope === 'DEPARTMENT'
                                  ? 'Khoa / Viện'
                                  : 'Toàn trường'}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end">
                        <Link
                          href={
                            cycle.scoringRuleSetId || activeCriteriaVersion?.scoringRuleSetId
                              ? `/dashboard/scoring?ruleSetId=${cycle.scoringRuleSetId || activeCriteriaVersion?.scoringRuleSetId}${cycle.scoringRuleSetVersionId || activeCriteriaVersion?.id ? `&versionId=${cycle.scoringRuleSetVersionId || activeCriteriaVersion?.id}` : ''}`
                              : '/dashboard/scoring'
                          }
                          className="text-accent inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                        >
                          <span>Quản lý bộ tiêu chí</span>
                          <ExternalLink className="size-3" />
                        </Link>
                      </div>
                    </div>
                  ) : (
                    /* Edit Mode in DRAFT: Can pick different published version */
                    <div className="space-y-2.5">
                      {availableScoringVersions.length > 2 && (
                        <div className="relative">
                          <Search className="absolute top-2.5 left-2.5 size-4 text-slate-400" />
                          <input
                            type="text"
                            value={criteriaSearch}
                            onChange={(e) => setCriteriaSearch(e.target.value)}
                            placeholder="Tìm kiếm bộ tiêu chí..."
                            className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none sm:text-sm"
                          />
                        </div>
                      )}

                      <div className="max-h-[190px] space-y-2 overflow-y-auto pr-0.5">
                        {filteredVersions.map((version) => {
                          const isSelected = scoringRuleSetVersionId === version.id;
                          return (
                            <div
                              key={version.id}
                              onClick={() => setScoringRuleSetVersionId(version.id)}
                              className={cn(
                                'group relative flex cursor-pointer flex-col justify-between rounded-xl border p-3 transition-all select-none',
                                isSelected
                                  ? 'border-accent bg-surface'
                                  : 'border-line bg-surface hover:border-line-strong hover:bg-surface-2',
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    {isSelected ? (
                                      <CheckCircle2 className="text-accent size-4 shrink-0" />
                                    ) : (
                                      <div className="border-line-strong group-hover:border-accent size-4 shrink-0 rounded-full border transition-colors" />
                                    )}
                                    <p className="text-fg truncate text-xs font-semibold sm:text-sm">
                                      {version.name}
                                    </p>
                                  </div>
                                  <p className="text-fg-muted mt-1 text-[11px] sm:text-xs">
                                    Phiên bản v{version.versionNumber} · {version.criterionCount}{' '}
                                    tiêu chí
                                  </p>
                                </div>
                                <span
                                  className={cn(
                                    'shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition-colors',
                                    isSelected
                                      ? 'bg-accent text-accent-on shadow-2xs'
                                      : 'bg-ok-soft text-ok',
                                  )}
                                >
                                  {isSelected ? 'Đang chọn' : 'Đã công bố'}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Replacement Reason Field when version is changed */}
                      {scoringRuleSetVersionId !== cycle.scoringRuleSetVersionId && (
                        <div className="mt-3 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                          <label
                            className="block text-xs font-bold text-amber-900"
                            htmlFor="replacement-reason"
                          >
                            LÝ DO THAY ĐỔI BỘ TIÊU CHÍ <span className="text-rose-600">*</span>
                          </label>
                          <textarea
                            id="replacement-reason"
                            value={replacementReason}
                            onChange={(e) => setReplacementReason(e.target.value)}
                            rows={2}
                            placeholder="Nhập lý do thay đổi phiên bản tiêu chí xét tuyển..."
                            className="focus:border-accent w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Khung thời gian tổ chức đợt */}
              <div className="flex flex-1 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs sm:p-6">
                <div>
                  <h2 className="text-accent text-xs font-bold tracking-wider uppercase sm:text-sm">
                    Khung thời gian tổ chức đợt
                  </h2>

                  <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label
                        className="block text-xs font-semibold text-slate-700 uppercase"
                        htmlFor="cycle-start"
                      >
                        BẮT ĐẦU {isEditing && <span className="text-rose-600">*</span>}
                      </label>
                      {isEditing ? (
                        <input
                          id="cycle-start"
                          type="datetime-local"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 outline-none sm:text-sm"
                        />
                      ) : (
                        <div className="bg-bg mt-1.5 flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                          {formatDateTime(cycle.applicationStartAt)}
                        </div>
                      )}
                    </div>

                    <div>
                      <label
                        className="block text-xs font-semibold text-slate-700 uppercase"
                        htmlFor="cycle-end"
                      >
                        KẾT THÚC {isEditing && <span className="text-rose-600">*</span>}
                      </label>
                      {isEditing ? (
                        <input
                          id="cycle-end"
                          type="datetime-local"
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="focus:border-accent mt-1.5 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs text-slate-900 outline-none sm:text-sm"
                        />
                      ) : (
                        <div className="bg-bg mt-1.5 flex h-10 items-center rounded-lg border border-slate-200/80 px-3 text-sm font-medium text-slate-800">
                          {formatDateTime(cycle.applicationEndAt)}
                        </div>
                      )}
                    </div>

                    {!isEditing && cycle.status === 'ENDED' && (
                      <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs sm:col-span-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-700">Thời điểm kết thúc:</span>
                          <span className="font-medium text-slate-900">
                            {formatDateTime(cycle.endedAt || cycle.applicationEndAt)}
                          </span>
                        </div>
                        {cycle.endReason && (
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-700">Lý do kết thúc:</span>
                            <span className="font-medium text-slate-900">
                              {cycle.endReason === 'DEADLINE'
                                ? 'Hết hạn nhận hồ sơ'
                                : 'Kết thúc thủ công'}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* STATUS CHANGE CONFIRMATION MODAL */}
        <ConfirmationModal
          isOpen={Boolean(statusTarget)}
          onClose={() => {
            setStatusTarget(null);
            setPendingEditPayload(null);
          }}
          onConfirm={() => {
            if (pendingEditPayload) {
              const payload = pendingEditPayload;
              setPendingEditPayload(null);
              setStatusTarget(null);
              editMutation.mutate(payload);
              return;
            }
            if (statusTarget) {
              statusMutation.mutate(statusTarget);
            }
          }}
          isLoading={statusMutation.isPending || editMutation.isPending}
          title="Xác nhận chuyển trạng thái đợt xét duyệt"
          description={
            pendingEditPayload
              ? `Trạng thái: ${ADMISSION_CYCLE_STATUS_LABELS[cycle.status]} → ${ADMISSION_CYCLE_STATUS_LABELS[statusTarget!]}. Các thay đổi khác của đợt cũng sẽ được lưu cùng lúc.`
              : `Bạn có chắc chắn muốn chuyển trạng thái đợt xét tuyển sang "${ADMISSION_CYCLE_STATUS_LABELS[statusTarget!] || statusTarget}"?`
          }
          confirmText={pendingEditPayload ? 'Lưu thay đổi' : 'Xác nhận chuyển'}
          cancelText="Hủy"
        />

        {/* END CYCLE CONFIRMATION MODAL */}
        <ConfirmationModal
          isOpen={isEndModalOpen}
          onClose={() => setIsEndModalOpen(false)}
          onConfirm={() => {
            statusMutation.mutate('ENDED');
          }}
          isLoading={statusMutation.isPending || endSummaryQuery.isLoading}
          confirmDisabled={Boolean(
            endSummaryQuery.isLoading || (endSummaryQuery.data?.pendingCount ?? 0) > 0,
          )}
          title="Xác nhận kết thúc đợt xét duyệt"
          description={`Bạn có chắc chắn muốn kết thúc đợt "${cycle.name}"? Đợt sau khi kết thúc sẽ KHÔNG THỂ mở lại.`}
          confirmText="Xác nhận kết thúc đợt"
          cancelText="Đóng"
        >
          <div className="space-y-3 pt-2 text-xs">
            {endSummaryQuery.isLoading ? (
              <div className="flex items-center justify-center p-4">
                <LoaderCircle className="size-5 animate-spin text-slate-500" />
                <span className="ml-2 text-slate-600">Đang kiểm tra số liệu hồ sơ...</span>
              </div>
            ) : endSummaryQuery.data ? (
              <>
                <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200/80 bg-white p-2">
                    <span className="block text-[11px] text-slate-500">Tổng số hồ sơ</span>
                    <span className="text-sm font-bold text-slate-900">
                      {endSummaryQuery.data.totalCount}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-white p-2">
                    <span className="block text-[11px] text-slate-500">
                      {cycle.type === 'ADMISSION'
                        ? 'Đạt tiêu chuẩn'
                        : cycle.type === 'PROMOTION'
                          ? 'Duy trì'
                          : 'Hoàn thành'}
                    </span>
                    <span className="text-sm font-bold text-emerald-600">
                      {cycle.type === 'ADMISSION'
                        ? endSummaryQuery.data.admittedCount
                        : cycle.type === 'PROMOTION'
                          ? endSummaryQuery.data.continuingCount
                          : endSummaryQuery.data.completedCount}
                    </span>
                  </div>
                  <div className="rounded-lg border border-slate-200/80 bg-white p-2">
                    <span className="block text-[11px] text-slate-500">Không đạt / Buộc thôi</span>
                    <span className="text-sm font-bold text-slate-600">
                      {(endSummaryQuery.data.notAdmittedCount ?? 0) +
                        (endSummaryQuery.data.removedCount ?? 0)}
                    </span>
                  </div>
                  <div className="col-span-2 rounded-lg border border-slate-200/80 bg-white p-2 sm:col-span-3">
                    <span className="block text-[11px] text-slate-500">
                      Chưa kết luận / Đang bổ sung
                    </span>
                    <span
                      className={cn(
                        'text-sm font-bold',
                        endSummaryQuery.data.pendingCount > 0 ? 'text-rose-600' : 'text-slate-900',
                      )}
                    >
                      {endSummaryQuery.data.pendingCount}
                    </span>
                  </div>
                </div>

                {endSummaryQuery.data.pendingCount > 0 ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                      <div>
                        <p className="font-semibold">Không thể kết thúc sớm!</p>
                        <p className="mt-0.5 leading-relaxed text-rose-700">
                          Còn {endSummaryQuery.data.pendingCount} hồ sơ chưa có kết luận cuối hoặc
                          đang chờ bổ sung. Bạn phải xử lý xong toàn bộ hồ sơ trước khi có thể kết
                          thúc đợt thủ công.
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-800">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                      <p className="leading-relaxed">
                        Toàn bộ hồ sơ đã có kết luận cuối. Khi kết thúc đợt, hệ thống sẽ khóa tất cả
                        thao tác nộp hồ sơ, bổ sung và duyệt. Đợt này sẽ không thể mở lại.
                      </p>
                    </div>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </ConfirmationModal>

        {/* DELETE CYCLE CONFIRMATION MODAL */}
        <ConfirmationModal
          isOpen={isDeleteModalOpen}
          onClose={() => setIsDeleteModalOpen(false)}
          onConfirm={() => {
            if (isSystemAdmin && !deleteAdminReason.trim()) {
              notification.error('Vui lòng nhập lý do xóa đợt xét tuyển.');
              return;
            }
            deleteMutation.mutate(deleteAdminReason.trim() || undefined);
          }}
          isLoading={deleteMutation.isPending}
          title="Xác nhận xóa đợt xét tuyển"
          description={`Bạn có chắc chắn muốn xóa đợt xét tuyển "${cycle.name}"? Hành động này không thể hoàn tác.`}
          confirmText="Xóa đợt xét tuyển"
          cancelText="Hủy"
        >
          <div className="space-y-3 pt-2">
            <div className="rounded-2xl border border-slate-200/90 bg-slate-50/80 p-4 text-xs text-slate-700">
              <p className="font-semibold text-slate-800">
                {applications.length > 0
                  ? `Đợt xét tuyển này hiện có ${applications.length} hồ sơ sẽ bị xóa cùng với đợt.`
                  : 'Đợt xét tuyển này hiện chưa có hồ sơ nào.'}
              </p>
              <p className="mt-1 leading-relaxed text-slate-600">
                Thành tích gốc và minh chứng của sinh viên vẫn được bảo lưu an toàn trong hệ thống,
                nhưng sinh viên sẽ phải nộp lại hồ sơ mới nếu tham gia xét tuyển đợt khác.
              </p>
            </div>

            {isSystemAdmin && (
              <div className="space-y-1.5">
                <label
                  htmlFor="delete-cycle-admin-reason"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Lý do xóa (bắt buộc đối với Quản trị hệ thống){' '}
                  <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="delete-cycle-admin-reason"
                  rows={3}
                  value={deleteAdminReason}
                  onChange={(e) => setDeleteAdminReason(e.target.value)}
                  placeholder="Nhập lý do xóa đợt xét tuyển..."
                  className="focus:border-accent focus:ring-accent w-full rounded-xl border border-slate-200 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
                />
              </div>
            )}
          </div>
        </ConfirmationModal>
      </div>
    </main>
  );
}
