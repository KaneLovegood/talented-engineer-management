'use client';

import { CyclesView } from '@/features/achievements/components/cycles-view';
import { AdmissionCyclesView } from '@/features/admission-cycles/components/admission-cycles-view';
import { useRbac } from '@/features/auth/hooks/use-rbac';

export default function CyclesPage() {
  const { user } = useRbac();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;

  if (isStudent) {
    return <CyclesView />;
  }

  return <AdmissionCyclesView />;
}
