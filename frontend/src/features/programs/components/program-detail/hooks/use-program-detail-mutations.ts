'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { submitCycleProposal } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  createProgramClass,
  deleteProgram,
  deleteProgramClass,
  updateProgram,
  updateProgramClass,
  updateProgramStatus,
} from '@/features/programs/api/programs.api';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type {
  CreateProgramClassInput,
  ProgramClass,
  UpdateProgramClassInput,
  UpdateProgramInput,
} from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface UseProgramDetailMutationsArgs {
  isSystemAdmin: boolean;
  programId: string;
  targetCycleId?: string;
}

// Mutations chương trình / lớp / đề xuất trúng tuyển + state modal,
// tách từ program-detail-view.tsx (không đổi logic).
export function useProgramDetailMutations({
  isSystemAdmin,
  programId,
  targetCycleId,
}: UseProgramDetailMutationsArgs) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);

  const submitProposalMutation = useMutation({
    mutationFn: (notes: string) => {
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để gửi.');
      }
      return submitCycleProposal(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      if (targetCycleId) {
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
      }
      void queryClient.invalidateQueries({
        queryKey: admissionCycleQueryKeys.all,
      });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã gửi danh sách sinh viên toàn chương trình lên Phòng Đào tạo!');
      setIsSubmitProposalModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi gửi lên Phòng Đào tạo.');
    },
  });

  // Dialog states for Delete program
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteAdminReason, setDeleteAdminReason] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Dialog states for Add / Edit / Delete class
  const [isAddClassModalOpen, setIsAddClassModalOpen] = useState(false);
  const [newClassCode, setNewClassCode] = useState('');
  const [newClassCapacity, setNewClassCapacity] = useState('20');
  const [classToEdit, setClassToEdit] = useState<ProgramClass | null>(null);
  const [classToDelete, setClassToDelete] = useState<ProgramClass | null>(null);

  const updateProgramMutation = useMutation({
    mutationFn: (input: UpdateProgramInput) => updateProgram(programId, input),
  });

  const statusMutation = useMutation({
    mutationFn: (newStatus: 'ACTIVE' | 'INACTIVE') => updateProgramStatus(programId, newStatus),
    onSuccess: (_, newStatus) => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success(
        newStatus === 'ACTIVE'
          ? 'Đã kích hoạt chương trình thành công.'
          : 'Đã tạm dừng chương trình thành công.',
      );
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể cập nhật trạng thái chương trình.' }),
      );
    },
  });

  const createClassMutation = useMutation({
    mutationFn: (input: CreateProgramClassInput) => createProgramClass(programId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã tạo lớp KSTN mới thành công.');
      setIsAddClassModalOpen(false);
      setNewClassCode('');
      setNewClassCapacity('20');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể tạo lớp mới.' }));
    },
  });

  const updateClassMutation = useMutation({
    mutationFn: (input: { classId: string; data: UpdateProgramClassInput }) =>
      updateProgramClass(programId, input.classId, input.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã cập nhật thông tin lớp.');
      setClassToEdit(null);
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể cập nhật lớp.' }));
    },
  });

  const deleteClassMutation = useMutation({
    mutationFn: (input: { classId: string; reason?: string }) =>
      deleteProgramClass(programId, input.classId, input.reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã xóa lớp thành công.');
      setClassToDelete(null);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, {
          fallback: 'Không thể xóa lớp. Vui lòng đảm bảo lớp không còn sinh viên.',
        }),
      );
    },
  });

  const deleteProgramMutation = useMutation({
    mutationFn: () =>
      deleteProgram(
        programId,
        deletePassword,
        isSystemAdmin ? deleteAdminReason.trim() : undefined,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã xóa chương trình thành công.');
      setIsDeleteModalOpen(false);
      router.push('/dashboard/programs');
    },
    onError: (error) => {
      const msg = getApiErrorMessage(error, { fallback: 'Không thể xóa chương trình.' });
      setDeleteError(msg);
      notification.error(msg);
    },
  });

  return {
    classToDelete,
    classToEdit,
    createClassMutation,
    deleteAdminReason,
    deleteClassMutation,
    deleteError,
    deletePassword,
    deleteProgramMutation,
    isAddClassModalOpen,
    isDeleteModalOpen,
    isSubmitProposalModalOpen,
    newClassCapacity,
    newClassCode,
    setClassToDelete,
    setClassToEdit,
    setDeleteAdminReason,
    setDeleteError,
    setDeletePassword,
    setIsAddClassModalOpen,
    setIsDeleteModalOpen,
    setIsSubmitProposalModalOpen,
    setNewClassCapacity,
    setNewClassCode,
    statusMutation,
    submitProposalMutation,
    updateClassMutation,
    updateProgramMutation,
  };
}

export type ProgramDetailMutations = ReturnType<typeof useProgramDetailMutations>;
