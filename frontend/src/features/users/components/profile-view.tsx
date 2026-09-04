'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Lock,
  Mail,
  Phone,
  Save,
  Shield,
  ShieldCheck,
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

export function ProfileView() {
  const { user } = useRbac();
  const queryClient = useQueryClient();
  const roleCode = user?.roleCodes?.[0] ?? ('STUDENT' as RoleCode);
  const isStudent = roleCode === 'STUDENT';

  // Student specific queries
  const profileQuery = useQuery(myProfileQueryOptions(isStudent));
  const programsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: isStudent,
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

  // Student profile form state
  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [publishEmail, setPublishEmail] = useState(false);
  const [publishPhone, setPublishPhone] = useState(false);
  const [publishDob, setPublishDob] = useState(false);

  useEffect(() => {
    if (studentProfile) {
      setPhone(studentProfile.phone ?? '');
      setDateOfBirth(studentProfile.dateOfBirth ?? '');
      const published = new Set(studentProfile.publishedFields ?? []);
      setPublishEmail(published.has('institutionalEmail'));
      setPublishPhone(published.has('phone'));
      setPublishDob(published.has('dateOfBirth'));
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

    updateProfileMutation.mutate({
      dateOfBirth: dateOfBirth ? dateOfBirth : undefined,
      phone: phone.trim() || undefined,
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
            Quản lý thông tin tài khoản, quyền hạn và cài đặt cá nhân của bạn trên hệ thống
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
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Left Column: Account Details */}
          <div className="space-y-6 lg:col-span-1">
            <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
              <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
                <User className="size-4 text-[#002b6b]" />
                Thông tin định danh
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="font-semibold text-slate-500">Mã định danh (MSSV / MSG)</span>
                  <p className="mt-0.5 font-mono font-bold text-slate-800">
                    {user.institutionalCode}
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Họ và tên</span>
                  <p className="mt-0.5 font-medium text-slate-800">{user.name}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Email trường</span>
                  <p className="mt-0.5 font-medium text-slate-800">{user.email}</p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Vai trò hệ thống</span>
                  <p className="mt-0.5 font-medium text-slate-800">
                    {ROLE_LABELS[roleCode] ?? roleCode}
                  </p>
                </div>
                <div>
                  <span className="font-semibold text-slate-500">Ngày tạo tài khoản</span>
                  <p className="mt-0.5 text-slate-700">{formatDate(user.createdAt)}</p>
                </div>
              </div>
            </div>

            {/* Scope Information for Staff */}
            {!isStudent && (
              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
                <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
                  <Building2 className="size-4 text-[#002b6b]" />
                  Phạm vi quản lý
                </h3>

                <div className="space-y-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-500">Khoa trực thuộc</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {user.facultyCodes && user.facultyCodes.length > 0 ? (
                        user.facultyCodes.map((f) => (
                          <span
                            key={f}
                            className="rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700"
                          >
                            {f}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500 italic">Toàn trường / Không giới hạn</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="font-semibold text-slate-500">Ngành quản lý</span>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {user.majorCodes && user.majorCodes.length > 0 ? (
                        user.majorCodes.map((m) => (
                          <span
                            key={m}
                            className="rounded-md border border-purple-200 bg-purple-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-purple-700"
                          >
                            {m}
                          </span>
                        ))
                      ) : (
                        <span className="text-slate-500 italic">Tất cả các ngành</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Role Specific Content */}
          <div className="space-y-6 lg:col-span-2">
            {isStudent ? (
              <>
                {/* Student Class Info Card */}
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

                {/* Student Profile & Privacy Settings */}
                <div className="space-y-5 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                  <div className="border-b border-slate-100 pb-3">
                    <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                      <ShieldCheck className="size-5 text-[#002b6b]" />
                      Thông tin liên hệ & Quyền riêng tư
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
                          <span className="font-semibold text-slate-800">
                            Hiển thị Email trường
                          </span>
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
                          <span className="font-semibold text-slate-800">
                            Hiển thị Số điện thoại
                          </span>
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
              </>
            ) : (
              /* Staff Permissions & Privileges Card */
              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
                <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
                  <Lock className="size-5 text-[#002b6b]" />
                  Quyền hạn hiệu lực trên hệ thống
                </h3>
                <p className="text-xs text-slate-500">
                  Danh sách các quyền thao tác (Permissions) được cấp cho vai trò{' '}
                  <strong>{ROLE_LABELS[roleCode] ?? roleCode}</strong>:
                </p>

                <div className="flex flex-wrap gap-2 pt-1">
                  {user.permissions && user.permissions.length > 0 ? (
                    user.permissions.map((perm) => (
                      <span
                        key={perm}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700 shadow-2xs"
                      >
                        {perm}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500 italic">
                      Quyền hạn theo mặc định của vai trò {ROLE_LABELS[roleCode] ?? roleCode}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
