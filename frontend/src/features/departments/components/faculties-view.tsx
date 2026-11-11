'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Building2, CalendarDays, ClipboardList, GraduationCap } from 'lucide-react';
import Link from 'next/link';
import React, { useMemo } from 'react';

import { DriveSurface, IconTile } from '@/components/ui/drive-surface';
import { PageHeader } from '@/components/ui/page-header';
import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { FacultyInfoView } from './faculty-info-view';

export function FacultiesView() {
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canRead } = useRbac();
  const canReadPrograms = canRead('PROGRAM');
  const canReadCycles = canRead('PROGRAM_CYCLE');
  const canReadCriteria = canRead('CRITERIA');
  const quickLinks = [
    canReadPrograms && {
      href: '/dashboard/programs',
      icon: GraduationCap,
      label: 'Chương trình KSTN',
    },
    canReadCycles && {
      href: '/dashboard/admission-cycles',
      icon: CalendarDays,
      label: 'Đợt tuyển sinh',
    },
    canReadCriteria && {
      href: '/dashboard/scoring',
      icon: ClipboardList,
      label: 'Tiêu chí đánh giá',
    },
  ].filter((item) => item !== false);

  const facultyCodes = user?.facultyCodes ?? [];

  const { isAllScope, isFacultyScope, canManageFaculties, canManageMajors } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [user, isSystemAdmin],
  );

  return (
    <main className="bg-drive-bg min-h-dvh pt-20 pb-24 text-slate-900 transition-[padding-left] duration-200 sm:pt-22 sm:pb-28 lg:pb-16 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1400px] px-3 sm:px-6 lg:px-8">
        <div className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs sm:rounded-[28px] sm:p-6 lg:p-8">
          <PageHeader
            icon={Building2}
            title="Quản lý Khoa"
            subtitle="Quản lý thông tin khoa, ngành trực thuộc và các hoạt động đào tạo KSTN"
          />

          {quickLinks.length > 0 ? (
            <DriveSurface
              as="section"
              aria-label="Quản lý hoạt động của khoa"
              className="space-y-3 shadow-2xs"
            >
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {quickLinks.map(({ href, icon: Icon, label }) => (
                  <Link
                    key={href}
                    href={href}
                    className="group bg-drive-surface hover:bg-drive-card-hover flex min-h-16 items-center gap-3 rounded-2xl border border-slate-200/70 p-4 shadow-2xs transition hover:border-slate-300/80 hover:shadow-xs"
                  >
                    <IconTile className="size-10 rounded-xl">
                      <Icon className="size-5" />
                    </IconTile>
                    <span className="text-sm font-semibold">{label}</span>
                  </Link>
                ))}
              </div>
            </DriveSurface>
          ) : null}
          <FacultyInfoView
            canManage={canManageFaculties}
            canManageMajors={canManageMajors}
            isAllScope={isAllScope}
            isFacultyScope={isFacultyScope}
            userFacultyCodes={facultyCodes}
            queryClient={queryClient}
          />
        </div>
      </div>
    </main>
  );
}
