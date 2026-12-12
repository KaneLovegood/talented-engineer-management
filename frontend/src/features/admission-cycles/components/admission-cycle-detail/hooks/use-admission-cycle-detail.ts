'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getReviewerApplicationsPage,
  getReviewerApplicationStats,
} from '@/features/achievements/api/achievements.api';
import {
  admissionCycleErrorMessage,
  deleteAdmissionCycle,
  getCycleProposal,
  updateAdmissionCycle,
  updateAdmissionCycleIntakePaused,
  updateAdmissionCycleStatus,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { getCycleScheduleError } from '@/features/admission-cycles/components/admission-cycle-detail/lib/cycle-schedule-calendar';
import { getAdmissionCycleStatusOptions } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import {
  admissionCycleQueryKeys,
  admissionCycleQueryOptions,
  cycleCreationOptionsQueryOptions,
  cycleEndSummaryQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleStatus,
  isRosterCycleType,
  type UpdateAdmissionCycleInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  programClassesQueryOptions,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import { scoringQueryKeys } from '@/features/scoring/hooks/scoring.queries';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { syncWorkspaceQueryParam } from '@/features/workspace-tabs/lib/sync-route-query';
import { notification } from '@/lib/notification';
import { toLocalDatetimeString } from '@/lib/utils';

export function useAdmissionCycleDetail(initialEditMode = false) {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const cycleId = (params?.cycleId as string) || '';

  const rbac = useRbac();
  const { canApprove: canApproveRbac, canRead, canUpdate, user, isSystemAdmin } = rbac;
  const hasApprovalPermission = canApproveRbac('PROGRAM_CYCLE') || canApproveRbac('APPLICATION');
  const hasApplicationsReadPermission = canRead('PROGRAM_CYCLE');
  const hasProgramsReadPermission = canRead('PROGRAM');
  const hasReadPermission = hasApplicationsReadPermission || hasProgramsReadPermission;
  const hasUpdatePermission = canUpdate('PROGRAM_CYCLE');
  const hasDeletePermission = rbac.canDelete ? rbac.canDelete('PROGRAM_CYCLE') : false;
  const canReadProposal =
    isSystemAdmin ||
    (rbac.hasAnyPermission
      ? rbac.hasAnyPermission('PROPOSAL_READ', 'PROPOSAL_APPROVE')
      : canRead('PROPOSAL'));

  // Đảm bảo cuộn dọc trang hoạt động tự nhiên khi điều hướng từ trang danh sách khóa viewport.
  useEffect(() => {
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
  }, []);

  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const reviewerAppsCountQuery = useQuery({
    enabled: hasApplicationsReadPermission && Boolean(cycleId),
    queryFn: () => getReviewerApplicationsPage({ cycleId, limit: 1 }),
    queryKey: ['reviewer', 'applications', cycleId, 'count', 'all'],
    retry: false,
  });
  const applicationStatsQuery = useQuery({
    enabled: hasApplicationsReadPermission && Boolean(cycleId),
    queryFn: () => getReviewerApplicationStats({ cycleId }),
    queryKey: ['reviewer', 'applications', cycleId, 'stats'],
    retry: false,
  });
  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: hasProgramsReadPermission,
  });

  const cycle = cycleQuery.data;
  const program = programsQuery.data?.find((p) => p.id === cycle?.programId);
  const isRosterCycle = cycle ? isRosterCycleType(cycle.type) : false;

  const classesQuery = useQuery(
    programClassesQueryOptions(
      cycle?.programId ?? '',
      hasProgramsReadPermission && Boolean(cycle?.programId),
    ),
  );
  const primaryClass = classesQuery.data?.[0];

  const proposalQuery = useQuery({
    enabled: Boolean(cycleId) && canReadProposal,
    queryKey: ['program-cycles', cycleId, 'proposal'],
    queryFn: () => getCycleProposal(cycleId),
  });
  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';

  const { data: cycleOptions = [] } = useQuery(
    cycleCreationOptionsQueryOptions(
      { academicYear: cycle?.academicYear, programId: cycle?.programId, type: cycle?.type },
      Boolean(cycle?.academicYear) && Boolean(cycle?.type),
    ),
  );

  const selectedProgramOption = cycleOptions.find((opt) => opt.id === cycle?.programId);
  const availableScoringVersions = useMemo(
    () => selectedProgramOption?.scoringRuleSetVersions ?? [],
    [selectedProgramOption],
  );
  const reliableApplicationCount =
    reviewerAppsCountQuery.isSuccess &&
    !reviewerAppsCountQuery.isError &&
    typeof reviewerAppsCountQuery.data?.total === 'number'
      ? reviewerAppsCountQuery.data.total
      : null;
  const applicationCount = reliableApplicationCount ?? 0;

  const isMajorHead = user?.roleCodes?.includes('MAJOR_HEAD') ?? false;
  const isCoordinator = user?.roleCodes?.includes('KSTN_PROGRAM_COORDINATOR') ?? false;
  const canManageCycle = (isSystemAdmin || isMajorHead || isCoordinator) && hasUpdatePermission;
  const canDeleteCycle =
    isSystemAdmin ||
    (hasDeletePermission &&
      isMajorHead &&
      (!program?.majorCode ||
        !user?.majorCodes?.length ||
        user.majorCodes.includes(program.majorCode)));

  // Form state cho chế độ chỉnh sửa
  const [isEditing, setIsEditingRaw] = useState(
    () => initialEditMode || searchParams.get('mode') === 'edit',
  );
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

  const { clearDraft, restoredFromDraft } = useWorkspaceFormDraft<{
    allowPaperSubmission: boolean;
    cycleId: string;
    description: string;
    eligibleUniversityYear: string;
    endDate: string;
    name: string;
    quota: string;
    replacementReason: string;
    scoringRuleSetVersionId: string;
    startDate: string;
    status: AdmissionCycleStatus;
  }>({
    formKey: 'admission-cycle-edit',
    enabled: isEditing && Boolean(cycleId),
    isDirty: Boolean(isEditing && name.trim()),
    value: {
      allowPaperSubmission,
      cycleId,
      description,
      eligibleUniversityYear,
      endDate,
      name,
      quota,
      replacementReason,
      scoringRuleSetVersionId,
      startDate,
      status,
    },
    onRestore: (draft) => {
      if (draft.cycleId !== cycleId) {
        return;
      }
      hasInitializedRef.current = true;
      setName(draft.name);
      setDescription(draft.description);
      setQuota(draft.quota);
      setEligibleUniversityYear(draft.eligibleUniversityYear);
      setAllowPaperSubmission(draft.allowPaperSubmission);
      setScoringRuleSetVersionId(draft.scoringRuleSetVersionId);
      setReplacementReason(draft.replacementReason);
      setStatus(draft.status);
      setStartDate(draft.startDate);
      setEndDate(draft.endDate);
    },
  });

  const setIsEditing = useCallback(
    (next: boolean) => {
      setIsEditingRaw(next);
      if (!initialEditMode) {
        syncWorkspaceQueryParam('mode', next ? 'edit' : null);
      }
      if (!next) {
        clearDraft();
      }
    },
    [clearDraft, initialEditMode],
  );

  const syncFormFromCycle = (source: NonNullable<typeof cycle>) => {
    setName(source.name);
    setDescription(source.description ?? '');
    setQuota(source.quota !== null && source.quota !== undefined ? String(source.quota) : '');
    setEligibleUniversityYear(
      source.eligibleUniversityYear !== null &&
        source.eligibleUniversityYear !== undefined &&
        Number.isInteger(source.eligibleUniversityYear)
        ? String(source.eligibleUniversityYear)
        : '',
    );
    setAllowPaperSubmission(source.allowPaperSubmission ?? true);
    setScoringRuleSetVersionId(source.scoringRuleSetVersionId ?? '');
    setReplacementReason('');
    setStatus(source.status);
    setStartDate(toLocalDatetimeString(source.applicationStartAt));
    setEndDate(toLocalDatetimeString(source.applicationEndAt));
  };

  useEffect(() => {
    if (cycle && (!hasInitializedRef.current || (!isEditing && !restoredFromDraft))) {
      hasInitializedRef.current = true;
      syncFormFromCycle(cycle);
    }
  }, [cycle, isEditing, restoredFromDraft]);

  const activeCriteriaVersion = useMemo(
    () => availableScoringVersions.find((v) => v.id === cycle?.scoringRuleSetVersionId),
    [availableScoringVersions, cycle?.scoringRuleSetVersionId],
  );

  const selectableScoringVersions = useMemo(
    () => availableScoringVersions.filter((v) => v.selectable !== false),
    [availableScoringVersions],
  );

  const filteredVersions = useMemo(() => {
    if (!criteriaSearch.trim()) {
      return selectableScoringVersions;
    }
    const query = criteriaSearch.toLowerCase();
    return selectableScoringVersions.filter(
      (v) =>
        v.name.toLowerCase().includes(query) || `v${v.versionNumber}`.toLowerCase().includes(query),
    );
  }, [selectableScoringVersions, criteriaSearch]);

  // Dialog states
  const [statusTarget, setStatusTarget] = useState<AdmissionCycleStatus | null>(null);
  const [pendingEditPayload, setPendingEditPayload] = useState<UpdateAdmissionCycleInput | null>(
    null,
  );
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteAdminReason, setDeleteAdminReason] = useState('');
  const [isEndModalOpen, setIsEndModalOpen] = useState(false);
  const [deleteFlowMode, setDeleteFlowMode] = useState<
    'none' | 'end-before-delete' | 'delete-after-end'
  >('none');

  const canEditCycle =
    hasUpdatePermission && (cycle?.status === 'DRAFT' || cycle?.status === 'IN_PROGRESS');
  const statusOptions = getAdmissionCycleStatusOptions(cycle?.status ?? 'DRAFT');

  const endSummaryQuery = useQuery({
    ...cycleEndSummaryQueryOptions(cycleId),
    enabled: isEndModalOpen && Boolean(cycleId),
  });

  useEffect(() => {
    if (cycle && initialEditMode && !canEditCycle) {
      notification.error('Đợt xét duyệt này không thể chỉnh sửa.');
      router.push(`/dashboard/admission-cycles/${cycleId}`);
    }
  }, [cycle, initialEditMode, canEditCycle, cycleId, router]);

  const intakePausedMutation = useMutation({
    mutationFn: (paused: boolean) => updateAdmissionCycleIntakePaused(cycleId, paused),
    onError: (error: unknown) => {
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
    mutationFn: (variables: {
      applicationEndAt?: string;
      continueToDelete?: boolean;
      reviewEndAt?: string;
      status: AdmissionCycleStatus;
    }) =>
      updateAdmissionCycleStatus(cycleId, variables.status, {
        applicationEndAt: variables.applicationEndAt,
        reviewEndAt: variables.reviewEndAt,
      }),
    onError: (error: unknown) => {
      notification.error(admissionCycleErrorMessage(error));
      setStatusTarget(null);
    },
    onSuccess: (updated, variables) => {
      queryClient.setQueryData(admissionCycleQueryKeys.detail(cycleId), updated);
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications', cycleId] });
      setStatus(updated.status);
      setStatusTarget(null);
      setIsEndModalOpen(false);
      if (variables.continueToDelete) {
        notification.success('Đã dừng đợt xét tuyển. Tiếp tục xác nhận xóa đợt.');
        setDeleteFlowMode('delete-after-end');
        setDeleteAdminReason('');
        setIsDeleteModalOpen(true);
        return;
      }
      setDeleteFlowMode('none');
      notification.success('Đã cập nhật trạng thái đợt xét duyệt.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: ({ reason, finalizePromotion }: { reason?: string; finalizePromotion?: boolean }) =>
      deleteAdmissionCycle(cycleId, reason, finalizePromotion),
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
      setIsDeleteModalOpen(false);
      setDeleteFlowMode('none');
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã xóa đợt xét duyệt thành công.');
      setIsDeleteModalOpen(false);
      setDeleteFlowMode('none');
      setDeleteAdminReason('');
      router.push('/dashboard/admission-cycles');
    },
  });

  function handleOpenDeleteCycle() {
    if (!cycle) {
      return;
    }
    setDeleteAdminReason('');
    if (
      cycle.status === 'IN_PROGRESS' &&
      cycle.type !== 'PROMOTION' &&
      cycle.type !== 'ADMISSION'
    ) {
      setDeleteFlowMode('end-before-delete');
      setIsEndModalOpen(true);
      return;
    }
    setDeleteFlowMode('none');
    setIsDeleteModalOpen(true);
  }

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
      syncFormFromCycle(cycle);
    }
  }

  function handleSaveEdit(e?: FormEvent) {
    e?.preventDefault();
    if (!cycle) {
      return;
    }
    const nextName = name.trim();
    if (!nextName) {
      notification.error('Vui lòng nhập tên đợt xét duyệt.');
      return;
    }

    const isActive = cycle.status === 'IN_PROGRESS';
    const isEndChanged = endDate !== toLocalDatetimeString(cycle.applicationEndAt);
    const scheduleError = getCycleScheduleError(
      isActive ? cycle.applicationStartAt : startDate,
      isActive && !isEndChanged ? cycle.applicationEndAt : endDate,
    );
    if (scheduleError) {
      notification.error(scheduleError);
      return;
    }
    if (isActive) {
      editMutation.mutate({
        ...(isEndChanged ? { applicationEndAt: new Date(endDate).toISOString() } : {}),
        description: description.trim(),
        name: nextName,
      });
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
      name: nextName,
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

  return {
    activeCriteriaVersion,
    allowPaperSubmission,
    applicationCount,
    applicationStatsQuery,
    canDeleteCycle,
    canEditCycle,
    canManageCycle,
    criteriaSearch,
    cycle,
    cycleId,
    cycleQuery,
    deleteAdminReason,
    deleteFlowMode,
    deleteMutation,
    description,
    editMutation,
    eligibleUniversityYear,
    endDate,
    endSummaryQuery,
    filteredVersions,
    handleCancelEdit,
    handleOpenDeleteCycle,
    handleSaveEdit,
    hasApplicationsReadPermission,
    hasApprovalPermission,
    hasReadPermission,
    hasUpdatePermission,
    intakePausedMutation,
    isDeleteModalOpen,
    isEditing,
    isEndModalOpen,
    isRosterCycle,
    isSystemAdmin,
    name,
    pendingEditPayload,
    primaryClass,
    program,
    proposalDetail,
    proposalStatus,
    quota,
    reliableApplicationCount,
    replacementReason,
    scoringRuleSetVersionId,
    selectableScoringVersions,
    setAllowPaperSubmission,
    setCriteriaSearch,
    setDeleteAdminReason,
    setDeleteFlowMode,
    setDescription,
    setEligibleUniversityYear,
    setEndDate,
    setIsDeleteModalOpen,
    setIsEditing,
    setIsEndModalOpen,
    setName,
    setPendingEditPayload,
    setQuota,
    setReplacementReason,
    setScoringRuleSetVersionId,
    setStartDate,
    setStatus,
    setStatusTarget,
    startDate,
    status,
    statusMutation,
    statusOptions,
    statusTarget,
  };
}

export type AdmissionCycleDetailVM = ReturnType<typeof useAdmissionCycleDetail>;
