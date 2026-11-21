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
  type CycleCreationOption,
  type CycleCreationProgramItem,
  isRosterCycleType,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { listTemplates } from '@/features/template-library/api/template-library.api';
import { useWorkspaceFormDraft } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { notification } from '@/lib/notification';
import { toLocalDatetimeString } from '@/lib/utils';

import {
  buildAutoCycleName,
  buildCreateCyclePayload,
  buildScoringCreateHref,
  filterTemplatesByProgramScope,
  getDefaultAcademicYear,
  getSmartEligibleYear,
} from '../lib/cycle-create-utils';
import { useCycleProgramPicker } from './use-cycle-program-picker';

interface AdmissionCycleCreateDraft {
  allowPaperSubmission: boolean;
  applicationFormTemplateId: string;
  description: string;
  endDate: string;
  isNameCustomized: boolean;
  name: string;
  programId: string;
  quota: string;
  rosterEnrollmentIds: string[];
  scoringRuleSetVersionId: string;
  startDate: string;
  studyPlanTemplateId: string;
  type: AdmissionCycleType;
}

export interface AdmissionCycleCreateStepGates {
  loadCriteria?: boolean;
  loadSupplementary?: boolean;
  loadTemplates?: boolean;
}

export function useAdmissionCycleCreate(gates: AdmissionCycleCreateStepGates = {}) {
  const { loadCriteria = true, loadSupplementary = true, loadTemplates = false } = gates;
  const router = useRouter();
  const searchParams = useSearchParams();
  const paramProgramId = searchParams.get('programId') ?? '';
  const queryClient = useQueryClient();
  const { canCreate } = useRbac();
  const hasCreatePermission = canCreate('ADMISSION_CYCLE');

  const programPicker = useCycleProgramPicker(hasCreatePermission);

  const [applicationFormTemplateId, setApplicationFormTemplateId] = useState('');
  const [studyPlanTemplateId, setStudyPlanTemplateId] = useState('');

  const sourceCycleId = searchParams.get('sourceCycleId') ?? '';
  const [rosterEnrollmentIds, setRosterEnrollmentIds] = useState<string[]>([]);
  const sourceApplications = useQuery({
    enabled: Boolean(sourceCycleId) && hasCreatePermission && loadSupplementary,
    queryFn: () => listCycleApplications(sourceCycleId),
    queryKey: ['admission-cycles', sourceCycleId, 'supplementary-candidates'],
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
  const [programId, setProgramId] = useState(paramProgramId);
  const [pickedProgramSummary, setPickedProgramSummary] = useState<CycleCreationProgramItem | null>(
    null,
  );

  const isRosterCycle = isRosterCycleType(type);
  const shouldFetchTemplates =
    hasCreatePermission &&
    !isRosterCycle &&
    (loadTemplates || Boolean(applicationFormTemplateId) || Boolean(studyPlanTemplateId));

  // Lazy single request for template library — only fetched when user expands "Đổi biểu mẫu"
  const templatesQuery = useQuery({
    enabled: shouldFetchTemplates,
    queryFn: () => listTemplates(),
    queryKey: ['template-library', 'cycle-create-all'],
    staleTime: 60_000,
  });

  // Lazy Phase 2: fetch creation-options ONLY when reaching Step 3 (or deep-link needs program name)
  const needsProgramMetadata = Boolean(
    programId &&
    !pickedProgramSummary &&
    !programPicker.items.some((item) => item.id === programId),
  );
  const {
    data: selectedProgramOptions = [],
    error: optionsErrorObj,
    isError: isOptionsError,
    isFetching: isFetchingOptions,
    isLoading: isLoadingOptions,
    refetch: refetchOptions,
  } = useQuery(
    cycleCreationOptionsQueryOptions(
      { academicYear, programId: programId || undefined, type },
      hasCreatePermission && Boolean(programId) && (loadCriteria || needsProgramMetadata),
    ),
  );

  const [isManualRefreshing, setIsManualRefreshing] = useState(false);
  const isRefreshing = isFetchingOptions || isManualRefreshing;

  const [scoringRuleSetVersionId, setScoringRuleSetVersionId] = useState('');
  const [name, setName] = useState('');
  const [isNameCustomized, setIsNameCustomized] = useState(false);
  const [description, setDescription] = useState('');
  const [quota, setQuota] = useState<string>('');
  const [allowPaperSubmission, setAllowPaperSubmission] = useState(true);
  const [criteriaSearch, setCriteriaSearch] = useState('');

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
    if (!Number.isNaN(newStart) && !Number.isNaN(currentEnd) && currentEnd <= newStart) {
      const d = new Date(newStart);
      d.setDate(d.getDate() + 14);
      setEndDate(toLocalDatetimeString(d));
    }
  }

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedProgram = selectedProgramOptions.find((opt) => opt.id === programId);
  const selectedProgramDisplay = useMemo(() => {
    if (selectedProgram) {
      return {
        entryCohortCode: selectedProgram.entryCohortCode,
        facultyCode: selectedProgram.facultyCode,
        id: selectedProgram.id,
        majorCode: selectedProgram.majorCode,
        name: selectedProgram.name,
      };
    }
    if (pickedProgramSummary && pickedProgramSummary.id === programId) {
      return pickedProgramSummary;
    }
    return programPicker.items.find((item) => item.id === programId) ?? null;
  }, [pickedProgramSummary, programId, programPicker.items, selectedProgram]);

  const allTemplates = templatesQuery.data ?? [];
  const admissionFormTemplates = filterTemplatesByProgramScope(
    allTemplates.filter((item) => item.templateType === 'ADMISSION_FORM'),
    selectedProgramDisplay,
  );
  const applicationFormTemplate = admissionFormTemplates.find(
    (template) => template.id === applicationFormTemplateId,
  );
  const studyPlanTemplates = filterTemplatesByProgramScope(
    allTemplates.filter((item) => item.templateType === 'STUDENT_DECLARATION'),
    selectedProgramDisplay,
  );
  const studyPlanTemplate = studyPlanTemplates.find(
    (template) => template.id === studyPlanTemplateId,
  );

  const availableVersions = selectedProgram?.scoringRuleSetVersions ?? [];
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

  const scoringCreateHref = useMemo(
    () => buildScoringCreateHref(selectedProgramDisplay, type),
    [selectedProgramDisplay, type],
  );

  const { clearDraft, restoredFromDraft } = useWorkspaceFormDraft<AdmissionCycleCreateDraft>({
    enabled: hasCreatePermission,
    formKey: 'admission-cycle-create',
    isDirty: Boolean(
      programId ||
      isNameCustomized ||
      description.trim() ||
      applicationFormTemplateId ||
      studyPlanTemplateId ||
      !allowPaperSubmission ||
      rosterEnrollmentIds.length > 0,
    ),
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
    value: {
      allowPaperSubmission,
      applicationFormTemplateId,
      description,
      endDate,
      isNameCustomized,
      name,
      programId,
      quota,
      rosterEnrollmentIds,
      scoringRuleSetVersionId,
      startDate,
      studyPlanTemplateId,
      type,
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
    onError: (error) => {
      const msg = admissionCycleErrorMessage(error);
      setErrorMessage(msg);
      notification.error(msg);
    },
    onSuccess: (created) => {
      clearDraft();
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã tạo đợt xét duyệt thành công.');
      router.push(`/dashboard/admission-cycles/${created.id}`);
      router.refresh();
    },
  });

  const handleRefreshOptions = async () => {
    if (!programId) {
      return;
    }
    setIsManualRefreshing(true);
    try {
      const [refetchResult] = await Promise.all([
        refetchOptions(),
        new Promise((resolve) => setTimeout(resolve, 600)),
      ]);
      const updatedOptions =
        (refetchResult?.data as CycleCreationOption[] | undefined) ?? selectedProgramOptions;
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

  function handleProgramChange(nextProgramId: string, summary?: CycleCreationProgramItem) {
    setProgramId(nextProgramId);
    setPickedProgramSummary(summary ?? null);
    setScoringRuleSetVersionId('');
    setName('');
    setQuota('');
    setIsNameCustomized(false);
    setCriteriaSearch('');
    setErrorMessage(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const validation = buildCreateCyclePayload({
      academicYear,
      allowPaperSubmission,
      applicationFormTemplate,
      description,
      endDate,
      name,
      programId,
      quota,
      rosterEnrollmentIds,
      scoringRuleSetVersionId,
      selectedProgram,
      sourceCycleId,
      startDate,
      studyPlanTemplate,
      type,
    });

    if (validation.error || !validation.payload) {
      setErrorMessage(validation.error ?? 'Dữ liệu đợt xét tuyển chưa hợp lệ.');
      if (validation.notifyError) {
        notification.error(validation.error);
      }
      return;
    }

    createMutation.mutate(validation.payload);
  }

  const handleCancel = () => {
    clearDraft();
    router.push('/dashboard/admission-cycles');
  };

  return {
    academicYear,
    admissionFormTemplates,
    allowPaperSubmission,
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
    isLoadingOptions,
    isLoadingTemplates: templatesQuery.isLoading || templatesQuery.isFetching,
    isOptionsError,
    isQuotaBelowProgram,
    isRefreshing,
    isRosterCycle,
    isTemplatesError: templatesQuery.isError,
    name,
    optionsErrorMessage: isOptionsError ? admissionCycleErrorMessage(optionsErrorObj) : null,
    programId,
    programPicker,
    programQuota,
    quota,
    refetchTemplates: () => void templatesQuery.refetch(),
    rosterEnrollmentIds,
    scoringCreateHref,
    scoringRuleSetVersionId,
    selectedProgram,
    selectedProgramDisplay,
    templatesErrorMessage: templatesQuery.isError
      ? admissionCycleErrorMessage(templatesQuery.error)
      : null,
    setAllowPaperSubmission,
    setApplicationFormTemplateId,
    setCriteriaSearch,
    setDescription,
    setEndDate,
    setIsNameCustomized,
    setName,
    setQuota,
    setRosterEnrollmentIds,
    setScoringRuleSetVersionId,
    setStartDate,
    setStudyPlanTemplateId,
    sourceApplications,
    sourceCycleId,
    startDate,
    studyPlanTemplateId,
    studyPlanTemplates,
    supplementaryCandidates,
    type,
  };
}

export type AdmissionCycleCreateForm = ReturnType<typeof useAdmissionCycleCreate>;
