'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ClipboardList, GraduationCap } from 'lucide-react';
import React, { useMemo } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { FacultyInfoView, type FacultyQuickLink } from './faculty-info-view';

export function FacultiesView() {
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canRead } = useRbac();
  const canReadPrograms = canRead('PROGRAM');
  const canReadCycles = canRead('PROGRAM_CYCLE');
  const canReadCriteria = canRead('CRITERIA');
  const quickLinks: FacultyQuickLink[] = [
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
  ].filter((item): item is FacultyQuickLink => item !== false);

  const facultyCodes = user?.facultyCodes ?? [];

  const { isAllScope, isFacultyScope, canManageFaculties, canManageMajors } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [user, isSystemAdmin],
  );

  return (
    <main className="bg-bg text-fg min-h-dvh pt-18 pb-24 transition-[padding-left] duration-200 sm:pt-20 lg:pb-12 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Quản lý khoa</h1>
        <FacultyInfoView
          canManage={canManageFaculties}
          canManageMajors={canManageMajors}
          isAllScope={isAllScope}
          isFacultyScope={isFacultyScope}
          quickLinks={quickLinks}
          userFacultyCodes={facultyCodes}
          queryClient={queryClient}
        />
      </div>
    </main>
  );
}
