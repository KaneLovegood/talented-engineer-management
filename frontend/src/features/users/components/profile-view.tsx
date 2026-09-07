'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Layers,
  Lock,
  Mail,
  MapPin,
  Phone,
  Save,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { listProgramClasses, updateMyStudentProfile } from '@/features/programs/api/programs.api';
import {
  myProfileQueryOptions,
  programCreationOptionsQueryOptions,
  programQueryKeys,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import type { UpdateMyProfileInput } from '@/features/programs/types/programs.types';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';

const ROLE_LABELS: Record<RoleCode, string> = {
  STUDENT: 'Sinh viên',
  MAJOR_HEAD: 'Chủ nhiệm ngành',
  KSTN_PROGRAM_COORDINATOR: 'Người phụ trách KSTN',
  FACULTY_ADMINISTRATOR: 'Quản trị viên Khoa',
  FACULTY_LEADERSHIP_REPRESENTATIVE: 'Ban Chủ nhiệm Khoa',
  ACADEMIC_AFFAIRS_REPRESENTATIVE: 'Phòng Đào tạo',
  SCHOOL_LEADERSHIP: 'Ban Giám hiệu',
  SYSTEM_ADMINISTRATOR: 'Quản trị viên hệ thống',
};

const ROLE_COLORS: Record<RoleCode, { bg: string; border: string; text: string }> = {
  STUDENT: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-700' },
  MAJOR_HEAD: { bg: 'bg-indigo-50', border: 'border-indigo-200', text: 'text-indigo-700' },
  KSTN_PROGRAM_COORDINATOR: {
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    text: 'text-emerald-700',
  },
  FACULTY_ADMINISTRATOR: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700' },
  FACULTY_LEADERSHIP_REPRESENTATIVE: {
    bg: 'bg-purple-50',
    border: 'border-purple-200',
    text: 'text-purple-700',
  },
  ACADEMIC_AFFAIRS_REPRESENTATIVE: {
    bg: 'bg-cyan-50',
    border: 'border-cyan-200',
    text: 'text-cyan-700',
  },
  SCHOOL_LEADERSHIP: { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700' },
  SYSTEM_ADMINISTRATOR: { bg: 'bg-slate-900', border: 'border-slate-800', text: 'text-white' },
};

function formatDate(dateString?: string | null) {
  if (!dateString) {
    return 'Chưa cập nhật';
  }
  try {
    const d = new Date(dateString);
    if (isNaN(d.getTime())) {
      return dateString;
    }
    return d.toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

/** Read-only info field used for student identity (non-editable) */
function ReadOnlyField({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white shadow-xs">
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{label}</p>
        <p className="mt-0.5 text-sm font-semibold break-all text-slate-800">{value}</p>
      </div>
      <span className="mt-1 flex items-center gap-1 text-[10px] font-medium text-slate-400">
        <Lock className="size-3" />
        Không thể sửa
      </span>
    </div>
  );
}

export function ProfileView() {
  const { user } = useRbac();
  const queryClient = useQueryClient();
  const roleCode = user?.roleCodes?.[0] ?? ('STUDENT' as RoleCode);
  const isStudent = roleCode === 'STUDENT';
  const isCoordinator = roleCode === 'KSTN_PROGRAM_COORDINATOR';

  // Student specific queries
  const profileQuery = useQuery(myProfileQueryOptions(isStudent));
  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: isStudent,
  });

  // For coordinators or staff with program assignments: fetch programs to show program names
  const staffProgramsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: !isStudent && (user?.programIds?.length ?? 0) > 0,
  });

  // Query options metadata for faculty/major full names
  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: !isStudent,
  });

  const studentProfile = profileQuery.data;
  const programs = programsQuery.data ?? [];
  const enrolledProgram = programs[0];

  const classesQuery = useQuery({
    enabled: Boolean(enrolledProgram?.id),
    queryFn: () => listProgramClasses(enrolledProgram!.id),
    queryKey: programQueryKeys.classes(enrolledProgram?.id ?? ''),
  });

  const myClasses = classesQuery.data ?? [];
  const myClass = myClasses[0];

  // Assigned programs for staff role (coordinator etc.)
  const allStaffPrograms = staffProgramsQuery.data ?? [];
  const assignedPrograms = allStaffPrograms.filter((p) => (user?.programIds ?? []).includes(p.id));

  // Metadata mappings for faculties & majors
  const creationOptions = creationOptionsQuery.data;
  const facultyMap = new Map((creationOptions?.faculties ?? []).map((f) => [f.code, f.name]));
  const majorMap = new Map((creationOptions?.majors ?? []).map((m) => [m.code, m]));

  // Student profile form state
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [placeOfBirth, setPlaceOfBirth] = useState('');
  const [publishEmail, setPublishEmail] = useState(false);
  const [publishPhone, setPublishPhone] = useState(false);
  const [publishDob, setPublishDob] = useState(false);
  const [publishPlaceOfBirth, setPublishPlaceOfBirth] = useState(false);

  useEffect(() => {
    if (studentProfile) {
      setPhone(studentProfile.phone ?? '');
      setDateOfBirth(studentProfile.dateOfBirth ?? '');
      setPlaceOfBirth(studentProfile.placeOfBirth ?? '');
      const published = new Set(studentProfile.publishedFields ?? []);
      setPublishEmail(published.has('institutionalEmail'));
      setPublishPhone(published.has('phone'));
      setPublishDob(published.has('dateOfBirth'));
      setPublishPlaceOfBirth(published.has('placeOfBirth'));
    }
  }, [studentProfile]);

  const updateProfileMutation = useMutation({
    mutationFn: (input: UpdateMyProfileInput) => updateMyStudentProfile(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myProfile() });
      notification.success('Đã lưu thông tin hồ sơ và cài đặt quyền riêng tư thành công.');
    },
    onError: (error) => {
      notification.error(
        getApiErrorMessage(error, { fallback: 'Không thể cập nhật thông tin hồ sơ.' }),
      );
    },
  });

  function handleSaveStudentProfile(e: React.FormEvent) {
    e.preventDefault();
    const publishedFields: string[] = [];
    if (publishEmail) {
      publishedFields.push('institutionalEmail');
    }
    if (publishPhone) {
      publishedFields.push('phone');
    }
    if (publishDob) {
      publishedFields.push('dateOfBirth');
    }
    if (publishPlaceOfBirth) {
      publishedFields.push('placeOfBirth');
    }

    updateProfileMutation.mutate({
      dateOfBirth: dateOfBirth ? dateOfBirth : undefined,
      phone: phone.trim() || undefined,
      placeOfBirth: placeOfBirth.trim() || undefined,
      publishedFields,
    });
  }

  if (!user) {
    return (
      <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải thông tin tài khoản..." />
        </div>
      </main>
    );
  }

  const roleStyle = ROLE_COLORS[roleCode] ?? {
    bg: 'bg-slate-100',
    border: 'border-slate-200',
    text: 'text-slate-800',
  };

  return (
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div>
          <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
            HỆ THỐNG KSTN IUH
          </p>
          <h1 className="font-[family-name:var(--font-hanken)] text-2xl font-bold text-slate-900 sm:text-3xl">
            Trang cá nhân
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Xem và quản lý thông tin tài khoản của bạn trên hệ thống
          </p>
        </div>

        {/* User Profile Overview Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <img
                  src="/default-avatar.svg"
                  alt={user.name}
                  className="size-20 rounded-full border-2 border-slate-100 object-cover shadow-xs"
                />
                <span className="absolute right-0 bottom-0 grid size-5 place-items-center rounded-full bg-emerald-500 ring-2 ring-white">
                  <CheckCircle2 className="size-3.5 text-white" />
                </span>
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900">{user.name}</h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleStyle.bg} ${roleStyle.border} ${roleStyle.text}`}
                  >
                    <Shield className="size-3" />
                    {ROLE_LABELS[roleCode] ?? roleCode}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                  <span className="flex items-center gap-1 font-mono font-medium text-slate-700">
                    <User className="size-3.5 text-slate-400" />
                    {user.institutionalCode}
                  </span>
                  <span className="flex items-center gap-1">
                    <Mail className="size-3.5 text-slate-400" />
                    {user.email}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isStudent ? (
                <Link href="/dashboard/my-class">
                  <Button variant="outline" className="text-xs">
                    <GraduationCap className="mr-1.5 size-3.5" /> Lớp của tôi
                  </Button>
                </Link>
              ) : (
                <Link href="/dashboard">
                  <Button variant="outline" className="text-xs">
                    <ShieldCheck className="mr-1.5 size-3.5" /> Tổng quan quản trị
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Details Grid */}
        {isStudent ? (
          /* ===== STUDENT LAYOUT ===== */
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left Column: Student Identity (read-only) */}
            <div className="space-y-6 lg:col-span-1">
              <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
                  <User className="size-4 text-[#002b6b]" />
                  Thông tin định danh
                </h3>
                <p className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-700">
                  <Lock className="size-3.5 shrink-0" />
                  Các thông tin bên dưới do nhà trường quản lý, không thể chỉnh sửa.
                </p>

                <ReadOnlyField
                  icon={<User className="size-4 text-slate-500" />}
                  label="Mã số sinh viên (MSSV)"
                  value={<span className="font-mono">{user.institutionalCode}</span>}
                />
                <ReadOnlyField
                  icon={<Users className="size-4 text-slate-500" />}
                  label="Họ và tên"
                  value={user.name}
                />
                <ReadOnlyField
                  icon={<Mail className="size-4 text-slate-500" />}
                  label="Email trường"
                  value={user.email}
                />
              </div>

              {/* Student Program Info */}
              {enrolledProgram && (
                <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                  <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
                    <BookOpen className="size-4 text-[#002b6b]" />
                    Thông tin học tập
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-slate-500">Khoa</span>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        {enrolledProgram.facultyName || enrolledProgram.facultyCode || '—'}
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">Ngành</span>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        {enrolledProgram.majorName || enrolledProgram.majorCode || '—'}
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">Chương trình KSTN</span>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        {enrolledProgram.name}{' '}
                        <span className="font-mono text-slate-500">({enrolledProgram.code})</span>
                      </p>
                    </div>
                    <div>
                      <span className="font-semibold text-slate-500">Niên khóa</span>
                      <p className="mt-0.5 font-semibold text-slate-800">
                        {enrolledProgram.entryYear
                          ? `${enrolledProgram.entryYear} — ${enrolledProgram.entryYear + (enrolledProgram.totalKstnYears ?? 4)}`
                          : '—'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: Class + editable profile */}
            <div className="space-y-6 lg:col-span-2">
              {/* Class info */}
              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
                  <Users className="size-5 text-[#002b6b]" />
                  Lớp sinh hoạt KSTN
                </h3>

                {myClass && enrolledProgram ? (
                  <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="rounded-md border border-emerald-300 bg-emerald-100 px-2 py-0.5 font-mono text-xs font-bold text-emerald-800">
                            {myClass.code}
                          </span>
                          <span className="text-sm font-bold text-slate-900">{myClass.name}</span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          Chương trình: <strong>{enrolledProgram.name}</strong> (
                          {enrolledProgram.code})
                        </p>
                      </div>
                      <Link
                        href={`/dashboard/programs/${enrolledProgram.id}/classes/${myClass.id}`}
                      >
                        <Button
                          size="sm"
                          className="bg-[#002b6b] text-xs text-white hover:bg-[#1a428a]"
                        >
                          <ExternalLink className="mr-1.5 size-3" /> Xem danh sách lớp
                        </Button>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    <GraduationCap className="mx-auto mb-1 size-7 text-slate-400" />
                    Chưa có thông tin phân lớp KSTN chính thức.
                  </div>
                )}
              </div>

              {/* Editable: contact & privacy */}
              <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <ShieldCheck className="size-5 text-[#002b6b]" />
                    Thông tin liên hệ &amp; Quyền riêng tư
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Thiết lập các thông tin muốn hiển thị hoặc bảo mật với bạn cùng lớp KSTN
                  </p>
                </div>

                <form onSubmit={handleSaveStudentProfile} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Số điện thoại cá nhân
                      </label>
                      <div className="relative">
                        <Phone className="absolute top-2.5 left-3 size-4 text-slate-400" />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="Ví dụ: 0912345678"
                          className="h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Ngày sinh
                      </label>
                      <div className="relative">
                        <Calendar className="absolute top-2.5 left-3 size-4 text-slate-400" />
                        <input
                          type="date"
                          value={dateOfBirth}
                          onChange={(e) => setDateOfBirth(e.target.value)}
                          className="h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Nơi sinh
                      </label>
                      <div className="relative">
                        <MapPin className="absolute top-2.5 left-3 size-4 text-slate-400" />
                        <input
                          type="text"
                          value={placeOfBirth}
                          onChange={(e) => setPlaceOfBirth(e.target.value)}
                          placeholder="Ví dụ: TP. Hồ Chí Minh"
                          className="h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#002b6b] focus:ring-1 focus:ring-[#002b6b] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <p className="text-xs font-bold text-slate-700">
                      Công khai thông tin cho bạn cùng lớp:
                    </p>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={publishEmail}
                        onChange={(e) => setPublishEmail(e.target.checked)}
                        className="size-4 rounded text-[#002b6b] focus:ring-[#002b6b]"
                      />
                      <div className="text-xs">
                        <span className="font-semibold text-slate-800">Hiển thị Email trường</span>
                        <p className="text-[11px] text-slate-500">
                          Cho phép các bạn cùng lớp nhìn thấy email của bạn
                        </p>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={publishPhone}
                        onChange={(e) => setPublishPhone(e.target.checked)}
                        className="size-4 rounded text-[#002b6b] focus:ring-[#002b6b]"
                      />
                      <div className="text-xs">
                        <span className="font-semibold text-slate-800">Hiển thị Số điện thoại</span>
                        <p className="text-[11px] text-slate-500">
                          Cho phép các bạn cùng lớp nhìn thấy số điện thoại
                        </p>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={publishDob}
                        onChange={(e) => setPublishDob(e.target.checked)}
                        className="size-4 rounded text-[#002b6b] focus:ring-[#002b6b]"
                      />
                      <div className="text-xs">
                        <span className="font-semibold text-slate-800">Hiển thị Ngày sinh</span>
                        <p className="text-[11px] text-slate-500">
                          Cho phép các bạn cùng lớp nhìn thấy ngày sinh
                        </p>
                      </div>
                    </label>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-slate-200 p-3 hover:bg-slate-50">
                      <input
                        type="checkbox"
                        checked={publishPlaceOfBirth}
                        onChange={(e) => setPublishPlaceOfBirth(e.target.checked)}
                        className="size-4 rounded text-[#002b6b] focus:ring-[#002b6b]"
                      />
                      <div className="text-xs">
                        <span className="font-semibold text-slate-800">Hiển thị Nơi sinh</span>
                        <p className="text-[11px] text-slate-500">
                          Cho phép các bạn cùng lớp nhìn thấy nơi sinh
                        </p>
                      </div>
                    </label>
                  </div>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      disabled={updateProfileMutation.isPending}
                      className="bg-[#002b6b] text-xs font-semibold text-white hover:bg-[#1a428a]"
                    >
                      <Save className="mr-1.5 size-3.5" />
                      {updateProfileMutation.isPending ? 'Đang lưu...' : 'Lưu cài đặt hồ sơ'}
                    </Button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : (
          /* ===== STAFF / OTHER ROLES LAYOUT ===== */
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Account Details (4 cols) */}
            <div className="space-y-6 lg:col-span-4">
              {/* Account Card */}
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                <div className="border-b border-slate-100 bg-slate-50/50 px-5 py-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <User className="size-4 text-[#002b6b]" />
                    Thông tin tài khoản
                  </h3>
                </div>

                <div className="space-y-4 p-5 text-xs">
                  {/* System Role Badge */}
                  <div>
                    <span className="font-semibold text-slate-500">Vai trò hệ thống</span>
                    <div className="mt-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-2xs ${roleStyle.bg} ${roleStyle.border} ${roleStyle.text}`}
                      >
                        <Shield className="size-3.5" />
                        {ROLE_LABELS[roleCode] ?? roleCode}
                      </span>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <span className="font-semibold text-slate-500">Họ và tên cán bộ</span>
                    <p className="mt-1 text-sm font-bold text-slate-800">{user.name}</p>
                  </div>

                  <div className="border-t border-slate-100 pt-3">
                    <span className="font-semibold text-slate-500">Email trường IUH</span>
                    <p className="mt-1 flex items-center gap-1.5 font-medium break-all text-slate-800">
                      <Mail className="size-3.5 shrink-0 text-slate-400" />
                      {user.email}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Scope & Programs (8 cols) */}
            <div className="space-y-6 lg:col-span-8">
              {/* Management Scope Card */}
              <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Building2 className="size-4.5 text-[#002b6b]" />
                    Phạm vi quản lý &amp; Chuyên môn
                  </h3>
                  <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                    Phân công chức năng
                  </span>
                </div>

                <div className="grid gap-4 p-6 sm:grid-cols-2">
                  {/* Faculty Scope */}
                  <div className="rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/50 to-white p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-indigo-900">
                      <Building2 className="size-4 text-indigo-600" />
                      Khoa trực thuộc
                    </div>
                    <div className="mt-2.5">
                      {user.facultyCodes && user.facultyCodes.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {user.facultyCodes.map((code) => {
                            const fullName = facultyMap.get(code);
                            return (
                              <div
                                key={code}
                                className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                              >
                                <span className="font-mono font-bold text-indigo-700">{code}</span>
                                {fullName && (
                                  <span className="font-medium text-slate-600">({fullName})</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          Toàn trường / Toàn quyền theo phân cấp
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Major Scope */}
                  <div className="rounded-xl border border-purple-100 bg-gradient-to-br from-purple-50/50 to-white p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-purple-900">
                      <Layers className="size-4 text-purple-600" />
                      Ngành quản lý
                    </div>
                    <div className="mt-2.5">
                      {user.majorCodes && user.majorCodes.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {user.majorCodes.map((code) => {
                            const major = majorMap.get(code);
                            return (
                              <div
                                key={code}
                                className="flex items-center gap-1.5 rounded-lg border border-purple-200 bg-white px-2.5 py-1.5 text-xs shadow-2xs"
                              >
                                <span className="font-mono font-bold text-purple-700">{code}</span>
                                {major?.name && (
                                  <span className="font-medium text-slate-600">({major.name})</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Tất cả các ngành</p>
                      )}
                    </div>
                  </div>

                  {/* Specialization / Department */}
                  <div className="rounded-xl border border-teal-100 bg-gradient-to-br from-teal-50/50 to-white p-4 sm:col-span-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                      <Briefcase className="size-4 text-teal-600" />
                      Chuyên ngành phụ trách
                    </div>
                    <div className="mt-2.5">
                      {user.majorCodes && user.majorCodes.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {user.majorCodes.map((code) => {
                            const major = majorMap.get(code);
                            return (
                              <div
                                key={code}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs text-teal-800 shadow-2xs"
                              >
                                <span className="font-mono font-semibold">{code}</span>
                                <span className="font-medium text-slate-700">
                                  {major?.name ? `- ${major.name}` : ''}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Không có chuyên ngành riêng</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Assigned KSTN Programs - Only display when user is assigned to at least 1 program */}
              {(user.programIds?.length ?? 0) > 0 && assignedPrograms.length > 0 && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Sparkles className="size-4.5 text-amber-500" />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Chương trình Kỹ sư tài năng phụ trách
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          Các chương trình KSTN đang được phân công trực tiếp quản lý hoặc điều phối
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      {assignedPrograms.length} chương trình
                    </span>
                  </div>

                  <div className="p-6">
                    <div className="grid gap-3">
                      {assignedPrograms.map((program) => (
                        <div
                          key={program.id}
                          className="group relative flex flex-col gap-3 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50/40 via-white to-white p-4 transition-all duration-150 hover:border-emerald-300 hover:shadow-xs sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md border border-emerald-300 bg-emerald-100 px-2 py-0.5 font-mono text-xs font-bold text-emerald-800">
                                {program.code}
                              </span>
                              <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-900">
                                {program.name}
                              </h4>
                            </div>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                              <span>
                                Ngành:{' '}
                                <strong className="text-slate-700">
                                  {program.majorName || program.majorCode}
                                </strong>
                              </span>
                              {program.facultyName && (
                                <span>
                                  &bull; Khoa:{' '}
                                  <strong className="text-slate-700">{program.facultyName}</strong>
                                </span>
                              )}
                              {program.entryYear && (
                                <span>
                                  &bull; Khóa tuyển:{' '}
                                  <strong className="text-slate-700">{program.entryYear}</strong>
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 pt-2 sm:pt-0">
                            <Link href={`/dashboard/programs/${program.id}`}>
                              <Button
                                size="sm"
                                variant="outline"
                                className="border-emerald-200 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900"
                              >
                                <ExternalLink className="mr-1.5 size-3" />
                                Vào chương trình
                              </Button>
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
