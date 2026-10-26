'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ChevronRight, Clock } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { AdmissionCycleStatusCell } from '@/features/achievements/components/admission-cycle-list-cells';
import { AdmissionCyclesEmptyState } from '@/features/achievements/components/admission-cycles-empty-state';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  admissionCyclesQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import {
  blockedReasonMessage,
  deriveStudentApplicationState,
} from '@/features/achievements/lib/student-application-state';
import type {
  StudentAchievement,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { IntakePausedBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';

interface AdmissionCycleListProps {
  achievements: StudentAchievement[];
  backButton?: React.ReactNode;
  onApplicationChanged: () => Promise<void>;
  selectedCycleId?: string | null;
  onSelectCycleId?: (id: string | null) => void;
}

function getMobileActionLabel(isSubmitted: boolean, hasDraft: boolean) {
  if (isSubmitted) {
    return 'Xem hồ sơ';
  }
  if (hasDraft) {
    return 'Tiếp tục';
  }
  return 'Nộp hồ sơ';
}

export function AdmissionCycleList({
  achievements,
  backButton,
  onApplicationChanged,
  selectedCycleId: externalSelectedCycleId,
  onSelectCycleId,
}: AdmissionCycleListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const cycleIdParam = searchParams.get('cycleId');

  const cyclesQuery = useQuery(admissionCyclesQueryOptions());
  const applicationsQuery = useQuery(myApplicationsQueryOptions());
  const profileQuery = useQuery(myProfileQueryOptions(true));
  const isProfileComplete = Boolean(
    profileQuery.data?.phone?.trim() &&
    profileQuery.data?.dateOfBirth?.trim() &&
    profileQuery.data?.className?.trim(),
  );

  const [internalSelectedCycleId, setInternalSelectedCycleId] = useState<string | null>(
    cycleIdParam,
  );
  const selectedCycleId =
    externalSelectedCycleId !== undefined ? externalSelectedCycleId : internalSelectedCycleId;
  const setSelectedCycleId = onSelectCycleId ?? setInternalSelectedCycleId;

  const [initialStepperTab, setInitialStepperTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>(
    'APPLY_STEPPER',
  );

  useEffect(() => {
    if (cycleIdParam) {
      setSelectedCycleId(cycleIdParam);
    }
  }, [cycleIdParam]);

  const cycles = cyclesQuery.data ?? [];
  const applications = applicationsQuery.data ?? [];
  // A cycle can hold several attempts. The card always shows the current one,
  // which is the highest attempt number, never whichever arrived last.
  const currentApplicationByCycleId = useMemo(() => {
    const current = new Map<string, StudentApplication>();
    for (const application of applications) {
      const known = current.get(application.cycleId);
      if (!known || application.attemptNumber > known.attemptNumber) {
        current.set(application.cycleId, application);
      }
    }
    return current;
  }, [applications]);

  const now = Date.now();

  if (cyclesQuery.isLoading) {
    return <ApplicationSkeleton />;
  }

  // 1. Khi đang chọn xem chi tiết / nộp hồ sơ đợt xét tuyển -> Hiển thị toàn trang
  if (selectedCycleId) {
    return (
      <StudentApplicationStepper
        cycleId={selectedCycleId}
        achievements={achievements}
        initialTab={initialStepperTab}
        backButton={
          backButton ?? (
            <BackButton
              onClick={() => setSelectedCycleId(null)}
              title="Quay lại danh sách đợt xét tuyển"
            />
          )
        }
        onApplicationChanged={onApplicationChanged}
      />
    );
  }

  // 2. Khi không có đợt xét tuyển nào
  if (cycles.length === 0) {
    return <AdmissionCyclesEmptyState />;
  }

  // 3. Khi có danh sách đợt xét tuyển: hiển thị dạng bảng danh sách chuẩn
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs">
      {/* Desktop Table View */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs sm:text-sm">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold tracking-[0.05em] text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-12 px-4 py-3.5 text-center sm:pl-6">
                STT
              </th>
              <th scope="col" className="min-w-[260px] px-4 py-3.5">
                Đợt xét tuyển
              </th>
              <th scope="col" className="w-52 px-4 py-3.5">
                Hạn nộp
              </th>
              <th scope="col" className="w-48 px-4 py-3.5 text-center">
                Trạng thái
              </th>
              <th scope="col" className="w-12 px-3 py-3.5 text-right sm:pr-6">
                <span className="sr-only">Chi tiết</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {cycles.map((cycle, index) => {
              const app = currentApplicationByCycleId.get(cycle.id) ?? null;
              const viewState = deriveStudentApplicationState({
                application: app,
                cycle,
                now,
                profileComplete: isProfileComplete,
              });
              const isRejected = viewState.mode === 'REJECTED';
              const isNeedsSupplement = viewState.mode === 'SUPPLEMENT';
              const hasDraft = viewState.mode === 'DRAFT';
              const isSubmitted = viewState.hasSubmittedSuccessfully;
              const isExpired = viewState.cycleClosed;
              const isIntakePaused = cycle.intakePaused === true && cycle.status === 'IN_PROGRESS';
              const blockedMessage =
                !isSubmitted && !hasDraft
                  ? blockedReasonMessage(viewState.blockedReasonCode)
                  : null;
              const landsDirectlyInForm =
                isSubmitted ||
                isRejected ||
                isNeedsSupplement ||
                hasDraft ||
                (isProfileComplete && !isExpired);
              const entryTab: 'CRITERIA_INFO' | 'APPLY_STEPPER' = landsDirectlyInForm
                ? 'APPLY_STEPPER'
                : 'CRITERIA_INFO';

              const handleRowClick = () => {
                if (isSubmitted) {
                  router.push(
                    `/dashboard/applications?id=${encodeURIComponent(app?.id || cycle.id)}&cycleId=${encodeURIComponent(cycle.id)}`,
                  );
                  return;
                }
                setSelectedCycleId(cycle.id);
                setInitialStepperTab(entryTab);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              };

              return (
                <tr
                  key={cycle.id}
                  role="link"
                  tabIndex={0}
                  onClick={handleRowClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleRowClick();
                    }
                  }}
                  className="group focus-visible:outline-accent cursor-pointer transition-colors hover:bg-slate-50/80 focus-visible:outline-2 focus-visible:-outline-offset-2"
                >
                  <td className="px-4 py-3.5 text-center text-slate-500 sm:pl-6">{index + 1}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="group-hover:text-accent text-sm font-bold text-slate-900 transition-colors">
                          {cycle.name}
                        </span>
                        {cycle.intakePaused && <IntakePausedBadge />}
                        {cycle.type === 'PROMOTION' && !isSubmitted && !hasDraft && (
                          <span
                            title="Đợt xét lên lớp bắt buộc cho sinh viên chương trình. Bạn cần hoàn thành gấp!"
                            className="inline-flex cursor-help items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600 shadow-2xs"
                          >
                            <AlertCircle className="size-3 text-red-600" />
                            Cần hoàn thành gấp
                          </span>
                        )}
                      </div>
                      {cycle.programName ? (
                        <p className="line-clamp-1 text-[11px] text-slate-500">
                          {cycle.programName}
                          {cycle.facultyName ? ` • ${cycle.facultyName}` : ''}
                        </p>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Clock className="size-3.5 shrink-0 text-slate-400" />
                      <span className="font-medium text-slate-800">
                        {new Intl.DateTimeFormat('vi-VN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        }).format(new Date(cycle.applicationEndAt))}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <div className="flex flex-col items-center gap-1">
                      <AdmissionCycleStatusCell
                        app={app}
                        hasDraft={hasDraft}
                        isExpired={isExpired}
                        isIntakePaused={isIntakePaused}
                        isRejected={isRejected}
                        isSubmitted={isSubmitted}
                        viewState={viewState}
                      />
                      {blockedMessage && (
                        <span className="max-w-[200px] text-center text-[10px] leading-tight text-slate-500">
                          {blockedMessage}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right whitespace-nowrap sm:pr-6">
                    <div className="inline-flex size-8 items-center justify-center text-slate-400 opacity-0 transition-opacity group-hover:opacity-100">
                      <ChevronRight className="size-4" />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Card List View */}
      <div className="divide-y divide-slate-100 md:hidden">
        {cycles.map((cycle, index) => {
          const app = currentApplicationByCycleId.get(cycle.id) ?? null;
          const viewState = deriveStudentApplicationState({
            application: app,
            cycle,
            now,
            profileComplete: isProfileComplete,
          });
          const isRejected = viewState.mode === 'REJECTED';
          const isNeedsSupplement = viewState.mode === 'SUPPLEMENT';
          const hasDraft = viewState.mode === 'DRAFT';
          const isSubmitted = viewState.hasSubmittedSuccessfully;
          const isExpired = viewState.cycleClosed;
          const isIntakePaused = cycle.intakePaused === true && cycle.status === 'IN_PROGRESS';
          const blockedMessage =
            !isSubmitted && !hasDraft ? blockedReasonMessage(viewState.blockedReasonCode) : null;
          const landsDirectlyInForm =
            isSubmitted ||
            isRejected ||
            isNeedsSupplement ||
            hasDraft ||
            (isProfileComplete && !isExpired);
          const entryTab: 'CRITERIA_INFO' | 'APPLY_STEPPER' = landsDirectlyInForm
            ? 'APPLY_STEPPER'
            : 'CRITERIA_INFO';

          const handleRowClick = () => {
            if (isSubmitted) {
              router.push(
                `/dashboard/applications?id=${encodeURIComponent(app?.id || cycle.id)}&cycleId=${encodeURIComponent(cycle.id)}`,
              );
              return;
            }
            setSelectedCycleId(cycle.id);
            setInitialStepperTab(entryTab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          };

          return (
            <div
              key={cycle.id}
              role="link"
              tabIndex={0}
              onClick={handleRowClick}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleRowClick();
                }
              }}
              className="group focus-visible:outline-accent cursor-pointer space-y-3 p-4 transition-colors hover:bg-slate-50/80 focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-slate-600">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{cycle.name}</h3>
                    {cycle.intakePaused && (
                      <div className="mt-1">
                        <IntakePausedBadge />
                      </div>
                    )}
                  </div>
                </div>
                <AdmissionCycleStatusCell
                  app={app}
                  compact
                  hasDraft={hasDraft}
                  isExpired={isExpired}
                  isIntakePaused={isIntakePaused}
                  isRejected={isRejected}
                  isSubmitted={isSubmitted}
                  viewState={viewState}
                />
              </div>

              <div className="flex items-center justify-between pt-1 text-xs text-slate-600">
                <div className="flex items-center gap-1 text-[11px] text-slate-500">
                  <Clock className="size-3.5 text-slate-400" />
                  <span>
                    {new Intl.DateTimeFormat('vi-VN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(cycle.applicationEndAt))}
                  </span>
                </div>

                <div className="text-accent inline-flex items-center gap-1 text-xs font-semibold">
                  <span>{getMobileActionLabel(isSubmitted, hasDraft)}</span>
                  <ChevronRight className="size-3.5" />
                </div>
              </div>
              {blockedMessage && <div className="text-[10px] text-slate-500">{blockedMessage}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
