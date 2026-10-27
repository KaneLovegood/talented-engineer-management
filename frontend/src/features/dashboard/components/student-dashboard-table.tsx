'use client';

import { AlertTriangle, CheckCircle2, Clock, FileText } from 'lucide-react';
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
  if (isApproved) {
    return (
      <span className="bg-ok-soft text-ok inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
        <CheckCircle2 className="size-3" /> Đạt
      </span>
    );
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return (
      <span className="bg-warn-soft text-warn inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold">
        <AlertTriangle className="size-3" /> Bổ sung
      </span>
    );
  }
  if (status === 'PENDING') {
    return (
      <span className="bg-accent-soft text-accent inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium">
        <Clock className="size-3" /> Chờ duyệt
      </span>
    );
  }
  if (status === 'DRAFT') {
    return (
      <span className="bg-surface-2 text-fg-muted rounded-full px-2.5 py-0.5 text-[11px]">
        Bản nháp
      </span>
    );
  }
  return (
    <span className="bg-surface-2 text-fg-muted rounded-full px-2.5 py-0.5 text-[11px]">
      {status}
    </span>
  );
}

function getApplicationTimeline(app: StudentApplication, cycle?: ActiveCycle) {
  if (app.submittedAt) {
    return formatDate(app.submittedAt);
  }
  if (cycle) {
    return `Hạn: ${formatDate(cycle.applicationEndAt)}`;
  }
  return 'Chưa nộp';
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
      <div className="border-line bg-surface overflow-hidden rounded-2xl border shadow-xs">
        {applications.length === 0 ? (
          <EmptyState
            size="sm"
            title="Chưa có hồ sơ xét tuyển"
            description="Hiện tại bạn chưa nộp hồ sơ xét tuyển nào vào chương trình KSTN."
          />
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-line bg-surface-2 text-fg-muted border-b font-medium">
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
                    const timelineText = getApplicationTimeline(app, cycle);
                    const statusBadge = renderApplicationStatusBadge(app.status, isApproved);
                    const targetHref = action?.href ?? applicationViewHref(app);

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
                          <div className="flex items-center gap-2">
                            <FileText aria-hidden="true" className="text-accent size-4 shrink-0" />
                            <div>
                              <p className="text-fg group-hover:text-accent line-clamp-1 font-semibold transition-colors">
                                {details.name}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="text-fg-muted p-4">
                          <span>{details.program}</span>
                          {details.faculty ? ` · ${details.faculty}` : ''}
                        </td>
                        <td className="text-fg p-4 tabular-nums">{timelineText}</td>
                        <td className="text-fg p-4 font-medium tabular-nums">
                          {isApproved && app.totalScore !== null && app.totalScore !== undefined
                            ? Number(app.totalScore).toLocaleString('vi-VN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })
                            : '--'}
                        </td>
                        <td className="p-4 sm:pr-6">{statusBadge}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View */}
            <div className="divide-line divide-y md:hidden">
              {applications.map((app) => {
                const cycle = cyclesById.get(app.cycleId.toLowerCase());
                const details = applicationDetails(app, cycle);
                const action = applicationNextAction(app, cycle, true, now);
                const isApproved = APPROVED_STATUSES.has(app.status);
                const timelineText = getApplicationTimeline(app, cycle);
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
                    className="group hover:bg-surface-2/60 active:bg-surface-2 focus-visible:outline-accent flex cursor-pointer flex-col gap-3 p-4 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <div className="bg-accent/10 text-accent mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg">
                          <FileText aria-hidden="true" className="size-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-fg group-hover:text-accent text-sm leading-snug font-semibold break-words transition-colors">
                            {details.name}
                          </p>
                          <p className="text-fg-muted mt-0.5 line-clamp-1 text-xs">
                            {details.program}
                            {details.faculty ? ` · ${details.faculty}` : ''}
                          </p>
                        </div>
                      </div>
                      <div className="shrink-0">{statusBadge}</div>
                    </div>

                    <div className="border-line/60 flex items-center justify-between gap-2 border-t pt-2.5 text-xs">
                      <div className="text-fg-muted flex min-w-0 items-center gap-1.5">
                        <Clock className="size-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{timelineText}</span>
                      </div>
                      {scoreFormatted && (
                        <div className="text-fg shrink-0 text-xs font-medium tabular-nums">
                          Điểm: <span className="text-accent font-semibold">{scoreFormatted}</span>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}{' '}
      </div>
    </section>
  );
}
