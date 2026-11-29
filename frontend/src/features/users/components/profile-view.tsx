'use client';

import { useQuery } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import type { RoleCode } from '@/features/auth/types/auth.types';
import {
  myClassQueryOptions,
  myProfileQueryOptions,
  programCreationOptionsQueryOptions,
  programsQueryOptions,
} from '@/features/programs/hooks/programs.queries';
import { ChangePasswordDialog } from '@/features/users/components/change-password-dialog';
import { ProfileAccountSettingsSection } from '@/features/users/components/profile/profile-account-settings-section';
import { ProfileBasicInfoSection } from '@/features/users/components/profile/profile-basic-info-section';
import { SegmentedGroup } from '@/features/users/components/profile/segmented-list';
import { StudentAcademicOverview } from '@/features/users/components/profile/student-academic-overview';
import { StaffProfileSections } from '@/features/users/components/staff-profile-sections';
import { StudentContactInfoForm } from '@/features/users/components/student-contact-info-form';
import { ROLE_COLORS } from '@/features/users/lib/profile-role-meta';
import {
  CONTACT_FIELD_INPUT_IDS,
  CONTACT_FIELD_ROW_IDS,
  type RequiredStudentContactField,
  resolveProfileHighlightIntent,
} from '@/features/users/lib/student-profile-highlight';

function ProfileLoadingSkeleton() {
  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[760px] space-y-8 px-4 pt-20 sm:px-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52 rounded-lg" />
          <Skeleton className="h-4 w-80 rounded-lg opacity-70" />
        </div>

        <div className="space-y-3">
          <Skeleton className="h-5 w-36 rounded-md" />
          <div className="flex flex-col gap-[2px]">
            <Skeleton className="h-[72px] rounded-t-[20px] rounded-b-[4px]" />
            <Skeleton className="h-[68px] rounded-[4px]" />
            <Skeleton className="h-[68px] rounded-[4px]" />
            <Skeleton className="h-[68px] rounded-[4px]" />
            <Skeleton className="h-[68px] rounded-t-[4px] rounded-b-[20px]" />
          </div>
        </div>

        <div className="space-y-3">
          <Skeleton className="h-5 w-44 rounded-md" />
          <div className="flex flex-col gap-[2px]">
            <Skeleton className="h-[68px] rounded-t-[20px] rounded-b-[4px]" />
            <Skeleton className="h-[68px] rounded-t-[4px] rounded-b-[20px]" />
          </div>
        </div>
      </div>
    </main>
  );
}

export function ProfileView() {
  const { user } = useRbac();
  const roleCode = user?.roleCodes?.[0] ?? ('STUDENT' as RoleCode);
  const isStudent = roleCode === 'STUDENT';

  const profileQuery = useQuery(myProfileQueryOptions(isStudent));
  const myClassQuery = useQuery(myClassQueryOptions(isStudent));

  const staffProgramsQuery = useQuery({
    ...programsQueryOptions(),
    enabled: !isStudent && (user?.programIds?.length ?? 0) > 0,
  });

  const creationOptionsQuery = useQuery({
    ...programCreationOptionsQueryOptions(),
    enabled: !isStudent,
  });

  const studentProfile = profileQuery.data;
  const allStaffPrograms = staffProgramsQuery.data ?? [];
  const assignedPrograms = allStaffPrograms.filter((p) => (user?.programIds ?? []).includes(p.id));

  const creationOptions = creationOptionsQuery.data;
  const facultyMap = new Map((creationOptions?.faculties ?? []).map((f) => [f.code, f.name]));
  const majorMap = new Map((creationOptions?.majors ?? []).map((m) => [m.code, m]));

  const [highlightedFields, setHighlightedFields] = useState<RequiredStudentContactField[]>([]);
  const [remainingMissingCount, setRemainingMissingCount] = useState<number | null>(null);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const hasTriggeredScrollRef = useRef(false);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !user ||
      !isStudent ||
      profileQuery.isLoading ||
      hasTriggeredScrollRef.current
    ) {
      return;
    }

    const intent = resolveProfileHighlightIntent(
      window.location.search,
      window.location.hash,
      studentProfile,
    );
    if (!intent.shouldScroll) {
      return;
    }

    const timer = setTimeout(() => {
      hasTriggeredScrollRef.current = true;
      setHighlightedFields(intent.fields);
      setRemainingMissingCount(intent.fields.length);

      const firstField = intent.fields[0];
      const targetRow = firstField
        ? document.getElementById(CONTACT_FIELD_ROW_IDS[firstField])
        : null;
      const scrollTarget = targetRow ?? document.getElementById('contact-info');
      scrollTarget?.scrollIntoView({ behavior: 'smooth', block: 'center' });

      if (firstField) {
        const inputEl = document.getElementById(CONTACT_FIELD_INPUT_IDS[firstField]);
        if (inputEl instanceof HTMLElement) {
          inputEl.focus({ preventScroll: true });
        }
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [isStudent, profileQuery.isLoading, studentProfile, user]);

  if (!user) {
    return <ProfileLoadingSkeleton />;
  }

  const roleStyle = ROLE_COLORS[roleCode] ?? {
    bg: 'bg-surface-2',
    border: 'border-line',
    text: 'text-fg',
  };

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[760px] space-y-8 px-4 pt-20 sm:px-6">
        {/* Google Account Style Page Heading */}
        <header className="space-y-1.5 px-1">
          <h1
            data-appearance-heading
            className="text-fg text-2xl font-semibold tracking-tight sm:text-[28px]"
          >
            Thông tin cá nhân
          </h1>
          <p className="text-fg-muted text-sm">
            {isStudent
              ? 'Thông tin tài khoản, học vụ KSTN và tùy chọn hiển thị với bạn cùng lớp'
              : 'Thông tin tài khoản, phạm vi công tác và cài đặt bảo mật trên hệ thống KSTN'}
          </p>
        </header>

        {/* 1. Basic Info (Google Account Primary Segmented Card) */}
        <ProfileBasicInfoSection user={user} roleCode={roleCode} roleStyle={roleStyle} />

        {/* 2. Role-specific sections */}
        {isStudent ? (
          <div className="space-y-8">
            <StudentAcademicOverview
              studentProfile={studentProfile}
              myClassInfo={myClassQuery.data}
              isLoading={profileQuery.isLoading || myClassQuery.isLoading}
              isError={profileQuery.isError && myClassQuery.isError}
              onRetry={() => {
                void profileQuery.refetch();
                void myClassQuery.refetch();
              }}
            />

            <SegmentedGroup
              id="contact-info"
              ariaLabel="Thông tin liên hệ và quyền riêng tư"
              title="Thông tin liên hệ"
              subtitle="Cập nhật thông tin liên lạc và chọn mục muốn hiển thị với bạn cùng lớp KSTN"
              action={
                highlightedFields.length > 0 ? (
                  (remainingMissingCount ?? highlightedFields.length) > 0 ? (
                    <span className="border-line bg-surface-2 text-fg-muted inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold">
                      <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      Thiếu {remainingMissingCount ?? highlightedFields.length} mục bắt buộc
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                      <Check className="size-3.5" aria-hidden="true" />
                      Đã sẵn sàng lưu
                    </span>
                  )
                ) : undefined
              }
              className="scroll-mt-24"
            >
              {profileQuery.isError ? (
                <div
                  role="alert"
                  className="border-danger/30 bg-danger-soft text-danger flex flex-wrap items-center justify-between gap-3 rounded-[20px] border p-4 text-xs font-medium"
                >
                  <span>Không thể tải dữ liệu hồ sơ sinh viên. Vui lòng thử lại.</span>
                  <Button
                    type="button"
                    variant="drive-outline"
                    shape="pill"
                    size="pill-sm"
                    onClick={() => void profileQuery.refetch()}
                  >
                    Thử lại
                  </Button>
                </div>
              ) : profileQuery.isLoading ? (
                <>
                  <Skeleton className="h-[78px] rounded-t-[20px] rounded-b-[4px]" />
                  <Skeleton className="h-[78px] rounded-[4px]" />
                  <Skeleton className="h-[78px] rounded-[4px]" />
                  <Skeleton className="h-[78px] rounded-t-[4px] rounded-b-[20px]" />
                </>
              ) : (
                <StudentContactInfoForm
                  key={
                    studentProfile
                      ? `${studentProfile.id}-${studentProfile.phone}-${studentProfile.className}-${studentProfile.dateOfBirth}-${studentProfile.placeOfBirth}-${studentProfile.publishedFields?.join(',')}`
                      : 'empty'
                  }
                  highlightedFields={highlightedFields}
                  initialProfile={studentProfile}
                  onRemainingCountChange={setRemainingMissingCount}
                />
              )}
            </SegmentedGroup>
          </div>
        ) : (
          <StaffProfileSections
            assignedPrograms={assignedPrograms}
            creationOptionsLoading={creationOptionsQuery.isLoading}
            facultyMap={facultyMap}
            majorMap={majorMap}
            majorsList={creationOptions?.majors}
            programsLoading={staffProgramsQuery.isLoading}
            programsError={staffProgramsQuery.isError}
            onRetryPrograms={() => void staffProgramsQuery.refetch()}
            roleCode={roleCode}
            user={user}
          />
        )}

        {/* 3. Account Security & Appearance */}
        <ProfileAccountSettingsSection onOpenChangePassword={() => setIsChangePasswordOpen(true)} />
      </div>

      <ChangePasswordDialog
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />
    </main>
  );
}
