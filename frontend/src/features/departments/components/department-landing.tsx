'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';

export function DepartmentLanding() {
  const router = useRouter();
  const { hasAnyPermission, hasPermission, isSystemAdmin, user } = useRbac();
  const { isMajorScope } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [isSystemAdmin, user],
  );

  useEffect(() => {
    if (!user) {
      return;
    }
    const canFaculties = hasAnyPermission('PROGRAM_READ', 'FACULTY_READ');
    const canMajors = hasPermission('MAJOR_READ');
    const canStudents = hasPermission('STUDENT_READ');

    if (isMajorScope) {
      if (canMajors) {
        router.replace('/dashboard/departments/majors');
      } else if (canStudents) {
        router.replace('/dashboard/departments/students');
      } else {
        router.replace('/dashboard/departments/faculties');
      }
      return;
    }

    if (canFaculties) {
      router.replace('/dashboard/departments/faculties');
    } else if (canMajors) {
      router.replace('/dashboard/departments/majors');
    } else if (canStudents) {
      router.replace('/dashboard/departments/students');
    } else {
      router.replace('/dashboard/departments/faculties');
    }
  }, [hasAnyPermission, hasPermission, isMajorScope, router, user]);

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 lg:pb-10 lg:pl-(--sidebar-width)">
      <div className="mx-auto max-w-7xl px-4 pt-24 sm:px-6 lg:px-8">
        <p role="status" className="text-fg-muted text-sm">
          Đang mở không gian quản lý chương trình và tài khoản phù hợp với phạm vi của bạn…
        </p>
      </div>
    </main>
  );
}
