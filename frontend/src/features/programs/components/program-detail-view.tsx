'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CalendarDays,
  Edit,
  ExternalLink,
  GraduationCap,
  Info,
  Plus,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ConfirmationModal } from '@/components/ui/confirmation-modal';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { admissionCycleErrorMessage } from '@/features/admission-cycles/api/admission-cycles.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import {
  createProgramClass,
  deleteProgramClass,
  updateProgramClass,
  updateProgramClassCapacity,
} from '@/features/programs/api/programs.api';
import {
  programClassesQueryOptions,
  programDetailQueryOptions,
  programQueryKeys,
} from '@/features/programs/hooks/programs.queries';
import type {
  CreateProgramClassInput,
  ProgramClass,
  UpdateProgramClassInput,
} from '@/features/programs/types/programs.types';
import { coordinatorsQueryOptions } from '@/features/users/hooks/users.queries';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

export function ProgramDetailView() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const programId = (params?.programId as string) || '';

  const { canRead, canUpdate, user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const isSystemAdmin = user?.roleCodes?.includes('SYSTEM_ADMINISTRATOR') ?? false;

  const programQuery = useQuery(programDetailQueryOptions(programId));
  const classesQuery = useQuery(programClassesQueryOptions(programId));
  const coordinatorsQuery = useQuery(coordinatorsQueryOptions());

  const program = programQuery.data;
  const classes = classesQuery.data ?? [];

  // Dialog states for Create / Edit class
  const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
  const [classToEdit, setClassToEdit] = useState<ProgramClass | null>(null);
  const [classToDelete, setClassToDelete] = useState<ProgramClass | null>(null);

  // Form states
  const [classCode, setClassCode] = useState('');
  const [className, setClassName] = useState('');
  const [adminReason, setAdminReason] = useState('');

  // Capabilities
  const canManageClasses = useMemo(() => {
    if (!user || !program) {
      return false;
    }
    if (isSystemAdmin) {
      return false; // IT admin mutation ban per AC-020
    }
    if (
      user.roleCodes.includes('MAJOR_HEAD') &&
      canUpdate('PROGRAM') &&
      user.majorCodes?.includes(program.majorCode)
    ) {
      return true;
    }
    return false;
  }, [user, program, isSystemAdmin, canUpdate]);

  const canUpdateCapacity = useMemo(() => {
    if (!user || !program) {
      return false;
    }
    if (isSystemAdmin) {
      return false;
    }
    if (
      user.roleCodes.includes('MAJOR_HEAD') &&
      canUpdate('PROGRAM') &&
      user.majorCodes?.includes(program.majorCode)
    ) {
      return true;
    }
    return false;
  }, [user, program, isSystemAdmin, canUpdate]);

  const [isCapacityModalOpen, setIsCapacityModalOpen] = useState(false);
  const [capacityInput, setCapacityInput] = useState('');

  const updateCapacityMutation = useMutation({
    mutationFn: (studentsPerClass: number) =>
      updateProgramClassCapacity(programId, studentsPerClass),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.all });
      notification.success('Đã cập nhật sĩ số tối đa mỗi lớp thành công.');
      setIsCapacityModalOpen(false);
    },
    onError: (error) => {
      notification.error(admissionCycleErrorMessage(error));
    },
  });

  const capacityStats = useMemo(() => {
    const studentsPerClass = program?.studentsPerClass ?? null;
    const totalEnrolled = classes.reduce((sum, c) => sum + (c.memberCount || 0), 0);
    const totalCapacity = studentsPerClass !== null ? classes.length * studentsPerClass : null;
    const availableSeats =
      totalCapacity !== null ? Math.max(0, totalCapacity - totalEnrolled) : null;
    return {
      availableSeats,
      studentsPerClass,
      totalCapacity,
      totalEnrolled,
    };
  }, [program, classes]);

  const createClassMutation = useMutation({
    mutationFn: (input: CreateProgramClassInput) => createProgramClass(programId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã tạo lớp KSTN mới thành công.');
      setIsCreateClassOpen(false);
      setClassCode('');
      setClassName('');
      setAdminReason('');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể tạo lớp mới.' }));
    },
  });

  const updateClassMutation = useMutation({
    mutationFn: (input: { classId: string; data: UpdateProgramClassInput }) =>
      updateProgramClass(programId, input.classId, input.data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      notification.success('Đã cập nhật thông tin lớp.');
      setClassToEdit(null);
      setClassCode('');
      setClassName('');
      setAdminReason('');
    },
    onError: (error) => {
      notification.error(getApiErrorMessage(error, { fallback: 'Không thể cập nhật lớp.' }));
    },
  });

  const deleteClassMutation = useMutation({
    mutationFn: (input: { classId: string; reason?: string }) =>
      deleteProgramClass(programId, input.classId, input.reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.classes(programId) });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.detail(programId) });
      notification.success('Đã xóa lớp.');
      setClassToDelete(null);
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, {
          fallback: 'Không thể xóa lớp. Vui lòng đảm bảo lớp không còn sinh viên.',
        }),
      );
    },
  });

  if (programQuery.isLoading) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải thông tin chương trình..." />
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
            <h2 className="mt-3 text-lg font-bold text-slate-900">Không tìm thấy chương trình</h2>
            <p className="mt-1 text-xs text-slate-500">
              Chương trình không tồn tại hoặc bạn không có quyền truy cập.
            </p>
            <div className="mt-4">
              <Link href="/dashboard/programs">
                <Button variant="outline">
                  <ArrowLeft className="mr-1.5 size-4" /> Quay lại danh sách chương trình
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const assignedCoordinators =
    coordinatorsQuery.data?.filter((c) => c.programIds?.includes(program.id)) ?? [];

  function openEditModal(cls: ProgramClass) {
    setClassToEdit(cls);
    setClassCode(cls.code);
    setClassName(cls.name);
    setAdminReason('');
  }

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!classCode.trim() || !className.trim()) {
      notification.error('Vui lòng nhập mã lớp và tên lớp.');
      return;
    }
    createClassMutation.mutate({
      adminReason: isSystemAdmin ? adminReason.trim() : undefined,
      code: classCode.trim().toUpperCase(),
      name: className.trim(),
    });
  }

  function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!classToEdit || !classCode.trim() || !className.trim()) {
      notification.error('Vui lòng nhập mã lớp và tên lớp.');
      return;
    }
    updateClassMutation.mutate({
      classId: classToEdit.id,
      data: {
        adminReason: isSystemAdmin ? adminReason.trim() : undefined,
        code: classCode.trim().toUpperCase(),
        name: className.trim(),
      },
    });
  }

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Navigation */}
        <div>
          <Link
            href="/dashboard/programs"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#002b6b] hover:underline"
          >
            <ArrowLeft className="size-3.5" /> Quay lại danh sách chương trình
          </Link>
        </div>

        {/* Program Header Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2.5 py-0.5 font-mono text-xs font-bold text-[#002b6b]">
                  {program.code}
                </span>
                <span className="inline-flex items-center gap-1 rounded-md bg-[#d9e2ff] px-2.5 py-0.5 text-xs font-bold text-[#001944]">
                  <CalendarDays className="size-3" />
                  Khóa {program.entryCohortCode} ({program.entryYear})
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    program.status === 'ACTIVE'
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                      : program.status === 'DRAFT'
                        ? 'border border-amber-200 bg-amber-50 text-amber-700'
                        : 'border border-rose-200 bg-rose-50 text-rose-700'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full ${
                      program.status === 'ACTIVE'
                        ? 'bg-emerald-500'
                        : program.status === 'DRAFT'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                  />
                  {program.status === 'ACTIVE'
                    ? 'Đang hoạt động'
                    : program.status === 'DRAFT'
                      ? 'Bản nháp'
                      : 'Ngừng hoạt động'}
                </span>
              </div>

              <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold text-slate-900 sm:text-3xl">
                {program.name}
              </h1>

              {/* Meta: Faculty, Major, Coordinators */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-medium text-[#395ca5]">
                  <Building2 className="size-4 shrink-0" />
                  {program.facultyName} ({program.facultyCode})
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <GraduationCap className="size-4 shrink-0" />
                  Ngành: {program.majorName} ({program.majorCode})
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-600">
                  <UserCheck className="size-4 shrink-0 text-[#002b6b]" />
                  Cán bộ phụ trách:{' '}
                  <strong className="font-semibold text-slate-900">
                    {assignedCoordinators.length > 0
                      ? assignedCoordinators.map((c) => c.name).join(', ')
                      : 'Chưa phân công'}
                  </strong>
                </span>
              </div>

              {program.description && (
                <p className="mt-2 max-w-3xl text-xs leading-relaxed text-slate-600">
                  {program.description}
                </p>
              )}

              {/* Program Key Metrics */}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    Sĩ số thiết kế chuẩn
                  </span>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {program.studentsPerClass ? `${program.studentsPerClass} SV/lớp` : '20 SV/lớp'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    Thời gian đào tạo KSTN
                  </span>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {program.totalKstnYears ? `${program.totalKstnYears} năm` : '4.5 năm'}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <span className="text-[11px] font-medium text-slate-500">
                    Bộ tiêu chí áp dụng
                  </span>
                  <div className="mt-0.5 flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-900">
                      {program.scoringRuleSetCount ?? 1} bộ tiêu chí
                    </p>
                    <Link
                      href="/dashboard/scoring"
                      className="text-[11px] font-semibold text-[#002b6b] hover:underline"
                    >
                      Xem chi tiết →
                    </Link>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
                  <span className="text-[11px] font-medium text-slate-500">Ngày khởi tạo</span>
                  <p className="mt-0.5 text-sm font-bold text-slate-900">
                    {program.createdAt
                      ? new Date(program.createdAt).toLocaleDateString('vi-VN')
                      : '—'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Student Notice if no class assigned */}
        {isStudent && classes.length === 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-xs text-amber-900">
            <Info className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-bold">Thông báo xếp lớp:</p>
              <p className="mt-1">
                Bạn đã trúng tuyển vào chương trình Kỹ sư tài năng nhưng hiện tại chưa được xếp vào
                lớp học chính thức. Vui lòng theo dõi thông báo từ Khoa hoặc liên hệ Cán bộ phụ
                trách để được phân lớp.
              </p>
            </div>
          </div>
        )}

        {/* Classes Section */}
        <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Users className="size-5 text-[#002b6b]" />
                Danh sách các lớp KSTN ({classes.length})
              </h2>
              <p className="text-xs text-slate-500">
                Quản lý danh sách lớp và sĩ số sinh viên trúng tuyển chính thức thuộc chương trình
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {canUpdateCapacity && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCapacityInput(
                      program?.studentsPerClass ? String(program.studentsPerClass) : '',
                    );
                    setIsCapacityModalOpen(true);
                  }}
                  className="h-10 border-slate-300 text-slate-700 hover:bg-slate-50"
                >
                  <Edit className="mr-1.5 size-4" /> Cấu hình sĩ số tối đa
                </Button>
              )}

              {canManageClasses && (
                <Button
                  type="button"
                  onClick={() => {
                    setClassCode('');
                    setClassName('');
                    setAdminReason('');
                    setIsCreateClassOpen(true);
                  }}
                  className="h-10 bg-[#002b6b] px-4 text-white hover:bg-[#1a428a]"
                >
                  <Plus className="mr-1.5 size-4" /> Tạo lớp mới
                </Button>
              )}
            </div>
          </div>

          {/* Capacity Summary Stats Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Sĩ số tối đa / lớp
              </span>
              <span className="mt-0.5 block text-base font-bold text-slate-900">
                {capacityStats.studentsPerClass !== null
                  ? `${capacityStats.studentsPerClass} SV/lớp`
                  : 'Chưa cấu hình'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Tổng sức chứa ({classes.length} lớp)
              </span>
              <span className="mt-0.5 block text-base font-bold text-slate-900">
                {capacityStats.totalCapacity !== null
                  ? `${capacityStats.totalCapacity} chỗ`
                  : 'Chưa xác định'}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Đã xếp lớp
              </span>
              <span className="mt-0.5 block text-base font-bold text-[#002b6b]">
                {capacityStats.totalEnrolled} sinh viên
              </span>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <span className="block text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Chỗ còn trống
              </span>
              <span
                className={`mt-0.5 block text-base font-bold ${
                  capacityStats.availableSeats !== null && capacityStats.availableSeats > 0
                    ? 'text-emerald-700'
                    : 'text-slate-500'
                }`}
              >
                {capacityStats.availableSeats !== null
                  ? `${capacityStats.availableSeats} chỗ`
                  : 'Chưa xác định'}
              </span>
            </div>
          </div>

          {/* Classes Grid */}
          {classesQuery.isLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">Đang tải danh sách lớp...</div>
          ) : classes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center">
              <Users className="mx-auto size-8 text-slate-400" />
              <p className="mt-2 text-sm font-semibold text-slate-700">
                Chưa có lớp nào trong chương trình
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {canManageClasses
                  ? 'Nhấn "Tạo lớp mới" để khởi tạo các lớp học dành cho sinh viên trúng tuyển.'
                  : 'Chương trình hiện chưa mở lớp học.'}
              </p>
              {canManageClasses && (
                <div className="mt-4">
                  <Button
                    type="button"
                    onClick={() => {
                      setClassCode('');
                      setClassName('');
                      setAdminReason('');
                      setIsCreateClassOpen(true);
                    }}
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    <Plus className="mr-1.5 size-4" /> Tạo lớp đầu tiên
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {classes.map((cls) => (
                <div
                  key={cls.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all hover:border-[#395ca5]/50 hover:shadow-md"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff] px-2.5 py-0.5 font-mono text-xs font-bold text-[#002b6b]">
                        {cls.code}
                      </span>
                      {isStudent && (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                          Lớp của bạn
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="line-clamp-2 text-base font-bold text-slate-900">
                        {cls.name}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500">
                        Chương trình: <strong className="text-slate-800">{program.name}</strong>
                      </p>
                    </div>

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                      <span className="flex items-center gap-1.5 text-slate-500">
                        <Users className="size-4 text-[#002b6b]" /> Sĩ số hiện tại:
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        {cls.memberCount}
                        {program.studentsPerClass ? ` / ${program.studentsPerClass}` : ''} sinh viên
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    {canManageClasses ? (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => openEditModal(cls)}
                          className="h-8 px-2 text-slate-600 hover:text-[#002b6b]"
                          title="Sửa thông tin lớp"
                        >
                          <Edit className="size-3.5" />
                        </Button>
                        {cls.memberCount === 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setClassToDelete(cls)}
                            className="h-8 px-2 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            title="Xóa lớp (khi không còn sinh viên)"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div />
                    )}

                    <Link href={`/dashboard/programs/${program.id}/classes/${cls.id}`}>
                      <Button
                        type="button"
                        variant="outline"
                        className="border-[#002b6b]/30 text-xs font-semibold text-[#002b6b] transition-colors hover:bg-[#002b6b] hover:text-white"
                      >
                        <ExternalLink className="mr-1.5 size-3.5" /> Danh sách sinh viên
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Create Class Modal */}
        {isCreateClassOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setIsCreateClassOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">Tạo lớp KSTN mới</h3>
                <button
                  type="button"
                  onClick={() => setIsCreateClassOpen(false)}
                  className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    MÃ LỚP <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value)}
                    placeholder="VD: KSTN-K19-SE01"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm focus:border-[#002b6b] focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Mã lớp là duy nhất trong chương trình.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    TÊN LỚP <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    placeholder="VD: Lớp Kỹ sư tài năng Phần mềm K19 - Lớp 1"
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none"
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
                      placeholder="Nhập lý do tạo lớp..."
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsCreateClassOpen(false)}
                    disabled={createClassMutation.isPending}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    disabled={createClassMutation.isPending}
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    {createClassMutation.isPending ? 'Đang tạo...' : 'Tạo lớp'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Edit Class Modal */}
        {classToEdit && (
          <div
            role="dialog"
            aria-modal="true"
            className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
            onClick={() => setClassToEdit(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-in zoom-in-95 w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h3 className="text-base font-bold text-slate-900">Sửa thông tin lớp KSTN</h3>
                <button
                  type="button"
                  onClick={() => setClassToEdit(null)}
                  className="grid size-7 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    MÃ LỚP <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 font-mono text-sm focus:border-[#002b6b] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    TÊN LỚP <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#002b6b] focus:outline-none"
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
                      placeholder="Nhập lý do sửa lớp..."
                      className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#002b6b] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setClassToEdit(null)}
                    disabled={updateClassMutation.isPending}
                  >
                    Hủy
                  </Button>
                  <Button
                    type="submit"
                    disabled={updateClassMutation.isPending}
                    className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
                  >
                    {updateClassMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Class Confirmation Modal */}
        <ConfirmationModal
          isOpen={Boolean(classToDelete)}
          onClose={() => setClassToDelete(null)}
          onConfirm={() => {
            if (classToDelete) {
              deleteClassMutation.mutate({
                classId: classToDelete.id,
                reason: isSystemAdmin ? 'Admin delete empty class' : undefined,
              });
            }
          }}
          isLoading={deleteClassMutation.isPending}
          variant="destructive"
          title="Xóa lớp KSTN"
          description={
            classToDelete
              ? `Bạn có chắc chắn muốn xóa lớp "${classToDelete.name}" (${classToDelete.code})? Chỉ có thể xóa lớp khi lớp không còn sinh viên nào.`
              : ''
          }
          confirmText="Xác nhận xóa lớp"
        />

        {/* Update Capacity Modal */}
        <ConfirmationModal
          isOpen={isCapacityModalOpen}
          onClose={() => setIsCapacityModalOpen(false)}
          onConfirm={() => {
            const num = parseInt(capacityInput, 10);
            if (isNaN(num) || num <= 0) {
              notification.error('Vui lòng nhập sĩ số tối đa hợp lệ (> 0).');
              return;
            }
            updateCapacityMutation.mutate(num);
          }}
          isLoading={updateCapacityMutation.isPending}
          title="Cấu hình sĩ số tối đa mỗi lớp"
          description="Quy định số lượng sinh viên tối đa được phân bổ vào mỗi lớp KSTN thuộc chương trình này."
          confirmText="Lưu cấu hình"
        >
          <div className="space-y-3 pt-3">
            <label className="block text-xs font-semibold text-slate-700">
              Sĩ số tối đa mỗi lớp:
              <input
                type="number"
                min="1"
                value={capacityInput}
                onChange={(e) => setCapacityInput(e.target.value)}
                placeholder="VD: 30"
                className="mt-1.5 h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold outline-none focus:border-[#002b6b]"
              />
            </label>
            <p className="text-[11px] leading-relaxed text-slate-500">
              * Lưu ý: Sĩ số tối đa không thể nhỏ hơn số sinh viên hiện có trong bất kỳ lớp nào của
              chương trình.
            </p>
          </div>
        </ConfirmationModal>
      </div>
    </main>
  );
}
