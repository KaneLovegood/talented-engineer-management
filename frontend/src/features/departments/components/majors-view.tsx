'use client';

import { GraduationCap } from 'lucide-react';
import { useMemo } from 'react';

import { PageHeader } from '@/components/ui/page-header';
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
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <PageHeader
          icon={GraduationCap}
          title="Giảng viên theo ngành"
          subtitle="Quản lý tài khoản giảng viên và phân công vai trò trong phạm vi khoa, ngành phụ trách"
        />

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
