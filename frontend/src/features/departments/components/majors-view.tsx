'use client';

import { useMemo } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';
import { FacultyLecturersView } from './faculty-lecturers-view';

export function MajorsView() {
  const { user, isSystemAdmin } = useRbac();
  const { isAllScope, isFacultyScope, isMajorScope } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [isSystemAdmin, user],
  );

  return (
    <main className="bg-bg text-fg min-h-dvh pt-18 pb-24 transition-[padding-left] duration-200 sm:pt-20 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-4 px-4 sm:px-6 lg:px-8">
        <h1 className="sr-only">Quản lý ngành</h1>
        <FacultyLecturersView
          groupByMajor
          isAllScope={isAllScope}
          isFacultyScope={isFacultyScope}
          isMajorScope={isMajorScope}
          userFacultyCodes={user?.facultyCodes ?? []}
          userMajorCodes={user?.majorCodes ?? []}
        />
      </div>
    </main>
  );
}
