'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  Mail,
  Phone,
  RefreshCw,
  Search,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { TableSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { moveEnrollmentClass, updateClassStudent } from '@/features/programs/api/programs.api';
import { ClassEditModal } from '@/features/programs/components/class-edit-modal';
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
  const [selectedStudentForView, setSelectedStudentForView] = useState<ClassStudent | null>(null);
  const [studentToEdit, setStudentToEdit] = useState<ClassStudent | null>(null);
  const [studentToMove, setStudentToMove] = useState<ClassStudent | null>(null);
  const [studentToRemove, setStudentToRemove] = useState<ClassStudent | null>(null);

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
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <TableSkeleton />
        </div>
      </main>
    );
  }

  if (!program) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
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
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Navigation Back Button */}
        <div>
          <Button
            nativeButton={false}
            render={<Link href={`/dashboard/programs/${program.id}`} />}
            variant="outline"
            className="h-8.5 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:h-9 sm:px-3.5 sm:text-sm"
          >
            <ArrowLeft className="mr-1.5 size-3.5 sm:size-4" /> Quay lại
          </Button>
        </div>

        {/* Header Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {currentClass?.name ?? currentClass?.code ?? 'Danh sách lớp'}
                </h1>
                {/* ponytail: show code badge only when distinct from class name to avoid duplicate title badge */}
                {currentClass?.code &&
                  currentClass.name &&
                  currentClass.name !== currentClass.code && (
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-medium text-slate-600">
                      {currentClass.code}
                    </span>
                  )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                <span className="font-medium text-slate-700">{program.name}</span>
                {/* ponytail: skip cohort if already present in program name; upgrade: explicit model field if cohorts decouple */}
                {!isCohortInProgramName && program.entryCohortCode && (
                  <>
                    <span className="text-slate-300">•</span>
                    <span>Khóa {program.entryCohortCode}</span>
                  </>
                )}
                <span className="text-slate-300">•</span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <Users className="size-3.5 text-slate-400" />
                  <span>Sĩ số:</span>
                  <strong className="font-semibold text-slate-900">
                    {pagination?.total ?? students.length} sinh viên chính thức
                  </strong>
                </span>
              </div>
            </div>

            {canManageClasses && currentClass && (
              <div className="flex shrink-0 items-center">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditClassModalOpen(true)}
                  className="h-8.5 border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 sm:h-9 sm:px-3.5 sm:text-sm"
                >
                  <Edit className="mr-1.5 size-3.5 sm:size-4" /> Tùy chỉnh thông tin lớp học
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Table Toolbar */}
        <div className="shadow-3xs flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Tìm theo MSSV hoặc họ tên..."
              className="h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs focus:border-[#002b6b] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void queryClient.invalidateQueries({
                  queryKey: programQueryKeys.classStudents(programId, classId),
                });
              }}
              className="h-10 text-xs"
            >
              <RefreshCw className="mr-1.5 size-3.5" /> Làm mới
            </Button>
          </div>
        </div>

        {/* Student Roster Table */}
        <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Users className="size-5 text-[#002b6b]" />
            Danh sách sinh viên trong lớp ({pagination?.total ?? students.length})
          </h2>

          {studentsQuery.isLoading ? (
            <TableSkeleton rows={5} />
          ) : students.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <Users className="mx-auto size-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Chưa có sinh viên nào trong lớp
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {searchQuery
                  ? 'Không tìm thấy sinh viên phù hợp với từ khóa.'
                  : 'Lớp hiện tại chưa có sinh viên trúng tuyển nào được xếp vào.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold tracking-wider text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">STT</th>
                    <th className="px-4 py-3">Mã SV</th>
                    <th className="px-4 py-3">Họ và tên</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Số điện thoại</th>
                    <th className="px-4 py-3">Ngày sinh</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st, idx) => {
                    const stt = ((pagination?.page ?? 1) - 1) * (pagination?.limit ?? 20) + idx + 1;
                    const initials = st.name
                      ? st.name
                          .split(' ')
                          .filter(Boolean)
                          .map((n) => n[0])
                          .slice(-2)
                          .join('')
                          .toUpperCase()
                      : 'SV';

                    return (
                      <tr key={st.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-semibold text-slate-500">{stt}</td>
                        <td className="px-4 py-3 font-mono font-bold text-slate-900">
                          {st.studentCode}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="grid size-7 place-items-center rounded-full bg-[#e9efff] text-[11px] font-bold text-[#002b6b]">
                              {initials}
                            </span>
                            <span className="font-semibold text-slate-900">{st.name}</span>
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
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSelectedStudentForView(st)}
                              className="h-8 px-2 text-[#002b6b] hover:bg-[#e9efff]"
                              title="Xem hồ sơ"
                            >
                              <Eye className="size-3.5" />
                            </Button>

                            {canManageStudents && (
                              <>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEditModal(st)}
                                  className="h-8 px-2 text-slate-600 hover:text-[#002b6b]"
                                  title="Sửa thông tin cơ bản"
                                >
                                  <Edit className="size-3.5" />
                                </Button>

                                {otherClasses.length > 0 && (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                      setStudentToMove(st);
                                      setTargetMoveClassId(otherClasses[0].id);
                                      setAdminReason('');
                                    }}
                                    className="h-8 px-2 text-indigo-600 hover:bg-indigo-50"
                                    title="Chuyển lớp khác"
                                  >
                                    <Users className="size-3.5" />
                                  </Button>
                                )}

                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setStudentToRemove(st)}
                                  className="h-8 px-2 text-rose-600 hover:bg-rose-50"
                                  title="Bỏ khỏi lớp"
                                >
                                  <UserMinus className="size-3.5" />
                                </Button>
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
          )}

          {/* Pagination */}
          {pagination && pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-600">
              <span>
                Trang {pagination.page} / {pagination.totalPages} (Tổng {pagination.total} SV)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasPreviousPage}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="h-8"
                >
                  <ChevronLeft className="mr-1 size-3.5" /> Trang trước
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!pagination.hasNextPage}
                  onClick={() => setCurrentPage((p) => p + 1)}
                  className="h-8"
                >
                  Trang sau <ChevronRight className="ml-1 size-3.5" />
                </Button>
              </div>
            </div>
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
                <div className="grid size-12 place-items-center rounded-full bg-[#e9efff] text-sm font-bold text-[#002b6b]">
                  {selectedStudentForView.name
                    ?.split(' ')
                    .filter(Boolean)
                    .map((n) => n[0])
                    .slice(-2)
                    .join('')
                    .toUpperCase() || 'SV'}
                </div>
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
                  className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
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
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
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
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">NGÀY SINH</label>
                  <input
                    type="date"
                    value={editDob}
                    onChange={(e) => setEditDob(e.target.value)}
                    className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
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
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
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
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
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
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs focus:border-[#002b6b] focus:outline-none"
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
                      className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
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
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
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
              ? `Bạn có chắc chắn muốn bỏ sinh viên "${studentToRemove.name}" (${studentToRemove.studentCode}) khỏi lớp này? Sinh viên vẫn giữ trạng thái trúng tuyển chương trình và chuyển về danh sách chưa xếp lớp.`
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
      </div>
    </main>
  );
}
