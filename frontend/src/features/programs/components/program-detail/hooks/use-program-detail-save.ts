'use client';

import { useQueryClient } from '@tanstack/react-query';
import type { FormEvent } from 'react';

import { deriveNextClassCode } from '@/features/programs/components/program-detail/lib/program-detail-helpers';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type { ProgramClass, UpdateProgramInput } from '@/features/programs/types/programs.types';
import type { ProgramSyncSuggestions } from '@/features/programs/utils/program-sync-suggestions';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface UseProgramDetailSaveArgs {
  classes: ProgramClass[];
  code: string;
  createClassMutation: {
    mutate: (input: { adminReason?: string; capacity: number; code: string; name: string }) => void;
  };
  description: string;
  entryCohortNumber: string;
  hasEnrolledStudents?: boolean;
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
  classes,
  code,
  createClassMutation,
  description,
  entryCohortNumber,
  hasEnrolledStudents = false,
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
      const updates = suggestions.mismatchedClasses.map((item) =>
        updateClassMutation.mutateAsync({
          classId: item.id,
          data: { code: item.suggestedCode },
        }),
      );
      await Promise.all(updates);
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã đồng bộ lại mã các lớp theo chuẩn KSTN.');
    } catch (err) {
      notification.error(
        getApiErrorMessage(err, { fallback: 'Có lỗi xảy ra khi đồng bộ mã lớp.' }),
      );
    } finally {
      setIsSyncingClasses(false);
    }
  };

  const handleOpenAddClassModal = () => {
    const nextCode = deriveNextClassCode(program, classes);
    setNewClassCode(nextCode);
    setNewClassCapacity('20');
    setIsAddClassModalOpen(true);
  };

  const openEditClassModal = (cls: ProgramClass) => {
    setClassToEdit(cls);
  };

  const handleAddClassSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newClassCode.trim()) {
      notification.error('Vui lòng nhập mã lớp.');
      return;
    }

    const cap = Number(newClassCapacity);
    if (!Number.isInteger(cap) || cap < 1) {
      notification.error('Sĩ số tối đa phải là số nguyên dương.');
      return;
    }

    createClassMutation.mutate({
      capacity: cap,
      code: newClassCode.trim().toUpperCase(),
      name: newClassCode.trim().toUpperCase(),
    });
  };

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

    const canEditCoreFields = !hasEnrolledStudents;

    if (canEditCoreFields && (!targetCohort || !/^[1-9][0-9]*$/.test(targetCohort))) {
      setFormError('Vui lòng nhập khóa áp dụng hợp lệ (số nguyên dương).');
      return;
    }

    if (!skipSuggestionCheck) {
      const hasUnsynced = Boolean(
        (suggestions.suggestedName && suggestions.suggestedName !== trimmedName) ||
        (canEditCoreFields &&
          suggestions.suggestedCode &&
          suggestions.suggestedCode !== trimmedCode) ||
        (canEditCoreFields &&
          suggestions.suggestedCohort &&
          suggestions.suggestedCohort !== targetCohort) ||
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
      // 1. Update Program Info (allowing core fields if no enrolled students)
      const updateInput: UpdateProgramInput = {
        description: description.trim(),
        name: trimmedName,
        ...(canEditCoreFields ? { code: trimmedCode } : {}),
        ...(canEditCoreFields && targetCohort ? { entryCohortCode: `K${targetCohort}` } : {}),
        ...(parsedYear !== null ? { talentedEngineerYear: parsedYear } : {}),
      };

      if (isSystemAdmin && canEditCoreFields) {
        if (selectedFacultyCode) {
          updateInput.facultyCode = selectedFacultyCode;
        }
        if (selectedMajorCode) {
          updateInput.majorCode = selectedMajorCode;
        }
      }

      await updateProgramMutation.mutateAsync(updateInput);

      await queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      await queryClient.invalidateQueries({ queryKey: programQueryKeys.list() });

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
