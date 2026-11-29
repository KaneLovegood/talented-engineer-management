'use client';

import { ChevronRight, Clock, FileText } from 'lucide-react';
import { useRouter } from 'next/navigation';

import { EmptyState } from '@/components/ui/empty-state';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { formatDate } from '@/lib/utils';

import {
  applicationDetails,
  applicationNextAction,
  applicationViewHref,
  APPROVED_STATUSES,
} from '../lib/student-dashboard';

export interface StudentDashboardTableProps {
  applications: StudentApplication[];
  cyclesById: Map<string, ActiveCycle>;
  now: number;
}

function renderApplicationStatusBadge(status: string, isApproved: boolean) {
  const normalized = (status ?? '').trim().toUpperCase();

  if (
    isApproved ||
    normalized === 'APPROVED' ||
    normalized === 'CLASS_ASSIGNED' ||
    normalized === 'CONTINUED' ||
    normalized === 'COMPLETED'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-emerald-700">
        <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" /> Đã duyệt
      </span>
    );
  }
  if (normalized === 'NEEDS_SUPPLEMENT') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-orange-700">
        <span className="size-1.5 shrink-0 rounded-full bg-orange-500" /> Bổ sung
      </span>
    );
  }
  if (normalized === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-blue-700">
        <span className="size-1.5 shrink-0 rounded-full bg-blue-500" /> Chờ duyệt
      </span>
    );
  }
  if (normalized === 'DRAFT') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-amber-700">
        <span className="size-1.5 shrink-0 rounded-full bg-amber-500" /> Bản nháp
      </span>
    );
  }
  if (normalized === 'REJECTED' || normalized.includes('REJECT')) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap text-rose-700">
        <span className="size-1.5 shrink-0 rounded-full bg-rose-500" /> Không đạt
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-slate-700">
      <span className="size-1.5 shrink-0 rounded-full bg-slate-400" /> {status}
    </span>
  );
}

function getApplicationTimeline(app: StudentApplication, cycle?: ActiveCycle) {
  if (app.submittedAt) {
    return {
      label: 'Đã nộp',
      date: formatDate(app.submittedAt),
    };
  }
  if (cycle?.applicationEndAt) {
    return {
      label: 'Hạn nộp',
      date: formatDate(cycle.applicationEndAt),
    };
  }
  return {
    label: 'Tình trạng',
    date: 'Chưa nộp',
  };
}

export function StudentDashboardTable({
  applications,
  cyclesById,
  now,
}: StudentDashboardTableProps) {
  const router = useRouter();

  return (
    <section aria-labelledby="applications-table-title" className="space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="bg-accent/10 text-accent grid size-8 shrink-0 place-items-center rounded-lg">
          <FileText aria-hidden="true" className="size-4" />
        </div>
        <div className="min-w-0">
          <h2 id="applications-table-title" className="text-accent text-base font-bold sm:text-lg">
            Hồ sơ xét tuyển của tôi
          </h2>
          <p className="text-xs text-slate-500">
            Danh sách và tiến độ xử lý các hồ sơ đăng ký xét tuyển KSTN của bạn.
          </p>
        </div>
      </div>

      {/* Main Table / Data View */}
      {applications.length === 0 ? (
        <div className="border-line bg-surface overflow-hidden rounded-2xl border p-4 shadow-xs">
          <EmptyState
            size="sm"
            title="Chưa có hồ sơ xét tuyển"
            description="Hiện tại bạn chưa nộp hồ sơ xét tuyển nào vào chương trình KSTN."
          />
        </div>
      ) : (
        <>
          {/* Desktop Table View */}
          <div className="border-line bg-surface hidden overflow-hidden rounded-2xl border shadow-xs md:block">
            <div className="max-h-[360px] scrollbar-thin overflow-auto">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="table-header-brand border-line bg-surface-2 text-fg-muted sticky top-0 z-10 border-b font-medium">
                  <tr>
                    <th scope="col" className="p-4 sm:pl-6">
                      Tên đợt xét tuyển
                    </th>
                    <th scope="col" className="p-4">
                      Khoa & Chương trình
                    </th>
                    <th scope="col" className="p-4">
                      Ngày nộp / Hạn
                    </th>
                    <th scope="col" className="p-4">
                      Điểm đánh giá
                    </th>
                    <th scope="col" className="p-4 sm:pr-6">
                      Trạng thái
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-line divide-y">
                  {applications.map((app) => {
                    const cycle = cyclesById.get(app.cycleId.toLowerCase());
                    const details = applicationDetails(app, cycle);
                    const action = applicationNextAction(app, cycle, true, now);
                    const isApproved = APPROVED_STATUSES.has(app.status);
                    const timeline = getApplicationTimeline(app, cycle);
                    const statusBadge = renderApplicationStatusBadge(app.status, isApproved);
                    const targetHref = action?.href ?? applicationViewHref(app);
                    const scoreFormatted =
                      isApproved && app.totalScore !== null && app.totalScore !== undefined
                        ? Number(app.totalScore).toLocaleString('vi-VN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })
                        : null;

                    return (
                      <tr
                        key={app.id}
                        role="link"
                        tabIndex={0}
                        onClick={() => router.push(targetHref)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            router.push(targetHref);
                          }
                        }}
                        className="group hover:bg-surface-2/60 focus-visible:outline-accent cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
                      >
                        <td className="p-4 sm:pl-6">
                          <p className="text-fg group-hover:text-accent line-clamp-1 font-semibold transition-colors">
                            {details.name}
                          </p>
                        </td>
                        <td className="text-fg-muted p-4">
                          <span>{details.program}</span>
                          {details.faculty ? ` · ${details.faculty}` : ''}
                        </td>
                        <td className="text-fg p-4 tabular-nums">
                          {timeline.label}: {timeline.date}
                        </td>
                        <td className="text-fg p-4 font-medium tabular-nums">
                          {scoreFormatted ?? '--'}
                        </td>
                        <td className="p-4 sm:pr-6">{statusBadge}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards View - Hiển thị tự nhiên, không lồng khung border hay nested scroll container */}
          <div className="space-y-3 md:hidden">
            {applications.map((app) => {
              const cycle = cyclesById.get(app.cycleId.toLowerCase());
              const details = applicationDetails(app, cycle);
              const action = applicationNextAction(app, cycle, true, now);
              const isApproved = APPROVED_STATUSES.has(app.status);
              const timeline = getApplicationTimeline(app, cycle);
              const statusBadge = renderApplicationStatusBadge(app.status, isApproved);
              const targetHref = action?.href ?? applicationViewHref(app);
              const deadlineDisplay = cycle?.applicationEndAt
                ? new Intl.DateTimeFormat('vi-VN', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }).format(new Date(cycle.applicationEndAt))
                : timeline.date;

              return (
                <article
                  key={app.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(targetHref)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      router.push(targetHref);
                    }
                  }}
                  className="group focus-visible:outline-accent relative flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all hover:border-slate-300 hover:shadow-xs focus-visible:outline-2 focus-visible:-outline-offset-2 active:bg-slate-50/80"
                >
                  {/* Top Row: Status badge on left, Submission Date on right */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {statusBadge}
                      {app.attemptNumber > 1 && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                          Lần {app.attemptNumber}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {app.submittedAt ? (
                        <span className="text-[11px] text-slate-500">
                          Nộp: {formatDate(app.submittedAt)}
                        </span>
                      ) : app.lastSavedAt && app.status === 'DRAFT' ? (
                        <span className="text-[11px] text-slate-500">
                          Lưu:{' '}
                          {new Intl.DateTimeFormat('vi-VN', {
                            day: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            month: '2-digit',
                          }).format(new Date(app.lastSavedAt))}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  {/* Title & Academic Details */}
                  <div className="mt-2.5 space-y-1">
                    <h3 className="group-hover:text-accent font-[family-name:var(--font-hanken)] text-[15px] leading-snug font-bold text-slate-900 transition-colors">
                      {details.name}
                    </h3>
                    <p className="line-clamp-1 text-xs text-slate-500">
                      {details.program}
                      {details.faculty ? ` • ${details.faculty}` : ''}
                    </p>
                  </div>

                  {/* Footer: Deadline on left, 'Đến hồ sơ' button on right */}
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <Clock className="size-3.5 shrink-0 text-slate-400" />
                      <span className="text-[11px] font-medium text-slate-700">
                        {deadlineDisplay}
                      </span>
                    </div>

                    <div className="shrink-0">
                      <span className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition-colors group-hover:bg-slate-100">
                        <span>Đến hồ sơ</span>
                        <ChevronRight className="size-3 text-slate-400" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
