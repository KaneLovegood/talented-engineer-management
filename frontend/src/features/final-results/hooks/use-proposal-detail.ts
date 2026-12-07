'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import {
  decideCycleProposal,
  forwardCycleProposal,
  getCycleProposal,
  publishCycleProposal,
  returnCycleProposalResult,
  submitCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCycleQueryKeys } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type {
  CycleProposalCandidate,
  DecideCycleProposalInput,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  programClassesQueryOptions,
  programDetailQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export function useProposalDetail(cycleId: string) {
  const queryClient = useQueryClient();
  const { canRead, hasAnyPermission, hasPermission, user } = useRbac();
  const canReadPrograms = canRead('PROGRAM');

  const roleCodes = user?.roleCodes ?? [];
  const isStudent = roleCodes.includes('STUDENT');
  const isSystemAdmin = roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const hasApprovePermission =
    isSystemAdmin || hasAnyPermission('PROPOSAL_APPROVE', 'PROGRAM_APPROVE');
  const isSchoolLeadership =
    isSystemAdmin || (roleCodes.includes('SCHOOL_LEADERSHIP') && hasApprovePermission);
  const isAcademicAffairs =
    isSystemAdmin || (!roleCodes.includes('SCHOOL_LEADERSHIP') && hasApprovePermission);

  const proposalQuery = useQuery({
    enabled: Boolean(cycleId),
    queryFn: () => getCycleProposal(cycleId),
    queryKey: ['program-cycles', cycleId, 'proposal'],
  });

  const proposalDetail = proposalQuery.data ?? null;
  const programId = proposalDetail?.cycle.programId ?? '';
  const proposalStatus = proposalDetail?.proposal.status ?? 'DRAFT';

  const programQuery = useQuery({
    ...programDetailQueryOptions(programId),
    enabled: Boolean(programId) && canReadPrograms,
  });

  const classesQuery = useQuery({
    ...programClassesQueryOptions(programId),
    enabled: Boolean(programId) && canReadPrograms,
  });

  const primaryClassId = useMemo(() => {
    const candidateClassId = proposalDetail?.candidates.find((c) => c.classId)?.classId;
    if (candidateClassId) {
      return candidateClassId;
    }
    const classes = classesQuery.data ?? [];
    return (classes.find((c) => c.memberCount > 0) ?? classes[0])?.id ?? null;
  }, [classesQuery.data, proposalDetail?.candidates]);

  const currentClass = useMemo(() => {
    const classes = classesQuery.data ?? [];
    if (primaryClassId) {
      return classes.find((c) => c.id === primaryClassId) ?? null;
    }
    return classes[0] ?? null;
  }, [classesQuery.data, primaryClassId]);

  const canSubmitProposal = useMemo(() => {
    if (!user || isStudent) {
      return false;
    }
    if (isSystemAdmin) {
      return true;
    }
    return (
      hasPermission('PROPOSAL_CREATE') &&
      (roleCodes.includes('MAJOR_HEAD') ||
        roleCodes.includes('KSTN_PROGRAM_COORDINATOR') ||
        roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE'))
    );
  }, [hasPermission, isStudent, isSystemAdmin, roleCodes, user]);

  const canActAsAcademicAffairs = isSystemAdmin || (isAcademicAffairs && !isSchoolLeadership);
  const canActAsRector = isSchoolLeadership;

  const canForward =
    !isStudent && canActAsAcademicAffairs && proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS';
  const canRectorDecide = !isStudent && canActAsRector && proposalStatus === 'SUBMITTED_TO_RECTOR';
  const canReturnResult =
    !isStudent && canActAsAcademicAffairs && proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN';
  const canResubmit = !isStudent && canSubmitProposal && proposalStatus === 'REJECTED';
  const isProposalPublished = Boolean(
    proposalDetail?.proposal.publishedAt || proposalDetail?.cycle.publishedAt,
  );
  const canPublishProposal =
    !isStudent &&
    (canSubmitProposal || canActAsAcademicAffairs || isSystemAdmin) &&
    proposalStatus === 'APPROVED_BY_RECTOR' &&
    !isProposalPublished;

  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);
  const [isReturnResultModalOpen, setIsReturnResultModalOpen] = useState(false);
  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);
  const [isPaperFullscreenOpen, setIsPaperFullscreenOpen] = useState(false);
  const [inspectCandidate, setInspectCandidate] = useState<CycleProposalCandidate | null>(null);

  const syncProposalCache = (data: unknown) => {
    queryClient.setQueryData(['program-cycles', cycleId, 'proposal'], data);
    void queryClient.invalidateQueries({ queryKey: ['program-cycles', cycleId, 'proposal'] });
    void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
    void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
  };

  const forwardMutation = useMutation({
    mutationFn: (notes: string) => forwardCycleProposal(cycleId, { notes }),
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi trình Ban Giám hiệu.' }));
    },
    onSuccess: (data) => {
      syncProposalCache(data);
      notification.success('Phòng Đào tạo đã duyệt và trình Ban Giám hiệu phê duyệt!');
      setIsForwardModalOpen(false);
    },
  });

  const decideMutation = useMutation({
    mutationFn: (input: DecideCycleProposalInput) => decideCycleProposal(cycleId, input),
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi xử lý phê duyệt.' }));
    },
    onSuccess: (data) => {
      syncProposalCache(data);
      if (data.proposal.status === 'WAITING_ACADEMIC_AFFAIRS_RETURN') {
        notification.success('Ban Giám hiệu đã có ý kiến và chuyển kết quả về Phòng Đào tạo!');
      } else if (data.proposal.status === 'APPROVED_BY_RECTOR') {
        notification.success('Ban Giám hiệu đã phê duyệt danh sách trúng tuyển!');
      } else {
        notification.success('Đã gửi yêu cầu điều chỉnh lại danh sách.');
      }
      setIsForwardModalOpen(false);
      setIsRectorModalOpen(false);
    },
  });

  const returnResultMutation = useMutation({
    mutationFn: (notes: string) => returnCycleProposalResult(cycleId, { notes }),
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi trả kết quả cho đơn vị.' }));
    },
    onSuccess: (data) => {
      syncProposalCache(data);
      notification.success(
        data.proposal.status === 'APPROVED_BY_RECTOR'
          ? 'Phòng Đào tạo đã trả kết quả phê duyệt cho đơn vị thành công!'
          : 'Phòng Đào tạo đã trả kết quả yêu cầu điều chỉnh cho đơn vị!',
      );
      setIsReturnResultModalOpen(false);
    },
  });

  const submitProposalMutation = useMutation({
    mutationFn: (notes: string) => submitCycleProposal(cycleId, { notes }),
    onError: (err) => {
      notification.error(getApiErrorMessage(err, { fallback: 'Lỗi khi gửi lên Phòng Đào tạo.' }));
    },
    onSuccess: (data) => {
      syncProposalCache(data);
      notification.success('Đã gửi lại danh sách lên Phòng Đào tạo!');
      setIsSubmitProposalModalOpen(false);
    },
  });

  const publishProposalMutation = useMutation({
    mutationFn: () => publishCycleProposal(cycleId),
    onError: (err) => {
      notification.error(
        getApiErrorMessage(err, { fallback: 'Lỗi khi công bố kết quả trúng tuyển.' }),
      );
    },
    onSuccess: (data) => {
      syncProposalCache(data);
      notification.success('Đã công bố chính thức kết quả trúng tuyển của đợt xét tuyển!');
    },
  });

  return {
    canForward,
    canPublishProposal,
    canRectorDecide,
    canResubmit,
    canReturnResult,
    canSubmitProposal,
    currentClass,
    decideMutation,
    forwardMutation,
    inspectCandidate,
    isAcademicAffairs,
    isForwardModalOpen,
    isPaperFullscreenOpen,
    isProposalPublished,
    isRectorModalOpen,
    isReturnResultModalOpen,
    isSchoolLeadership,
    isStudent,
    isSubmitProposalModalOpen,
    isSystemAdmin,
    primaryClassId,
    program: programQuery.data ?? null,
    programId,
    proposalDetail,
    proposalQuery,
    proposalStatus,
    publishProposalMutation,
    returnResultMutation,
    setInspectCandidate,
    setIsForwardModalOpen,
    setIsPaperFullscreenOpen,
    setIsRectorModalOpen,
    setIsReturnResultModalOpen,
    setIsSubmitProposalModalOpen,
    submitProposalMutation,
  };
}
