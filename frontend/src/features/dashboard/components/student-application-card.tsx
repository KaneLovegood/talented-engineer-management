import { ArrowRight, CalendarDays, FileText } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { ApplicationStatusBadge } from '@/features/applications/components/application-status-badge';
import { cn, formatDate } from '@/lib/utils';

import {
  applicationDetails,
  applicationNextAction,
  applicationSupplementReason,
  applicationViewHref,
  APPROVED_STATUSES,
} from '../lib/student-dashboard';

interface StudentApplicationCardProps {
  application: StudentApplication;
  cycle?: ActiveCycle;
  isCurrent: boolean;
  now: number;
  actionable?: boolean;
  actionsEnabled?: boolean;
}

function getTimelineLabel(
  application: StudentApplication,
  cycle: ActiveCycle | undefined,
  isDraft: boolean,
  actionable: boolean,
) {
  if (isDraft || actionable) {
    if (cycle) {
      return `Hạn nộp: ${formatDate(cycle.applicationEndAt)}`;
    }
    return 'Bản nháp chưa nộp';
  }
  if (application.submittedAt) {
    return `Đã nộp: ${formatDate(application.submittedAt)}`;
  }
  return 'Chưa nộp hồ sơ';
}

export function StudentApplicationCard({
  application,
  cycle,
  isCurrent,
  now,
  actionable = false,
  actionsEnabled = true,
}: StudentApplicationCardProps) {
  const details = applicationDetails(application, cycle);
  const nextAction = actionsEnabled
    ? applicationNextAction(application, cycle, isCurrent, now)
    : null;
  const needsSupplement =
    application.status === 'NEEDS_SUPPLEMENT' || application.requiresCriteriaResubmission;
  const reason = needsSupplement ? applicationSupplementReason(application) : '';
  const hasScore =
    APPROVED_STATUSES.has(application.status) &&
    application.totalScore !== null &&
    application.totalScore !== undefined &&
    Number.isFinite(Number(application.totalScore));
  const isDraft = application.status === 'DRAFT';

  const daysLeft =
    cycle && (isDraft || actionable)
      ? Math.ceil((new Date(cycle.applicationEndAt).getTime() - now) / (1000 * 60 * 60 * 24))
      : null;

  const timelineText = getTimelineLabel(application, cycle, isDraft, actionable);

  return (
    <article
      className={cn(
        'min-w-0 p-4 transition-colors sm:p-5',
        actionable ? 'bg-warn-soft/25 hover:bg-warn-soft/35' : 'hover:bg-surface-2/40',
      )}
    >
      <div className="flex items-start gap-3 sm:gap-4">
        <span
          className={cn(
            'hidden size-10 shrink-0 place-items-center rounded-xl sm:grid',
            actionable ? 'bg-warn-soft text-warn' : 'bg-surface-2 text-accent',
          )}
        >
          <FileText aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <ApplicationStatusBadge status={application.status} showDot={false} />
              {!isCurrent && (
                <span className="text-fg-muted bg-surface-2 rounded-full px-2 py-0.5 text-xs">
                  Lần nộp trước
                </span>
              )}
              {application.requiresCriteriaResubmission && (
                <span className="text-warn bg-warn-soft rounded-full px-2 py-0.5 text-xs font-medium">
                  Cần cập nhật tiêu chí
                </span>
              )}
            </div>
            <h3 className="text-fg font-[family-name:var(--font-hanken)] text-base font-semibold break-words">
              {details.name}
            </h3>
            <p className="text-fg-muted text-xs leading-5 break-words">
              {details.program}
              {details.faculty ? ` · ${details.faculty}` : ''}
            </p>
          </div>

          {reason && (
            <div className="border-warn/30 bg-warn-soft/40 text-warn rounded-lg border px-3 py-2 text-xs leading-5 break-words">
              <strong>Yêu cầu bổ sung:</strong> {reason}
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="text-fg-muted flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <span className="flex items-center gap-1.5 tabular-nums">
                <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" />
                {timelineText}
              </span>
              {daysLeft !== null && daysLeft >= 0 && (
                <span
                  className={cn(
                    'font-medium tabular-nums',
                    daysLeft <= 3 ? 'text-danger' : 'text-fg-subtle',
                  )}
                >
                  (Còn {daysLeft} ngày)
                </span>
              )}
              {hasScore && (
                <span className="bg-surface-2 rounded-md px-2 py-0.5">
                  Điểm đánh giá:{' '}
                  <strong className="text-fg ml-0.5 tabular-nums">
                    {Number(application.totalScore).toLocaleString('vi-VN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </strong>
                </span>
              )}
            </div>

            <Link
              href={nextAction?.href ?? applicationViewHref(application)}
              aria-label={`${nextAction?.label ?? 'Xem hồ sơ'}: ${details.name}`}
              className={cn(
                buttonVariants({
                  variant: actionable ? 'navy' : 'outline',
                  size: 'sm',
                }),
                'h-8 w-full gap-1.5 px-3.5 text-xs sm:w-auto',
              )}
            >
              {nextAction?.label ?? 'Xem hồ sơ'}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
