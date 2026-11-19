'use client';

import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

import { StaffStartHub } from './staff-start-hub';
import { StudentDashboardContent } from './student-dashboard-content';

export function DashboardView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentDashboardContent /> : <StaffStartHub />)}
    </DashboardSession>
  );
}
