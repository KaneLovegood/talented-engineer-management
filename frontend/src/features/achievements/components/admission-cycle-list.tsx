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
import { cn } from '@/lib/utils';

interface AdmissionCycleListProps {
  achievements: StudentAchievement[];
  backButton?: React.ReactNode;
  onApplicationChanged: () => Promise<void>;
  selectedCycleId?: string | null;
  onSelectCycleId?: (id: string | null) => void;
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
    <div className="space-y-4">
      {/* Desktop Table View */}
      <div className="hidden overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs sm:text-sm">
            <thead className="table-header-brand border-b border-slate-200 bg-slate-50/70 text-[11px] font-bold tracking-[0.05em] text-slate-500 uppercase">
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
                const isIntakePaused =
                  cycle.intakePaused === true && cycle.status === 'IN_PROGRESS';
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
                          {cycle.type === 'PROMOTION' &&
                            !isSubmitted &&
                            !hasDraft &&
                            !isExpired && (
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
                          cycleType={cycle.type}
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
      </div>

      {/* Mobile Card List View - User friendly, taste skill compliant */}
      <div className="space-y-3 md:hidden">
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
            <article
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
              className="group focus-visible:outline-accent relative flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all hover:border-slate-300 hover:shadow-xs focus-visible:outline-2 focus-visible:-outline-offset-2 active:bg-slate-50/80"
            >
              {/* Top Row: Status badge on left, Timestamp / STT on right */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {hasDraft ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                      <span className="size-1.5 rounded-full bg-amber-500" />
                      Bản nháp
                    </span>
                  ) : isSubmitted ? (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                        viewState.statusPresentation.badgeClassName,
                      )}
                    >
                      <span
                        className={cn(
                          'size-1.5 rounded-full',
                          viewState.statusPresentation.dotClassName,
                        )}
                      />
                      {viewState.statusPresentation.label}
                    </span>
                  ) : isRejected ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
                      <span className="size-1.5 rounded-full bg-rose-500" />
                      {viewState.canEdit || viewState.canReapply
                        ? 'Cần chỉnh sửa'
                        : cycle.type === 'PROMOTION'
                          ? 'Chưa lên lớp'
                          : cycle.type === 'COMPLETION'
                            ? 'Chưa hoàn thành'
                            : 'Không đạt'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      <span className="size-1.5 rounded-full bg-slate-400" />
                      {isExpired ? 'Đã kết thúc' : isIntakePaused ? 'Tạm dừng' : 'Đang mở'}
                    </span>
                  )}

                  {cycle.intakePaused && <IntakePausedBadge />}

                  {cycle.type === 'PROMOTION' && !isSubmitted && !hasDraft && !isExpired && (
                    <span
                      title="Đợt xét lên lớp bắt buộc cho sinh viên chương trình. Bạn cần hoàn thành gấp!"
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-600 shadow-2xs"
                    >
                      <AlertCircle className="size-3 text-red-600" />
                      Hoàn thành gấp
                    </span>
                  )}
                </div>

                {/* Meta Timestamp or STT on right */}
                {isSubmitted && app?.submittedAt ? (
                  <span className="shrink-0 text-[11px] text-slate-500">
                    Nộp:{' '}
                    {new Intl.DateTimeFormat('vi-VN', {
                      day: '2-digit',
                      month: '2-digit',
                      year: 'numeric',
                    }).format(new Date(app.submittedAt))}
                  </span>
                ) : hasDraft && app?.lastSavedAt ? (
                  <span className="shrink-0 text-[11px] text-slate-500">
                    Lưu:{' '}
                    {new Intl.DateTimeFormat('vi-VN', {
                      day: '2-digit',
                      hour: '2-digit',
                      minute: '2-digit',
                      month: '2-digit',
                    }).format(new Date(app.lastSavedAt))}
                  </span>
                ) : (
                  <span className="shrink-0 text-[11px] font-medium text-slate-400">
                    #{index + 1}
                  </span>
                )}
              </div>

              {/* Title & Academic Details */}
              <div className="mt-2.5 space-y-1">
                <h3 className="group-hover:text-accent font-[family-name:var(--font-hanken)] text-[15px] leading-snug font-bold text-slate-900 transition-colors">
                  {cycle.name}
                </h3>
                {cycle.programName && (
                  <p className="line-clamp-1 text-xs text-slate-500">
                    {cycle.programName}
                    {cycle.facultyName ? ` • ${cycle.facultyName}` : ''}
                  </p>
                )}
              </div>

              {/* Blocked message notice if any */}
              {blockedMessage && (
                <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50/70 p-2 text-[11px] text-amber-800">
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                  <span>{blockedMessage}</span>
                </div>
              )}

              {/* Footer: Deadline on left, Action Button on right */}
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                <div className="flex items-center gap-1.5 text-slate-600">
                  <Clock className="size-3.5 shrink-0 text-slate-400" />
                  <span className="text-[11px] font-medium text-slate-700">
                    {new Intl.DateTimeFormat('vi-VN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(cycle.applicationEndAt))}
                  </span>
                </div>

                <div className="shrink-0">
                  {isExpired && !isSubmitted && !hasDraft ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                      <span>Đã kết thúc</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition-colors group-hover:bg-slate-100">
                      <span>Đến đợt</span>
                      <ChevronRight className="size-3 text-slate-400" />
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
