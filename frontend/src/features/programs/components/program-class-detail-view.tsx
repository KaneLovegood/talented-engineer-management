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
  CheckCircle,
  Clock,
  Edit,
  Eye,
  FileDown,
  GraduationCap,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Send,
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
import { Pagination } from '@/components/ui/pagination';
import { TableSkeleton } from '@/components/ui/skeleton';
import {
  getCycleProposal,
  submitCycleProposal,
} from '@/features/admission-cycles/api/admission-cycles.api';
import {
  admissionCycleQueryKeys,
  admissionCyclesQueryOptions,
} from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { SubmitProposalModal } from '@/features/final-results/components/proposal-action-modals';
import {
  announceProgramClass,
  fetchAllClassStudents,
  moveEnrollmentClass,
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

  // Search & Pagination states
  const [searchQuery, setSearchQuery] = useState('');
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

  // Admission cycle & proposal workflow for this program
  const cyclesQuery = useQuery(admissionCyclesQueryOptions({ programId }, Boolean(programId)));
  const currentCycle = cyclesQuery.data?.[0];

  const proposalQuery = useQuery({
    enabled: Boolean(currentCycle?.id),
    queryKey: ['program-cycles', currentCycle?.id, 'proposal'],
    queryFn: () => getCycleProposal(currentCycle!.id),
  });

  const proposalDetail = proposalQuery.data;
  const proposalStatus = proposalDetail?.proposal?.status || 'DRAFT';
  const [isSubmitProposalModalOpen, setIsSubmitProposalModalOpen] = useState(false);

  const submitProposalMutation = useMutation({
    mutationFn: (notes: string) => {
      if (!currentCycle?.id) {
        throw new Error('Chưa có đợt xét tuyển liên kết để trình.');
      }
      return submitCycleProposal(currentCycle.id, { notes });
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({
        queryKey: ['program-cycles', currentCycle?.id, 'proposal'],
      });
      queryClient.setQueryData(['program-cycles', currentCycle?.id, 'proposal'], data);
      notification.success('Đã trình danh sách sinh viên lên Phòng Đào tạo!');
      setIsSubmitProposalModalOpen(false);
    },
    onError: (err: any) => {
      notification.error(err.response?.data?.message || 'Lỗi khi trình danh sách.');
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

  const handleSort = (columnKey: string) => {
    if (sortColumn === columnKey) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(columnKey);
      setSortDirection('asc');
    }
  };

  const sortedStudents = useMemo(() => {
    if (!sortColumn) {
      return students;
    }
    return [...students].sort((a, b) => {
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
  }, [students, sortColumn, sortDirection]);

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
        {/* Navigation Back Button */}
        <div>
          <BackButton fallbackUrl={`/dashboard/programs/${program.id}`} />
        </div>

        {/* Header Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 lg:p-7">
          {/* Top Section: Class Icon, Name, and Status Badges */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5 sm:gap-4">
              <div className="bg-accent/10 text-accent ring-accent/20 grid size-12 shrink-0 place-items-center rounded-xl ring-1 sm:size-14">
                <GraduationCap className="size-6 sm:size-7" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-[family-name:var(--font-hanken)] text-xl font-bold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
                    {currentClass?.name ?? currentClass?.code ?? 'Danh sách lớp'}
                  </h1>
                  {currentClass?.code &&
                    currentClass.name &&
                    currentClass.name !== currentClass.code && (
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600">
                        {currentClass.code}
                      </span>
                    )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {currentClass?.isAnnounced ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                      <CheckCircle className="size-3.5 text-emerald-600" />
                      <span>
                        Đã công bố (
                        {currentClass.announcedAt
                          ? new Date(currentClass.announcedAt).toLocaleDateString('vi-VN')
                          : 'Đã chốt'}
                        )
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                      <Clock className="size-3.5 text-amber-600" />
                      <span>Đang xét duyệt</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Section: Quick Info / Chips on left & Actions on right */}
          <div className="mt-5 flex flex-col gap-4 border-t border-slate-100 pt-4 lg:flex-row lg:items-center lg:justify-between">
            {/* Metadata Chips */}
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-slate-600">
                <Users className="size-3.5 text-slate-400" />
                <span>Sĩ số:</span>
                <strong className="font-semibold text-slate-900">
                  {pagination?.total ?? students.length}
                  {currentClass?.capacity ? ` / ${currentClass.capacity}` : ''} sinh viên
                </strong>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              {canManageClasses && currentClass && !currentClass.isAnnounced && (
                <>
                  {(proposalStatus === 'DRAFT' || proposalStatus === 'REJECTED') && (
                    <Button
                      type="button"
                      onClick={() => setIsSubmitProposalModalOpen(true)}
                      disabled={submitProposalMutation.isPending || students.length === 0}
                      className="bg-accent hover:bg-accent-strong h-9 px-3.5 text-xs font-semibold text-white shadow-2xs sm:text-sm"
                    >
                      <Send className="mr-1.5 size-4" /> Trình Phòng Đào tạo
                    </Button>
                  )}

                  {proposalStatus === 'SUBMITTED_TO_ACADEMIC_AFFAIRS' && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
                      <Clock className="size-3.5 text-amber-600" />
                      Đã trình P. Đào tạo
                    </span>
                  )}

                  {proposalStatus === 'SUBMITTED_TO_RECTOR' && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800">
                      <Clock className="size-3.5 text-indigo-600" />
                      Đã trình BGH
                    </span>
                  )}
                </>
              )}

              {canManageClasses &&
                currentClass &&
                (!currentClass.isAnnounced ? (
                  <Button
                    type="button"
                    onClick={() => setIsAnnounceModalOpen(true)}
                    disabled={announceMutation.isPending || students.length === 0}
                    className="h-9 bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700 sm:text-sm"
                  >
                    <Bell className="mr-1.5 size-4" /> Công bố danh sách
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsAnnounceModalOpen(true)}
                    disabled={announceMutation.isPending}
                    className="h-9 border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:text-sm"
                    title="Gửi lại thông báo cho sinh viên"
                  >
                    <BellRing className="mr-1.5 size-3.5 text-slate-500" /> Gửi lại thông báo
                  </Button>
                ))}
              {currentClass && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleOpenExportPdf()}
                  disabled={isPreparingExport || students.length === 0}
                  className="h-9 border-rose-200 bg-rose-50/70 px-3.5 text-xs font-semibold text-rose-700 shadow-2xs hover:bg-rose-100 hover:text-rose-800 sm:text-sm"
                >
                  <FileDown className="mr-1.5 size-4 text-rose-600" />
                  {isPreparingExport ? 'Đang chuẩn bị...' : 'Xuất PDF'}
                </Button>
              )}
              {canManageClasses && currentClass && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditClassModalOpen(true)}
                  className="h-9 border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:text-sm"
                >
                  <Edit className="mr-1.5 size-3.5 text-slate-600 sm:size-4" /> Tùy chỉnh thông tin
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Filter Card */}
        <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
              Bộ lọc tìm kiếm
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative sm:col-span-2 lg:col-span-10">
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
        {studentsQuery.isLoading ? (
          <TableSkeleton rows={5} label="Đang tải danh sách sinh viên..." />
        ) : students.length === 0 ? (
          <section className="flex min-h-72 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center shadow-xs">
            <span className="bg-accent-soft text-accent grid size-12 place-items-center rounded-full">
              <Users aria-hidden="true" className="size-6" />
            </span>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              {searchQuery ? 'Không tìm thấy sinh viên phù hợp' : 'Chưa có sinh viên nào trong lớp'}
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-5 text-slate-500">
              {searchQuery
                ? 'Thử thay đổi từ khóa để tìm kiếm lại.'
                : 'Lớp hiện tại chưa có sinh viên trúng tuyển nào được xếp vào.'}
            </p>
          </section>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs">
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
                  {sortedStudents.map((st, idx) => {
                    const stt = ((pagination?.page ?? 1) - 1) * (pagination?.limit ?? 20) + idx + 1;

                    return (
                      <tr key={st.id} className="bg-surface">
                        <td className="px-4 py-3 font-semibold text-slate-500">{stt}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {st.studentCode}
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-slate-900">{st.name}</span>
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
                              onClick={() => setSelectedStudentForView(st)}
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
                  })}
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
        )}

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

        {/* Submit Proposal to Academic Affairs Modal */}
        <SubmitProposalModal
          isOpen={isSubmitProposalModalOpen}
          onClose={() => setIsSubmitProposalModalOpen(false)}
          onSubmit={(notes) => submitProposalMutation.mutate(notes)}
          isPending={submitProposalMutation.isPending}
          candidateCount={pagination?.total ?? students.length}
        />
      </div>
    </main>
  );
}
