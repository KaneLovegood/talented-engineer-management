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
  buildProgramAutoName,
  computeEffectiveClasses,
  computeEffectiveFacultyCode,
  computeSuggestedClassCodes,
  createProgramWithDraftCycleAction,
  deriveClassCodePrefix,
  type EffectiveClassItem,
  generateDefaultClassCode,
  validateProgramCreationRules,
} from '../lib/program-create-utils';

export type { EffectiveClassItem };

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
  const [majorCode, setMajorCode] = useState('');
  const [entryCohortNumber, setEntryCohortNumber] = useState('21');
  const [talentedEngineerYear, setTalentedEngineerYear] = useState('1');
  const [classCount, setClassCount] = useState<number>(1);
  const [customClasses, setCustomClasses] = useState<EffectiveClassItem[]>([]);
  const [isClassCodesCustomized, setIsClassCodesCustomized] = useState(false);
  const [isConfirmSaveModalOpen, setIsConfirmSaveModalOpen] = useState(false);
  const [editingClassIndex, setEditingClassIndex] = useState<number | null>(null);
  const [tempClassCode, setTempClassCode] = useState('');
  const [tempClassCapacity, setTempClassCapacity] = useState('20');
  const [error, setError] = useState<string | null>(null);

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
  const facultyOptions = useMemo(
    () =>
      faculties?.map((f) => ({
        label: f.name,
        sublabel: f.code,
        value: f.code,
      })) ?? [],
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

  const majors = options?.majors;
  const availableMajors = useMemo<MajorOption[]>(() => {
    if (!majors) {
      return [];
    }
    if (!effectiveFacultyCode) {
      return majors;
    }
    return majors.filter((major) => major.facultyCode === effectiveFacultyCode);
  }, [majors, effectiveFacultyCode]);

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

  const suggestedClassCodes = useMemo(
    () => computeSuggestedClassCodes(classCount, effectiveClassCodePrefix, effectiveCohortNumber),
    [classCount, effectiveClassCodePrefix, effectiveCohortNumber],
  );

  const effectiveClasses = useMemo<EffectiveClassItem[]>(
    () =>
      computeEffectiveClasses({
        classCount,
        classCodePrefix: effectiveClassCodePrefix,
        cohortNumber: effectiveCohortNumber,
        customClasses,
        isCustomized: isClassCodesCustomized,
      }),
    [
      isClassCodesCustomized,
      customClasses,
      classCount,
      effectiveClassCodePrefix,
      effectiveCohortNumber,
    ],
  );

  const totalCapacity = useMemo(
    () => effectiveClasses.reduce((total, item) => total + (Number(item.capacity) || 0), 0),
    [effectiveClasses],
  );

  const isSubmitting = mutation.isPending;

  const handleFormatClassCodes = (silent = false) => {
    if (!effectiveClassCodePrefix || !effectiveCohortNumber) {
      if (!silent) {
        notification.warning('Vui lòng chọn ngành và khóa áp dụng trước khi format mã lớp.');
      }
      return;
    }
    setIsClassCodesCustomized(false);
    setCustomClasses(
      Array.from({ length: classCount }, (_, i) => ({
        capacity: effectiveClasses[i]?.capacity ?? '20',
        code: generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i),
      })),
    );
    setError(null);
    if (!silent) {
      notification.success('Đã format lại mã lớp theo chuẩn ngành và khóa.');
    }
  };

  const handleResetClassCodes = () => {
    handleFormatClassCodes(true);
  };

  const handleAddClass = () => {
    if (effectiveClasses.length >= 26) {
      notification.warning('Tối đa 26 lớp học trong một chương trình.');
      return;
    }
    const nextCount = effectiveClasses.length + 1;
    setClassCount(nextCount);
    if (isClassCodesCustomized) {
      setCustomClasses((prev) => [
        ...prev,
        {
          capacity: '20',
          code: generateDefaultClassCode(
            effectiveClassCodePrefix,
            effectiveCohortNumber,
            effectiveClasses.length,
          ),
        },
      ]);
    }
    setError(null);
  };

  const handleRemoveClass = (indexToRemove: number) => {
    if (effectiveClasses.length <= 1) {
      notification.warning('Chương trình cần có ít nhất 1 lớp học.');
      return;
    }
    const nextClasses = effectiveClasses.filter((_, i) => i !== indexToRemove);
    setCustomClasses(nextClasses);
    setClassCount(nextClasses.length);
    setIsClassCodesCustomized(true);
    setError(null);
  };

  const handleOpenEditClass = (index: number) => {
    setEditingClassIndex(index);
    setTempClassCode(effectiveClasses[index]?.code || '');
    setTempClassCapacity(effectiveClasses[index]?.capacity || '20');
  };

  const handleSaveEditClass = () => {
    if (editingClassIndex === null) {
      return;
    }
    const normalized = tempClassCode.trim().toUpperCase().replace(/\s+/g, '_');
    if (!normalized) {
      notification.error('Vui lòng nhập mã lớp.');
      return;
    }
    const cap = Number(tempClassCapacity);
    if (!Number.isInteger(cap) || cap < 1) {
      notification.error('Sĩ số tối đa phải là số nguyên dương.');
      return;
    }

    setCustomClasses(
      effectiveClasses.map((item, idx) =>
        idx === editingClassIndex ? { capacity: String(cap), code: normalized } : item,
      ),
    );
    setIsClassCodesCustomized(true);
    setEditingClassIndex(null);
    setError(null);
    notification.success('Đã cập nhật thông tin lớp.');
  };

  const autoGeneratedName = useMemo(() => {
    return buildProgramAutoName(selectedMajor?.name, effectiveCohortNumber);
  }, [selectedMajor?.name, effectiveCohortNumber]);

  const handleNameChange = (val: string) => {
    setName(val);
    setIsNameCustomized(
      Boolean(val.trim() && (!autoGeneratedName || val.trim() !== autoGeneratedName)),
    );
  };

  const handleMajorChange = (newMajorCode: string) => {
    setMajorCode(newMajorCode);
    const targetMajor = majors?.find((m) => m.code === newMajorCode);
    if (targetMajor?.name && effectiveCohortNumber && (!isNameCustomized || !name.trim())) {
      setName(buildProgramAutoName(targetMajor.name, effectiveCohortNumber));
    }
  };

  const handleEntryCohortChange = (newCohort: string) => {
    setEntryCohortNumber(newCohort);
    const cleanCohort = newCohort.trim().replace(/^K/i, '');
    if (selectedMajor?.name && cleanCohort && (!isNameCustomized || !name.trim())) {
      setName(buildProgramAutoName(selectedMajor.name, cleanCohort));
    }
  };

  const autoGeneratedCode = useMemo(() => {
    return effectiveFacultyCode && majorCode && entryCohortNumber
      ? `${effectiveFacultyCode}_${majorCode}_K${entryCohortNumber}`
      : '';
  }, [effectiveFacultyCode, majorCode, entryCohortNumber]);

  const code = customCode ?? autoGeneratedCode;
  const isCodeCustomized = customCode !== null;

  const suggestions = useMemo(() => {
    return deriveProgramSuggestions({
      code,
      cohortInput: entryCohortNumber,
      facultyCode: effectiveFacultyCode,
      majorCode,
      name,
    });
  }, [entryCohortNumber, code, name, effectiveFacultyCode, majorCode]);

  const resetToAutoCode = () => {
    setCustomCode(null);
    setError(null);
  };

  function validateBusinessRules(): boolean {
    const validationError = validateProgramCreationRules({
      code,
      effectiveClasses,
      effectiveFacultyCode,
      entryCohortNumber,
      existingCodes: options?.existingCodes,
      majorCode,
      name,
    });
    if (validationError) {
      setError(validationError);
      return false;
    }
    setError(null);
    return true;
  }

  async function handleSubmit(
    event?: React.FormEvent<HTMLFormElement>,
    skipSuggestionCheck = false,
    overrides?: {
      classes?: Array<{ capacity: string; code: string }>;
      code?: string;
      entryCohortNumber?: string;
      name?: string;
    },
  ) {
    if (event) {
      event.preventDefault();
    }
    setError(null);
    if (!validateBusinessRules()) {
      return;
    }

    const targetName = (overrides?.name ?? name).trim();
    const targetCode = (overrides?.code ?? code).trim().toUpperCase();
    const targetCohort = (overrides?.entryCohortNumber ?? entryCohortNumber).trim();
    const targetClassesList = overrides?.classes ?? effectiveClasses;

    if (!skipSuggestionCheck) {
      const mismatchedClassesCount = isClassCodesCustomized
        ? targetClassesList.filter(
            ({ code: classCode }, i) =>
              suggestedClassCodes[i] && classCode !== suggestedClassCodes[i],
          ).length
        : 0;

      const hasUnsynced = Boolean(
        (suggestions.suggestedName && suggestions.suggestedName !== targetName) ||
        (suggestions.suggestedCode && suggestions.suggestedCode !== targetCode) ||
        (suggestions.suggestedCohort && suggestions.suggestedCohort !== targetCohort) ||
        mismatchedClassesCount > 0,
      );

      if (hasUnsynced) {
        setIsConfirmSaveModalOpen(true);
        return;
      }
    }

    try {
      const created = await mutation.mutateAsync({
        classes: targetClassesList.map(({ code: classCode, capacity }) => ({
          capacity: Number(capacity),
          code: classCode.trim().toUpperCase(),
        })),
        code: targetCode,
        description: description.trim(),
        entryCohortCode: `K${targetCohort}`,
        majorCode,
        name: targetName,
      });

      if (canCreateWithDraftCycle) {
        setCreatedProgram(created);
        setIsSuccessModalOpen(true);
      } else {
        notification.success('Đã tạo chương trình KSTN mới.');
        router.push(`/dashboard/programs/${created.id}`);
        router.refresh();
      }
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    }
  }

  const handleApplyAllSuggestions = async () => {
    setIsConfirmSaveModalOpen(false);
    const finalName = (suggestions.suggestedName || name).trim();
    const finalCode = (suggestions.suggestedCode || code).trim().toUpperCase();
    const finalCohort = (suggestions.suggestedCohort || entryCohortNumber).trim();
    const finalClasses = effectiveClasses.map((classItem, index) => ({
      ...classItem,
      code: suggestedClassCodes[index] ?? classItem.code,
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
    handleResetClassCodes();

    await handleSubmit(undefined, true, {
      classes: finalClasses,
      code: finalCode,
      entryCohortNumber: finalCohort,
      name: finalName,
    });
  };

  const handleCreateProgram = () => void handleSubmit();
  const handleCancelSyncModal = () => setIsConfirmSaveModalOpen(false);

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
        totalCapacity,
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

  return {
    autoGeneratedCode,
    autoGeneratedName,
    availableMajors,
    canCreateProgram,
    canCreateWithDraftCycle,
    classCount,
    code,
    createdProgram,
    description,
    editingClassIndex,
    effectiveClasses,
    effectiveCohortNumber,
    effectiveFacultyCode,
    entryCohortNumber,
    error,
    facultyOptions,
    handleApplyAllSuggestions,
    handleAddClass,
    handleCancelSyncModal,
    handleCreateCycleFromModal,
    handleCreateProgram,
    handleEntryCohortChange,
    handleFormatClassCodes,
    handleGoToProgramDetail,
    handleMajorChange,
    handleNameChange,
    handleOpenEditClass,
    handleRemoveClass,
    handleResetClassCodes,
    handleSaveEditClass,
    handleSubmit,
    isClassCodesCustomized,
    isCodeCustomized,
    isConfirmSaveModalOpen,
    isCreatingCycleFromModal,
    isNameCustomized,
    isSubmitting,
    isSuccessModalOpen,
    isSystemAdministrator,
    majorCode,
    name,
    options,
    optionsQuery,
    resetToAutoCode,
    selectedMajor,
    setCustomCode,
    setDescription,
    setEditingClassIndex,
    setEntryCohortNumber,
    setError,
    setFacultyCode,
    setIsConfirmSaveModalOpen,
    setIsSuccessModalOpen,
    setMajorCode,
    setName,
    setTalentedEngineerYear,
    setTempClassCapacity,
    setTempClassCode,
    suggestedClassCodes,
    suggestions,
    talentedEngineerYear,
    tempClassCapacity,
    tempClassCode,
    totalCapacity,
  };
}
