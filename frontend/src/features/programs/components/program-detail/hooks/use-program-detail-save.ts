'use client';

import { useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';

import { deriveNextClassCode } from '@/features/programs/components/program-detail/lib/program-detail-helpers';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type { ProgramClass, UpdateProgramInput } from '@/features/programs/types/programs.types';
import type { ProgramSyncSuggestions } from '@/features/programs/utils/program-sync-suggestions';
import { assignCoordinatorDelegation } from '@/features/users/api/users.api';
import { usersQueryKeys } from '@/features/users/hooks/users.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface UseProgramDetailSaveArgs {
  assignedCoordinatorIds: string[];
  assignedCoordinators: Array<{ id: string }>;
  classes: ProgramClass[];
  code: string;
  coordinatorsData?: Array<{ id: string; programIds?: string[] }>;
  createClassMutation: {
    mutate: (input: { adminReason?: string; capacity: number; code: string; name: string }) => void;
  };
  description: string;
  entryCohortNumber: string;
  isActive: boolean | undefined;
  isDraft: boolean;
  isEditing: boolean;
  isSaving: boolean;
  isSystemAdmin: boolean;
  name: string;
  newClassCapacity: string;
  newClassCode: string;
  program: any;
  programId: string;
  selectedFacultyCode: string;
  selectedMajorCode: string;
  setClassToEdit: (value: any) => void;
  setFormError: (value: string | null) => void;
  setIsAddClassModalOpen: (value: boolean) => void;
  setIsConfirmSaveModalOpen: (value: boolean) => void;
  setIsEditing: (value: boolean) => void;
  setIsSaving: (value: boolean) => void;
  setIsSyncingClasses: (value: boolean) => void;
  setNewClassCapacity: (value: string) => void;
  setNewClassCode: (value: string) => void;
  suggestions: ProgramSyncSuggestions;
  talentedEngineerYear: string;
  updateClassMutation: {
    mutateAsync: (input: { classId: string; data: Record<string, unknown> }) => Promise<unknown>;
  };
  updateProgramMutation: {
    mutateAsync: (input: UpdateProgramInput) => Promise<unknown>;
  };
}

// Lưu chương trình + đồng bộ lớp + thêm lớp, tách từ program-detail-view.tsx.
export function useProgramDetailSave({
  assignedCoordinatorIds,
  assignedCoordinators,
  classes,
  code,
  coordinatorsData,
  createClassMutation,
  description,
  entryCohortNumber,
  isActive,
  isDraft,
  isEditing,
  isSaving,
  isSystemAdmin,
  name,
  newClassCapacity,
  newClassCode,
  program,
  programId,
  selectedFacultyCode,
  selectedMajorCode,
  setClassToEdit,
  setFormError,
  setIsAddClassModalOpen,
  setIsConfirmSaveModalOpen,
  setIsEditing,
  setIsSaving,
  setIsSyncingClasses,
  setNewClassCapacity,
  setNewClassCode,
  suggestions,
  talentedEngineerYear,
  updateClassMutation,
  updateProgramMutation,
}: UseProgramDetailSaveArgs) {
  const queryClient = useQueryClient();

  const handleSyncAllClassCodes = async () => {
    if (!suggestions.mismatchedClasses?.length) {
      return;
    }
    setIsSyncingClasses(true);
    try {
      await Promise.all(
        suggestions.mismatchedClasses.map((cls) =>
          updateClassMutation.mutateAsync({
            classId: cls.id,
            data: {
              adminReason: isSystemAdmin ? 'Đồng bộ mã lớp theo khóa' : undefined,
              code: cls.suggestedCode,
              name: cls.suggestedCode,
            },
          }),
        ),
      );
      notification.success(
        `Đã đồng bộ mã ${suggestions.mismatchedClasses.length} lớp học theo khóa.`,
      );
    } catch (err) {
      notification.error(getApiErrorMessage(err, { fallback: 'Không thể đồng bộ mã lớp.' }));
    } finally {
      setIsSyncingClasses(false);
    }
  };

  function handleOpenAddClassModal() {
    if (!program) {
      return;
    }
    const nextCode = deriveNextClassCode(program, classes);
    setNewClassCode(nextCode);
    setNewClassCapacity('20');
    setIsAddClassModalOpen(true);
  }

  function handleAddClassSubmit(e: FormEvent) {
    e.preventDefault();
    if (!newClassCode.trim()) {
      notification.error('Vui lòng nhập mã lớp.');
      return;
    }
    const capacity = Number(newClassCapacity);
    if (!newClassCapacity.trim() || !Number.isInteger(capacity) || capacity < 1) {
      notification.error('Sĩ số tối đa phải là số nguyên dương.');
      return;
    }
    createClassMutation.mutate({
      adminReason: isSystemAdmin ? 'Add class via edit form' : undefined,
      capacity,
      code: newClassCode.trim().toUpperCase(),
      name: newClassCode.trim().toUpperCase(),
    });
  }

  function openEditClassModal(cls: { id: string }) {
    setClassToEdit(cls);
  }

  async function handleSaveProgram(
    e?: FormEvent,
    skipSuggestionCheck = false,
    overrides?: {
      name?: string;
      code?: string;
      entryCohortNumber?: string;
    },
  ) {
    if (e) {
      e.preventDefault();
    }
    if (!isEditing || isSaving) {
      return;
    }
    setFormError(null);

    const trimmedName = (overrides?.name ?? name).trim();
    const trimmedCode = (overrides?.code ?? code).trim().toUpperCase();
    const targetCohort = (overrides?.entryCohortNumber ?? entryCohortNumber).trim();
    const parsedYear = talentedEngineerYear.trim()
      ? parseInt(talentedEngineerYear.trim(), 10)
      : null;

    if (!trimmedName) {
      setFormError('Vui lòng nhập tên chương trình.');
      return;
    }

    if (!trimmedCode) {
      setFormError('Vui lòng nhập mã chương trình.');
      return;
    }

    if (isDraft && (!targetCohort || !/^[1-9][0-9]*$/.test(targetCohort))) {
      setFormError('Vui lòng nhập khóa áp dụng hợp lệ (số nguyên dương).');
      return;
    }

    if (!skipSuggestionCheck) {
      const hasUnsynced = Boolean(
        (suggestions.suggestedName && suggestions.suggestedName !== trimmedName) ||
        (suggestions.suggestedCode && suggestions.suggestedCode !== trimmedCode) ||
        (isDraft && suggestions.suggestedCohort && suggestions.suggestedCohort !== targetCohort) ||
        (suggestions.mismatchedClasses && suggestions.mismatchedClasses.length > 0),
      );

      if (hasUnsynced) {
        setIsConfirmSaveModalOpen(true);
        return;
      }
    }

    if (parsedYear !== null && (isNaN(parsedYear) || parsedYear <= 0 || parsedYear > 10)) {
      setFormError('Năm KSTN phải từ 1 đến 10.');
      return;
    }

    setIsSaving(true);

    try {
      // 1. Update Program Info (including cohort if draft, and year)
      const updateInput: UpdateProgramInput = {
        description: description.trim(),
        name: trimmedName,
        ...(!isActive ? { code: trimmedCode } : {}),
        ...(isDraft && targetCohort ? { entryCohortCode: `K${targetCohort}` } : {}),
        ...(parsedYear !== null ? { talentedEngineerYear: parsedYear } : {}),
      };

      if (isSystemAdmin && !isActive) {
        if (selectedFacultyCode) {
          updateInput.facultyCode = selectedFacultyCode;
        }
        if (selectedMajorCode) {
          updateInput.majorCode = selectedMajorCode;
        }
      }

      await updateProgramMutation.mutateAsync(updateInput);

      // 3. Sync Coordinators delegation
      const initialCoordIds = assignedCoordinators.map((c) => c.id);
      const addedCoordIds = assignedCoordinatorIds.filter((id) => !initialCoordIds.includes(id));
      const removedCoordIds = initialCoordIds.filter((id) => !assignedCoordinatorIds.includes(id));

      if (addedCoordIds.length > 0 || removedCoordIds.length > 0) {
        const promises = [
          ...addedCoordIds.map(async (coordId) => {
            const coord = coordinatorsData?.find((c) => c.id === coordId);
            const currentProgramIds = coord?.programIds ?? [];
            await assignCoordinatorDelegation(coordId, {
              programIds: Array.from(new Set([...currentProgramIds, programId])),
            });
          }),
          ...removedCoordIds.map(async (coordId) => {
            const coord = coordinatorsData?.find((c) => c.id === coordId);
            const currentProgramIds = coord?.programIds ?? [];
            await assignCoordinatorDelegation(coordId, {
              programIds: currentProgramIds.filter((id) => id !== programId),
            });
          }),
        ];
        await Promise.allSettled(promises);
      }

      await queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.list() });
      await queryClient.invalidateQueries({ queryKey: usersQueryKeys.coordinators() });

      notification.success('Đã cập nhật chương trình thành công.');
      setIsEditing(false);
    } catch (err) {
      setFormError(getApiErrorMessage(err, { fallback: 'Không thể cập nhật chương trình.' }));
    } finally {
      setIsSaving(false);
    }
  }

  return {
    handleAddClassSubmit,
    handleOpenAddClassModal,
    handleSaveProgram,
    handleSyncAllClassCodes,
    openEditClassModal,
  };
}

export type ProgramDetailSave = ReturnType<typeof useProgramDetailSave>;
