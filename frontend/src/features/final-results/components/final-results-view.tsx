'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  ExternalLink,
  FileDown,
  FileText,
  Inbox,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { Skeleton, TableRowsSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import {
  decideCycleProposal,
  getCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  type CycleProposalDetail,
  type CycleProposalStatus,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { apiClient } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CandidateApplicationModal } from '@/features/final-results/components/candidate-application-modal';
import {
  RectorDecisionModal,
  RejectProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import { ProposalAppendixPdfDialog } from '@/features/final-results/components/proposal-appendix-pdf-dialog';
import { programsQueryOptions } from '@/features/programs/hooks/programs.queries';
import { notification } from '@/lib/notification';

export interface FinalResultsViewProps {
  initialCycleId?: string;
  hideCycleSelector?: boolean;
}

function getProposalStatusBadge(status?: string) {
  switch (status) {
    case 'SUBMITTED_TO_ACADEMIC_AFFAIRS':
    case 'SUBMITTED_TO_RECTOR':
      return {
        label: 'Đang chờ phê duyệt',
        className: 'border-amber-200 bg-amber-50 text-amber-800',
      };
    case 'APPROVED_BY_RECTOR':
      return {
        label: 'Đã phê duyệt',
        className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
      };
    case 'REJECTED':
      return {
        label: 'Yêu cầu điều chỉnh',
        className: 'border-rose-200 bg-rose-50 text-rose-800',
      };
    default:
      return {
        label: 'Dự thảo',
        className: 'border-slate-200 bg-slate-50 text-slate-600',
      };
  }
}

export function FinalResultsView({
  initialCycleId,
  hideCycleSelector = false,
}: FinalResultsViewProps) {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, hasPermission } = useRbac();

  // Load available cycles
  const cyclesQuery = useQuery({
    queryKey: ['program-cycles', 'list-for-final-results'],
    queryFn: async () => {
      const res = await apiClient.get<any>('/program-cycles', { params: { limit: 100 } });
      return Array.isArray(res.data) ? res.data : (res.data.items ?? []);
    },
  });

  const availableCycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);

  const programsQuery = useQuery(programsQueryOptions());
  const programMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of programsQuery.data ?? []) {
      map.set(p.id, p.name);
    }
    return map;
  }, [programsQuery.data]);

  // If a specific cycle was requested via prop or query param, show it directly;
  // otherwise default to empty to display the proposals queue.
  const defaultCycleId = initialCycleId || searchParams.get('cycleId') || '';
  const [selectedCycleId, setSelectedCycleId] = useState<string>(defaultCycleId);

  // Sync if prop/param changes
  React.useEffect(() => {
    const target = initialCycleId || searchParams.get('cycleId') || '';
    if (target) {
      setSelectedCycleId(target);
    }
  }, [initialCycleId, searchParams]);

  // Filter cycles that have submitted proposals (status !== 'DRAFT')
  const submittedProposals = useMemo(() => {
    return availableCycles.filter((c: any) => c.proposal?.status && c.proposal.status !== 'DRAFT');
  }, [availableCycles]);

  // Queue Tabs: 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'
  const [queueTab, setQueueTab] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [proposalSearchTerm, setProposalSearchTerm] = useState('');
  const [proposalProgramFilter, setProposalProgramFilter] = useState('ALL');

  // Candidate detail filters
  const [searchTerm, setSearchTerm] = useState('');
  const [candidateClassFilter, setCandidateClassFilter] = useState('ALL');
  const [candidateMajorFilter, setCandidateMajorFilter] = useState('ALL');

  const availableProposalPrograms = useMemo(() => {
    const set = new Set<string>();
    for (const c of submittedProposals) {
      const name = programMap.get(c.programId) || c.program?.name || c.programName;
      if (name) {
        set.add(name);
      }
    }
    return Array.from(set).sort();
  }, [submittedProposals, programMap]);

  const pendingCount = useMemo(() => {
    return submittedProposals.filter(
      (c: any) =>
        c.proposal?.status === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' ||
        c.proposal?.status === 'SUBMITTED_TO_RECTOR',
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
        if (status !== 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && status !== 'SUBMITTED_TO_RECTOR') {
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

      const progName = programMap.get(c.programId) || c.program?.name || c.programName || '';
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
  }, [submittedProposals, queueTab, proposalProgramFilter, proposalSearchTerm, programMap]);

  type ProposalSortField = 'name' | 'program' | 'date' | 'status';
  const [proposalSortField, setProposalSortField] = useState<ProposalSortField>('date');
  const [proposalSortDirection, setProposalSortDirection] = useState<'asc' | 'desc'>('desc');

  const handleProposalSort = (field: ProposalSortField) => {
    if (proposalSortField === field) {
      setProposalSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setProposalSortField(field);
      setProposalSortDirection('asc');
    }
  };

  const renderProposalSortIcon = (field: ProposalSortField) => {
    if (proposalSortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return proposalSortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  const sortedSubmittedProposals = useMemo(() => {
    return [...filteredSubmittedProposals].sort((a: any, b: any) => {
      let cmp = 0;
      if (proposalSortField === 'name') {
        cmp = (a.name || '').localeCompare(b.name || '', 'vi');
      } else if (proposalSortField === 'program') {
        const pA = programMap.get(a.programId) || a.program?.name || a.programName || '';
        const pB = programMap.get(b.programId) || b.program?.name || b.programName || '';
        cmp = pA.localeCompare(pB, 'vi');
      } else if (proposalSortField === 'date') {
        const dA = a.proposal?.proposedAt ? new Date(a.proposal.proposedAt).getTime() : 0;
        const dB = b.proposal?.proposedAt ? new Date(b.proposal.proposedAt).getTime() : 0;
        cmp = dA - dB;
      } else if (proposalSortField === 'status') {
        cmp = (a.proposal?.status || '').localeCompare(b.proposal?.status || '');
      }
      return proposalSortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filteredSubmittedProposals, proposalSortField, proposalSortDirection, programMap]);

  // Query proposal details for selected cycle
  const proposalQuery = useQuery({
    enabled: Boolean(selectedCycleId),
    queryKey: ['program-cycles', selectedCycleId, 'proposal'],
    queryFn: () => getCycleProposal(selectedCycleId),
  });

  const detail: CycleProposalDetail | undefined = proposalQuery.data;

  // Modals state
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);

  // Custom Notes editing & persistence
  const [customNotes, setCustomNotes] = useState<Record<string, string>>({});
  const [editingNoteCandidateId, setEditingNoteCandidateId] = useState<string | null>(null);
  const [tempNoteText, setTempNoteText] = useState('');

  React.useEffect(() => {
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
  const [selectedCandidateModal, setSelectedCandidateModal] = useState<{
    id: string;
    tab: 'LETTER' | 'CRITERIA';
  } | null>(null);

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
  const decideMutation = useMutation({
    mutationFn: (input: any) => decideCycleProposal(selectedCycleId, input),
    onSuccess: (data) => {
      queryClient.setQueryData(['program-cycles', selectedCycleId, 'proposal'], data);
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', 'list-for-final-results'],
      });
      notification.success(
        data.proposal.status === 'APPROVED_BY_RECTOR'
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

  type CandidateSortField =
    'studentCode' | 'name' | 'className' | 'major' | 'gpa' | 'languageScore' | 'drl' | 'totalScore';
  const [candidateSortField, setCandidateSortField] = useState<CandidateSortField>('totalScore');
  const [candidateSortDirection, setCandidateSortDirection] = useState<'asc' | 'desc'>('desc');

  const handleCandidateSort = (field: CandidateSortField) => {
    if (candidateSortField === field) {
      setCandidateSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setCandidateSortField(field);
      setCandidateSortDirection('asc');
    }
  };

  const renderCandidateSortIcon = (field: CandidateSortField) => {
    if (candidateSortField !== field) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return candidateSortDirection === 'asc' ? (
      <ChevronUp className="text-accent ml-1 inline size-3" />
    ) : (
      <ChevronDown className="text-accent ml-1 inline size-3" />
    );
  };

  const sortedCandidates = useMemo(() => {
    return [...filteredCandidates].sort((a: any, b: any) => {
      let cmp = 0;
      if (candidateSortField === 'studentCode') {
        cmp = (a.studentCode || '').localeCompare(b.studentCode || '');
      } else if (candidateSortField === 'name') {
        cmp = (a.name || '').localeCompare(b.name || '', 'vi');
      } else if (candidateSortField === 'className') {
        cmp = (a.className || '').localeCompare(b.className || '');
      } else if (candidateSortField === 'major') {
        cmp = (a.major || '').localeCompare(b.major || '', 'vi');
      } else if (candidateSortField === 'gpa') {
        cmp = (a.gpa || 0) - (b.gpa || 0);
      } else if (candidateSortField === 'languageScore') {
        cmp = (a.languageScore || 0) - (b.languageScore || 0);
      } else if (candidateSortField === 'drl') {
        cmp = (a.drl || 0) - (b.drl || 0);
      } else if (candidateSortField === 'totalScore') {
        cmp = (a.totalScore || 0) - (b.totalScore || 0);
      }
      return candidateSortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filteredCandidates, candidateSortField, candidateSortDirection]);

  const proposalStatus: CycleProposalStatus = detail?.proposal.status || 'DRAFT';

  // =========================================================================
  // VIEW 1: PROPOSAL QUEUE (Khi chưa chọn đợt cụ thể)
  // =========================================================================
  if (!selectedCycleId) {
    return (
      <div className="space-y-5">
        {/* Compact Header */}
        <PageHeader
          icon={ShieldCheck}
          title="Duyệt danh sách chương trình"
          subtitle="Thẩm định và phê duyệt danh sách sinh viên trúng tuyển chương trình KSTN"
        />

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setQueueTab('ALL')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  queueTab === 'ALL'
                    ? 'bg-accent text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Tất cả ({submittedProposals.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab('PENDING')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  queueTab === 'PENDING'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Chờ phê duyệt ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab('APPROVED')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  queueTab === 'APPROVED'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Đã phê duyệt ({approvedCount})
              </button>
              <button
                type="button"
                onClick={() => setQueueTab('REJECTED')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  queueTab === 'REJECTED'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                Yêu cầu điều chỉnh ({rejectedCount})
              </button>
            </div>

            {(proposalSearchTerm.trim() ||
              proposalProgramFilter !== 'ALL' ||
              queueTab !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setQueueTab('ALL');
                  setProposalSearchTerm('');
                  setProposalProgramFilter('ALL');
                }}
                className="text-accent flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline"
              >
                <RotateCcw className="size-3" /> Xóa bộ lọc
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-1 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={proposalSearchTerm}
                onChange={(e) => setProposalSearchTerm(e.target.value)}
                placeholder="Tìm theo tên đợt, năm học, người trình..."
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
              />
            </div>
            <div className="lg:col-span-4">
              <select
                value={proposalProgramFilter}
                onChange={(e) => setProposalProgramFilter(e.target.value)}
                aria-label="Lọc theo chương trình"
                className="focus:border-accent h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả chương trình</option>
                {availableProposalPrograms.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Proposals List Table */}
        <div
          className={`relative overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs transition-opacity duration-200 ${
            cyclesQuery.isFetching || programsQuery.isFetching ? 'opacity-90' : 'opacity-100'
          }`}
        >
          {(cyclesQuery.isFetching || programsQuery.isFetching) && (
            <div className="bg-accent absolute top-0 right-0 left-0 z-20 h-0.5 animate-pulse" />
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                <tr>
                  <th
                    onClick={() => handleProposalSort('name')}
                    className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-200/60"
                  >
                    Đợt xét tuyển & Năm học {renderProposalSortIcon('name')}
                  </th>
                  <th
                    onClick={() => handleProposalSort('program')}
                    className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-200/60"
                  >
                    Chương trình {renderProposalSortIcon('program')}
                  </th>
                  <th
                    onClick={() => handleProposalSort('date')}
                    className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-200/60"
                  >
                    Người trình / Ngày trình {renderProposalSortIcon('date')}
                  </th>
                  <th
                    onClick={() => handleProposalSort('status')}
                    className="group cursor-pointer px-4 py-3 text-center select-none hover:bg-slate-200/60"
                  >
                    Trạng thái {renderProposalSortIcon('status')}
                  </th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cyclesQuery.isLoading || programsQuery.isLoading ? (
                  <TableRowsSkeleton columns={5} rows={4} />
                ) : filteredSubmittedProposals.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-12 text-center">
                      <Inbox className="mx-auto size-10 text-slate-300" />
                      <h3 className="mt-3 text-sm font-bold text-slate-800">
                        Chưa có đợt xét tuyển nào trong mục này
                      </h3>
                      <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                        Chỉ các đợt xét tuyển đã được đơn vị đào tạo bấm &quot;Trình Phòng Đào
                        tạo&quot; mới xuất hiện tại đây để thẩm định và phê duyệt.
                      </p>
                    </td>
                  </tr>
                ) : (
                  sortedSubmittedProposals.map((cycle: any) => {
                    const badge = getProposalStatusBadge(cycle.proposal?.status);
                    const programName =
                      programMap.get(cycle.programId) ||
                      cycle.program?.name ||
                      cycle.programName ||
                      '—';
                    return (
                      <tr key={cycle.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3.5">
                          <span className="font-bold text-slate-900">{cycle.name}</span>
                          <span className="mt-0.5 block text-[11px] text-slate-500">
                            Năm học: {cycle.academicYear || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-slate-700">{programName}</td>
                        <td className="px-4 py-3.5 text-slate-600">
                          <span className="font-medium text-slate-800">
                            {cycle.proposal?.proposedBy?.name || 'Đơn vị xét tuyển'}
                          </span>
                          {cycle.proposal?.proposedAt ? (
                            <span className="mt-0.5 block text-[11px] text-slate-400">
                              {new Date(cycle.proposal.proposedAt).toLocaleDateString('vi-VN')}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${badge.className}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Button
                            size="sm"
                            onClick={() => setSelectedCycleId(cycle.id)}
                            className="bg-accent hover:bg-accent-strong h-7.5 px-3 text-xs font-semibold text-white shadow-xs"
                          >
                            Xem & phê duyệt
                            <ChevronRight className="ml-1 size-3.5" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: PROPOSAL DETAIL & ACTION VIEW (Khi đang thẩm định 1 đợt cụ thể)
  // =========================================================================
  return (
    <div className="space-y-5">
      {/* Compact Page Header with Back Button */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSelectedCycleId('')}
            className="hover:text-accent hover:border-accent-line border-line bg-surface text-fg-muted hover:bg-surface-2 grid size-8 cursor-pointer place-items-center rounded-lg border shadow-2xs transition-colors"
            title="Quay lại danh sách đề xuất"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div>
            <h1 className="text-base font-bold text-slate-900 sm:text-lg">
              {detail?.cycle.name || 'Đợt xét tuyển'}
            </h1>
            <p className="text-xs text-slate-500">
              {detail?.cycle.programName || ''} · Chỉ tiêu:{' '}
              <strong className="text-slate-700">{detail?.stats.quota ?? '—'}</strong> · Đề xuất:{' '}
              <strong className="text-slate-700">
                {detail?.stats.proposedCount ?? 0} sinh viên
              </strong>
            </p>
          </div>
        </div>

        {!hideCycleSelector && submittedProposals.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Chuyển đợt:</span>
            <select
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="focus:border-accent rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none"
            >
              {submittedProposals.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.academicYear})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {proposalQuery.isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <Skeleton className="h-3.5 w-20" />
                <Skeleton className="mt-2 h-6 w-16" />
              </div>
            ))}
          </div>
          <TableSkeleton rows={5} columns={10} label="Đang tải danh sách đề xuất..." />
        </div>
      ) : !detail ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <AlertCircle className="mx-auto size-10 text-slate-400" />
          <h3 className="mt-3 text-sm font-bold text-slate-800">
            Không tìm thấy thông tin đợt xét tuyển
          </h3>
          <p className="mt-1 text-xs text-slate-500">Vui lòng chọn một đợt xét tuyển hợp lệ.</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSelectedCycleId('')}
            className="mt-4 text-xs font-semibold"
          >
            ← Quay lại danh sách đề xuất
          </Button>
        </div>
      ) : (
        <>
          {/* Quyết định của BGH nếu đã có */}
          {detail.proposal.rectorDecisionNo && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
              <div className="flex items-center gap-2.5">
                <Award className="size-5 shrink-0 text-emerald-700" />
                <div>
                  <strong>Quyết định phê duyệt:</strong> Số{' '}
                  <span className="font-mono font-bold text-emerald-800">
                    {detail.proposal.rectorDecisionNo}
                  </span>{' '}
                  • Người ký: <strong>{detail.proposal.rectorSignerName || 'Hiệu trưởng'}</strong>
                  {detail.proposal.rectorNotes && (
                    <span className="mt-0.5 block text-emerald-800 italic">
                      &quot;{detail.proposal.rectorNotes}&quot;
                    </span>
                  )}
                </div>
              </div>
              {detail.proposal.publishedAt && (
                <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
                  Đã công bố chính thức
                </span>
              )}
            </div>
          )}

          {/* Action Toolbar */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
            {/* Left: Export PDF */}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsPdfModalOpen(true)}
                className="h-8 text-xs font-semibold"
              >
                <FileDown className="mr-1.5 size-4 text-rose-600" />
                Xuất PDF
              </Button>
            </div>

            {/* Right: Workflow Action Buttons based on Role & State */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Trạng thái dự thảo khi chưa trình */}
              {proposalStatus === 'DRAFT' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                  <Clock className="size-3.5 text-slate-400" />
                  Chờ đơn vị xét tuyển trình dự thảo
                </span>
              )}

              {proposalStatus === 'REJECTED' && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-800">
                  <AlertCircle className="size-3.5 text-rose-600" />
                  Đã yêu cầu đơn vị điều chỉnh lại danh sách
                </span>
              )}

              {/* Phê duyệt danh sách HOẶC yêu cầu điều chỉnh */}
              {isSchoolLeadership && proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                <>
                  <Button
                    size="sm"
                    onClick={() => setIsRectorModalOpen(true)}
                    className="h-8 bg-emerald-600 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                  >
                    <ShieldCheck className="mr-1.5 size-4" />
                    Phê duyệt danh sách
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsRejectModalOpen(true)}
                    className="h-8 border-rose-300 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                    Yêu cầu điều chỉnh
                  </Button>
                </>
              )}

              {isAcademicAffairs &&
                !isSchoolLeadership &&
                proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setIsRejectModalOpen(true)}
                    className="h-8 border-rose-300 bg-rose-50/70 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                    Yêu cầu điều chỉnh
                  </Button>
                )}
            </div>
          </div>

          {/* Candidates Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
            {/* Table Filters */}
            <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-slate-500" />
                <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                  Danh sách sinh viên trúng tuyển ({filteredCandidates.length} /{' '}
                  {detail?.candidates.length ?? 0})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Tìm theo MSSV, Họ tên..."
                    className="focus:border-accent h-8 w-56 rounded-lg border border-slate-300 bg-white pr-3 pl-8 text-xs text-slate-900 outline-none"
                  />
                </div>

                {availableCandidateClasses.length > 0 && (
                  <select
                    value={candidateClassFilter}
                    onChange={(e) => setCandidateClassFilter(e.target.value)}
                    aria-label="Lọc theo lớp"
                    className="focus:border-accent h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả lớp</option>
                    {availableCandidateClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                )}

                {availableCandidateMajors.length > 0 && (
                  <select
                    value={candidateMajorFilter}
                    onChange={(e) => setCandidateMajorFilter(e.target.value)}
                    aria-label="Lọc theo ngành"
                    className="focus:border-accent h-8 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-900 outline-none"
                  >
                    <option value="ALL">Tất cả ngành</option>
                    {availableCandidateMajors.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                )}

                {(searchTerm.trim() ||
                  candidateClassFilter !== 'ALL' ||
                  candidateMajorFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setCandidateClassFilter('ALL');
                      setCandidateMajorFilter('ALL');
                    }}
                    className="text-accent flex cursor-pointer items-center gap-1 px-1 text-xs font-medium hover:underline"
                  >
                    <RotateCcw className="size-3" /> Bỏ lọc
                  </button>
                )}
              </div>
            </div>

            {/* Table Content */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-100/80 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  <tr>
                    <th
                      onClick={() => handleCandidateSort('studentCode')}
                      className="group cursor-pointer px-3 py-3 font-mono select-none hover:bg-slate-200/60"
                    >
                      MSSV {renderCandidateSortIcon('studentCode')}
                    </th>
                    <th
                      onClick={() => handleCandidateSort('name')}
                      className="group cursor-pointer px-4 py-3 select-none hover:bg-slate-200/60"
                    >
                      Họ và tên {renderCandidateSortIcon('name')}
                    </th>
                    <th
                      onClick={() => handleCandidateSort('className')}
                      className="group cursor-pointer px-3 py-3 select-none hover:bg-slate-200/60"
                    >
                      Lớp {renderCandidateSortIcon('className')}
                    </th>
                    <th
                      onClick={() => handleCandidateSort('major')}
                      className="group cursor-pointer px-3 py-3 select-none hover:bg-slate-200/60"
                    >
                      Ngành {renderCandidateSortIcon('major')}
                    </th>
                    <th
                      onClick={() => handleCandidateSort('gpa')}
                      className="group cursor-pointer px-3 py-3 text-center select-none hover:bg-slate-200/60"
                    >
                      Điểm học tập {renderCandidateSortIcon('gpa')}
                    </th>
                    <th
                      onClick={() => handleCandidateSort('languageScore')}
                      className="group cursor-pointer px-3 py-3 text-center select-none hover:bg-slate-200/60"
                    >
                      Ngoại ngữ {renderCandidateSortIcon('languageScore')}
                    </th>
                    <th
                      onClick={() => handleCandidateSort('drl')}
                      className="group cursor-pointer px-3 py-3 text-center select-none hover:bg-slate-200/60"
                    >
                      Điểm RL {renderCandidateSortIcon('drl')}
                    </th>
                    <th className="px-3 py-3">Thành tích NCKH</th>
                    <th className="px-3 py-3">Ghi chú</th>
                    <th
                      onClick={() => handleCandidateSort('totalScore')}
                      className="group cursor-pointer px-3 py-3 text-center select-none hover:bg-slate-200/60"
                    >
                      Tổng điểm {renderCandidateSortIcon('totalScore')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCandidates.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-12 text-center text-slate-400">
                        Chưa có sinh viên nào phù hợp với bộ lọc hiện tại.
                      </td>
                    </tr>
                  ) : (
                    sortedCandidates.map((c) => (
                      <tr key={c.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-3 py-3 font-mono font-medium text-slate-900">
                          <button
                            type="button"
                            onClick={() => handleOpenApplicationForm(c.id, 'LETTER')}
                            className="hover:text-accent cursor-pointer font-mono font-medium transition-colors hover:underline"
                            title="Nhấn để xem đơn xét tuyển (Phụ lục 1) của sinh viên"
                          >
                            {c.studentCode}
                          </button>
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-900">
                          <button
                            type="button"
                            onClick={() => handleOpenApplicationForm(c.id, 'LETTER')}
                            className="hover:text-accent cursor-pointer text-left font-bold transition-colors hover:underline"
                            title="Nhấn để xem đơn xét tuyển (Phụ lục 1) của sinh viên"
                          >
                            {c.name}
                          </button>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{c.className}</td>
                        <td className="px-3 py-3 text-slate-600">{c.major}</td>
                        <td className="px-3 py-3 text-center">
                          {c.academicScore !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                              title="Xem tiêu chí & minh chứng học tập đã nộp"
                            >
                              <span>{c.academicScore}</span>
                              <ExternalLink className="size-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          {c.languageCert !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex max-w-[130px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                              title={`Ngoại ngữ: ${c.languageCert} (Xem hồ sơ & minh chứng đã nộp)`}
                            >
                              <span className="truncate">{c.languageCert}</span>
                              <ExternalLink className="size-3 shrink-0 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center">
                          {c.conductScore !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex cursor-pointer items-center gap-1 font-semibold text-slate-900 transition-colors"
                              title="Xem tiêu chí & minh chứng rèn luyện đã nộp"
                            >
                              <span>{c.conductScore}</span>
                              <ExternalLink className="size-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-3">
                          {c.researchAchievements !== '—' ? (
                            <button
                              type="button"
                              onClick={() => handleOpenApplicationForm(c.id, 'CRITERIA')}
                              className="hover:text-accent group inline-flex max-w-[190px] cursor-pointer items-center gap-1 truncate font-medium text-slate-900 transition-colors"
                              title={`NCKH: ${c.researchAchievements} (Xem hồ sơ & minh chứng đã nộp)`}
                            >
                              <span className="truncate">{c.researchAchievements}</span>
                              <ExternalLink className="size-3 shrink-0 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </button>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {editingNoteCandidateId === c.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={tempNoteText}
                                onChange={(e) => setTempNoteText(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    handleSaveNote(c.id, tempNoteText);
                                  } else if (e.key === 'Escape') {
                                    setEditingNoteCandidateId(null);
                                  }
                                }}
                                autoFocus
                                className="focus:border-accent w-36 rounded border border-slate-300 px-1.5 py-0.5 text-xs text-slate-900 outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveNote(c.id, tempNoteText)}
                                className="rounded p-0.5 text-emerald-600 hover:bg-emerald-50"
                                title="Lưu ghi chú"
                              >
                                <Check className="size-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNoteCandidateId(null)}
                                className="rounded p-0.5 text-slate-400 hover:bg-slate-100"
                                title="Hủy"
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="group flex items-center justify-between gap-1.5">
                              <span className="truncate text-xs text-slate-700">
                                {customNotes[c.id] !== undefined
                                  ? customNotes[c.id] || '—'
                                  : c.note || '—'}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteCandidateId(c.id);
                                  setTempNoteText(
                                    customNotes[c.id] !== undefined
                                      ? customNotes[c.id]
                                      : c.note || '',
                                  );
                                }}
                                className="hover:text-accent rounded p-0.5 text-slate-400 opacity-70 transition-colors group-hover:opacity-100"
                                title="Chỉnh sửa ghi chú"
                              >
                                <Pencil className="size-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="text-accent px-3 py-3 text-center font-bold">
                          {c.totalScore}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Modals */}
          <RectorDecisionModal
            isOpen={isRectorModalOpen}
            onClose={() => setIsRectorModalOpen(false)}
            onSubmit={(input) => decideMutation.mutate(input)}
            isPending={decideMutation.isPending}
          />

          <RejectProposalModal
            isOpen={isRejectModalOpen}
            onClose={() => setIsRejectModalOpen(false)}
            onSubmit={(notes) => decideMutation.mutate({ action: 'REJECT', notes })}
            isPending={decideMutation.isPending}
            roleName={isSchoolLeadership ? 'Ban Giám hiệu' : 'Phòng Đào tạo'}
          />

          <ProposalAppendixPdfDialog
            isOpen={isPdfModalOpen}
            onClose={() => setIsPdfModalOpen(false)}
            detail={detail}
            candidates={candidatesWithCustomNotes}
          />

          <CandidateApplicationModal
            isOpen={Boolean(selectedCandidateModal)}
            onClose={() => setSelectedCandidateModal(null)}
            candidateId={selectedCandidateModal?.id ?? null}
            initialTab={selectedCandidateModal?.tab ?? 'LETTER'}
          />
        </>
      )}
    </div>
  );
}
