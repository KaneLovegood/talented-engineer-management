'use client';

import { useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ClipboardList, GraduationCap } from 'lucide-react';
import { useEffect, useMemo } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { FacultyInfoView, type FacultyQuickLink } from './faculty-info-view';

export function FacultiesView() {
  const queryClient = useQueryClient();
  const { user, isSystemAdmin, canRead } = useRbac();

  useEffect(() => {
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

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

  const {
    isAllScope,
    isFacultyScope,
    canCreateFaculties,
    canUpdateFaculties,
    canDeleteFaculties,
    canManageFaculties,
    canCreateMajors,
    canUpdateMajors,
    canDeleteMajors,
    canManageMajors,
  } = useMemo(() => evaluateUserDepartmentScope(user, isSystemAdmin), [user, isSystemAdmin]);

  return (
    <main className="bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 pb-4 transition-[padding-left] duration-200 sm:pt-20 sm:pb-6 lg:pl-(--sidebar-width)">
      <div className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Quản lý khoa</h1>
        <FacultyInfoView
          canCreate={canCreateFaculties}
          canCreateMajors={canCreateMajors}
          canDelete={canDeleteFaculties}
          canDeleteMajors={canDeleteMajors}
          canManage={canManageFaculties}
          canManageMajors={canManageMajors}
          canUpdate={canUpdateFaculties}
          canUpdateMajors={canUpdateMajors}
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
