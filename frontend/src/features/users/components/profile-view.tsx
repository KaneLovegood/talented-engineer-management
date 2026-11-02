'use client';

import { useQuery } from '@tanstack/react-query';
import { KeyRound, Mail, Shield, ShieldCheck, User } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import {
  myProfileQueryOptions,
  programCreationOptionsQueryOptions,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import { ChangePasswordDialog } from '@/features/users/components/change-password-dialog';
import { ProfileAvatar } from '@/features/users/components/profile-avatar';
import { StaffProfileSections } from '@/features/users/components/staff-profile-sections';
import { StudentContactInfoForm } from '@/features/users/components/student-contact-info-form';
import { ROLE_COLORS, ROLE_LABELS } from '@/features/users/lib/profile-role-meta';
import { cn } from '@/lib/utils';

export function ProfileView() {
  const { user } = useRbac();
  const roleCode = user?.roleCodes?.[0] ?? ('STUDENT' as RoleCode);
  const isStudent = roleCode === 'STUDENT';

  // Student specific queries (dedicated student endpoints only, no admin APIs)
  const profileQuery = useQuery(myProfileQueryOptions(isStudent));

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
      <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
          {/* User Profile Overview Skeleton Card */}
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <Skeleton className="size-16 rounded-full" />
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-6 w-44" />
                    <Skeleton className="h-5 w-24 rounded-full" />
                  </div>
                  <Skeleton className="h-4 w-56 opacity-70" />
                </div>
              </div>
              <Skeleton className="h-9 w-32 rounded-lg" />
            </div>
          </div>
          {/* Details Skeleton Grid */}
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <Skeleton className="h-5 w-40" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </div>
            <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs">
              <Skeleton className="h-5 w-40" />
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-3/4" />
              </div>
            </div>
          </div>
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
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* User Profile Overview Card */}
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <ProfileAvatar user={user} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="min-w-0 text-lg font-bold text-slate-900 sm:text-xl">
                      {user.name}
                    </h2>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleStyle.bg} ${roleStyle.border} ${roleStyle.text}`}
                    >
                      <Shield className="size-3" />
                      {ROLE_LABELS[roleCode] ?? roleCode}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex min-w-0 flex-col gap-1 text-xs text-slate-600 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4">
                <span className="flex min-w-0 items-center gap-1.5 font-mono font-medium text-slate-700">
                  <User className="size-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{user.institutionalCode}</span>
                </span>
                <span className="flex min-w-0 items-center gap-1.5">
                  <Mail className="size-3.5 shrink-0 text-slate-400" />
                  <span className="break-all">{user.email}</span>
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsChangePasswordOpen(true)}
                className="h-10 w-full justify-center gap-2 border-slate-200 text-xs font-semibold text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 sm:w-auto"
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
            {/* Editable: contact & privacy */}
            <div
              id="contact-info"
              className={cn(
                'scroll-mt-28 space-y-5 rounded-2xl border bg-white p-4 shadow-xs transition-all duration-700 sm:p-6',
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
          <StaffProfileSections
            assignedPrograms={assignedPrograms}
            facultyMap={facultyMap}
            majorMap={majorMap}
            roleCode={roleCode}
            roleStyle={roleStyle}
            user={user}
          />
        )}
      </div>

      <ChangePasswordDialog
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </main>
  );
}
