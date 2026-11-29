'use client';

import { useEffect, useMemo } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { FacultyLecturersView } from './faculty-lecturers-view';

export function MajorsView() {
  const { user, isSystemAdmin } = useRbac();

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

  const { isAllScope, isFacultyScope, isMajorScope } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [isSystemAdmin, user],
  );

  return (
    <main className="bg-bg text-fg flex h-dvh max-h-dvh flex-col overflow-hidden pt-18 pb-0 transition-[padding-left] duration-200 sm:pt-20 lg:pl-(--sidebar-width)">
      <h1 className="sr-only">Quản lý ngành</h1>
      <FacultyLecturersView
        groupByMajor
        isAllScope={isAllScope}
        isFacultyScope={isFacultyScope}
        isMajorScope={isMajorScope}
        userFacultyCodes={user?.facultyCodes ?? []}
        userMajorCodes={user?.majorCodes ?? []}
      />
    </main>
  );
}
