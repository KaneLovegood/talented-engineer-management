'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { getCycleProposal } from '@/features/admission-cycles/api/admission-cycles.api';
import { admissionCyclesQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import type { CycleProposalCandidate } from '@/features/admission-cycles/types/admission-cycle.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { fetchAllClassStudents } from '@/features/programs/api/programs.api';
import {
  classStudentsQueryOptions,
  programClassesQueryOptions,
  programDetailQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type { ClassStudent } from '@/features/programs/types/programs.types';
import { useDebounce } from '@/hooks/use-debounce';

import {
  type ClassStudentSortColumn,
  type ContactFilter,
  filterStudentsByContact,
  sortClassStudents,
  type SortDirection,
} from '../lib/program-class-helpers';
import { useProgramClassMutations } from './use-program-class-mutations';

const PAGE_LIMIT = 20;

export function useProgramClassDetail() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const programId = (params?.programId as string) || '';
  const classId = (params?.classId as string) || '';
  const requestedCycleId = searchParams.get('cycleId')?.trim() || null;

  const { canRead, canUpdate, hasAnyPermission, hasPermission, user } = useRbac();
  const roleCodes = user?.roleCodes ?? [];
  const isStudent = roleCodes.includes('STUDENT');
  const isSystemAdmin = roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const hasProposalApprove =
    isSystemAdmin || hasAnyPermission('PROPOSAL_APPROVE', 'PROGRAM_APPROVE');
  const canReadProposal = isSystemAdmin || hasAnyPermission('PROPOSAL_READ', 'PROPOSAL_APPROVE');
  const canReadCycles = isSystemAdmin || canRead('PROGRAM_CYCLE');
  const hasProgramUpdatePermission = isSystemAdmin || canUpdate('PROGRAM');
  const isSchoolLeadership =
    isSystemAdmin || (roleCodes.includes('SCHOOL_LEADERSHIP') && hasProposalApprove);
  const isAcademicAffairs =
    isSystemAdmin || (!roleCodes.includes('SCHOOL_LEADERSHIP') && hasProposalApprove);

  // Search, filter, sort & pagination state
  const [searchQuery, setSearchQuery] = useState('');
  const debouncedSearch = useDebounce(searchQuery, 250);
  const [contactFilter, setContactFilter] = useState<ContactFilter>('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [sortColumn, setSortColumn] = useState<ClassStudentSortColumn | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Queries
  const programQuery = useQuery(programDetailQueryOptions(programId));
  const classesQuery = useQuery(programClassesQueryOptions(programId));
  const studentsQuery = useQuery(
    classStudentsQueryOptions(programId, classId, {
      limit: PAGE_LIMIT,
      page: currentPage,
      q: debouncedSearch,
    }),
  );

  const program = programQuery.data;
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);
  const currentClass = useMemo(() => classes.find((cls) => cls.id === classId), [classes, classId]);
  const otherClasses = useMemo(
    () => classes.filter((cls) => cls.id !== classId),
    [classes, classId],
  );

  // Cycles & proposal context
  const cyclesQuery = useQuery(
    admissionCyclesQueryOptions({ programId: program?.id }, Boolean(program?.id) && canReadCycles),
  );
  const programCycles = useMemo(() => cyclesQuery.data ?? [], [cyclesQuery.data]);
  const activeAdmissionCycle = useMemo(() => {
    return (
      programCycles.find(
        (cycle) =>
          cycle.type === 'ADMISSION' &&
          (cycle.status === 'IN_PROGRESS' || cycle.status === 'DRAFT'),
      ) ?? null
    );
  }, [programCycles]);
  const primaryCycle = useMemo(() => {
    if (requestedCycleId) {
      const requested = programCycles.find((cycle) => cycle.id === requestedCycleId);
      if (requested) {
        return requested;
      }
    }
    return activeAdmissionCycle ?? programCycles[0] ?? null;
  }, [activeAdmissionCycle, programCycles, requestedCycleId]);

  const proposalQuery = useQuery({
    enabled: Boolean(primaryCycle?.id) && canReadProposal,
    queryKey: ['program-cycles', primaryCycle?.id, 'proposal'],
    queryFn: () => {
      if (!primaryCycle?.id) {
        throw new Error('Không tìm thấy đợt xét tuyển.');
      }
      return getCycleProposal(primaryCycle.id);
    },
  });
  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';

  const candidateByStudentCodeMap = useMemo(() => {
    const map = new Map<string, CycleProposalCandidate>();
    for (const candidate of proposalDetail?.candidates ?? []) {
      if (candidate.studentCode) {
        map.set(candidate.studentCode, candidate);
      }
    }
    return map;
  }, [proposalDetail?.candidates]);

  const studentsData = studentsQuery.data;
  const students = useMemo(() => studentsData?.items ?? [], [studentsData?.items]);
  const pagination = studentsData?.pagination;

  const isProgramOperatorInScope = useMemo(() => {
    if (!user || !program) {
      return false;
    }
    if (user.roleCodes.includes('SYSTEM_ADMINISTRATOR')) {
      return true;
    }
    if (user.roleCodes.includes('MAJOR_HEAD') && user.majorCodes?.includes(program.majorCode)) {
      return true;
    }
    if (user.roleCodes.includes('KSTN_PROGRAM_COORDINATOR')) {
      return user.programIds?.length
        ? user.programIds.includes(program.id)
        : Boolean(user.majorCodes?.includes(program.majorCode));
    }
    return false;
  }, [user, program]);
  const canManageStudents = hasProgramUpdatePermission && isProgramOperatorInScope;
  const canManageClasses = canManageStudents;
  const canSubmitProposal = useMemo(() => {
    if (!user || !program) {
      return false;
    }
    if (isSystemAdmin) {
      return true;
    }
    if (!hasPermission('PROPOSAL_CREATE')) {
      return false;
    }
    if (isProgramOperatorInScope) {
      return true;
    }
    return Boolean(
      user.roleCodes.includes('FACULTY_LEADERSHIP_REPRESENTATIVE') &&
      user.facultyCodes?.includes(program.facultyCode),
    );
  }, [hasPermission, isProgramOperatorInScope, isSystemAdmin, program, user]);

  const unapprovedStudents = useMemo(() => {
    return students.filter(
      (student) =>
        student.evaluationStatus === 'REJECTED' || student.evaluationStatus === 'UNSUBMITTED',
    );
  }, [students]);

  const filteredStudents = useMemo(
    () => filterStudentsByContact(students, contactFilter),
    [students, contactFilter],
  );

  const sortedStudents = useMemo(
    () => sortClassStudents(filteredStudents, sortColumn, sortDirection),
    [filteredStudents, sortColumn, sortDirection],
  );

  // Modal & action state
  const [isEditClassModalOpen, setIsEditClassModalOpen] = useState(false);
  const [isExportPdfModalOpen, setIsExportPdfModalOpen] = useState(false);
  const [isAnnounceModalOpen, setIsAnnounceModalOpen] = useState(false);
  const [exportStudentsList, setExportStudentsList] = useState<ClassStudent[]>([]);
  const [isPreparingExport, setIsPreparingExport] = useState(false);
  const [studentToEdit, setStudentToEdit] = useState<ClassStudent | null>(null);
  const [studentToMove, setStudentToMove] = useState<ClassStudent | null>(null);
  const [studentToRemove, setStudentToRemove] = useState<ClassStudent | null>(null);

  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDob, setEditDob] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [targetMoveClassId, setTargetMoveClassId] = useState('');

  const getTargetCycleId = () => primaryCycle?.id ?? activeAdmissionCycle?.id;

  const mutations = useProgramClassMutations({
    classId,
    getTargetCycleId,
    programId,
    setIsAnnounceModalOpen,
    setIsSubmitProposalModalOpen,
    setStudentToEdit,
    setStudentToMove,
    setStudentToRemove,
  });

  const handleSort = (columnKey: ClassStudentSortColumn) => {
    if (sortColumn === columnKey) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1);
  };

  const handleContactFilterChange = (value: ContactFilter) => {
    setContactFilter(value);
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setContactFilter('ALL');
    setCurrentPage(1);
  };

  const handleRefreshStudents = () => {
    void queryClient.invalidateQueries({
      queryKey: programQueryKeys.classStudents(programId, classId),
    });
  };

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

  const handleInspectStudent = (student: ClassStudent) => {
    router.push(`/dashboard/programs/${programId}/classes/${classId}/students/${student.id}`);
  };

  const openEditModal = (student: ClassStudent) => {
    setStudentToEdit(student);
    setEditName(student.name);
    setEditPhone(student.phone ?? '');
    setEditDob(student.dateOfBirth ?? '');
    setAdminReason('');
  };

  const openMoveModal = (student: ClassStudent) => {
    setStudentToMove(student);
    setTargetMoveClassId(otherClasses[0]?.id ?? '');
    setAdminReason('');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToEdit) {
      return;
    }
    mutations.updateStudentMutation.mutate({
      data: {
        adminReason: isSystemAdmin ? adminReason.trim() : undefined,
        dateOfBirth: editDob || undefined,
        name: editName.trim() || undefined,
        phone: editPhone.trim() || undefined,
      },
      studentId: studentToEdit.id,
    });
  };

  const handleMoveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentToMove || !targetMoveClassId) {
      return;
    }
    mutations.moveEnrollmentMutation.mutate({
      enrollmentId: studentToMove.enrollmentId,
      payload: {
        adminReason: isSystemAdmin ? adminReason.trim() : undefined,
        classId: targetMoveClassId,
        expectedClassId: classId,
      },
    });
  };

  const handleRemoveStudentConfirm = () => {
    if (!studentToRemove) {
      return;
    }
    mutations.moveEnrollmentMutation.mutate({
      enrollmentId: studentToRemove.enrollmentId,
      payload: {
        adminReason: isSystemAdmin ? 'Admin remove student from class' : undefined,
        classId: null,
        expectedClassId: classId,
      },
    });
  };

  return {
    ...mutations,
    activeAdmissionCycle,
    adminReason,
    candidateByStudentCodeMap,
    canManageClasses,
    canManageStudents,
    canSubmitProposal,
    classId,
    classes,
    classesQuery,
    contactFilter,
    currentClass,
    currentPage,
    editDob,
    editName,
    editPhone,
    exportStudentsList,
    filteredStudents,
    handleContactFilterChange,
    handleEditSubmit,
    handleInspectStudent,
    handleMoveSubmit,
    handleOpenExportPdf,
    handleRefreshStudents,
    handleRemoveStudentConfirm,
    handleResetFilters,
    handleSearchChange,
    handleSort,
    isAcademicAffairs,
    isAnnounceModalOpen,
    isEditClassModalOpen,
    isExportPdfModalOpen,
    isPreparingExport,
    isSchoolLeadership,
    isSearching: searchQuery !== debouncedSearch,
    isStudent,
    isSubmitProposalModalOpen,
    isSystemAdmin,
    openEditModal,
    openMoveModal,
    otherClasses,
    pagination,
    primaryCycle,
    program,
    programId,
    programQuery,
    proposalDetail,
    proposalStatus,
    requestedCycleId,
    searchQuery,
    setAdminReason,
    setCurrentPage,
    setEditDob,
    setEditName,
    setEditPhone,
    setIsAnnounceModalOpen,
    setIsEditClassModalOpen,
    setIsExportPdfModalOpen,
    setIsSubmitProposalModalOpen,
    setStudentToEdit,
    setStudentToMove,
    setStudentToRemove,
    setTargetMoveClassId,
    sortColumn,
    sortDirection,
    sortedStudents,
    students,
    studentsQuery,
    studentToEdit,
    studentToMove,
    studentToRemove,
    targetMoveClassId,
    unapprovedStudents,
  };
}

export type ProgramClassDetailVM = ReturnType<typeof useProgramClassDetail>;
