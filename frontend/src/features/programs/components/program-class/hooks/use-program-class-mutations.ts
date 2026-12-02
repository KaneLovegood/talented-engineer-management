'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Dispatch, SetStateAction } from 'react';

import {
  decideCycleProposal,
  forwardCycleProposal,
  returnCycleProposalResult,
  submitCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { DecideCycleProposalInput } from '@/features/admission-cycles/types/admission-cycle.types';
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
  setIsForwardModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsRectorModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsRejectModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsReturnResultModalOpen: Dispatch<SetStateAction<boolean>>;
  setIsSubmitProposalModalOpen: Dispatch<SetStateAction<boolean>>;
  setStudentToEdit: Dispatch<SetStateAction<ClassStudent | null>>;
  setStudentToMove: Dispatch<SetStateAction<ClassStudent | null>>;
  setStudentToRemove: Dispatch<SetStateAction<ClassStudent | null>>;
}

/** Encapsulates all proposal approval and student/class enrollment mutations. */
export function useProgramClassMutations({
  classId,
  getTargetCycleId,
  programId,
  setIsAnnounceModalOpen,
  setIsForwardModalOpen,
  setIsRectorModalOpen,
  setIsRejectModalOpen,
  setIsReturnResultModalOpen,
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

  const forwardMutation = useMutation({
    mutationFn: (notes: string) => {
      const targetCycleId = getTargetCycleId();
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để trình.');
      }
      return forwardCycleProposal(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      syncProposalCache(getTargetCycleId(), data);
      notification.success('Phòng Đào tạo đã thẩm định và trình Ban Giám hiệu phê duyệt!');
      setIsForwardModalOpen(false);
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi trình Ban Giám hiệu.' }));
    },
  });

  const decideMutation = useMutation({
    mutationFn: (input: DecideCycleProposalInput) => {
      const targetCycleId = getTargetCycleId();
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để xử lý.');
      }
      return decideCycleProposal(targetCycleId, input);
    },
    onSuccess: (data) => {
      syncProposalCache(getTargetCycleId(), data);
      if (data.proposal.status === 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
        notification.success('Ban Giám hiệu đã có ý kiến và chuyển kết quả về Phòng Đào tạo!');
      } else if (data.proposal.status === 'APPROVED_BY_RECTOR') {
        notification.success('Ban Giám hiệu đã phê duyệt danh sách trúng tuyển!');
      } else {
        notification.success('Đã gửi yêu cầu điều chỉnh lại danh sách.');
      }
      setIsRectorModalOpen(false);
      setIsRejectModalOpen(false);
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi xử lý phê duyệt.' }));
    },
  });

  const returnResultMutation = useMutation({
    mutationFn: (notes: string) => {
      const targetCycleId = getTargetCycleId();
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để trả kết quả.');
      }
      return returnCycleProposalResult(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      syncProposalCache(getTargetCycleId(), data);
      notification.success(
        data.proposal.status === 'APPROVED_BY_RECTOR'
          ? 'Phòng Đào tạo đã trả kết quả phê duyệt cho đơn vị thành công!'
          : 'Phòng Đào tạo đã trả kết quả yêu cầu điều chỉnh cho đơn vị!',
      );
      setIsReturnResultModalOpen(false);
    },
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi trả kết quả cho đơn vị.' }));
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
    decideMutation,
    forwardMutation,
    moveEnrollmentMutation,
    returnResultMutation,
    submitProposalMutation,
    updateStudentMutation,
  };
}
