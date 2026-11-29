'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Clock, Eye, FileCheck2, FileText, FileUser, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  achievementQueryKeys,
  admissionCyclesQueryOptions,
  myAchievementsQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import { resolveStudentApplicationTarget } from '@/features/achievements/lib/student-application-target';
import type { StudentApplication } from '@/features/achievements/types/achievement.types';
import { cn } from '@/lib/utils';

import { StudentApplicationCard } from './student-application-card';

function formatDeadline(dateStr?: string | null) {
  if (!dateStr) {
    return null;
  }
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) {
    return null;
  }
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(d);
}

function renderStatusBadge(app: StudentApplication) {
  if (app.status === 'DRAFT') {
    const savedTime = app.lastSavedAt ?? app.updatedAt;
    return (
      <div className="inline-flex flex-col items-center gap-0.5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
          <span className="size-1.5 rounded-full bg-amber-500" />
          Bản nháp
        </span>
        {savedTime && (
          <span className="text-[10px] text-slate-500">
            Lưu:{' '}
            {new Intl.DateTimeFormat('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              day: '2-digit',
              month: '2-digit',
            }).format(new Date(savedTime))}
          </span>
        )}
      </div>
    );
  }

  const isApproved =
    app.status === 'APPROVED' ||
    app.status === 'CLASS_ASSIGNED' ||
    app.status === 'CONTINUED' ||
    app.status === 'COMPLETED';

  let badgeClass = 'border-slate-200 bg-slate-50 text-slate-700';
  let dotClass = 'bg-slate-400';
  let label: string = app.status;

  if (isApproved) {
    badgeClass = 'border-emerald-200 bg-emerald-50 text-emerald-700';
    dotClass = 'bg-emerald-500';
    label = 'Đã duyệt';
  } else if (app.status === 'PENDING') {
    badgeClass = 'border-blue-200 bg-blue-50 text-blue-700';
    dotClass = 'bg-blue-500';
    label = 'Chờ duyệt';
  } else if (app.status === 'NEEDS_SUPPLEMENT') {
    badgeClass = 'border-orange-200 bg-orange-50 text-orange-700';
    dotClass = 'bg-orange-500';
    label = 'Cần bổ sung';
  } else if (app.status === 'REJECTED') {
    badgeClass = 'border-rose-200 bg-rose-50 text-rose-700';
    dotClass = 'bg-rose-500';
    label = 'Bị từ chối';
  }

  return (
    <div className="inline-flex flex-col items-center gap-0.5">
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
          badgeClass,
        )}
      >
        <span className={cn('size-1.5 rounded-full', dotClass)} />
        {label}
      </span>
      {app.submittedAt && (
        <span className="text-[10px] text-slate-500">
          Nộp:{' '}
          {new Intl.DateTimeFormat('vi-VN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
          }).format(new Date(app.submittedAt))}
        </span>
      )}
    </div>
  );
}

export function StudentApplicationsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();

  const cycleIdParam = searchParams.get('cycleId');
  const idParam = searchParams.get('id');

  // Queries for student applications, cycles, achievements
  const { data: applications = [], isPending: isPendingApps } = useQuery(
    myApplicationsQueryOptions(),
  );

  const { data: cycles = [] } = useQuery(admissionCyclesQueryOptions());

  const { data: achievements = [] } = useQuery({
    ...myAchievementsQueryOptions(true),
  });
  const target = resolveStudentApplicationTarget({
    applications,
    cycleId: cycleIdParam,
    id: idParam,
    isPending: isPendingApps,
  });

  const handleBackToList = () => {
    router.push('/dashboard/applications');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // IN-PAGE DETAILED VIEW FOR SELECTED APPLICATION
  if (target.kind === 'CURRENT' || target.kind === 'HISTORY') {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-24 lg:pl-(--sidebar-width)">
        <div
          data-application-scroll=""
          className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8"
        >
          <StudentApplicationStepper
            key={target.kind === 'HISTORY' ? target.applicationId : `current:${target.cycleId}`}
            applicationId={target.kind === 'HISTORY' ? target.applicationId : undefined}
            cycleId={target.cycleId}
            achievements={achievements}
            initialTab="APPLY_STEPPER"
            backButton={<BackButton onClick={handleBackToList} title="Quay lại danh sách hồ sơ" />}
            onApplicationChanged={async () => {
              await queryClient.invalidateQueries({
                queryKey: achievementQueryKeys.applications(),
              });
            }}
          />
        </div>
      </main>
    );
  }

  if (target.kind === 'NOT_FOUND') {
    return (
      <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
        <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
          <div className="rounded-xl border border-rose-200 bg-white p-6 shadow-xs">
            <h1 className="font-[family-name:var(--font-hanken)] text-xl font-bold text-slate-900">
              Không tìm thấy hồ sơ
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Hồ sơ không tồn tại hoặc bạn không có quyền truy cập hồ sơ này.
            </p>
            <Button type="button" variant="outline" className="mt-4" onClick={handleBackToList}>
              Quay lại danh sách
            </Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="bg-bg text-fg min-h-dvh pb-24 transition-[padding-left] duration-200 lg:pb-8 lg:pl-(--sidebar-width)">
      <div className="mx-auto w-full max-w-[1440px] space-y-6 px-4 pt-20 sm:px-6 lg:px-8">
        {/* Page Header */}
        <PageHeader
          icon={FileUser}
          title="Hồ sơ xét tuyển"
          subtitle="Theo dõi chi tiết các hồ sơ của bạn."
          actions={
            <Button
              nativeButton={false}
              render={<Link href="/dashboard/cycles" />}
              title="Nộp hồ sơ xét tuyển mới"
              aria-label="Nộp hồ sơ xét tuyển mới"
              className="bg-accent hover:bg-accent-strong text-accent-on flex h-8 items-center gap-1 rounded-full px-3 text-xs font-semibold shadow-xs transition-all active:scale-95 sm:h-9 sm:rounded-lg sm:px-3.5 sm:active:scale-[0.98]"
            >
              <Plus className="size-3.5 sm:hidden" />
              <FileCheck2 className="hidden size-4 sm:inline" />
              <span className="sm:hidden">Nộp hồ sơ</span>
              <span className="hidden sm:inline">Nộp hồ sơ xét tuyển mới</span>
            </Button>
          }
        />

        {/* Applications List Table & Mobile Cards */}
        <section className="md:border-line-strong/40 md:bg-surface md:overflow-hidden md:rounded-2xl md:border md:shadow-xs">
          {applications.length === 0 && !isPendingApps ? (
            <div className="border-line-strong/40 bg-surface rounded-2xl border px-4 py-12 text-center align-middle shadow-xs">
              <div className="mx-auto max-w-md">
                <div className="text-accent mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 ring-8 ring-blue-50/50">
                  <FileText className="size-7" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-800">
                  Bạn chưa có hồ sơ xét tuyển nào
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Hiện tại bạn chưa nộp hồ sơ đăng ký xét tuyển lớp Kỹ sư Tài năng. Hãy truy cập
                  trang Đợt xét tuyển để theo dõi các đợt đang mở và nộp hồ sơ.
                </p>
                <div className="mt-5">
                  <Link href="/dashboard/cycles">
                    <Button className="bg-accent hover:bg-accent-strong text-accent-on h-9 px-4 text-xs font-semibold shadow-xs">
                      <FileCheck2 className="mr-1.5 size-3.5" /> Xem các đợt xét tuyển đang mở
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Desktop Table View */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[760px] border-collapse text-left">
                  <thead className="table-header-brand border-b text-[11px] font-bold tracking-[0.05em] uppercase">
                    <tr>
                      <th scope="col" className="w-12 px-4 py-3 text-center sm:pl-6">
                        STT
                      </th>
                      <th scope="col" className="min-w-[260px] px-4 py-3">
                        Đợt xét tuyển
                      </th>
                      <th scope="col" className="w-48 px-4 py-3">
                        Hạn nộp
                      </th>
                      <th scope="col" className="w-40 px-4 py-3 text-center">
                        Trạng thái
                      </th>
                      <th scope="col" className="px-4 py-3 text-right whitespace-nowrap sm:pr-6">
                        Thao tác
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {isPendingApps ? (
                      <TableRowsSkeleton columns={5} rows={4} />
                    ) : (
                      applications.map((app, idx) => {
                        const cycleInfo = cycles.find((c) => c.id === app.cycleId);
                        const cycleTitle =
                          app.cycleName && app.cycleName !== 'Đợt xét tuyển KSTN'
                            ? app.cycleName
                            : cycleInfo?.name || app.cycleName || 'Đợt xét tuyển KSTN';
                        const progTitle =
                          app.programName && app.programName !== 'Chương trình KSTN'
                            ? app.programName
                            : cycleInfo?.programName ||
                              app.programName ||
                              'Chương trình Kỹ sư Tài năng';
                        const facultyTitle = app.facultyName || cycleInfo?.facultyName || '';
                        const deadlineText = formatDeadline(cycleInfo?.applicationEndAt);

                        const handleView = () => {
                          const targetId = app.id ?? app.cycleId;
                          router.push(
                            `/dashboard/applications?id=${targetId}&cycleId=${app.cycleId}`,
                          );
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        };

                        const handleContinue = () => {
                          router.push(`/dashboard/applications?cycleId=${app.cycleId}`);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        };

                        return (
                          <tr
                            key={app.id || `${app.cycleId}-${idx}`}
                            role="link"
                            tabIndex={0}
                            onClick={app.status === 'DRAFT' ? handleContinue : handleView}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                if (app.status === 'DRAFT') {
                                  handleContinue();
                                } else {
                                  handleView();
                                }
                              }
                            }}
                            className="group focus-visible:outline-accent cursor-pointer transition-colors hover:bg-slate-50/80 focus-visible:outline-2 focus-visible:-outline-offset-2"
                          >
                            <td className="px-4 py-3 text-center text-slate-500 sm:pl-6">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-col gap-1">
                                <span className="group-hover:text-accent text-sm font-bold text-slate-900 transition-colors">
                                  {cycleTitle}
                                </span>
                                <p className="line-clamp-1 text-[11px] text-slate-500">
                                  {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
                                </p>
                                {app.attemptNumber > 1 && (
                                  <span className="w-fit rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                                    Lần xét tuyển {app.attemptNumber}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              {deadlineText ? (
                                <div className="flex items-center gap-1.5 text-slate-600">
                                  <Clock className="size-3.5 shrink-0 text-slate-400" />
                                  <span className="font-medium text-slate-800">{deadlineText}</span>
                                </div>
                              ) : (
                                <span className="text-slate-400">--</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-center">{renderStatusBadge(app)}</td>
                            <td className="px-3 py-3 text-right whitespace-nowrap sm:pr-6">
                              {app.status === 'DRAFT' ? (
                                <div
                                  className="inline-flex items-center justify-end gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <SimpleTooltip content="Xem hồ sơ">
                                    <button
                                      type="button"
                                      onClick={handleContinue}
                                      title="Xem hồ sơ"
                                      aria-label="Xem hồ sơ"
                                      className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100"
                                    >
                                      <Eye className="size-4" />
                                    </button>
                                  </SimpleTooltip>
                                </div>
                              ) : app.status === 'NEEDS_SUPPLEMENT' ? (
                                <div
                                  className="inline-flex items-center justify-end gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <SimpleTooltip content="Bổ sung hồ sơ">
                                    <button
                                      type="button"
                                      onClick={handleView}
                                      title="Bổ sung hồ sơ"
                                      aria-label="Bổ sung hồ sơ"
                                      className="grid size-8 cursor-pointer place-items-center rounded-lg text-amber-600 transition-colors hover:bg-amber-50 hover:text-amber-700"
                                    >
                                      <Eye className="size-4" />
                                    </button>
                                  </SimpleTooltip>
                                </div>
                              ) : (
                                <div
                                  className="inline-flex items-center justify-end gap-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <SimpleTooltip content="Xem hồ sơ">
                                    <button
                                      type="button"
                                      onClick={handleView}
                                      title="Xem hồ sơ"
                                      aria-label="Xem hồ sơ"
                                      className="hover:text-accent grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100"
                                    >
                                      <Eye className="size-4" />
                                    </button>
                                  </SimpleTooltip>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards View */}
              <div className="space-y-3 md:hidden">
                {isPendingApps ? (
                  <div className="space-y-3 p-4">
                    {[1, 2, 3].map((i) => (
                      <div
                        key={i}
                        className="animate-pulse space-y-3 rounded-xl border border-slate-100 p-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="h-4 w-2/3 rounded bg-slate-200" />
                          <div className="h-5 w-20 rounded-full bg-slate-200" />
                        </div>
                        <div className="h-3 w-1/2 rounded bg-slate-100" />
                        <div className="flex justify-between border-t border-slate-100 pt-3">
                          <div className="h-3 w-1/3 rounded bg-slate-100" />
                          <div className="h-7 w-16 rounded bg-slate-200" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  applications.map((app, idx) => {
                    const cycleInfo = cycles.find((c) => c.id === app.cycleId);
                    const deadlineText = formatDeadline(cycleInfo?.applicationEndAt);

                    const handleView = () => {
                      const targetId = app.id ?? app.cycleId;
                      router.push(`/dashboard/applications?id=${targetId}&cycleId=${app.cycleId}`);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    };

                    const handleContinue = () => {
                      router.push(`/dashboard/applications?cycleId=${app.cycleId}`);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    };

                    return (
                      <StudentApplicationCard
                        key={app.id || `${app.cycleId}-${idx}`}
                        app={app}
                        cycleInfo={cycleInfo}
                        deadlineText={deadlineText}
                        statusBadge={renderStatusBadge(app)}
                        onView={handleView}
                        onContinue={handleContinue}
                      />
                    );
                  })
                )}
              </div>
            </>
          )}{' '}
        </section>
      </div>
    </main>
  );
}
