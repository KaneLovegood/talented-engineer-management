'use client';

import { useQuery } from '@tanstack/react-query';
import { PenTool } from 'lucide-react';
import { useParams } from 'next/navigation';
import React from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { CardGridSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleStatusBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { ApplicationFormCanvas } from '@/features/admission-cycles/components/application-form-canvas';
import { admissionCycleQueryOptions } from '@/features/admission-cycles/hooks/admission-cycles.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';

export function AdmissionCycleTemplateView() {
  const params = useParams();
  const cycleId = (params?.cycleId as string) || '';

  const { canRead } = useRbac();
  const hasReadPermission = canRead('PROGRAM_CYCLE') || canRead('PROGRAM');

  const cycleQuery = useQuery(admissionCycleQueryOptions(cycleId, hasReadPermission));
  const cycle = cycleQuery.data;

  if (!hasReadPermission) {
    return <AccessDeniedView />;
  }

  if (cycleQuery.isLoading) {
    return (
      <main className="bg-bg text-fg min-h-dvh pt-24 pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
          <CardGridSkeleton count={2} label="Đang tải mẫu đơn xét tuyển..." />
        </div>
      </main>
    );
  }

  if (!cycle) {
    return (
      <main className="bg-bg text-fg min-h-dvh pt-24 pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
        <div className="mx-auto max-w-[1440px] space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-800">
            Không tìm thấy thông tin đợt xét tuyển.
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pt-20 pb-24 transition-[padding-left] duration-200 lg:pb-10 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto max-w-[1440px] space-y-5 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <BackButton fallbackUrl={`/dashboard/admission-cycles/${cycleId}`} />
            <div>
              <div className="flex items-center gap-2">
                <PenTool className="text-accent size-5" />
                <h1 className="font-[family-name:var(--font-hanken)] text-xl font-bold text-slate-900 sm:text-2xl">
                  Thiết kế Mẫu đơn xét tuyển
                </h1>
                <AdmissionCycleStatusBadge status={cycle.status} />
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {cycle.name} • Năm học {cycle.academicYear} (Đợt {cycle.roundNumber})
              </p>
            </div>
          </div>
        </div>

        <ApplicationFormCanvas cycle={cycle} />
      </div>
    </main>
  );
}
