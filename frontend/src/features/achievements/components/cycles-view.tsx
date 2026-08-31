'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange, Shield } from 'lucide-react';

import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  achievementQueryKeys,
  myAchievementsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { AccessDeniedView } from '@/components/layout/access-denied';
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
    <main className="min-h-dvh bg-[#f7f9fc] pt-24 pb-24 text-[#191c1e] lg:pb-10 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.05em] text-[#395ca5] uppercase">
              HỒ SƠ SINH VIÊN
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold sm:text-[32px] sm:leading-10">
              Đợt xét tuyển KSTN
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-[#434651]">
              Theo dõi đợt xét tuyển, đối chiếu các tiêu chí và tiến hành nộp hồ sơ đăng ký xét tuyển lớp Kỹ sư Tài năng.
            </p>
          </div>
        </div>

        <div ref={applicationSection.targetRef} className="mt-6">
          {applicationSection.isActivated ? (
            <StudentApplicationStepper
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
