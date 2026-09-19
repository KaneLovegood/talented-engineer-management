'use client';

import { Suspense } from 'react';

import { CyclesView } from '@/features/achievements/components/cycles-view';
import { AdmissionCyclesView } from '@/features/admission-cycles/components/admission-cycles-view';
import { useRbac } from '@/features/auth/hooks/use-rbac';

export default function AdmissionCyclesPage() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  if (isStudent) {
    return (
      <Suspense fallback={null}>
        <CyclesView />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={null}>
      <AdmissionCyclesView />
    </Suspense>
  );
}
