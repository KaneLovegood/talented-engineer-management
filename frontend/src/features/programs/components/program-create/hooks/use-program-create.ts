'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';
import { createProgram } from '@/features/programs/api/programs.api';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type { CreatedProgram, MajorOption } from '@/features/programs/types/programs.types';
import { deriveProgramSuggestions } from '@/features/programs/utils/program-sync-suggestions';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import {
  buildProgramAutoDescription,
  buildProgramAutoName,
  computeEffectiveFacultyCode,
  createProgramWithDraftCycleAction,
  deriveClassCodePrefix,
  type EffectiveClassItem,
  type ProgramCreatePayloadOverrides,
  scrollAndFocusMismatchedField,
  validateProgramCreationRules,
} from '../lib/program-create-utils';
import { useProgramCreateClasses } from './use-program-create-classes';
import { useProgramCreateDraft } from './use-program-create-draft';

export type { EffectiveClassItem, ProgramCreatePayloadOverrides };

export function useProgramCreate() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, canCreate } = useRbac();
  const canCreateProgram = canCreate('PROGRAM');

  const canCreateWithDraftCycle =
    canCreateProgram &&
    canCreate('ADMISSION_CYCLE') &&
    Boolean(user?.roleCodes?.some((role) => ['SYSTEM_ADMINISTRATOR', 'MAJOR_HEAD'].includes(role)));

  const optionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: canCreateProgram,
  });

  const [facultyCode, setFacultyCode] = useState('');
  const [name, setName] = useState('');
  const [isNameCustomized, setIsNameCustomized] = useState(false);
  const [customCode, setCustomCode] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [isDescriptionCustomized, setIsDescriptionCustomized] = useState(false);
  const [hasQuickFilledDescription, setHasQuickFilledDescription] = useState(false);
  const [majorCode, setMajorCode] = useState('');
  const [entryCohortNumber, setEntryCohortNumber] = useState('');
  const [talentedEngineerYear, setTalentedEngineerYear] = useState('1');
  const [isConfirmSaveModalOpen, setIsConfirmSaveModalOpen] = useState(false);
  const [isConfirmCreateModalOpen, setIsConfirmCreateModalOpen] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<ProgramCreatePayloadOverrides | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlightedField, setHighlightedField] = useState<string | null>(null);

  // Success modal & post-creation states
  const [createdProgram, setCreatedProgram] = useState<CreatedProgram | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [isCreatingCycleFromModal, setIsCreatingCycleFromModal] = useState(false);

  const mutation = useMutation({
    mutationFn: createProgram,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
    },
  });

  const options = optionsQuery.data;
  const isSystemAdministrator = user.roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const faculties = options?.faculties;
  const majors = options?.majors;

  const facultyOptions = useMemo(
    () => faculties?.map((f) => ({ label: f.name, sublabel: f.code, value: f.code })) ?? [],
    [faculties],
  );

  const effectiveFacultyCode = useMemo(
    () =>
      computeEffectiveFacultyCode({
        faculties,
        facultyCode,
        isSystemAdministrator,
        userFacultyCodes: user.facultyCodes,
      }),
    [facultyCode, faculties, isSystemAdministrator, user.facultyCodes],
  );

  const availableMajors = useMemo<MajorOption[]>(() => {
    if (!majors) {
      return [];
    }
    return effectiveFacultyCode
      ? majors.filter((major) => major.facultyCode === effectiveFacultyCode)
      : majors;
  }, [majors, effectiveFacultyCode]);

  const selectedFaculty = useMemo(
    () => faculties?.find((f) => f.code === effectiveFacultyCode),
    [faculties, effectiveFacultyCode],
  );

  const selectedMajor = useMemo(
    () => majors?.find((m) => m.code === majorCode),
    [majors, majorCode],
  );

  const effectiveClassCodePrefix = useMemo(
    () => selectedMajor?.classCodePrefix ?? deriveClassCodePrefix(selectedMajor?.name),
    [selectedMajor],
  );
  const effectiveCohortNumber = useMemo(
    () => entryCohortNumber.trim().replace(/^K/i, ''),
    [entryCohortNumber],
  );

  const classesState = useProgramCreateClasses({
    effectiveClassCodePrefix,
    effectiveCohortNumber,
    onClearError: () => setError(null),
  });

  const { clearDraft } = useProgramCreateDraft({
    enabled: canCreateProgram,
    value: {
      facultyCode,
      majorCode,
      entryCohortNumber,
      talentedEngineerYear,
      name,
      isNameCustomized,
      customCode,
      description,
      isDescriptionCustomized,
      hasQuickFilledDescription,
      classCount: classesState.classCount,
      customClasses: classesState.effectiveClasses,
      isClassCodesCustomized: classesState.isClassCodesCustomized,
    },
    setters: {
      setFacultyCode,
      setMajorCode,
      setEntryCohortNumber,
      setTalentedEngineerYear,
      setName,
      setIsNameCustomized,
      setCustomCode,
      setDescription,
      setIsDescriptionCustomized,
      setHasQuickFilledDescription,
      setClassCount: classesState.setClassCount,
      setCustomClasses: classesState.setCustomClasses,
      setIsClassCodesCustomized: classesState.setIsClassCodesCustomized,
    },
  });

  const autoGeneratedName = useMemo(() => {
    return buildProgramAutoName(selectedMajor?.name, effectiveCohortNumber);
  }, [selectedMajor?.name, effectiveCohortNumber]);

  const autoGeneratedDescription = useMemo(() => {
    return buildProgramAutoDescription({
      cohortNumber: effectiveCohortNumber,
      facultyName: selectedFaculty?.name,
      majorName: selectedMajor?.name,
    });
  }, [selectedFaculty?.name, selectedMajor?.name, effectiveCohortNumber]);

  const handleNameChange = (val: string) => {
    setName(val);
    setIsNameCustomized(
      Boolean(val.trim() && (!autoGeneratedName || val.trim() !== autoGeneratedName)),
    );
  };

  const handleDescriptionChange = (val: string) => {
    setDescription(val);
    if (!val.trim()) {
      setHasQuickFilledDescription(false);
      setIsDescriptionCustomized(false);
      return;
    }
    const isAutoTemplate =
      autoGeneratedDescription && val.trim() === autoGeneratedDescription.trim();
    if (isAutoTemplate) {
      setHasQuickFilledDescription(true);
      setIsDescriptionCustomized(false);
    } else {
      setIsDescriptionCustomized(true);
    }
  };

  const handleQuickFillDescription = () => {
    setDescription(autoGeneratedDescription);
    setHasQuickFilledDescription(true);
    setIsDescriptionCustomized(false);
    notification.success('Đã điền nhanh mô tả theo thông tin chương trình.');
  };

  const handleFacultyChange = (newFacultyCode: string) => {
    setFacultyCode(newFacultyCode);
    const targetFaculty = faculties?.find((f) => f.code === newFacultyCode);
    if (hasQuickFilledDescription && !isDescriptionCustomized) {
      setDescription(
        buildProgramAutoDescription({
          cohortNumber: effectiveCohortNumber,
          facultyName: targetFaculty?.name,
          majorName: selectedMajor?.name,
        }),
      );
    }
  };

  const handleMajorChange = (newMajorCode: string) => {
    setMajorCode(newMajorCode);
    const targetMajor = majors?.find((m) => m.code === newMajorCode);
    if (targetMajor?.name && effectiveCohortNumber && (!isNameCustomized || !name.trim())) {
      setName(buildProgramAutoName(targetMajor.name, effectiveCohortNumber));
    }
    if (hasQuickFilledDescription && !isDescriptionCustomized) {
      setDescription(
        buildProgramAutoDescription({
          cohortNumber: effectiveCohortNumber,
          facultyName: selectedFaculty?.name,
          majorName: targetMajor?.name,
        }),
      );
    }
  };

  const handleEntryCohortChange = (newCohort: string) => {
    setEntryCohortNumber(newCohort);
    const cleanCohort = newCohort.trim().replace(/^K/i, '');
    if (selectedMajor?.name && cleanCohort && (!isNameCustomized || !name.trim())) {
      setName(buildProgramAutoName(selectedMajor.name, cleanCohort));
    }
    if (hasQuickFilledDescription && !isDescriptionCustomized) {
      setDescription(
        buildProgramAutoDescription({
          cohortNumber: cleanCohort,
          facultyName: selectedFaculty?.name,
          majorName: selectedMajor?.name,
        }),
      );
    }
  };

  const autoGeneratedCode = useMemo(() => {
    return effectiveFacultyCode && majorCode && entryCohortNumber
      ? `${effectiveFacultyCode}_${majorCode}_K${entryCohortNumber}`
      : '';
  }, [effectiveFacultyCode, majorCode, entryCohortNumber]);

  const code = customCode ?? autoGeneratedCode;
  const isCodeCustomized = customCode !== null;

  const suggestions = useMemo(
    () =>
      deriveProgramSuggestions({
        code,
        cohortInput: entryCohortNumber,
        description,
        facultyCode: effectiveFacultyCode,
        facultyName: selectedFaculty?.name,
        majorCode,
        majorName: selectedMajor?.name,
        name,
        suggestedDescription: autoGeneratedDescription,
      }),
    [
      entryCohortNumber,
      code,
      name,
      description,
      autoGeneratedDescription,
      effectiveFacultyCode,
      selectedFaculty?.name,
      majorCode,
      selectedMajor?.name,
    ],
  );

  const resetToAutoCode = () => {
    setCustomCode(null);
    setError(null);
  };

  const handleReviewMismatchedField = (targetField?: string) => {
    setIsConfirmSaveModalOpen(false);
    const field =
      targetField ||
      (suggestions.suggestedName && suggestions.suggestedName !== name.trim()
        ? 'name'
        : suggestions.suggestedCode && suggestions.suggestedCode !== code.trim().toUpperCase()
          ? 'code'
          : suggestions.suggestedCohort && suggestions.suggestedCohort !== entryCohortNumber.trim()
            ? 'cohort'
            : suggestions.isDescriptionMismatched
              ? 'description'
              : 'classes');

    setHighlightedField(field);
    setTimeout(() => scrollAndFocusMismatchedField(field), 120);
    setTimeout(() => setHighlightedField(null), 3500);
  };

  function handleSubmit(
    event?: React.FormEvent<HTMLFormElement>,
    skipSuggestionCheck = false,
    overrides?: ProgramCreatePayloadOverrides,
  ) {
    if (event) {
      event.preventDefault();
    }
    setError(null);
    const targetName = (overrides?.name ?? name).trim();
    const targetCode = (overrides?.code ?? code).trim().toUpperCase();
    const targetCohort = (overrides?.entryCohortNumber ?? entryCohortNumber).trim();
    const targetClassesList = overrides?.classes ?? classesState.effectiveClasses;

    const validationError = validateProgramCreationRules({
      code: targetCode,
      effectiveClasses: targetClassesList,
      effectiveFacultyCode,
      entryCohortNumber: targetCohort,
      existingCodes: options?.existingCodes,
      majorCode,
      name: targetName,
    });
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!skipSuggestionCheck) {
      const mismatchedClassesCount = classesState.isClassCodesCustomized
        ? targetClassesList.filter(
            ({ code: classCode }, i) =>
              classesState.suggestedClassCodes[i] &&
              classCode !== classesState.suggestedClassCodes[i],
          ).length
        : 0;

      const hasUnsynced = Boolean(
        (suggestions.suggestedName && suggestions.suggestedName !== targetName) ||
        (suggestions.suggestedCode && suggestions.suggestedCode !== targetCode) ||
        (suggestions.suggestedCohort && suggestions.suggestedCohort !== targetCohort) ||
        suggestions.isDescriptionMismatched ||
        mismatchedClassesCount > 0,
      );

      if (hasUnsynced) {
        setIsConfirmSaveModalOpen(true);
        return;
      }
    }

    setPendingPayload(overrides ?? null);
    setIsConfirmCreateModalOpen(true);
  }

  const handleExecuteCreateProgram = async () => {
    const targetName = (pendingPayload?.name ?? name).trim();
    const targetCode = (pendingPayload?.code ?? code).trim().toUpperCase();
    const targetCohort = (pendingPayload?.entryCohortNumber ?? entryCohortNumber).trim();
    const targetClassesList = pendingPayload?.classes ?? classesState.effectiveClasses;
    const targetDescription = (pendingPayload?.description ?? description).trim();

    try {
      const created = await mutation.mutateAsync({
        classes: targetClassesList.map(({ code: classCode, capacity }) => ({
          capacity: Number(capacity),
          code: classCode.trim().toUpperCase(),
        })),
        code: targetCode,
        description: targetDescription,
        entryCohortCode: `K${targetCohort}`,
        majorCode,
        name: targetName,
        status: 'ACTIVE',
      });

      clearDraft();
      setIsConfirmCreateModalOpen(false);
      setPendingPayload(null);
      setCreatedProgram(created);
      setIsSuccessModalOpen(true);
      notification.success('Đã tạo chương trình KSTN mới thành công.');
    } catch (cause) {
      setIsConfirmCreateModalOpen(false);
      setError(getApiErrorMessage(cause));
    }
  };

  const handleApplyAllSuggestions = () => {
    setIsConfirmSaveModalOpen(false);
    const finalName = (suggestions.suggestedName || name).trim();
    const finalCode = (suggestions.suggestedCode || code).trim().toUpperCase();
    const finalCohort = (suggestions.suggestedCohort || entryCohortNumber).trim();
    const finalDescription = (suggestions.suggestedDescription || description).trim();
    const finalClasses = classesState.effectiveClasses.map((classItem, index) => ({
      ...classItem,
      code: classesState.suggestedClassCodes[index] ?? classItem.code,
    }));

    if (suggestions.suggestedName) {
      setName(suggestions.suggestedName);
    }
    if (suggestions.suggestedCode) {
      setCustomCode(suggestions.suggestedCode);
    }
    if (suggestions.suggestedCohort) {
      setEntryCohortNumber(suggestions.suggestedCohort);
    }
    if (suggestions.suggestedDescription) {
      setDescription(suggestions.suggestedDescription);
      setHasQuickFilledDescription(true);
      setIsDescriptionCustomized(false);
    }
    classesState.handleResetClassCodes();

    handleSubmit(undefined, true, {
      classes: finalClasses,
      code: finalCode,
      description: finalDescription,
      entryCohortNumber: finalCohort,
      name: finalName,
    });
  };

  const handleCreateCycleFromModal = async () => {
    if (!createdProgram) {
      return;
    }
    setIsCreatingCycleFromModal(true);
    try {
      await createProgramWithDraftCycleAction({
        created: createdProgram,
        queryClient,
        router,
        totalCapacity: classesState.totalCapacity,
      });
    } finally {
      setIsCreatingCycleFromModal(false);
    }
  };

  const handleGoToProgramDetail = () => {
    if (!createdProgram) {
      return;
    }
    setIsSuccessModalOpen(false);
    notification.success('Đã tạo chương trình KSTN mới.');
    router.push(`/dashboard/programs/${createdProgram.id}`);
    router.refresh();
  };

  const handleCancelProgram = () => {
    clearDraft();
    router.push('/dashboard/programs');
  };

  return {
    autoGeneratedCode,
    autoGeneratedDescription,
    autoGeneratedName,
    availableMajors,
    canCreateProgram,
    canCreateWithDraftCycle,
    code,
    createdProgram,
    description,
    effectiveCohortNumber,
    effectiveFacultyCode,
    entryCohortNumber,
    error,
    facultyOptions,
    handleApplyAllSuggestions,
    handleCancelProgram,
    handleCancelSyncModal: () => setIsConfirmSaveModalOpen(false),
    handleCreateCycleFromModal,
    handleCreateProgram: () => void handleSubmit(),
    handleDescriptionChange,
    handleEntryCohortChange,
    handleExecuteCreateProgram,
    handleGoToProgramDetail,
    handleMajorChange,
    handleNameChange,
    handleQuickFillDescription,
    handleReviewMismatchedField,
    handleSubmit,
    highlightedField,
    isCodeCustomized,
    isConfirmCreateModalOpen,
    isConfirmSaveModalOpen,
    isCreatingCycleFromModal,
    isDescriptionCustomized,
    isNameCustomized,
    isSubmitting: mutation.isPending,
    isSuccessModalOpen,
    isSystemAdministrator,
    majorCode,
    name,
    options,
    optionsQuery,
    resetToAutoCode,
    selectedFaculty,
    selectedMajor,
    setCustomCode,
    setDescription,
    setEntryCohortNumber,
    setError,
    setFacultyCode,
    setHighlightedField,
    setIsConfirmCreateModalOpen,
    setIsConfirmSaveModalOpen,
    setIsSuccessModalOpen,
    setMajorCode,
    setName,
    setTalentedEngineerYear,
    suggestions,
    talentedEngineerYear,
    ...classesState,
  };
}
