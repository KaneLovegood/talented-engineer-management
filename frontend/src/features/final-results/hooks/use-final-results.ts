import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import {
  decideCycleProposal,
  forwardCycleProposal,
  getCycleProposal,
  publishCycleProposal,
  returnCycleProposalResult,
} from '@/features/admission-cycles/api/admission-cycles.api';
import type {
  CycleProposalDetail,
  CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { notification } from '@/lib/notification';

export type ProposalQueueTab = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface CandidateModalState {
  id: string;
  tab: 'LETTER' | 'CRITERIA';
}

export function useFinalResults(initialCycleId?: string) {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, hasPermission } = useRbac();

  // Load available cycles
  const cyclesQuery = useQuery({
    queryKey: ['program-cycles', 'list-for-final-results'],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await apiClient.get<any>('/program-cycles', { params: { limit: 100 } });
      return Array.isArray(res.data) ? res.data : (res.data.items ?? []);
    },
  });

  const availableCycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);

  // If a specific cycle was requested via prop or query param, show it directly;
  // otherwise default to empty to display the proposals queue.
  const defaultCycleId = initialCycleId || searchParams.get('cycleId') || '';
  const [selectedCycleId, setSelectedCycleId] = useState<string>(defaultCycleId);

  // Sync if prop/param changes
  useEffect(() => {
    const target = initialCycleId || searchParams.get('cycleId') || '';
    if (target) {
      setSelectedCycleId(target);
    }
  }, [initialCycleId, searchParams]);

  // Filter cycles that have submitted proposals (status !== 'DRAFT')
  const submittedProposals = useMemo(() => {
    return availableCycles.filter((c: any) => c.proposal?.status && c.proposal.status !== 'DRAFT');
  }, [availableCycles]);

  // Queue Tabs
  const [queueTab, setQueueTab] = useState<ProposalQueueTab>('ALL');
  const [proposalSearchTerm, setProposalSearchTerm] = useState('');
  const [proposalProgramFilter, setProposalProgramFilter] = useState('ALL');

  // Candidate detail filters
  const [searchTerm, setSearchTerm] = useState('');
  const [candidateClassFilter, setCandidateClassFilter] = useState('ALL');
  const [candidateMajorFilter, setCandidateMajorFilter] = useState('ALL');

  const availableProposalPrograms = useMemo(() => {
    const set = new Set<string>();
    for (const c of submittedProposals) {
      const name = c.program?.name || c.programName;
      if (name) {
        set.add(name);
      }
    }
    return Array.from(set).sort();
  }, [submittedProposals]);

  const pendingCount = useMemo(() => {
    return submittedProposals.filter(
      (c: any) =>
        c.proposal?.status === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' ||
        c.proposal?.status === 'SUBMITTED_TO_RECTOR' ||
        c.proposal?.status === 'WAITING_ACADEMIC_AFFAIRS_RETURN',
    ).length;
  }, [submittedProposals]);

  const approvedCount = useMemo(() => {
    return submittedProposals.filter((c: any) => c.proposal?.status === 'APPROVED_BY_RECTOR')
      .length;
  }, [submittedProposals]);

  const rejectedCount = useMemo(() => {
    return submittedProposals.filter((c: any) => c.proposal?.status === 'REJECTED').length;
  }, [submittedProposals]);

  const filteredSubmittedProposals = useMemo(() => {
    return submittedProposals.filter((c: any) => {
      const status = c.proposal?.status;
      if (queueTab === 'PENDING') {
        if (
          status !== 'SUBMITTED_TO_ACADEMIC_AFFAIRS' &&
          status !== 'SUBMITTED_TO_RECTOR' &&
          status !== 'WAITING_ACADEMIC_AFFAIRS_RETURN'
        ) {
          return false;
        }
      } else if (queueTab === 'APPROVED') {
        if (status !== 'APPROVED_BY_RECTOR') {
          return false;
        }
      } else if (queueTab === 'REJECTED') {
        if (status !== 'REJECTED') {
          return false;
        }
      }

      const progName = c.program?.name || c.programName || '';
      if (proposalProgramFilter !== 'ALL' && progName !== proposalProgramFilter) {
        return false;
      }

      if (proposalSearchTerm.trim()) {
        const q = proposalSearchTerm.toLowerCase().trim();
        const cycleName = (c.name || '').toLowerCase();
        const year = (c.academicYear || '').toLowerCase();
        const prog = progName.toLowerCase();
        const submitter = (c.proposal?.submittedBy || '').toLowerCase();
        if (
          !cycleName.includes(q) &&
          !year.includes(q) &&
          !prog.includes(q) &&
          !submitter.includes(q)
        ) {
          return false;
        }
      }

      return true;
    });
  }, [submittedProposals, queueTab, proposalProgramFilter, proposalSearchTerm]);

  // Query proposal details for selected cycle
  const proposalQuery = useQuery({
    enabled: Boolean(selectedCycleId),
    placeholderData: keepPreviousData,
    queryKey: ['program-cycles', selectedCycleId, 'proposal'],
    queryFn: () => getCycleProposal(selectedCycleId),
  });

  const detail: CycleProposalDetail | undefined = proposalQuery.data;

  // Modals state
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isReturnResultModalOpen, setIsReturnResultModalOpen] = useState(false);

  // Custom Notes editing & persistence
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const [editingNoteCandidateId, setEditingNoteCandidateId] = useState<string | null>(null);
  const [tempNoteText, setTempNoteText] = useState('');

  useEffect(() => {
    if (!selectedCycleId) {
      return;
    }
    try {
      const saved = localStorage.getItem(`cycle_proposal_notes_${selectedCycleId}`);
      if (saved) {
        setCustomNotes(JSON.parse(saved));
      } else {
        setCustomNotes({});
      }
    } catch {
      setCustomNotes({});
    }
  }, [selectedCycleId]);

  const handleSaveNote = (candidateId: string, text: string) => {
    const trimmed = text.trim();
    setCustomNotes((prev) => {
      const updated = { ...prev, [candidateId]: trimmed };
      try {
        localStorage.setItem(`cycle_proposal_notes_${selectedCycleId}`, JSON.stringify(updated));
      } catch {
        // ignore localStorage errors
      }
      return updated;
    });
    setEditingNoteCandidateId(null);
  };

  // Candidate Application Modal
  const [selectedCandidateModal, setSelectedCandidateModal] = useState<CandidateModalState | null>(
    null,
  );

  const handleOpenApplicationForm = (
    candidateId: string,
    tab: 'LETTER' | 'CRITERIA' = 'LETTER',
  ) => {
    setSelectedCandidateModal({ id: candidateId, tab });
  };

  // User roles check
  const roleCodes = user?.roleCodes ?? [];
  const isSchoolLeadership = roleCodes.includes('SCHOOL_LEADERSHIP') || isSystemAdmin;
  const isAcademicAffairs =
    roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
    hasPermission('PROGRAM_APPROVE') ||
    isSystemAdmin;
  const isFacultyRole =
    roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') ||
    roleCodes.includes('MAJOR_HEAD') ||
    roleCodes.includes('KSTN_PROGRAM_COORDINATOR') ||
    isSystemAdmin;

  // Mutations
  const forwardMutation = useMutation({
    mutationFn: (notes: string) => forwardCycleProposal(selectedCycleId, { notes }),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', 'list-for-final-results'],
      });
      notification.success('Phòng Đào tạo đã xác nhận thẩm định và trình Ban Giám hiệu!');
      setIsForwardModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi trình Ban Giám hiệu.');
    },
  });

  const decideMutation = useMutation({
    mutationFn: (input: any) => decideCycleProposal(selectedCycleId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', 'list-for-final-results'],
      });
      notification.success(
        data.proposal.status === 'WAITING_ACADEMIC_AFFAIRS_RETURN'
          ? 'Ban Giám hiệu đã có ý kiến và chuyển kết quả về Phòng Đào tạo!'
          : data.proposal.status === 'APPROVED_BY_RECTOR'
            ? 'Ban Giám hiệu đã phê duyệt danh sách trúng tuyển!'
            : 'Đã gửi yêu cầu điều chỉnh lại danh sách.',
      );
      setIsRectorModalOpen(false);
      setIsRejectModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi xử lý phê duyệt.');
    },
  });

  const returnResultMutation = useMutation({
    mutationFn: (notes: string) => returnCycleProposalResult(selectedCycleId, { notes }),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', 'list-for-final-results'],
      });
      notification.success(
        data.proposal.status === 'APPROVED_BY_RECTOR'
          ? 'Phòng Đào tạo đã trả kết quả phê duyệt cho đơn vị thành công!'
          : 'Phòng Đào tạo đã trả kết quả yêu cầu điều chỉnh cho đơn vị!',
      );
      setIsReturnResultModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi trả kết quả cho đơn vị.');
    },
  });

  const publishMutation = useMutation({
    mutationFn: () => publishCycleProposal(selectedCycleId),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', 'list-for-final-results'],
      });
      notification.success(
        'Đã công bố Quyết định và kết quả trúng tuyển chính thức cho sinh viên!',
      );
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi công bố kết quả.');
    },
  });

  const availableCandidateClasses = useMemo(() => {
    if (!detail) {
      return [];
    }
    const set = new Set<string>();
    for (const c of detail.candidates) {
      if (c.className) {
        set.add(c.className);
      }
    }
    return Array.from(set).sort();
  }, [detail]);

  const availableCandidateMajors = useMemo(() => {
    if (!detail) {
      return [];
    }
    const set = new Set<string>();
    for (const c of detail.candidates) {
      if (c.major) {
        set.add(c.major);
      }
    }
    return Array.from(set).sort();
  }, [detail]);

  // Filter candidates in detail view
  const filteredCandidates = useMemo(() => {
    if (!detail) {
      return [];
    }
    return detail.candidates.filter((c) => {
      if (candidateClassFilter !== 'ALL' && c.className !== candidateClassFilter) {
        return false;
      }
      if (candidateMajorFilter !== 'ALL' && c.major !== candidateMajorFilter) {
        return false;
      }
      const matchSearch =
        !searchTerm.trim() ||
        c.studentCode.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        c.name.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        c.className.toLowerCase().includes(searchTerm.toLowerCase().trim()) ||
        (c.major && c.major.toLowerCase().includes(searchTerm.toLowerCase().trim()));
      return matchSearch;
    });
  }, [detail, searchTerm, candidateClassFilter, candidateMajorFilter]);

  const candidatesWithCustomNotes = useMemo(() => {
    return filteredCandidates.map((c) => ({
      ...c,
      note: customNotes[c.id] !== undefined ? customNotes[c.id] : c.note || '',
    }));
  }, [filteredCandidates, customNotes]);

  const proposalStatus: CycleProposalStatus = detail?.proposal.status || 'DRAFT';

  return {
    availableCandidateClasses,
    availableCandidateMajors,
    availableProposalPrograms,
    approvedCount,
    candidateClassFilter,
    candidateMajorFilter,
    candidatesWithCustomNotes,
    customNotes,
    cyclesQuery,
    decideMutation,
    detail,
    editingNoteCandidateId,
    filteredCandidates,
    filteredSubmittedProposals,
    forwardMutation,
    handleOpenApplicationForm,
    handleSaveNote,
    isAcademicAffairs,
    isFacultyRole,
    isForwardModalOpen,
    isPdfModalOpen,
    isRectorModalOpen,
    isRejectModalOpen,
    isReturnResultModalOpen,
    isSchoolLeadership,
    pendingCount,
    proposalQuery,
    proposalStatus,
    proposalProgramFilter,
    proposalSearchTerm,
    publishMutation,
    queueTab,
    rejectedCount,
    returnResultMutation,
    searchTerm,
    selectedCandidateModal,
    selectedCycleId,
    setCandidateClassFilter,
    setCandidateMajorFilter,
    setCustomNotes,
    setEditingNoteCandidateId,
    setIsForwardModalOpen,
    setIsPdfModalOpen,
    setIsRectorModalOpen,
    setIsRejectModalOpen,
    setIsReturnResultModalOpen,
    setProposalProgramFilter,
    setProposalSearchTerm,
    setQueueTab,
    setSearchTerm,
    setSelectedCandidateModal,
    setSelectedCycleId,
    setTempNoteText,
    submittedProposals,
    tempNoteText,
  };
}

export type UseFinalResultsReturn = ReturnType<typeof useFinalResults>;
