'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import {
  admissionCycleErrorMessage,
  createAdmissionCycle,
  listCycleApplications,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  cycleCreationOptionsQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  type AdmissionCycleType,
  type CreateAdmissionCycleInput,
  type CycleCreationOption,
  type CycleCriteriaVersionOption,
  isRosterCycleType,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { DEFAULT_KSTN_TEMPLATE_CONFIG } from '@/features/admission-cycles/types/application-form-template.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { listTemplates } from '@/features/template-library/api/template-library.api';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { notification } from '@/lib/notification';
import { toLocalDatetimeString } from '@/lib/utils';

import {
  buildAutoCycleName,
  getDefaultAcademicYear,
  getSmartEligibleYear,
} from '../lib/cycle-create-utils';

interface AdmissionCycleCreateDraft {
  programId: string;
  type: AdmissionCycleType;
  scoringRuleSetVersionId: string;
  name: string;
  isNameCustomized: boolean;
  quota: string;
  description: string;
  applicationFormTemplateId: string;
  studyPlanTemplateId: string;
  allowPaperSubmission: boolean;
  startDate: string;
  endDate: string;
  rosterEnrollmentIds: string[];
}

export function useAdmissionCycleCreate() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramProgramId = searchParams.get('programId') ?? '';
  const queryClient = useQueryClient();
  const { canCreate } = useRbac();
  const hasCreatePermission = canCreate('ADMISSION_CYCLE');
  const admissionFormTemplatesQuery = useQuery({
    queryKey: ['template-library', 'admission-forms'],
    queryFn: () =>
      listTemplates().then((items) =>
        items.filter((item) => item.templateType === 'ADMISSION_FORM'),
      ),
    enabled: hasCreatePermission,
  });
  const studyPlanTemplatesQuery = useQuery({
    queryKey: ['template-library', 'study-plans'],
    queryFn: () =>
      listTemplates().then((items) =>
        items.filter((item) => item.templateType === 'STUDENT_DECLARATION'),
      ),
    enabled: hasCreatePermission,
  });
  const [applicationFormTemplateId, setApplicationFormTemplateId] = useState('');
  const [studyPlanTemplateId, setStudyPlanTemplateId] = useState('');

  const sourceCycleId = searchParams.get('sourceCycleId') ?? '';
  const [rosterEnrollmentIds, setRosterEnrollmentIds] = useState<string[]>([]);
  const sourceApplications = useQuery({
    queryKey: ['admission-cycles', sourceCycleId, 'supplementary-candidates'],
    queryFn: () => listCycleApplications(sourceCycleId),
    enabled: Boolean(sourceCycleId) && hasCreatePermission,
  });
  const supplementaryCandidates = (sourceApplications.data ?? []).filter(
    (app) => app.status === 'REJECTED' && app.enrollmentId,
  );
  const [type, setType] = useState<AdmissionCycleType>(() =>
    searchParams.get('type') === 'COMPLETION'
      ? 'COMPLETION'
      : searchParams.get('type') === 'PROMOTION'
        ? 'PROMOTION'
        : 'ADMISSION',
  );
  const [academicYear] = useState(getDefaultAcademicYear);

  const {
    data: options = [],
    isLoading: isLoadingOptions,
    isFetching: isFetchingOptions,
    refetch: refetchOptions,
  } = useQuery(cycleCreationOptionsQueryOptions({ academicYear, type }, hasCreatePermission));

  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const isRefreshing = isFetchingOptions || isManualRefreshing;

  const [programId, setProgramId] = useState(paramProgramId);
  const [scoringRuleSetVersionId, setScoringRuleSetVersionId] = useState('');
  const [name, setName] = useState('');
  const [isNameCustomized, setIsNameCustomized] = useState(false);
  const [description, setDescription] = useState('');
  const [quota, setQuota] = useState<string>('');
  const [allowPaperSubmission, setAllowPaperSubmission] = useState(true);
  const [criteriaSearch, setCriteriaSearch] = useState('');
  const [inspectingVersion, setInspectingVersion] = useState<CycleCriteriaVersionOption | null>(
    null,
  );

  // Default dates: đợt diễn ra trong 14 ngày
  const [startDate, setRawStartDate] = useState(() => toLocalDatetimeString(new Date()));
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 14);
    return toLocalDatetimeString(d);
  });

  function setStartDate(value: string) {
    setRawStartDate(value);
    if (!value) {
      return;
    }
    const newStart = new Date(value).getTime();
    const currentEnd = new Date(endDate).getTime();
    if (!isNaN(newStart) && !isNaN(currentEnd) && currentEnd <= newStart) {
      const d = new Date(newStart);
      d.setDate(d.getDate() + 14);
      setEndDate(toLocalDatetimeString(d));
    }
  }

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedProgram = options.find((opt) => opt.id === programId);
  const admissionFormTemplates = (admissionFormTemplatesQuery.data ?? []).filter((template) => {
    if (template.publicationScope === 'SCHOOL_WIDE') {
      return true;
    }
    if (template.publicationScope === 'DEPARTMENT') {
      return template.facultyCode === selectedProgram?.facultyCode;
    }
    return template.majorCode === selectedProgram?.majorCode;
  });
  const applicationFormTemplate = admissionFormTemplates.find(
    (template) => template.id === applicationFormTemplateId,
  );
  const studyPlanTemplates = (studyPlanTemplatesQuery.data ?? []).filter((template) => {
    if (template.publicationScope === 'SCHOOL_WIDE') {
      return true;
    }
    if (template.publicationScope === 'DEPARTMENT') {
      return template.facultyCode === selectedProgram?.facultyCode;
    }
    return template.majorCode === selectedProgram?.majorCode;
  });
  const studyPlanTemplate = studyPlanTemplates.find(
    (template) => template.id === studyPlanTemplateId,
  );
  const availableVersions = selectedProgram?.scoringRuleSetVersions ?? [];
  const isRosterCycle = isRosterCycleType(type);
  const programQuota = selectedProgram?.targetStudentCount ?? null;
  const isQuotaBelowProgram =
    programQuota !== null &&
    quota !== '' &&
    !Number.isNaN(Number(quota)) &&
    Number(quota) < programQuota;

  const filteredVersions = useMemo(() => {
    if (!criteriaSearch.trim()) {
      return availableVersions;
    }
    const query = criteriaSearch.toLowerCase();
    return availableVersions.filter(
      (v) =>
        v.name.toLowerCase().includes(query) || `v${v.versionNumber}`.toLowerCase().includes(query),
    );
  }, [availableVersions, criteriaSearch]);

  const scoringCreateHref = useMemo(() => {
    if (!selectedProgram) {
      return '/dashboard/scoring';
    }
    return `/dashboard/scoring?${new URLSearchParams({
      action: 'create',
      templateKind: type,
      facultyCode: selectedProgram.facultyCode,
      majorCode: selectedProgram.majorCode,
      cohort: selectedProgram.entryCohortCode?.replace(/^K/i, '') ?? '',
      name: `Bộ tiêu chí ${REVIEW_CYCLE_TYPE_LABELS[type]} - ${selectedProgram.name}`,
      description: `Bộ tiêu chí ${REVIEW_CYCLE_TYPE_LABELS[type].toLowerCase()} áp dụng cho ${selectedProgram.name}.`,
    }).toString()}`;
  }, [selectedProgram, type]);

  const { clearDraft, restoredFromDraft } = useWorkspaceFormDraft<AdmissionCycleCreateDraft>({
    formKey: 'admission-cycle-create',
    enabled: hasCreatePermission,
    isDirty: Boolean(
      programId ||
      isNameCustomized ||
      description.trim() ||
      applicationFormTemplateId ||
      studyPlanTemplateId ||
      !allowPaperSubmission ||
      rosterEnrollmentIds.length > 0,
    ),
    value: {
      programId,
      type,
      scoringRuleSetVersionId,
      name,
      isNameCustomized,
      quota,
      description,
      applicationFormTemplateId,
      studyPlanTemplateId,
      allowPaperSubmission,
      startDate,
      endDate,
      rosterEnrollmentIds,
    },
    onRestore: (draft) => {
      if (draft.type) {
        setType(draft.type);
      }
      if (draft.programId) {
        setProgramId(draft.programId);
      }
      if (draft.scoringRuleSetVersionId) {
        setScoringRuleSetVersionId(draft.scoringRuleSetVersionId);
      }
      if (draft.name) {
        setName(draft.name);
      }
      setIsNameCustomized(Boolean(draft.isNameCustomized));
      if (draft.quota !== undefined) {
        setQuota(draft.quota);
      }
      if (draft.description !== undefined) {
        setDescription(draft.description);
      }
      if (draft.applicationFormTemplateId !== undefined) {
        setApplicationFormTemplateId(draft.applicationFormTemplateId);
      }
      if (draft.studyPlanTemplateId !== undefined) {
        setStudyPlanTemplateId(draft.studyPlanTemplateId);
      }
      if (typeof draft.allowPaperSubmission === 'boolean') {
        setAllowPaperSubmission(draft.allowPaperSubmission);
      }
      if (draft.startDate) {
        setRawStartDate(draft.startDate);
      }
      if (draft.endDate) {
        setEndDate(draft.endDate);
      }
      if (Array.isArray(draft.rosterEnrollmentIds)) {
        setRosterEnrollmentIds(draft.rosterEnrollmentIds);
      }
    },
  });

  useEffect(() => {
    if (!restoredFromDraft) {
      return;
    }
    void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
    void queryClient.invalidateQueries({ queryKey: ['template-library'] });
  }, [queryClient, restoredFromDraft]);

  useEffect(() => {
    if (paramProgramId && !programId) {
      setProgramId(paramProgramId);
    }
  }, [paramProgramId, programId]);

  useEffect(() => {
    if (!selectedProgram || isLoadingOptions) {
      return;
    }
    if (
      scoringRuleSetVersionId &&
      !availableVersions.some((version) => version.id === scoringRuleSetVersionId)
    ) {
      setScoringRuleSetVersionId('');
    }
  }, [availableVersions, isLoadingOptions, scoringRuleSetVersionId, selectedProgram]);

  useEffect(() => {
    if (selectedProgram && !name && !isNameCustomized) {
      setName(buildAutoCycleName(selectedProgram, type, getSmartEligibleYear(selectedProgram)));
    }
  }, [selectedProgram, name, type, isNameCustomized]);

  useEffect(() => {
    if (selectedProgram && !quota) {
      const configuredQuota = selectedProgram.targetStudentCount ?? null;
      if (configuredQuota) {
        setQuota(String(configuredQuota));
      }
    }
  }, [selectedProgram, quota]);

  const createMutation = useMutation({
    mutationFn: createAdmissionCycle,
    onSuccess: (created) => {
      clearDraft();
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã tạo đợt xét duyệt thành công.');
      router.push(`/dashboard/admission-cycles/${created.id}`);
      router.refresh();
    },
    onError: (error) => {
      const msg = admissionCycleErrorMessage(error);
      setErrorMessage(msg);
      notification.error(msg);
    },
  });

  const handleRefreshOptions = async () => {
    setIsManualRefreshing(true);
    try {
      const [refetchResult] = await Promise.all([
        refetchOptions(),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);

      const updatedOptions = (refetchResult?.data as CycleCreationOption[] | undefined) ?? options;
      const currentProg = updatedOptions.find((opt) => opt.id === programId);
      const count = currentProg?.scoringRuleSetVersions?.length ?? 0;

      if (count > 0) {
        notification.success(`Đã làm mới: Tìm thấy ${count} bộ tiêu chí phù hợp.`);
      } else {
        notification.info('Đã làm mới dữ liệu. Chưa có bộ tiêu chí mới nào được công bố.');
      }
    } catch {
      notification.error('Không thể làm mới danh sách. Vui lòng thử lại.');
    } finally {
      setIsManualRefreshing(false);
    }
  };

  function handleTypeChange(nextType: AdmissionCycleType) {
    setType(nextType);
    setScoringRuleSetVersionId('');
    if (selectedProgram && !isNameCustomized) {
      setName(buildAutoCycleName(selectedProgram, nextType, getSmartEligibleYear(selectedProgram)));
    }
    setCriteriaSearch('');
    setErrorMessage(null);
  }

  function handleProgramChange(nextProgramId: string) {
    setProgramId(nextProgramId);
    setScoringRuleSetVersionId('');
    setName('');
    setIsNameCustomized(false);
    setCriteriaSearch('');
    const prog = options.find((opt) => opt.id === nextProgramId);
    if (prog) {
      const configuredQuota = prog.targetStudentCount ?? null;
      if (configuredQuota) {
        setQuota(String(configuredQuota));
      }
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    if (!programId) {
      setErrorMessage('Vui lòng chọn chương trình học.');
      return;
    }
    if (!scoringRuleSetVersionId) {
      setErrorMessage('Vui lòng chọn bộ tiêu chí phù hợp với loại đợt xét duyệt.');
      return;
    }
    if (!name.trim()) {
      setErrorMessage('Vui lòng nhập tên đợt xét duyệt.');
      return;
    }

    const start = new Date(startDate).getTime();
    const end = new Date(endDate).getTime();

    if (!startDate || !endDate || isNaN(start) || isNaN(end)) {
      setErrorMessage('Vui lòng kiểm tra lại khung thời gian.');
      return;
    }
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    if (start < todayStart.getTime()) {
      setErrorMessage('Thời gian bắt đầu không được ở trong quá khứ.');
      notification.error('Thời gian bắt đầu không được ở trong quá khứ.');
      return;
    }
    if (start >= end) {
      setErrorMessage('Thời gian kết thúc không được trước hoặc trùng với thời gian bắt đầu.');
      notification.error('Thời gian kết thúc không được trước hoặc trùng với thời gian bắt đầu.');
      return;
    }

    if (sourceCycleId && !rosterEnrollmentIds.length) {
      setErrorMessage('Vui lòng chọn sinh viên cần xét bổ sung.');
      return;
    }
    const payload: CreateAdmissionCycleInput = {
      ...(sourceCycleId ? { sourceCycleId, rosterEnrollmentIds } : {}),
      academicYear: academicYear.trim(),
      allowPaperSubmission,
      ...(!isRosterCycle && (applicationFormTemplate || studyPlanTemplate)
        ? {
            applicationFormTemplate: {
              ...DEFAULT_KSTN_TEMPLATE_CONFIG,
              ...(applicationFormTemplate?.content ?? {}),
              ...(studyPlanTemplate
                ? { studyPlanTemplate: studyPlanTemplate.content.studyPlanTemplate }
                : {}),
            } as CreateAdmissionCycleInput['applicationFormTemplate'],
          }
        : {}),
      applicationEndAt: new Date(endDate).toISOString(),
      applicationStartAt: new Date(startDate).toISOString(),
      description: description.trim() || undefined,
      minimumRequiredScore: undefined,
      name: name.trim(),
      programId,
      reviewEndAt: new Date(endDate).toISOString(),
      reviewStartAt: new Date(startDate).toISOString(),
      scoringRuleSetVersionId,
      type,
      ...(isRosterCycle
        ? {}
        : {
            eligibleUniversityYear: getSmartEligibleYear(selectedProgram),
            quota: quota ? Number(quota) : undefined,
          }),
    };

    createMutation.mutate(payload);
  }

  const handleCancel = () => {
    clearDraft();
    router.push('/dashboard/admission-cycles');
  };

  return {
    sourceCycleId,
    sourceApplications,
    supplementaryCandidates,
    rosterEnrollmentIds,
    setRosterEnrollmentIds,
    academicYear,
    allowPaperSubmission,
    admissionFormTemplates,
    applicationFormTemplateId,
    availableVersions,
    createMutation,
    criteriaSearch,
    description,
    endDate,
    errorMessage,
    filteredVersions,
    handleCancel,
    handleProgramChange,
    handleRefreshOptions,
    handleSubmit,
    handleTypeChange,
    hasCreatePermission,
    inspectingVersion,
    isLoadingOptions,
    isQuotaBelowProgram,
    isRefreshing,
    isRosterCycle,
    name,
    options,
    programId,
    programQuota,
    quota,
    scoringCreateHref,
    scoringRuleSetVersionId,
    studyPlanTemplates,
    studyPlanTemplateId,
    setStudyPlanTemplateId,
    selectedProgram,
    setAllowPaperSubmission,
    setApplicationFormTemplateId,
    setCriteriaSearch,
    setDescription,
    setEndDate,
    setInspectingVersion,
    setName,
    setIsNameCustomized,
    setQuota,
    setScoringRuleSetVersionId,
    setStartDate,
    startDate,
    type,
  };
}

export type AdmissionCycleCreateForm = ReturnType<typeof useAdmissionCycleCreate>;
