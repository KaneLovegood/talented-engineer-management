'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange } from 'lucide-react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleList } from '@/features/achievements/components/admission-cycle-list';
import {
  achievementQueryKeys,
  myAchievementsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { useViewportActivation } from '@/hooks/use-viewport-activation';

export function CyclesView() {
  const { user, canRead } = useRbac();
  const queryClient = useQueryClient();
  const isStudent = user?.roleCodes?.includes('STUDENT') ?? false;
  const hasReadPermission = canRead('ACHIEVEMENT');

  const achievementsQuery = useQuery({
    ...myAchievementsQueryOptions(isStudent),
    enabled: hasReadPermission,
  });
  const achievements = achievementsQuery.data ?? [];
  const applicationSection = useViewportActivation<HTMLDivElement>();

  if (!hasReadPermission || !isStudent) {
    return <AccessDeniedView />;
  }

  return (
    <main className="flex min-h-dvh flex-col bg-[#f7f9fc] pb-24 text-[#191c1e] transition-[padding-left] duration-200 lg:pb-8 lg:pl-[var(--sidebar-width)]">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2.5 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-[#002b6b] sm:text-3xl">
              <CalendarRange className="size-7 shrink-0 text-[#002b6b] sm:size-8" />
              <span>Đợt xét tuyển</span>
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Theo dõi các đợt xét tuyển dành cho bạn, đối chiếu tiêu chí và khai báo thành tích kèm
              minh chứng.
            </p>
          </div>
        </div>

        <div ref={applicationSection.targetRef} className="flex flex-1 flex-col">
          {applicationSection.isActivated ? (
            <AdmissionCycleList
              achievements={achievements}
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
