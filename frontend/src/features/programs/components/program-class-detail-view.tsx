'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  BellRing,
  Calendar,
  CalendarDays,
  CheckCircle,
  Clock,
  Edit,
  Eye,
  FileCheck,
  FileDown,
  GraduationCap,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { PageHeader } from '@/components/ui/page-header';
import { Pagination } from '@/components/ui/pagination';
import { TableRowsSkeleton, TableSkeleton } from '@/components/ui/skeleton';
import {
  decideCycleProposal,
  forwardCycleProposal,
  getCycleProposal,
  returnCycleProposalResult,
  submitCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  admissionCyclesQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { CycleProposalCandidate } from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { CandidateApplicationModal } from '@/features/final-results/components/candidate-application-modal';
import {
  ForwardProposalModal,
  RectorDecisionModal,
  RejectProposalModal,
  ReturnProposalResultModal,
  SubmitProposalModal,
} from '@/features/final-results/components/proposal-action-modals';
import {
  announceProgramClass,
  fetchAllClassStudents,
  moveEnrollmentClass,
  unassignUnapprovedClassStudents,
  updateClassStudent,
} from '@/features/programs/api/programs.api';
import { ClassAppendixPdfDialog } from '@/features/programs/components/class-appendix-pdf-dialog';
import { ClassEditModal } from '@/features/programs/components/class-edit-modal';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import {
  classStudentsQueryOptions,
  programClassesQueryOptions,
  programDetailQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type {
  ClassStudent,
  MoveEnrollmentInput,
  UpdateClassStudentInput,
} from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export function ProgramClassDetailView() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const programId = (params?.programId as string) || '';
  const classId = (params?.classId as string) || '';

  const { canRead, canUpdate, user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;
  const roleCodes = user?.roleCodes ?? [];
  const isSchoolLeadership = roleCodes.includes('SCHOOL_LEADERSHIP') || isSystemAdmin;
  const isAcademicAffairs =
    roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
    user?.permissions?.includes('PROGRAM_APPROVE') ||
    isSystemAdmin;
  const isFacultyRole =
    roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') ||
    roleCodes.includes('MAJOR_HEAD') ||
    roleCodes.includes('KSTN_PROGRAM_COORDINATOR') ||
    roleCodes.includes('FACULTY_ADMINISTRATOR') ||
    isSystemAdmin;

  // Search & Pagination states
  const [searchQuery, setSearchQuery] = useState('');
  const [contactFilter, setContactFilter] = useState<
    'ALL' | 'HAS_EMAIL' | 'NO_EMAIL' | 'HAS_PHONE' | 'NO_PHONE'
  >('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  // Queries
  const programQuery = useQuery(programDetailQueryOptions(programId));
  const classesQuery = useQuery(programClassesQueryOptions(programId));
  const studentsQuery = useQuery(
    classStudentsQueryOptions(programId, classId, { limit: 20, page: currentPage, q: searchQuery }),
  );

  const program = programQuery.data;
  const classes = classesQuery.data ?? [];
  const currentClass = classes.find((c) => c.id === classId);
  const otherClasses = classes.filter((c) => c.id !== classId);

  // Cycles for this program & Proposal Query
  const cyclesQuery = useQuery(
    admissionCyclesQueryOptions({ programId: program?.id }, Boolean(program?.id)),
  );
  const programCycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);
  const activeAdmissionCycle = useMemo(() => {
    return (
      programCycles.find(
        (c) => c.type === 'ADMISSION' && (c.status === 'IN_PROGRESS' || c.status === 'DRAFT'),
      ) ?? null
    );
  }, [programCycles]);
  const primaryCycle = activeAdmissionCycle ?? programCycles[0] ?? null;

  const proposalQuery = useQuery({
    enabled: Boolean(primaryCycle?.id),
    queryKey: ['program-cycles', primaryCycle?.id, 'proposal'],
    queryFn: () => getCycleProposal(primaryCycle!.id),
  });
  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';

  const candidateByStudentCodeMap = useMemo(() => {
    const map = new Map<string, CycleProposalCandidate>();
    for (const cand of proposalDetail?.candidates ?? []) {
      if (cand.studentCode) {
        map.set(cand.studentCode, cand);
      }
    }
    return map;
  }, [proposalDetail?.candidates]);

  const studentsData = studentsQuery.data;
  const students = studentsData?.items ?? [];
  const pagination = studentsData?.pagination;

  // Capabilities
  const canManageStudents = useMemo(() => {
    if (!user || !program) {
      return false;
    }
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    if (
      user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR') &&
      user.programIds?.includes(program.id)
    ) {
      return true;
    }
    return false;
  }, [user, program]);
  const canManageClasses = canManageStudents;

  // Dialog & Modal States
  const [isEditClassModalOpen, setIsEditClassModalOpen] = useState(false);
  const [isExportPdfModalOpen, setIsExportPdfModalOpen] = useState(false);
  const [isAnnounceModalOpen, setIsAnnounceModalOpen] = useState(false);
  const [exportStudentsList, setExportStudentsList] = useState<ClassStudent[]>([]);
  const [isPreparingExport, setIsPreparingExport] = useState(false);
  const [selectedStudentForView, setSelectedStudentForView] = useState<ClassStudent | null>(null);
  const [studentToEdit, setStudentToEdit] = useState<ClassStudent | null>(null);
  const [studentToMove, setStudentToMove] = useState<ClassStudent | null>(null);
  const [studentToRemove, setStudentToRemove] = useState<ClassStudent | null>(null);
  const [isUnassignModalOpen, setIsUnassignModalOpen] = useState(false);

  const unapprovedStudents = useMemo(() => {
    return students.filter(
      (st) => st.evaluationStatus === 'REJECTED' || st.evaluationStatus === 'UNSUBMITTED',
    );
  }, [students]);

  // Proposal Modals
  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isReturnResultModalOpen, setIsReturnResultModalOpen] = useState(false);
  const [selectedCandidateModal, setSelectedCandidateModal] = useState<{
    id: string;
    tab: 'LETTER' | 'CRITERIA';
  } | null>(null);

  // Proposal Action Mutations
  const submitProposalMutation = useMutation({
    mutationFn: (notes: string) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để gửi.');
      }
      return submitCycleProposal(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
      }
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Đã gửi danh sách sinh viên toàn chương trình lên Phòng Đào tạo!');
      setIsSubmitProposalModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi gửi lên Phòng Đào tạo.');
    },
  });

  const forwardMutation = useMutation({
    mutationFn: (notes: string) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để trình.');
      }
      return forwardCycleProposal(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
      }
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
      notification.success('Phòng Đào tạo đã thẩm định và trình Ban Giám hiệu phê duyệt!');
      setIsForwardModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi trình Ban Giám hiệu.');
    },
  });

  const decideMutation = useMutation({
    mutationFn: (input: any) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để xử lý.');
      }
      return decideCycleProposal(targetCycleId, input);
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
      }
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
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
    mutationFn: (notes: string) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (!targetCycleId) {
        throw new Error('Chưa có đợt xét tuyển liên kết để trả kết quả.');
      }
      return returnCycleProposalResult(targetCycleId, { notes });
    },
    onSuccess: (data) => {
      const targetCycleId = activeAdmissionCycle?.id ?? primaryCycle?.id;
      if (targetCycleId) {
        queryClient.setQueryData(['program-cycles', targetCycleId, 'proposal'], data);
        void queryClient.invalidateQueries({
          queryKey: ['program-cycles', targetCycleId, 'proposal'],
        });
      }
      void queryClient.invalidateQueries({ queryKey: admissionCycleQueryKeys.all });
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

  // Sorting state for students table
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleOpenExportPdf = async () => {
    try {
      setIsPreparingExport(true);
      if (pagination?.total && pagination.total > students.length) {
        const all = await fetchAllClassStudents(programId, classId);
        setExportStudentsList(all);
      } else {
        setExportStudentsList(students);
      }
      setIsExportPdfModalOpen(true);
    } catch {
      setExportStudentsList(students);
      setIsExportPdfModalOpen(true);
    } finally {
      setIsPreparingExport(false);
    }
  };

  // Form states
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDob, setEditDob] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [targetMoveClassId, setTargetMoveClassId] = useState('');

  // Mutations
  const updateStudentMutation = useMutation({
    mutationFn: (input: { studentId: string; data: UpdateClassStudentInput }) =>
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

  const unassignUnapprovedMutation = useMutation({
    mutationFn: () => unassignUnapprovedClassStudents(programId, classId),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({
        queryKey: programQueryKeys.classStudents(programId, classId),
      });
      void queryClient.invalidateQueries({ queryKey: ['reviewer', 'applications'] });
      notification.success(
        `Đã loại ${data.unassignedCount} sinh viên không đạt/chưa nộp khỏi lớp thành công.`,
      );
      setIsUnassignModalOpen(false);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể loại sinh viên không đạt khỏi lớp.' }),
      );
    },
  });

  const handleSort = (columnKey: string) => {
    if (sortColumn === columnKey) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  };

  const filteredStudents = useMemo(() => {
    return students.filter((st) => {
      if (contactFilter === 'HAS_EMAIL' && !st.institutionalEmail) {
        return false;
      }
      if (contactFilter === 'NO_EMAIL' && Boolean(st.institutionalEmail)) {
        return false;
      }
      if (contactFilter === 'HAS_PHONE' && !st.phone) {
        return false;
      }
      if (contactFilter === 'NO_PHONE' && Boolean(st.phone)) {
        return false;
      }
      return true;
    });
  }, [students, contactFilter]);

  const sortedStudents = useMemo(() => {
    if (!sortColumn) {
      return filteredStudents;
    }
    return [...filteredStudents].sort((a, b) => {
      let valA = '';
      let valB = '';
      if (sortColumn === 'studentCode') {
        valA = a.studentCode || '';
        valB = b.studentCode || '';
      } else if (sortColumn === 'name') {
        valA = a.name || '';
        valB = b.name || '';
      } else if (sortColumn === 'institutionalEmail') {
        valA = a.institutionalEmail || '';
        valB = b.institutionalEmail || '';
      } else if (sortColumn === 'phone') {
        valA = a.phone || '';
        valB = b.phone || '';
      } else if (sortColumn === 'dateOfBirth') {
        valA = a.dateOfBirth || '';
        valB = b.dateOfBirth || '';
      }
      const cmp = valA.localeCompare(valB, 'vi', { numeric: true, sensitivity: 'base' });
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [filteredStudents, sortColumn, sortDirection]);

  const renderSortIcon = (columnKey: string) => {
    if (sortColumn !== columnKey) {
      return (
        <ArrowUpDown className="ml-1 inline size-3 text-slate-400 group-hover:text-slate-600" />
      );
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="text-accent ml-1 inline size-3 font-bold" />
    ) : (
      <ArrowDown className="text-accent ml-1 inline size-3 font-bold" />
    );
  };

  function openEditModal(student: ClassStudent) {
    setStudentToEdit(student);
    setEditName(student.name);
    setEditPhone(student.phone ?? '');
    setEditDob(student.dateOfBirth ?? '');
    setAdminReason('');
  }

  function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!studentToEdit) {
      return;
    }
    updateStudentMutation.mutate({
      data: {
        adminReason: isSystemAdmin ? adminReason.trim() : undefined,
        dateOfBirth: editDob ? editDob : undefined,
        name: editName.trim() || undefined,
        phone: editPhone.trim() || undefined,
      },
      studentId: studentToEdit.id,
    });
  }

  function handleMoveSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!studentToMove || !targetMoveClassId) {
      return;
    }
    moveEnrollmentMutation.mutate({
      enrollmentId: studentToMove.enrollmentId,
      payload: {
        adminReason: isSystemAdmin ? adminReason.trim() : undefined,
        classId: targetMoveClassId,
        expectedClassId: classId,
      },
    });
  }

  if (programQuery.isLoading || classesQuery.isLoading) {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 lg:pb-12 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
          <TableSkeleton />
        </div>
      </main>
    );
  }

  if (!program) {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 lg:pb-12 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <AlertCircle className="mx-auto size-8 text-rose-500" />
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không tìm thấy thông tin</h2>
            <p className="mt-1 text-xs text-slate-500">Lớp hoặc chương trình không tồn tại.</p>
            <div className="mt-4">
              <Link href="/dashboard/programs">
                <Button variant="outline">Quay lại danh sách chương trình</Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const isCohortInProgramName =
    Boolean(program.entryCohortCode) &&
    (program.name.toLowerCase().includes(program.entryCohortCode.toLowerCase()) ||
      program.name
        .toLowerCase()
        .includes(program.entryCohortCode.replace(/^K/i, '').toLowerCase()));

  return (
    <main className="bg-bg text-fg min-h-dvh pt-24 pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          backButton={<BackButton fallbackUrl={`/dashboard/programs/${program.id}`} />}
          icon={GraduationCap}
          title={currentClass?.name ?? currentClass?.code ?? 'Danh sách lớp'}
          subtitle={`${program.name} · Khoa ${program.facultyName || program.majorName || 'KSTN'} · Sĩ số: ${pagination?.total ?? students.length}${currentClass?.capacity ? ` / ${currentClass.capacity}` : ''} sinh viên`}
          badge={
            <>
              {primaryCycle && proposalDetail && (
                <>
                  {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      <Clock className="size-3 text-amber-600" />
                      <span>Chờ PĐT duyệt</span>
                    </span>
                  )}
                  {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                      <Clock className="size-3 text-amber-600" />
                      <span>Chờ BGH phê duyệt</span>
                    </span>
                  )}
                  {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-2.5 py-0.5 text-xs font-semibold text-purple-700">
                      <Clock className="size-3 text-purple-600" />
                      <span>Chờ PĐT trả kết quả</span>
                    </span>
                  )}
                  {proposalStatus === 'APPROVED_BY_RECTOR' && !currentClass?.isAnnounced && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                      <CheckCircle className="size-3 text-emerald-600" />
                      <span>
                        {proposalDetail.proposal.publishedAt
                          ? 'Đã công bố chính thức'
                          : 'BGH đã phê duyệt'}
                      </span>
                    </span>
                  )}
                  {proposalStatus === 'REJECTED' && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                      <AlertCircle className="size-3 text-rose-600" />
                      <span>Yêu cầu điều chỉnh</span>
                    </span>
                  )}
                </>
              )}
              {currentClass?.isAnnounced && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  <CheckCircle className="size-3.5 text-emerald-600" />
                  <span>
                    Đã công bố lớp (
                    {currentClass.announcedAt
                      ? new Date(currentClass.announcedAt).toLocaleDateString('vi-VN')
                      : 'Đã chốt'}
                    )
                  </span>
                </span>
              )}
            </>
          }
          actions={
            <>
              {!isStudent && (
                <>
                  {/* Ban Giám hiệu */}
                  {isSchoolLeadership && (
                    <>
                      {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setIsRectorModalOpen(true)}
                            className="h-8 bg-emerald-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                            title="Ban Giám hiệu phê duyệt danh sách trúng tuyển chính thức"
                          >
                            <ShieldCheck className="mr-1.5 size-4" />
                            Phê duyệt danh sách
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setIsRejectModalOpen(true)}
                            className="h-8 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-xs hover:bg-rose-100"
                            title="Yêu cầu điều chỉnh lại danh sách"
                          >
                            <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                            Yêu cầu điều chỉnh
                          </Button>
                        </>
                      )}
                      {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled
                          className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                          title="Đang chờ Phòng Đào tạo thẩm định và trình lên Ban Giám hiệu"
                        >
                          <Clock className="mr-1.5 size-4 text-amber-600" />
                          Chờ PĐT thẩm định
                        </Button>
                      )}
                      {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled
                          className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                          title="Đã cho ý kiến, đang chờ Phòng Đào tạo trả kết quả cho đơn vị"
                        >
                          <Clock className="mr-1.5 size-4 text-amber-600" />
                          Chờ PĐT trả kết quả
                        </Button>
                      )}
                    </>
                  )}

                  {/* Phòng Đào tạo (nếu không phải BGH) */}
                  {isAcademicAffairs && !isSchoolLeadership && (
                    <>
                      {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setIsForwardModalOpen(true)}
                            className="h-8 bg-indigo-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                            title="Phòng Đào tạo thẩm định và trình Ban Giám hiệu phê duyệt"
                          >
                            <FileCheck className="mr-1.5 size-4" />
                            Trình BGH phê duyệt
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setIsRejectModalOpen(true)}
                            className="h-8 border-rose-300 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-xs hover:bg-rose-100"
                            title="Yêu cầu điều chỉnh lại danh sách"
                          >
                            <ShieldAlert className="mr-1.5 size-4 text-rose-600" />
                            Yêu cầu điều chỉnh
                          </Button>
                        </>
                      )}
                      {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled
                          className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                          title="Đã trình Ban Giám hiệu, đang chờ BGH phê duyệt"
                        >
                          <Clock className="mr-1.5 size-4 text-amber-600" />
                          Đã trình BGH (Chờ duyệt)
                        </Button>
                      )}
                      {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setIsReturnResultModalOpen(true)}
                          className="h-8 bg-indigo-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                          title="Phòng Đào tạo trả kết quả từ Ban Giám hiệu cho đơn vị phụ trách"
                        >
                          <FileCheck className="mr-1.5 size-4" />
                          Trả kết quả cho đơn vị
                        </Button>
                      )}
                    </>
                  )}

                  {/* Khoa / Quản lý lớp */}
                  {canManageClasses && !isSchoolLeadership && !isAcademicAffairs && (
                    <>
                      {(proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED') && (
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setIsSubmitProposalModalOpen(true)}
                          disabled={
                            submitProposalMutation.isPending ||
                            (proposalDetail?.candidates?.length ?? 0) === 0
                          }
                          className="bg-accent hover:bg-accent-strong h-8 px-3 text-xs font-semibold text-white shadow-xs"
                          title={
                            (proposalDetail?.candidates?.length ?? 0) === 0
                              ? 'Chưa có sinh viên nào được đưa vào lớp để gửi lên Phòng Đào tạo'
                              : 'Gửi danh sách sinh viên trúng tuyển toàn chương trình lên Phòng Đào tạo'
                          }
                        >
                          <Send className="mr-1.5 size-4" />
                          Gửi danh sách lên PĐT
                        </Button>
                      )}
                      {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled
                          className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                          title="Đang chờ Phòng Đào tạo thẩm định"
                        >
                          <Clock className="mr-1.5 size-4 text-amber-600" />
                          Chờ PĐT thẩm định
                        </Button>
                      )}
                      {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled
                          className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                          title="Phòng Đào tạo đã trình Ban Giám hiệu xem xét"
                        >
                          <Clock className="mr-1.5 size-4 text-amber-600" />
                          Đang chờ BGH duyệt
                        </Button>
                      )}
                      {proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
                        <Button
                          type="button"
                          size="sm"
                          disabled
                          className="h-8 cursor-not-allowed border border-amber-200 bg-amber-50 px-3 text-xs font-semibold text-amber-800 shadow-xs"
                          title="Ban Giám hiệu đã có ý kiến, chờ Phòng Đào tạo trả kết quả"
                        >
                          <Clock className="mr-1.5 size-4 text-amber-600" />
                          Chờ PĐT trả kết quả
                        </Button>
                      )}
                    </>
                  )}

                  {/* Nút Công bố danh sách lớp học (sau khi BGH phê duyệt hoặc cho phép) */}
                  {canManageClasses &&
                    currentClass &&
                    primaryCycle?.status !== 'ENDED' &&
                    (proposalStatus === 'APPROVED_BY_RECTOR' || currentClass.isAnnounced) &&
                    (!currentClass.isAnnounced ? (
                      <Button
                        type="button"
                        onClick={() => setIsAnnounceModalOpen(true)}
                        disabled={announceMutation.isPending || students.length === 0}
                        className="h-8 bg-emerald-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
                      >
                        <Bell className="mr-1.5 size-3.5" /> Công bố danh sách lớp
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setIsAnnounceModalOpen(true)}
                        disabled={announceMutation.isPending}
                        className="h-8 border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        title="Gửi lại thông báo cho sinh viên"
                      >
                        <BellRing className="mr-1.5 size-3.5 text-slate-500" /> Gửi lại thông báo
                      </Button>
                    ))}
                </>
              )}

              {primaryCycle && primaryCycle.status !== 'ENDED' && (
                <Link href={`/dashboard/admission-cycles/${primaryCycle.id}/applications`}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
                  >
                    <CalendarDays className="mr-1.5 size-3.5 text-slate-600" />
                    Đi đến đợt xét tuyển
                  </Button>
                </Link>
              )}

              {currentClass && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleOpenExportPdf()}
                  disabled={isPreparingExport || students.length === 0}
                  className="h-8 border-rose-200 bg-rose-50/70 px-3 text-xs font-semibold text-rose-700 shadow-xs hover:bg-rose-100 hover:text-rose-800"
                >
                  <FileDown className="mr-1.5 size-3.5 text-rose-600" />
                  {isPreparingExport ? 'Đang chuẩn bị...' : 'Xuất danh sách lớp'}
                </Button>
              )}
              {canManageClasses && currentClass && unapprovedStudents.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsUnassignModalOpen(true)}
                  disabled={unassignUnapprovedMutation.isPending}
                  className="h-8 border-rose-300 bg-rose-50/80 px-3 text-xs font-semibold text-rose-700 shadow-xs hover:bg-rose-100 hover:text-rose-800"
                  title="Loại sinh viên không đạt hoặc chưa nộp đợt xét lên lớp"
                >
                  <UserMinus className="mr-1.5 size-3.5 text-rose-600" />
                  Loại SV không đạt ({unapprovedStudents.length})
                </Button>
              )}
              {canManageClasses && currentClass && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditClassModalOpen(true)}
                  className="h-8 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50"
                >
                  <Edit className="mr-1.5 size-3.5 text-slate-600" /> Tùy chỉnh thông tin
                </Button>
              )}
            </>
          }
        />

        {/* Thông báo lý do điều chỉnh hoặc quyết định phê duyệt */}
        {proposalDetail && proposalStatus === 'WAITING_ACADEMIC_AFFAIRS_RETURN' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/90 p-3.5 text-xs text-blue-900 shadow-2xs">
            <Clock className="mt-0.5 size-4 shrink-0 text-blue-600" />
            <div>
              <strong className="font-semibold">
                Ban Giám hiệu đã có ý kiến (
                {proposalDetail.proposal.rectorDecision === 'APPROVED'
                  ? 'Đồng ý phê duyệt'
                  : 'Yêu cầu điều chỉnh'}
                ):
              </strong>
              {proposalDetail.proposal.rectorNotes && (
                <p className="mt-0.5 leading-relaxed text-slate-700">
                  {proposalDetail.proposal.rectorNotes}
                </p>
              )}
              <p className="mt-1 text-[11px] text-blue-700">
                Đang chờ Phòng Đào tạo hoàn tất thủ tục và trả kết quả chính thức cho đơn vị.
              </p>
            </div>
          </div>
        )}

        {proposalDetail && proposalStatus === 'REJECTED' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 text-xs text-rose-900 shadow-2xs">
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <div>
              <strong className="font-semibold">Yêu cầu điều chỉnh danh sách trúng tuyển:</strong>
              <p className="mt-0.5 leading-relaxed text-slate-700">
                {proposalDetail.proposal.academicAffairsReturnNotes ||
                  proposalDetail.proposal.rectorNotes ||
                  proposalDetail.proposal.academicAffairsNotes ||
                  'Vui lòng rà soát và cập nhật lại danh sách sinh viên theo ý kiến chỉ đạo.'}
              </p>
            </div>
          </div>
        )}

        {/* Cảnh báo sinh viên chưa đạt hoặc chưa nộp đợt xét lên lớp */}
        {canManageClasses && unapprovedStudents.length > 0 && (
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-900 shadow-2xs sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <div>
                <strong className="font-semibold">
                  Phát hiện {unapprovedStudents.length} sinh viên chưa hoàn thành đợt xét lên lớp:
                </strong>
                <p className="mt-0.5 leading-relaxed text-slate-700">
                  Các sinh viên này bị đánh giá Không đạt hoặc Chưa nộp hồ sơ ở đợt xét vừa qua
                  nhưng vẫn đang có tên trong lớp. Bạn có thể loại họ khỏi lớp để cập nhật lại sĩ
                  số.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsUnassignModalOpen(true)}
              className="h-8 shrink-0 border-amber-300 bg-white font-semibold text-amber-800 hover:bg-amber-100"
            >
              <UserMinus className="mr-1.5 size-3.5 text-amber-600" />
              Loại khỏi lớp ({unapprovedStudents.length})
            </Button>
          </div>
        )}

        {/* Filter Card */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          {(searchQuery.trim() !== '' || contactFilter !== 'ALL') && (
            <div className="mb-3 flex items-center justify-end">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setSearchQuery('');
                  setContactFilter('ALL');
                  setCurrentPage(1);
                }}
                className="text-accent hover:bg-accent/5 h-7 cursor-pointer gap-1 px-2 text-xs font-semibold"
              >
                <RotateCcw className="size-3" />
                Xóa bộ lọc
              </Button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-6">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm theo MSSV hoặc họ tên..."
                aria-label="Tìm kiếm sinh viên trong lớp"
                className="bg-bg focus:border-accent h-10 w-full rounded-lg border border-slate-200 pr-4 pl-9 text-xs transition-colors placeholder:text-slate-400 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="lg:col-span-4">
              <select
                value={contactFilter}
                onChange={(e) => setContactFilter(e.target.value as any)}
                aria-label="Lọc theo thông tin liên lạc"
                className="focus:border-accent h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 outline-none"
              >
                <option value="ALL">Tất cả thông tin liên lạc</option>
                <option value="HAS_EMAIL">Đã có Email</option>
                <option value="NO_EMAIL">Chưa có Email</option>
                <option value="HAS_PHONE">Đã có Số điện thoại</option>
                <option value="NO_PHONE">Chưa có Số điện thoại</option>
              </select>
            </div>

            <div className="lg:col-span-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void queryClient.invalidateQueries({
                    queryKey: programQueryKeys.classStudents(programId, classId),
                  });
                }}
                className="h-10 w-full border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="mr-1.5 size-3.5" /> Làm mới
              </Button>
            </div>
          </div>
        </section>

        {/* Student Roster Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
          {studentsQuery.isFetching && (
            <div className="bg-accent/10 h-0.5 w-full overflow-hidden">
              <div className="bg-accent h-full w-1/3 animate-[pulse_1s_ease-in-out_infinite]" />
            </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left text-xs sm:text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                <tr>
                  <th scope="col" className="w-12 px-4 py-3 text-center">
                    STT
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('studentCode')}
                    className="group cursor-pointer px-4 py-3 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Mã SV {renderSortIcon('studentCode')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('name')}
                    className="group min-w-[200px] cursor-pointer px-4 py-3 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Họ và tên {renderSortIcon('name')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('institutionalEmail')}
                    className="group cursor-pointer px-4 py-3 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Email {renderSortIcon('institutionalEmail')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('phone')}
                    className="group cursor-pointer px-4 py-3 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Số điện thoại {renderSortIcon('phone')}
                  </th>
                  <th
                    scope="col"
                    onClick={() => handleSort('dateOfBirth')}
                    className="group cursor-pointer px-4 py-3 transition-colors select-none hover:bg-slate-100 hover:text-slate-900"
                  >
                    Ngày sinh {renderSortIcon('dateOfBirth')}
                  </th>
                  <th scope="col" className="w-36 px-4 py-3 text-right">
                    Thao tác
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentsQuery.isLoading ? (
                  <TableRowsSkeleton columns={7} rows={5} />
                ) : students.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-10 text-center">
                      <span className="bg-accent-soft text-accent mx-auto grid size-12 place-items-center rounded-full">
                        <Users aria-hidden="true" className="size-6" />
                      </span>
                      <h2 className="mt-4 text-base font-semibold text-slate-900">
                        {searchQuery
                          ? 'Không tìm thấy sinh viên phù hợp'
                          : 'Chưa có sinh viên nào trong lớp'}
                      </h2>
                      <p className="mx-auto mt-1.5 max-w-md text-xs leading-5 text-slate-500">
                        {searchQuery
                          ? 'Thử thay đổi từ khóa để tìm kiếm lại.'
                          : 'Lớp hiện tại chưa có sinh viên trúng tuyển nào được xếp vào.'}
                      </p>
                    </td>
                  </tr>
                ) : (
                  sortedStudents.map((st, idx) => {
                    const stt = ((pagination?.page ?? 1) - 1) * (pagination?.limit ?? 20) + idx + 1;
                    const candidate = candidateByStudentCodeMap.get(st.studentCode);

                    return (
                      <tr key={st.id} className="bg-surface">
                        <td className="px-4 py-3 font-semibold text-slate-500">{stt}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {candidate ? (
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedCandidateModal({ id: candidate.id, tab: 'LETTER' })
                              }
                              className="text-accent cursor-pointer font-mono font-bold hover:underline"
                              title="Xem hồ sơ ứng viên"
                            >
                              {st.studentCode}
                            </button>
                          ) : (
                            st.studentCode
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {candidate ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedCandidateModal({ id: candidate.id, tab: 'LETTER' })
                                }
                                className="hover:text-accent cursor-pointer text-left font-semibold text-slate-900 hover:underline"
                                title="Xem hồ sơ ứng viên"
                              >
                                {st.name}
                              </button>
                            ) : (
                              <span className="font-semibold text-slate-900">{st.name}</span>
                            )}
                            {st.evaluationStatus === 'REJECTED' && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700">
                                <AlertCircle className="size-3 text-rose-500" /> Không đạt đợt xét
                              </span>
                            )}
                            {st.evaluationStatus === 'UNSUBMITTED' && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                                <Clock className="size-3 text-amber-500" /> Chưa nộp đợt xét
                              </span>
                            )}
                            {st.evaluationStatus === 'APPROVED' && (
                              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                <CheckCircle className="size-3 text-emerald-500" /> Đạt đợt xét
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {st.institutionalEmail ? (
                            <span className="flex items-center gap-1">
                              <Mail className="size-3 text-slate-400" /> {st.institutionalEmail}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa công khai</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {st.phone ? (
                            <span className="flex items-center gap-1">
                              <Phone className="size-3 text-slate-400" /> {st.phone}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa công khai</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {st.dateOfBirth ? (
                            <span className="flex items-center gap-1">
                              <Calendar className="size-3 text-slate-400" />
                              {new Date(st.dateOfBirth).toLocaleDateString('vi-VN')}
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">Chưa công khai</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (candidate) {
                                  setSelectedCandidateModal({ id: candidate.id, tab: 'LETTER' });
                                } else {
                                  setSelectedStudentForView(st);
                                }
                              }}
                              title="Xem hồ sơ"
                              aria-label={`Xem hồ sơ sinh viên ${st.name}`}
                              className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                            >
                              <Eye className="size-4" />
                            </button>

                            {canManageStudents && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(st)}
                                  title="Sửa thông tin cơ bản"
                                  aria-label={`Sửa thông tin sinh viên ${st.name}`}
                                  className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100"
                                >
                                  <Edit className="size-4" />
                                </button>

                                {otherClasses.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setStudentToMove(st);
                                      setTargetMoveClassId(otherClasses[0].id);
                                      setAdminReason('');
                                    }}
                                    title="Chuyển lớp khác"
                                    aria-label={`Chuyển lớp cho sinh viên ${st.name}`}
                                    className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-indigo-600"
                                  >
                                    <Users className="size-4" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => setStudentToRemove(st)}
                                  title="Bỏ khỏi lớp"
                                  aria-label={`Bỏ sinh viên ${st.name} khỏi lớp`}
                                  className="grid size-8 cursor-pointer place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-rose-600"
                                >
                                  <UserMinus className="size-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          {pagination && pagination.totalPages > 1 && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.total}
              currentCount={students.length}
              itemLabel="sinh viên"
              hasPreviousPage={pagination.hasPreviousPage}
              hasNextPage={pagination.hasNextPage}
              onPageChange={(newPage) => setCurrentPage(newPage)}
              variant="bordered"
            />
          )}
        </div>

        {/* View Profile Dialog */}
        {selectedStudentForView && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setSelectedStudentForView(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">Hồ sơ sinh viên</h3>
                <button
                  type="button"
                  onClick={() => setSelectedStudentForView(null)}
                  className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                <StudentAvatar
                  avatarUrl={selectedStudentForView.avatarUrl}
                  name={selectedStudentForView.name}
                  size="lg"
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    {selectedStudentForView.name}
                  </h4>
                  <p className="font-mono text-xs text-slate-500">
                    {selectedStudentForView.studentCode}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex justify-between border-b border-slate-100 py-1">
                  <span className="text-slate-500">Chương trình:</span>
                  <span className="font-semibold text-slate-900">{program.name}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 py-1">
                  <span className="text-slate-500">Lớp KSTN:</span>
                  <span className="font-semibold text-slate-900">{currentClass?.name ?? '—'}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 py-1">
                  <span className="text-slate-500">Email:</span>
                  <span className="font-semibold text-slate-900">
                    {selectedStudentForView.institutionalEmail || '—'}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 py-1">
                  <span className="text-slate-500">Số điện thoại:</span>
                  <span className="font-semibold text-slate-900">
                    {selectedStudentForView.phone || '—'}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-100 py-1">
                  <span className="text-slate-500">Ngày sinh:</span>
                  <span className="font-semibold text-slate-900">
                    {selectedStudentForView.dateOfBirth
                      ? new Date(selectedStudentForView.dateOfBirth).toLocaleDateString('vi-VN')
                      : '—'}
                  </span>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <Button
                  type="button"
                  onClick={() => setSelectedStudentForView(null)}
                  className="bg-accent hover:bg-accent-strong text-white"
                >
                  Đóng
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Student Info Dialog */}
        {studentToEdit && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setStudentToEdit(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">Sửa thông tin sinh viên</h3>
                <button
                  type="button"
                  onClick={() => setStudentToEdit(null)}
                  className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    MÃ SINH VIÊN (MSSV)
                  </label>
                  <input
                    type="text"
                    disabled
                    value={studentToEdit.studentCode}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 font-mono text-xs text-slate-500"
                  />
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Mã sinh viên là cố định theo tài khoản.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">HỌ VÀ TÊN</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    SỐ ĐIỆN THOẠI
                  </label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="VD: 0912345678"
                    className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">NGÀY SINH</label>
                  <input
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                    className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                  />
                </div>

                {isSystemAdmin && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      LÝ DO THỰC HIỆN (ADMIN BẮT BUỘC) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={adminReason}
                      onChange={(e) => setAdminReason(e.target.value)}
                      placeholder="Nhập lý do sửa thông tin sinh viên..."
                      className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStudentToEdit(null)}
                    disabled={updateStudentMutation.isPending}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    disabled={updateStudentMutation.isPending}
                    className="bg-accent hover:bg-accent-strong text-white"
                  >
                    {updateStudentMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Move Class Dialog */}
        {studentToMove && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setStudentToMove(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">
                  Chuyển sinh viên sang lớp khác
                </h3>
                <button
                  type="button"
                  onClick={() => setStudentToMove(null)}
                  className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleMoveSubmit} className="space-y-4">
                <div className="space-y-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                  <p>
                    Sinh viên: <strong>{studentToMove.name}</strong> ({studentToMove.studentCode})
                  </p>
                  <p>
                    Lớp hiện tại: <strong>{currentClass?.name}</strong>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    CHỌN LỚP ĐÍCH
                  </label>
                  <select
                    value={targetMoveClassId}
                    onChange={(e) => setTargetMoveClassId(e.target.value)}
                    className="focus:border-accent mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:outline-none"
                  >
                    {otherClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code}) - Hiện có {c.memberCount} SV
                      </option>
                    ))}
                  </select>
                </div>

                {isSystemAdmin && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      LÝ DO THỰC HIỆN (ADMIN BẮT BUỘC) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={adminReason}
                      onChange={(e) => setAdminReason(e.target.value)}
                      placeholder="Nhập lý do chuyển lớp..."
                      className="focus:border-accent mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setStudentToMove(null)}
                    disabled={moveEnrollmentMutation.isPending}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    disabled={moveEnrollmentMutation.isPending || !targetMoveClassId}
                    className="bg-accent hover:bg-accent-strong text-white"
                  >
                    {moveEnrollmentMutation.isPending ? 'Đang chuyển...' : 'Xác nhận chuyển lớp'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Remove from Class Confirmation Modal */}
        <ConfirmationModal
          isOpen={Boolean(studentToRemove)}
          onClose={() => setStudentToRemove(null)}
          onConfirm={() => {
            if (studentToRemove) {
              moveEnrollmentMutation.mutate({
                enrollmentId: studentToRemove.enrollmentId,
                payload: {
                  adminReason: isSystemAdmin ? 'Admin remove student from class' : undefined,
                  classId: null,
                  expectedClassId: classId,
                },
              });
            }
          }}
          isLoading={moveEnrollmentMutation.isPending}
          variant="destructive"
          title="Bỏ sinh viên khỏi lớp"
          description={
            studentToRemove
              ? `Bạn có chắc chắn muốn bỏ sinh viên "${studentToRemove.name}" (${studentToRemove.studentCode}) khỏi lớp này? Hồ sơ xét tuyển nguồn được giữ lại và trả về trạng thái đã duyệt đạt, sinh viên vẫn ở lại chương trình.`
              : ''
          }
          confirmText="Xác nhận bỏ khỏi lớp"
        />

        {/* Batch Unassign Unapproved Students Confirmation Modal */}
        <ConfirmationModal
          isOpen={isUnassignModalOpen}
          onClose={() => setIsUnassignModalOpen(false)}
          onConfirm={() => unassignUnapprovedMutation.mutate()}
          isLoading={unassignUnapprovedMutation.isPending}
          variant="destructive"
          title="Loại sinh viên không đạt / chưa nộp khỏi lớp"
          description={
            <div>
              <p>
                Bạn có chắc chắn muốn loại <strong>{unapprovedStudents.length}</strong> sinh viên
                sau khỏi lớp <strong>{currentClass?.name ?? currentClass?.code}</strong>?
              </p>
              <ul className="mt-3 max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-md border border-slate-200 bg-white p-2.5 text-left">
                {unapprovedStudents.map((st) => (
                  <li key={st.id} className="flex items-center justify-between py-2 text-xs">
                    <div>
                      <span className="font-semibold text-slate-800">{st.name}</span>
                      <span className="ml-1 font-mono text-slate-500">({st.studentCode})</span>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold ${
                        st.evaluationStatus === 'REJECTED'
                          ? 'border border-rose-200 bg-rose-50 text-rose-700'
                          : 'border border-amber-200 bg-amber-50 text-amber-700'
                      }`}
                    >
                      {st.evaluationStatus === 'REJECTED' ? 'Không đạt' : 'Chưa nộp hồ sơ'}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                Các sinh viên này sẽ được gỡ khỏi danh sách lớp hiện tại, sĩ số lớp sẽ tự động giảm
                tương ứng.
              </p>
            </div>
          }
          confirmText="Xác nhận loại khỏi lớp"
        />

        {/* Edit Class Modal */}
        <ClassEditModal
          isOpen={isEditClassModalOpen}
          onClose={() => setIsEditClassModalOpen(false)}
          programId={programId}
          classItem={currentClass ?? null}
          targetCohort={program.entryCohortCode?.replace(/^K/i, '')}
          isSystemAdmin={isSystemAdmin}
        />

        {/* Announce Class Confirmation Modal */}
        <ConfirmationModal
          isOpen={isAnnounceModalOpen}
          onClose={() => setIsAnnounceModalOpen(false)}
          onConfirm={() => announceMutation.mutate()}
          isLoading={announceMutation.isPending}
          title="Công bố danh sách"
          description={
            currentClass?.isAnnounced
              ? `Danh sách lớp đã được công bố trước đó. Bạn có chắc chắn muốn gửi lại thông báo cho tất cả ${pagination?.total ?? students.length} sinh viên trong lớp này không?`
              : `Hành động này sẽ chính thức công bố danh sách lớp học đến toàn bộ ${pagination?.total ?? students.length} sinh viên đã được xếp vào lớp ${currentClass?.name || currentClass?.code}. Sinh viên sẽ nhận được thông báo trong hệ thống và có thể thấy lớp học của mình. Bạn có chắc chắn muốn chốt danh sách?`
          }
          confirmText="Xác nhận & Gửi thông báo"
          variant="success"
        />

        {/* Export Appendix 2 PDF Dialog */}
        {currentClass && (
          <ClassAppendixPdfDialog
            isOpen={isExportPdfModalOpen}
            onClose={() => setIsExportPdfModalOpen(false)}
            program={program}
            currentClass={currentClass}
            students={exportStudentsList}
          />
        )}

        {/* Candidate Full Application Dossier Modal */}
        <CandidateApplicationModal
          isOpen={Boolean(selectedCandidateModal)}
          candidateId={selectedCandidateModal?.id ?? null}
          initialTab={selectedCandidateModal?.tab ?? 'LETTER'}
          onClose={() => setSelectedCandidateModal(null)}
        />

        {/* Submit Proposal Modal for the entire program */}
        {(activeAdmissionCycle || primaryCycle) && (
          <SubmitProposalModal
            isOpen={isSubmitProposalModalOpen}
            onClose={() => setIsSubmitProposalModalOpen(false)}
            candidateCount={proposalDetail?.candidates?.length ?? 0}
            onSubmit={(notes) => submitProposalMutation.mutate(notes)}
            isPending={submitProposalMutation.isPending}
          />
        )}

        {/* Rector Decision Modal for BGH approval */}
        <RectorDecisionModal
          isOpen={isRectorModalOpen}
          onClose={() => setIsRectorModalOpen(false)}
          onSubmit={(input) => decideMutation.mutate(input)}
          isPending={decideMutation.isPending}
        />

        {/* Reject Proposal Modal */}
        <RejectProposalModal
          isOpen={isRejectModalOpen}
          onClose={() => setIsRejectModalOpen(false)}
          onSubmit={(notes) => decideMutation.mutate({ action: 'REJECT', notes })}
          isPending={decideMutation.isPending}
          roleName={isSchoolLeadership ? 'Ban Giám hiệu' : 'Phòng Đào tạo'}
        />

        {/* Forward Proposal Modal for Academic Affairs */}
        <ForwardProposalModal
          isOpen={isForwardModalOpen}
          onClose={() => setIsForwardModalOpen(false)}
          onSubmit={(notes) => forwardMutation.mutate(notes)}
          isPending={forwardMutation.isPending}
        />

        {/* Return Proposal Result Modal */}
        <ReturnProposalResultModal
          isOpen={isReturnResultModalOpen}
          onClose={() => setIsReturnResultModalOpen(false)}
          onSubmit={(notes) => returnResultMutation.mutate(notes)}
          isPending={returnResultMutation.isPending}
          rectorDecision={proposalDetail?.proposal?.rectorDecision}
          rectorDecisionNo={proposalDetail?.proposal?.rectorDecisionNo}
          rectorNotes={proposalDetail?.proposal?.rectorNotes}
        />
      </div>
    </main>
  );
}
