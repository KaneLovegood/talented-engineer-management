'use client';

import { Clock, Eye } from 'lucide-react';
import React from 'react';

import { Button } from '@/components/ui/button';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';

interface StudentApplicationCardProps {
  app: StudentApplication;
  cycleInfo?: ActiveCycle;
  deadlineText: string | null;
  statusBadge: React.ReactNode;
  onView: () => void;
  onContinue: () => void;
}

export function StudentApplicationCard({
  app,
  cycleInfo,
  deadlineText,
  statusBadge,
  onView,
  onContinue,
}: StudentApplicationCardProps) {
  const cycleTitle =
    app.cycleName && app.cycleName !== 'Đợt xét tuyển KSTN'
      ? app.cycleName
      : cycleInfo?.name || app.cycleName || 'Đợt xét tuyển KSTN';
  const progTitle =
    app.programName && app.programName !== 'Chương trình KSTN'
      ? app.programName
      : cycleInfo?.programName || app.programName || 'Chương trình Kỹ sư Tài năng';
  const facultyTitle = app.facultyName || cycleInfo?.facultyName || '';

  const handleClick = app.status === 'DRAFT' ? onContinue : onView;

  return (
    <article
      role="link"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleClick();
        }
      }}
      className="group focus-visible:outline-accent flex cursor-pointer flex-col gap-2 rounded-xl border border-slate-200/90 bg-white p-3 shadow-2xs transition-all hover:border-slate-300 hover:shadow-xs focus-visible:outline-2 focus-visible:-outline-offset-2 active:scale-[0.99] active:bg-slate-50"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1 space-y-0.5">
          <span className="group-hover:text-accent line-clamp-1 text-sm font-bold text-slate-900 transition-colors">
            {cycleTitle}
          </span>
          <p className="line-clamp-1 text-[11px] text-slate-500">
            {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
          </p>
          {app.attemptNumber > 1 && (
            <span className="inline-block rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-600">
              Lần {app.attemptNumber}
            </span>
          )}
        </div>
        <div className="shrink-0 origin-top-right scale-95">{statusBadge}</div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
        <div className="flex min-w-0 items-center gap-1.5 text-slate-600">
          <Clock className="size-3 shrink-0 text-slate-400" />
          <span className="truncate text-[11px] font-medium text-slate-700">
            {deadlineText ? `Hạn: ${deadlineText}` : 'Không giới hạn'}
          </span>
        </div>

        <div className="shrink-0" onClick={(e) => e.stopPropagation()}>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClick}
            className="hover:text-accent h-7 gap-1 px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Eye className="size-3.5" />
            <span>
              {app.status === 'DRAFT'
                ? 'Tiếp tục'
                : app.status === 'NEEDS_SUPPLEMENT'
                  ? 'Bổ sung'
                  : 'Xem'}
            </span>
          </Button>
        </div>
      </div>
    </article>
  );
}
