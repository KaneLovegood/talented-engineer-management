'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

import { StaffDashboardContent } from './staff-dashboard-content';
import { StudentDashboardContent } from './student-dashboard-content';

export function DashboardView() {
  const router = useRouter();
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  useEffect(() => {
    if (user && !isStudent) {
      router.replace('/dashboard/programs');
    }
  }, [isStudent, router, user]);

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentDashboardContent /> : <StaffDashboardContent />)}
    </DashboardSession>
  );
}
