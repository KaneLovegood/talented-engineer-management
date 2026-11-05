'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo } from 'react';

import { useRbac } from '@/features/auth/hooks/use-rbac';

import { evaluateUserDepartmentScope } from '../lib/department-scope';

export function DepartmentLanding() {
  const router = useRouter();
  const { isSystemAdmin, user } = useRbac();
  const { isMajorScope } = useMemo(
    () => evaluateUserDepartmentScope(user, isSystemAdmin),
    [isSystemAdmin, user],
  );

  useEffect(() => {
    if (!user) {
      return;
    }
    router.replace(
      isMajorScope ? '/dashboard/departments/majors' : '/dashboard/departments/faculties',
    );
  }, [isMajorScope, router, user]);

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
