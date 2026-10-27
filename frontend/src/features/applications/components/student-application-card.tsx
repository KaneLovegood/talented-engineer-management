'use client';

import { ChevronRight, Clock } from 'lucide-react';
import React from 'react';

import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { formatDate } from '@/lib/utils';

interface StudentApplicationCardProps {
  app: StudentApplication;
  cycleInfo?: ActiveCycle;
  deadlineText: string | null;
  statusBadge?: React.ReactNode;
  onView: () => void;
  onContinue: () => void;
}

function renderStatusPill(status: string, isApproved: boolean) {
  if (isApproved) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        Đã duyệt
      </span>
    );
  }
  if (status === 'DRAFT') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
        <span className="size-1.5 rounded-full bg-amber-500" />
        Bản nháp
      </span>
    );
  }
  if (status === 'PENDING') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
        <span className="size-1.5 rounded-full bg-blue-500" />
        Chờ duyệt
      </span>
    );
  }
  if (status === 'NEEDS_SUPPLEMENT') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700">
        <span className="size-1.5 rounded-full bg-orange-500" />
        Bổ sung
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700">
        <span className="size-1.5 rounded-full bg-rose-500" />
        Bị từ chối
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
      <span className="size-1.5 rounded-full bg-slate-400" />
      {status}
    </span>
  );
}

export function StudentApplicationCard({
  app,
  cycleInfo,
  deadlineText,
  onView,
  onContinue,
}: StudentApplicationCardProps) {
  const isApproved =
    app.status === 'APPROVED' ||
    app.status === 'CLASS_ASSIGNED' ||
    app.status === 'CONTINUED' ||
    app.status === 'COMPLETED';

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
      className="group focus-visible:outline-accent relative flex cursor-pointer flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs transition-all hover:border-slate-300 hover:shadow-xs focus-visible:outline-2 focus-visible:-outline-offset-2 active:bg-slate-50/80"
    >
      {/* Top Row: Status badge on left, Submission / Saved Date on right */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {renderStatusPill(app.status, isApproved)}
          {app.attemptNumber > 1 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
              Lần {app.attemptNumber}
            </span>
          )}
        </div>

        {app.submittedAt ? (
          <span className="shrink-0 text-[11px] text-slate-500">
            Nộp: {formatDate(app.submittedAt)}
          </span>
        ) : app.lastSavedAt && app.status === 'DRAFT' ? (
          <span className="shrink-0 text-[11px] text-slate-500">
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

      {/* Middle Row: Title & Subtitle */}
      <div className="mt-2.5 space-y-1">
        <h3 className="group-hover:text-accent font-[family-name:var(--font-hanken)] text-[15px] leading-snug font-bold text-slate-900 transition-colors">
          {cycleTitle}
        </h3>
        <p className="line-clamp-1 text-xs text-slate-500">
          {progTitle} {facultyTitle ? `• ${facultyTitle}` : ''}
        </p>
      </div>

      {/* Bottom Row: Deadline on left, 'Đến hồ sơ' button on right */}
      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
        <div className="flex items-center gap-1.5 text-slate-600">
          <Clock className="size-3.5 shrink-0 text-slate-400" />
          <span className="text-[11px] font-medium text-slate-700">
            {deadlineText ? `Hạn: ${deadlineText}` : 'Không giới hạn'}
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
}
