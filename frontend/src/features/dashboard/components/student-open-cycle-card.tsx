import { ArrowUpRight, CalendarDays, CheckCircle2, GraduationCap } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { IntakePausedBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { cn, formatDate } from '@/lib/utils';

import { applicationViewHref } from '../lib/student-dashboard';

interface StudentOpenCycleCardProps {
  cycle: ActiveCycle;
  application?: StudentApplication;
  now: number;
}

function getCycleBadge(
  cycle: ActiveCycle,
  application: StudentApplication | undefined,
  daysLeft: number,
) {
  if (cycle.intakePaused) {
    return <IntakePausedBadge />;
  }
  if (application?.id) {
    return (
      <span className="bg-ok-soft text-ok inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium">
        <CheckCircle2 aria-hidden="true" className="size-3" />
        Đã tạo hồ sơ
      </span>
    );
  }
  if (cycle.type === 'PROMOTION' && !application?.hasSubmittedSuccessfully) {
    return (
      <span className="bg-warn-soft text-warn rounded-full px-2.5 py-0.5 text-xs font-medium">
        Xét lên lớp
      </span>
    );
  }
  if (daysLeft <= 3 && daysLeft >= 0) {
    return (
      <span className="bg-danger-soft text-danger rounded-full px-2.5 py-0.5 text-xs font-medium">
        Còn {daysLeft} ngày
      </span>
    );
  }
  return (
    <span className="bg-accent-soft text-accent rounded-full px-2.5 py-0.5 text-xs font-medium">
      Đang nhận hồ sơ
    </span>
  );
}

function getCycleStatusText(cycle: ActiveCycle, hasCreatedApp: boolean) {
  if (hasCreatedApp) {
    return 'Đã tạo hồ sơ';
  }
  if (cycle.intakePaused) {
    return 'Tạm dừng nhận hồ sơ';
  }
  return 'Chưa nộp hồ sơ';
}

export function StudentOpenCycleCard({ cycle, application, now }: StudentOpenCycleCardProps) {
  const hasCreatedApp = Boolean(application?.id);
  const endMs = new Date(cycle.applicationEndAt).getTime();
  const daysLeft = Math.ceil((endMs - now) / (1000 * 60 * 60 * 24));
  const badge = getCycleBadge(cycle, application, daysLeft);
  const statusText = getCycleStatusText(cycle, hasCreatedApp);
  const cycleHref = application?.id
    ? applicationViewHref(application)
    : `/dashboard/cycles?cycleId=${encodeURIComponent(cycle.id)}`;
  const actionLabel = hasCreatedApp ? 'Mở hồ sơ' : 'Nộp hồ sơ ngay';

  return (
    <article className="border-line bg-surface hover:border-line-strong space-y-3.5 rounded-2xl border p-4 shadow-xs transition-all hover:shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className="bg-surface-2 text-accent grid size-10 shrink-0 place-items-center rounded-xl">
          <GraduationCap aria-hidden="true" className="size-5" />
        </span>
        <div className="flex flex-wrap items-center justify-end gap-1.5">{badge}</div>
      </div>

      <div className="space-y-1.5">
        <h3 className="text-fg font-[family-name:var(--font-hanken)] text-base font-semibold break-words">
          {cycle.name}
        </h3>
        <p className="text-fg-muted line-clamp-1 text-xs break-words">
          {cycle.programName ?? 'Chương trình Kỹ sư Tài năng'}
          {cycle.facultyName ? ` · ${cycle.facultyName}` : ''}
        </p>
      </div>

      <div className="text-fg-muted flex items-center justify-between text-xs tabular-nums">
        <span className="flex items-center gap-1.5">
          <CalendarDays aria-hidden="true" className="size-3.5 shrink-0" />
          Hạn nộp:{' '}
          <strong className="text-fg font-medium">{formatDate(cycle.applicationEndAt)}</strong>
        </span>
        {daysLeft > 0 && daysLeft > 3 && (
          <span className="text-fg-subtle text-[11px]">(Còn {daysLeft} ngày)</span>
        )}
      </div>

      <div className="border-line flex items-center justify-between gap-2 border-t pt-3">
        <span className="text-fg-muted text-xs">{statusText}</span>
        <Link
          href={cycleHref}
          aria-label={`${actionLabel}: ${cycle.name}`}
          className={cn(
            buttonVariants({ variant: hasCreatedApp ? 'outline' : 'navy', size: 'sm' }),
            'h-8 gap-1 px-3 text-xs',
          )}
        >
          {actionLabel}
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
    </article>
  );
}
