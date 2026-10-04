'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  GraduationCap,
  Info,
  KeyRound,
  Layers,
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
import { Switch } from '@/components/ui/switch';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { listProgramClasses, updateMyStudentProfile } from '@/features/programs/api/programs.api';
import {
  myClassQueryOptions,
  myProfileQueryOptions,
  programCreationOptionsQueryOptions,
  programQueryKeys,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import type {
  StudentProfile,
  UpdateMyProfileInput,
} from '@/features/programs/types/programs.types';
import { ChangePasswordDialog } from '@/features/users/components/change-password-dialog';
import { ProfileAvatar } from '@/features/users/components/profile-avatar';
import { getApiErrorMessage } from '@/lib/api-error';
import { notification } from '@/lib/notification';
import { cn } from '@/lib/utils';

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

interface StudentContactInfoFormProps {
  initialProfile?: StudentProfile | null;
}

function StudentContactInfoForm({ initialProfile }: StudentContactInfoFormProps) {
  const queryClient = useQueryClient();
  const published = new Set(initialProfile?.publishedFields ?? []);

  const [phone, setPhone] = useState(initialProfile?.phone ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile?.dateOfBirth ?? '');
  const [placeOfBirth, setPlaceOfBirth] = useState(initialProfile?.placeOfBirth ?? '');
  const [className, setClassName] = useState(initialProfile?.className ?? '');
  const [publishPhone, setPublishPhone] = useState(published.has('phone'));
  const [publishDob, setPublishDob] = useState(published.has('dateOfBirth'));
  const [publishPlaceOfBirth, setPublishPlaceOfBirth] = useState(published.has('placeOfBirth'));

  const updateProfileMutation = useMutation({
    mutationFn: (input: UpdateMyProfileInput) => updateMyStudentProfile(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myProfile() });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myClassMembers() });
      void queryClient.invalidateQueries({ queryKey: programQueryKeys.myClass() });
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
    const publishedFields: string[] = ['institutionalEmail'];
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
      className: className.trim() || undefined,
      dateOfBirth: dateOfBirth ? dateOfBirth : undefined,
      phone: phone.trim() || undefined,
      placeOfBirth: placeOfBirth.trim() || undefined,
      publishedFields,
    });
  }

  return (
    <form onSubmit={handleSaveStudentProfile} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {/* Lớp học phần: Không có toggle vì là thông tin công khai mặc định */}
        <div>
          <label
            htmlFor="student-class-name"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Lớp học phần
          </label>
          <div className="relative">
            <GraduationCap className="absolute top-2.5 left-3 size-4 text-slate-400" />
            <input
              id="student-class-name"
              type="text"
              value={className}
              onChange={(e) => setClassName(e.target.value)}
              placeholder="Ví dụ: DHKTPM19A"
              className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
            />
          </div>
        </div>

        {/* Số điện thoại */}
        <div>
          <label
            htmlFor="student-phone"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Số điện thoại
          </label>
          <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center">
            <div className="relative min-w-0 flex-1">
              <Phone className="absolute top-2.5 left-3 size-4 text-slate-400" />
              <input
                id="student-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ví dụ: 0912345678"
                className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
              />
            </div>
            <div
              role="group"
              aria-label="Cài đặt hiển thị số điện thoại"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('[data-slot="switch"]')) {
                  setPublishPhone(!publishPhone);
                }
              }}
              className={cn(
                'flex h-10 cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-3 transition-colors select-none',
                'w-full min-[420px]:w-auto min-[420px]:shrink-0 min-[420px]:justify-start',
                publishPhone
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100/70',
              )}
            >
              <span className="min-w-[3.5rem] text-xs font-medium">
                {publishPhone ? 'Hiển thị' : 'Đang ẩn'}
              </span>
              <Switch
                id="toggle-publish-phone"
                checked={publishPhone}
                onCheckedChange={setPublishPhone}
                aria-label="Hiển thị Số điện thoại cho bạn cùng lớp"
              />
            </div>
          </div>
        </div>

        {/* Ngày sinh */}
        <div>
          <label htmlFor="student-dob" className="mb-1 block text-xs font-semibold text-slate-700">
            Ngày sinh
          </label>
          <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center">
            <div className="relative min-w-0 flex-1">
              <Calendar className="absolute top-2.5 left-3 size-4 text-slate-400" />
              <input
                id="student-dob"
                type="date"
                value={dateOfBirth}
                onChange={(e) => setDateOfBirth(e.target.value)}
                className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 focus:ring-1 focus:outline-none"
              />
            </div>
            <div
              role="group"
              aria-label="Cài đặt hiển thị ngày sinh"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('[data-slot="switch"]')) {
                  setPublishDob(!publishDob);
                }
              }}
              className={cn(
                'flex h-10 cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-3 transition-colors select-none',
                'w-full min-[420px]:w-auto min-[420px]:shrink-0 min-[420px]:justify-start',
                publishDob
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100/70',
              )}
            >
              <span className="min-w-[3.5rem] text-xs font-medium">
                {publishDob ? 'Hiển thị' : 'Đang ẩn'}
              </span>
              <Switch
                id="toggle-publish-dob"
                checked={publishDob}
                onCheckedChange={setPublishDob}
                aria-label="Hiển thị Ngày sinh cho bạn cùng lớp"
              />
            </div>
          </div>
        </div>

        {/* Nơi sinh */}
        <div>
          <label htmlFor="student-pob" className="mb-1 block text-xs font-semibold text-slate-700">
            Nơi sinh
          </label>
          <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-center">
            <div className="relative min-w-0 flex-1">
              <MapPin className="absolute top-2.5 left-3 size-4 text-slate-400" />
              <input
                id="student-pob"
                type="text"
                value={placeOfBirth}
                onChange={(e) => setPlaceOfBirth(e.target.value)}
                placeholder="Ví dụ: TP. Hồ Chí Minh"
                className="focus:border-accent focus:ring-accent h-10 w-full rounded-lg border border-slate-300 pr-3 pl-9 text-xs text-slate-800 placeholder:text-slate-400 focus:ring-1 focus:outline-none"
              />
            </div>
            <div
              role="group"
              aria-label="Cài đặt hiển thị nơi sinh"
              onClick={(e) => {
                if (!(e.target as HTMLElement).closest('[data-slot="switch"]')) {
                  setPublishPlaceOfBirth(!publishPlaceOfBirth);
                }
              }}
              className={cn(
                'flex h-10 cursor-pointer items-center justify-between gap-2.5 rounded-lg border px-3 transition-colors select-none',
                'w-full min-[420px]:w-auto min-[420px]:shrink-0 min-[420px]:justify-start',
                publishPlaceOfBirth
                  ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100/70',
              )}
            >
              <span className="min-w-[3.5rem] text-xs font-medium">
                {publishPlaceOfBirth ? 'Hiển thị' : 'Đang ẩn'}
              </span>
              <Switch
                id="toggle-publish-pob"
                checked={publishPlaceOfBirth}
                onCheckedChange={setPublishPlaceOfBirth}
                aria-label="Hiển thị Nơi sinh cho bạn cùng lớp"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Ghi chú */}
      <div className="flex items-start gap-2 pt-1 text-xs text-slate-500">
        <Info className="mt-0.5 size-3.5 shrink-0 text-slate-400" />
        <p>
          Bật công tắc để cho bạn cùng lớp thấy thông tin đó. Email trường và Lớp học phần luôn công
          khai.
        </p>
      </div>

      <div className="flex justify-end pt-2">
        <Button
          type="submit"
          disabled={updateProfileMutation.isPending}
          className="bg-accent hover:bg-accent-strong text-xs font-semibold text-white"
        >
          <Save className="mr-1.5 size-3.5" />
          {updateProfileMutation.isPending ? 'Đang lưu...' : 'Lưu cài đặt hồ sơ'}
        </Button>
      </div>
    </form>
  );
}

export function ProfileView() {
  const { user } = useRbac();
  const roleCode = user?.roleCodes?.[0] ?? ('STUDENT' as RoleCode);
  const isStudent = roleCode === 'STUDENT';

  // Student specific queries (dedicated student endpoints only, no admin APIs)
  const profileQuery = useQuery(myProfileQueryOptions(isStudent));
  const studentClassQuery = useQuery(myClassQueryOptions(isStudent));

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
  const enrolledProgram = studentClassQuery.data?.program ?? null;
  const enrolledProgramId = enrolledProgram?.id;

  const classesQuery = useQuery({
    enabled: !isStudent && Boolean(enrolledProgramId),
    queryFn: () =>
      enrolledProgramId ? listProgramClasses(enrolledProgramId) : Promise.resolve([]),
    queryKey: programQueryKeys.classes(enrolledProgramId ?? ''),
  });

  const myClasses = isStudent ? [] : (classesQuery.data ?? []);
  const myClass = isStudent ? (studentClassQuery.data?.class ?? null) : myClasses[0];

  // Assigned programs for staff role (coordinator etc.)
  const allStaffPrograms = staffProgramsQuery.data ?? [];
  const assignedPrograms = allStaffPrograms.filter((p) => (user?.programIds ?? []).includes(p.id));

  // Metadata mappings for faculties & majors
  const creationOptions = creationOptionsQuery.data;
  const facultyMap = new Map((creationOptions?.faculties ?? []).map((f) => [f.code, f.name]));
  const majorMap = new Map((creationOptions?.majors ?? []).map((m) => [m.code, m]));

  const [isHighlighted, setIsHighlighted] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const hash = window.location.hash;
    const searchParams = new URLSearchParams(window.location.search);
    const shouldScroll = hash === '#contact-info' || searchParams.get('scroll') === 'contact-info';

    if (shouldScroll) {
      const timer = setTimeout(() => {
        const el = document.getElementById('contact-info');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setIsHighlighted(true);
        }
      }, 350);

      const highlightTimer = setTimeout(() => setIsHighlighted(false), 3500);

      return () => {
        clearTimeout(timer);
        clearTimeout(highlightTimer);
      };
    }
  }, [user, studentProfile]);

  if (!user) {
    return (
      <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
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
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* User Profile Overview Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <ProfileAvatar user={user} />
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

            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsChangePasswordOpen(true)}
                className="gap-2 border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50"
              >
                <KeyRound className="size-3.5 text-slate-500" />
                Đổi mật khẩu
              </Button>
            </div>
          </div>
        </div>

        {/* Details Grid */}
        {isStudent ? (
          /* ===== STUDENT LAYOUT ===== */
          <div className="space-y-6">
            {/* Class info */}
            <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <h3 className="flex items-center gap-2 border-b border-slate-100 pb-3 text-base font-bold text-slate-900">
                <Users className="text-accent size-5" />
                Lớp sinh hoạt Kỹ sư tài năng của bạn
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
                    <Link href="/dashboard/my-class/members">
                      <Button
                        size="sm"
                        className="bg-accent hover:bg-accent-strong text-xs text-white"
                      >
                        <ExternalLink className="mr-1.5 size-3" /> Xem danh sách lớp
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  <GraduationCap className="mx-auto mb-1 size-7 text-slate-400" />
                  Bạn chưa được phân lớp sinh hoạt Kỹ sư tài năng.
                </div>
              )}
            </div>

            {/* Editable: contact & privacy */}
            <div
              id="contact-info"
              className={cn(
                'scroll-mt-28 space-y-5 rounded-2xl border bg-white p-6 shadow-xs transition-all duration-700',
                isHighlighted
                  ? 'border-accent ring-accent/20 scale-[1.005] shadow-lg ring-4'
                  : 'border-slate-200/90',
              )}
            >
              <div className="flex flex-col gap-2 border-b border-slate-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <ShieldCheck className="text-accent size-5" />
                    Thông tin cá nhân &amp; liên hệ
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Thiết lập các thông tin muốn hiển thị hoặc bảo mật với bạn cùng lớp KSTN
                  </p>
                </div>
                {isHighlighted && (
                  <span className="inline-flex animate-pulse items-center gap-1.5 self-start rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 sm:self-auto">
                    <span className="size-1.5 rounded-full bg-amber-500" />
                    Vui lòng hoàn tất thông tin
                  </span>
                )}
              </div>

              <StudentContactInfoForm
                key={
                  studentProfile
                    ? `${studentProfile.id}-${studentProfile.phone}-${studentProfile.className}-${studentProfile.publishedFields?.join(',')}`
                    : 'empty'
                }
                initialProfile={studentProfile}
              />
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
                    <User className="text-accent size-4" />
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
                    <Building2 className="text-accent size-4.5" />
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

      <ChangePasswordDialog
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </main>
  );
}
