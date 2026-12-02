'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'next/navigation';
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
  const queryClient = useQueryClient();
  const programId = (params?.programId as string) || '';
  const classId = (params?.classId as string) || '';

  const { user } = useRbac();
  const roleCodes = user?.roleCodes ?? [];
  const isStudent = roleCodes.includes('STUDENT');
  const isSystemAdmin = roleCodes.includes('SYSTEM_ADMINISTRATOR');
  const isSchoolLeadership = roleCodes.includes('SCHOOL_LEADERSHIP') || isSystemAdmin;
  const isAcademicAffairs =
    roleCodes.includes('ACADEMIC_AFFAIRS_REPRESENTATIVE') ||
    Boolean(user?.permissions?.includes('PROGRAM_APPROVE')) ||
    isSystemAdmin;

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
    admissionCyclesQueryOptions({ programId: program?.id }, Boolean(program?.id)),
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
  const primaryCycle = activeAdmissionCycle ?? programCycles[0] ?? null;

  const proposalQuery = useQuery({
    enabled: Boolean(primaryCycle?.id),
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
  const [selectedStudentForView, setSelectedStudentForView] = useState<ClassStudent | null>(null);
  const [studentToEdit, setStudentToEdit] = useState<ClassStudent | null>(null);
  const [studentToMove, setStudentToMove] = useState<ClassStudent | null>(null);
  const [studentToRemove, setStudentToRemove] = useState<ClassStudent | null>(null);

  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);
  const [isForwardModalOpen, setIsForwardModalOpen] = useState(false);
  const [isRectorModalOpen, setIsRectorModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isReturnResultModalOpen, setIsReturnResultModalOpen] = useState(false);
  const [selectedCandidateModal, setSelectedCandidateModal] = useState<{
    id: string;
    tab: 'LETTER' | 'CRITERIA';
  } | null>(null);

  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editDob, setEditDob] = useState('');
  const [adminReason, setAdminReason] = useState('');
  const [targetMoveClassId, setTargetMoveClassId] = useState('');

  const getTargetCycleId = () => activeAdmissionCycle?.id ?? primaryCycle?.id;

  const mutations = useProgramClassMutations({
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
    const candidate = candidateByStudentCodeMap.get(student.studentCode);
    if (candidate) {
      setSelectedCandidateModal({ id: candidate.id, tab: 'LETTER' });
    } else {
      setSelectedStudentForView(student);
    }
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
    isForwardModalOpen,
    isPreparingExport,
    isRectorModalOpen,
    isRejectModalOpen,
    isReturnResultModalOpen,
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
    searchQuery,
    selectedCandidateModal,
    selectedStudentForView,
    setAdminReason,
    setCurrentPage,
    setEditDob,
    setEditName,
    setEditPhone,
    setIsAnnounceModalOpen,
    setIsEditClassModalOpen,
    setIsExportPdfModalOpen,
    setIsForwardModalOpen,
    setIsRectorModalOpen,
    setIsRejectModalOpen,
    setIsReturnResultModalOpen,
    setIsSubmitProposalModalOpen,
    setSelectedCandidateModal,
    setSelectedStudentForView,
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
