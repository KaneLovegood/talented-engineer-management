'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleList } from '@/features/achievements/components/admission-cycle-list';
import {
  achievementQueryKeys,
  myAchievementsQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useViewportActivation } from '@/hooks/use-viewport-activation';

export function CyclesView() {
  const { user, canRead } = useRbac();
  const queryClient = useQueryClient();
  const router = useRouter();
  const searchParams = useSearchParams();
  const cycleIdParam = searchParams.get('cycleId');

  const activeCycleStorageKey = user?.id
    ? `kstn_last_active_cycle_${user.id}`
    : 'kstn_last_active_cycle_me';

  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(cycleIdParam);

  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const hasReadPermission = canRead('ACHIEVEMENT');

  const applicationsQuery = useQuery({
    ...myApplicationsQueryOptions(),
    enabled: hasReadPermission && isStudent,
  });
  const applications = applicationsQuery.data ?? [];

  useEffect(() => {
    if (cycleIdParam) {
      if (applications.length > 0) {
        const matchingApp = applications.find(
          (a) => a.cycleId.toLowerCase() === cycleIdParam.toLowerCase(),
        );
        if (
          matchingApp &&
          matchingApp.status !== 'DRAFT' &&
          matchingApp.status !== 'NEEDS_SUPPLEMENT'
        ) {
          try {
            localStorage.removeItem(activeCycleStorageKey);
          } catch {}
          router.replace(
            `/dashboard/applications?id=${encodeURIComponent(matchingApp.id || matchingApp.cycleId)}&cycleId=${encodeURIComponent(cycleIdParam)}`,
          );
          return;
        }
      }
      setSelectedCycleId(cycleIdParam);
      try {
        localStorage.setItem(activeCycleStorageKey, cycleIdParam);
      } catch {}
    } else {
      try {
        const cached = localStorage.getItem(activeCycleStorageKey);
        if (cached) {
          const matchingApp = applications.find(
            (a) => a.cycleId.toLowerCase() === cached.toLowerCase(),
          );
          if (
            matchingApp &&
            matchingApp.status !== 'DRAFT' &&
            matchingApp.status !== 'NEEDS_SUPPLEMENT'
          ) {
            try {
              localStorage.removeItem(activeCycleStorageKey);
            } catch {}
            setSelectedCycleId(null);
          } else {
            setSelectedCycleId(cached);
            router.replace(`/dashboard/cycles?cycleId=${encodeURIComponent(cached)}`);
          }
        } else {
          setSelectedCycleId(null);
        }
      } catch {
        setSelectedCycleId(null);
      }
    }
  }, [activeCycleStorageKey, applications, cycleIdParam, router]);

  const achievementsQuery = useQuery({
    ...myAchievementsQueryOptions(isStudent),
    enabled: hasReadPermission,
  });
  const achievements = achievementsQuery.data ?? [];
  const applicationSection = useViewportActivation<HTMLDivElement>();

  if (!hasReadPermission || !isStudent) {
    return <AccessDeniedView />;
  }

  const handleBack = () => {
    try {
      localStorage.removeItem(activeCycleStorageKey);
    } catch {}
    setSelectedCycleId(null);
    router.replace('/dashboard/cycles');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <main className="bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-accent flex items-center gap-2.5 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight sm:text-3xl">
                <CalendarRange className="text-accent size-7 shrink-0 sm:size-8" />
                <span>Đợt xét tuyển</span>
              </h1>
            </div>
          </div>
          {selectedCycleId && (
            <div className="shrink-0">
              <BackButton onClick={handleBack} title="Quay lại danh sách đợt xét tuyển" />
            </div>
          )}
        </div>

        <div ref={applicationSection.targetRef} className="flex flex-1 flex-col">
          {applicationSection.isActivated ? (
            <AdmissionCycleList
              achievements={achievements}
              selectedCycleId={selectedCycleId}
              onSelectCycleId={(id) => {
                setSelectedCycleId(id);
                if (id) {
                  try {
                    localStorage.setItem(activeCycleStorageKey, id);
                  } catch {}
                  router.replace(`/dashboard/cycles?cycleId=${encodeURIComponent(id)}`);
                } else {
                  try {
                    localStorage.removeItem(activeCycleStorageKey);
                  } catch {}
                  router.replace('/dashboard/cycles');
                }
              }}
              onApplicationChanged={async () => {
                await queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
              }}
            />
          ) : (
            <ApplicationSkeleton />
          )}
        </div>
      </div>
    </main>
  );
}
