'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';
import { createProgram } from '@/features/programs/api/programs.api';
import {
  programCreationOptionsQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type { MajorOption } from '@/features/programs/types/programs.types';
import { deriveProgramSuggestions } from '@/features/programs/utils/program-sync-suggestions';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

import {
  computeEffectiveFacultyCode,
  createProgramWithDraftCycleAction,
  deriveClassCodePrefix,
  type EffectiveClassItem,
  generateDefaultClassCode,
  validateProgramCreationRules,
} from '../lib/program-create-utils';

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
  const [isCreatingWithDraftCycle, setIsCreatingWithDraftCycle] = useState(false);

  const withDraftCycleRef = useRef(false);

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

  const suggestedClassCodes = useMemo(() => {
    if (classCount < 1 || classCount > 26) {
      return [];
    }
    if (!effectiveClassCodePrefix || !effectiveCohortNumber) {
      return [];
    }
    return Array.from({ length: classCount }, (_, i) =>
      generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i),
    );
  }, [classCount, effectiveClassCodePrefix, effectiveCohortNumber]);

  const effectiveClasses = useMemo<EffectiveClassItem[]>(() => {
    if (classCount < 1 || classCount > 26) {
      return [];
    }
    return Array.from({ length: classCount }, (_, i) => {
      const customClass = customClasses[i];
      return {
        capacity: customClass?.capacity ?? '20',
        code:
          isClassCodesCustomized && customClass?.code
            ? customClass.code
            : generateDefaultClassCode(effectiveClassCodePrefix, effectiveCohortNumber, i),
      };
    });
  }, [
    isClassCodesCustomized,
    customClasses,
    classCount,
    effectiveClassCodePrefix,
    effectiveCohortNumber,
  ]);

  const totalCapacity = useMemo(
    () => effectiveClasses.reduce((total, item) => total + (Number(item.capacity) || 0), 0),
    [effectiveClasses],
  );

  const isSubmitting = mutation.isPending || isCreatingWithDraftCycle;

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

    const nextClasses = effectiveClasses.map((item, idx) => {
      if (idx === editingClassIndex) {
        return {
          capacity: String(cap),
          code: normalized,
        };
      }
      return item;
    });

    setCustomClasses(nextClasses);
    setIsClassCodesCustomized(true);
    setEditingClassIndex(null);
    setError(null);
    notification.success('Đã cập nhật thông tin lớp.');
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
    withDraftCycleParam?: boolean,
  ) {
    if (event) {
      event.preventDefault();
    }
    setError(null);

    const withDraftCycle =
      withDraftCycleParam !== undefined ? withDraftCycleParam : withDraftCycleRef.current;

    const targetName = (overrides?.name ?? name).trim();
    const targetCode = (overrides?.code ?? code).trim().toUpperCase();
    const targetCohort = (overrides?.entryCohortNumber ?? entryCohortNumber).trim();
    const targetClassesList = overrides?.classes ?? effectiveClasses;

    if (!validateBusinessRules()) {
      return;
    }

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
        withDraftCycleRef.current = withDraftCycle;
        setIsConfirmSaveModalOpen(true);
        return;
      }
    }

    try {
      withDraftCycleRef.current = withDraftCycle;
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

      if (withDraftCycle) {
        setIsCreatingWithDraftCycle(true);
        try {
          await createProgramWithDraftCycleAction({
            created,
            queryClient,
            router,
            totalCapacity,
          });
        } finally {
          setIsCreatingWithDraftCycle(false);
        }
      } else {
        notification.success('Đã tạo chương trình KSTN mới.');
        router.push(`/dashboard/programs/${created.id}`);
        router.refresh();
      }
    } catch (cause) {
      setError(getApiErrorMessage(cause));
    } finally {
      withDraftCycleRef.current = false;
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

    await handleSubmit(
      undefined,
      true,
      {
        classes: finalClasses,
        code: finalCode,
        entryCohortNumber: finalCohort,
        name: finalName,
      },
      withDraftCycleRef.current,
    );
  };

  const handleCreateProgram = () => {
    withDraftCycleRef.current = false;
    void handleSubmit(undefined, false, undefined, false);
  };

  const handleCreateWithDraftCycle = () => {
    withDraftCycleRef.current = true;
    void handleSubmit(undefined, false, undefined, true);
  };

  const handleCancelSyncModal = () => {
    withDraftCycleRef.current = false;
    setIsConfirmSaveModalOpen(false);
  };

  return {
    autoGeneratedCode,
    availableMajors,
    canCreateProgram,
    canCreateWithDraftCycle,
    classCount,
    code,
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
    handleCreateProgram,
    handleCreateWithDraftCycle,
    handleFormatClassCodes,
    handleOpenEditClass,
    handleRemoveClass,
    handleResetClassCodes,
    handleSaveEditClass,
    handleSubmit,
    isClassCodesCustomized,
    isCodeCustomized,
    isConfirmSaveModalOpen,
    isCreatingWithDraftCycle,
    isSubmitting,
    isSystemAdministrator,
    majorCode,
    name,
    options,
    optionsQuery,
    resetToAutoCode,
    selectedMajor,
    setDescription,
    setEditingClassIndex,
    setEntryCohortNumber,
    setError,
    setFacultyCode,
    setIsConfirmSaveModalOpen,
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
