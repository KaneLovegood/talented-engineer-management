'use client';

import dynamic from 'next/dynamic';

import { DashboardSession } from '@/features/auth/components/dashboard-session';
import { useRbac } from '@/features/auth/hooks/use-rbac';

const StaffStartHub = dynamic(() => import('./staff-start-hub').then((m) => m.StaffStartHub));
const StudentDashboardContent = dynamic(() =>
  import('./student-dashboard-content').then((m) => m.StudentDashboardContent),
);

export function DashboardView() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  return (
    <DashboardSession>
      {() => (isStudent ? <StudentDashboardContent /> : <StaffStartHub />)}
    </DashboardSession>
  );
}
