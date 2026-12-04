'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Dispatch, SetStateAction } from 'react';

import { submitCycleProposal } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import {
  announceProgramClass,
  moveEnrollmentClass,
  updateClassStudent,
} from '@/features/programs/api/programs.api';
import { programQueryKeys } from '@/features/programs/hooks/programs.queries';
import type {
  ClassStudent,
  MoveEnrollmentInput,
  UpdateClassStudentInput,
} from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

interface UseProgramClassMutationsParams {
  classId: string;
  getTargetCycleId: () => string | undefined;
  programId: string;
  setIsAnnounceModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsSubmitProposalModalOpen: Dispatch<SetStateAction<boolean>>;
  setStudentToEdit: Dispatch<SetStateAction<ClassStudent | null>>;
  setStudentToMove: Dispatch<SetStateAction<ClassStudent | null>>;
  setStudentToRemove: Dispatch<SetStateAction<ClassStudent | null>>;
}

/** Encapsulates class roster, proposal submission, and enrollment mutations. */
export function useProgramClassMutations({
  classId,
  getTargetCycleId,
  programId,
  setIsAnnounceModalOpen,
  setIsSubmitProposalModalOpen,
  setStudentToEdit,
  setStudentToMove,
  setStudentToRemove,
}: UseProgramClassMutationsParams) {
  const queryClient = useQueryClient();

  const syncProposalCache = (targetCycleId: string | undefined, data: unknown) => {
    if (targetCycleId) {
      queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', targetCycleId, 'proposal'],
      });
    }
    void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
    void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
  };

  const submitProposalMutation = useMutation({
    mutationFn: (notes: string) => {
      const targetCycleId = getTargetCycleId();
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để gửi.');
      }
      return submitCycleProposal(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      syncProposalCache(getTargetCycleId(), data);
      notification.success('Đã gửi danh sách sinh viên toàn chương trình lên Phòng Đào tạo!');
      setIsSubmitProposalModalOpen(false);
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi gửi lên Phòng Đào tạo.' }));
    },
  });

  const updateStudentMutation = useMutation({
    mutationFn: (input: { data: UpdateClassStudentInput; studentId: string }) =>
      updateClassStudent(programId, classId, input.studentId, input.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: programQueryKeys.classStudents(programId, classId),
      });
      notification.success('Đã cập nhật thông tin sinh viên.');
      setStudentToEdit(null);
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể cập nhật sinh viên.' }));
    },
  });

  const moveEnrollmentMutation = useMutation({
    mutationFn: (input: { enrollmentId: string; payload: MoveEnrollmentInput }) =>
      moveEnrollmentClass(programId, input.enrollmentId, input.payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({
        queryKey: programQueryKeys.classStudents(programId, classId),
      });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications'] });
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã cập nhật lớp cho sinh viên.');
      setStudentToMove(null);
      setStudentToRemove(null);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể chuyển/bỏ lớp cho sinh viên.' }),
      );
    },
  });

  const announceMutation = useMutation({
    mutationFn: () => announceProgramClass(programId, classId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      notification.success(
        'Đã chốt danh sách và gửi thông báo tới toàn bộ sinh viên trong lớp thành công.',
      );
      setIsAnnounceModalOpen(false);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể chốt danh sách và gửi thông báo.' }),
      );
    },
  });

  return {
    announceMutation,
    moveEnrollmentMutation,
    submitProposalMutation,
    updateStudentMutation,
  };
}
