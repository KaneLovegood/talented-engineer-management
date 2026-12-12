'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarRange } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

import { AccessDeniedView } from '@/components/layout/access-denied';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleList } from '@/features/achievements/components/admission-cycle-list';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  achievementQueryKeys,
  admissionCycleQueryOptions,
  admissionCyclesQueryOptions,
  myAchievementsQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type { StudentApplication } from '@/features/achievements/types/achievement.types';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { replaceWorkspaceUrl } from '@/features/workspace-tabs/lib/sync-route-query';
import { useViewportActivation } from '@/hooks/use-viewport-activation';
import { normalizeApiError } from '@/lib/api-error';
import { notification } from '@/lib/notification';

const CYCLES_PATH = '/dashboard/cycles';

function submittedAttempt(applications: StudentApplication[] | undefined, cycleId: string | null) {
  if (!cycleId) {
    return null;
  }
  // The API returns attempts newest first within each cycle.
  const current = applications?.find((app) => app.cycleId.toLowerCase() === cycleId.toLowerCase());
  return current && current.status !== 'DRAFT' && current.status !== 'NEEDS_SUPPLEMENT'
    ? current
    : null;
}

function rememberCycle(key: string, cycleId: string | null) {
  try {
    if (cycleId) {
      localStorage.setItem(key, cycleId);
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // Navigation also works when browser storage is unavailable.
  }
}

export function CyclesView() {
  const { user, canRead } = useRbac();
  const queryClient = useQueryClient();
  const router = useRouter();
  const cycleId = useSearchParams().get('cycleId')?.trim().toLowerCase() || null;
  const storageKey = `kstn_last_active_cycle_${user?.id ?? 'me'}`;
  const canView = Boolean(user?.roleCodes?.includes('STUDENT') && canRead('ACHIEVEMENT'));
  const [initialTab, setInitialTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>('APPLY_STEPPER');
  const applicationSection = useViewportActivation<HTMLDivElement>();

  const cycles = useQuery(admissionCyclesQueryOptions(canView));
  const applications = useQuery(myApplicationsQueryOptions(canView));
  const achievements = useQuery(myAchievementsQueryOptions(canView));

  const submitted = submittedAttempt(applications.data, cycleId);

  // Explicit links can refer to a closed cycle outside the open list. Confirm the cycle
  // before mounting the form so a stale link cannot also request a draft and prefill.
  const detail = useQuery(
    admissionCycleQueryOptions(cycleId ?? '', canView && !applications.isPending && !submitted),
  );
  const missing = detail.isError && normalizeApiError(detail.error).status === 404;

  // Only restore an open cycle after both lists have loaded. An offline request
  // should never discard the student's saved selection.
  useEffect(() => {
    if (
      !canView ||
      cycleId ||
      !cycles.isSuccess ||
      cycles.isFetching ||
      !applications.isSuccess ||
      applications.isFetching
    ) {
      return;
    }
    let cached: string | null;
    try {
      cached = localStorage.getItem(storageKey);
    } catch {
      return;
    }
    if (!cached) {
      return;
    }
    const active = cycles.data.find((cycle) => cycle.id.toLowerCase() === cached.toLowerCase());
    if (!active || submittedAttempt(applications.data, active.id)) {
      rememberCycle(storageKey, null);
      return;
    }
    replaceWorkspaceUrl(`${CYCLES_PATH}?cycleId=${encodeURIComponent(active.id)}`);
  }, [
    applications.data,
    applications.isFetching,
    applications.isSuccess,
    canView,
    cycleId,
    cycles.data,
    cycles.isFetching,
    cycles.isSuccess,
    storageKey,
  ]);

  useEffect(() => {
    if (!canView || !cycleId) {
      return;
    }
    if (submitted) {
      rememberCycle(storageKey, null);
      const id = submitted.id || submitted.cycleId;
      router.replace(
        `/dashboard/applications?id=${encodeURIComponent(id)}&cycleId=${encodeURIComponent(submitted.cycleId)}`,
      );
      return;
    }

    if (missing) {
      rememberCycle(storageKey, null);
      replaceWorkspaceUrl(CYCLES_PATH);
      notification.warning('Đợt xét tuyển không còn khả dụng. Vui lòng chọn đợt khác.', {
        id: 'student-cycle-not-found',
      });
      void queryClient.invalidateQueries({ queryKey: achievementQueryKeys.cycles(), exact: true });
    } else if (detail.isSuccess) {
      rememberCycle(storageKey, cycleId);
    }
  }, [canView, cycleId, detail.isSuccess, missing, queryClient, router, storageKey, submitted]);

  if (!canView) {
    return <AccessDeniedView />;
  }

  const handleBack = () => {
    rememberCycle(storageKey, null);
    replaceWorkspaceUrl(CYCLES_PATH);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  function renderContent() {
    if (!applicationSection.isActivated || submitted || applications.isPending || missing) {
      return <ApplicationSkeleton />;
    }

    const query = cycleId ? detail : cycles;
    if (query.isError && !query.data) {
      return (
        <div role="alert" className="bg-danger-soft text-danger space-y-3 rounded-xl p-4 text-sm">
          <p>Không tải được thông tin đợt xét tuyển.</p>
          <div className="flex items-center gap-2">
            {cycleId && (
              <BackButton onClick={handleBack} title="Quay lại danh sách đợt xét tuyển" />
            )}
            <Button variant="outline" onClick={() => void query.refetch()}>
              Tải lại
            </Button>
          </div>
        </div>
      );
    }

    if (cycleId) {
      if (!detail.data) {
        return <ApplicationSkeleton />;
      }
      return (
        <StudentApplicationStepper
          key={cycleId}
          achievements={achievements.data ?? []}
          cycleId={cycleId}
          initialTab={initialTab}
          backButton={<BackButton onClick={handleBack} title="Quay lại danh sách đợt xét tuyển" />}
          onApplicationChanged={async () => {
            await queryClient.invalidateQueries({ queryKey: achievementQueryKeys.mine() });
          }}
        />
      );
    }

    if (!cycles.data) {
      return <ApplicationSkeleton />;
    }
    return (
      <AdmissionCycleList
        cycles={cycles.data}
        applications={applications.data ?? []}
        onSelectCycle={(id, tab) => {
          setInitialTab(tab);
          replaceWorkspaceUrl(`${CYCLES_PATH}?cycleId=${encodeURIComponent(id)}`);
        }}
      />
    );
  }

  return (
    <main
      className={`bg-bg text-fg flex min-h-dvh flex-col pb-24 transition-[padding-left] duration-200 lg:pl-(--sidebar-width) ${
        cycleId ? 'lg:pb-24' : 'lg:pb-8'
      }`}
    >
      <div
        data-application-scroll=""
        className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col space-y-6 px-4 pt-20 sm:px-6 lg:px-8"
      >
        {!cycleId && (
          <PageHeader
            icon={CalendarRange}
            title="Đợt xét tuyển"
            subtitle="Theo dõi thông tin và tham gia các đợt tuyển sinh KSTN đang mở"
          />
        )}
        <div ref={applicationSection.targetRef} className="flex flex-1 flex-col">
          {renderContent()}
        </div>
      </div>
    </main>
  );
}
