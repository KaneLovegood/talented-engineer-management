'use client';

import type { ReactNode } from 'react';

import { DriveSurface } from '@/components/ui/drive-surface';
import {
  CycleProgramSummaryCard,
  type CycleProgramSummaryCardProps,
} from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-program-summary-card';

export interface CycleOverviewLayoutProps {
  alertBanner?: ReactNode;
  analyticsSlot?: ReactNode;
  criteriaHeaderActionSlot?: ReactNode;
  criteriaSlot: ReactNode;
  description?: string | null;
  descriptionHeaderActionSlot?: ReactNode;
  descriptionSlot?: ReactNode;
  heroSlot?: ReactNode;
  programCardProps: CycleProgramSummaryCardProps;
  scheduleCardSlot: ReactNode;
  templatesSummarySlot?: ReactNode;
}

/**
 * Single authoritative Google Workspace Bento overview layout shared by:
 * 1) Create Step 5 (Confirm preview before submission)
 * 2) Detail View (`Thông tin đợt` tab)
 * 3) Restricted `IN_PROGRESS` Edit mode (with editable `descriptionSlot`)
 */
export function CycleOverviewLayout({
  alertBanner,
  analyticsSlot,
  criteriaHeaderActionSlot,
  criteriaSlot,
  description,
  descriptionHeaderActionSlot,
  descriptionSlot,
  heroSlot,
  programCardProps,
  scheduleCardSlot,
  templatesSummarySlot,
}: CycleOverviewLayoutProps) {
  const trimmedDescription = description?.trim() ?? '';

  return (
    <div className="flex flex-col gap-4">
      {heroSlot}
      {alertBanner}

      {/* Row 1: Top Glance Strip — Program (5 cols) + Calendar Schedule (7 cols) */}
      <section
        aria-label="Thông số tổng quan đợt"
        className="grid grid-cols-1 gap-3 md:grid-cols-12"
      >
        <CycleProgramSummaryCard {...programCardProps} />
        {scheduleCardSlot}
      </section>

      {/* Row 2 (Detail View only): Review Progress Donut Chart */}
      {analyticsSlot}

      {/* Row 3: Cohesive Criteria + Optional Templates + Description */}
      <DriveSurface
        as="section"
        aria-label="Bộ tiêu chí và mô tả đợt"
        className="flex flex-col p-4 sm:p-5"
      >
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
              Bộ tiêu chí áp dụng
            </h2>
            {criteriaHeaderActionSlot}
          </div>
          <div className="mt-2.5">{criteriaSlot}</div>
        </div>

        {templatesSummarySlot && (
          <>
            <div className="my-4 border-t border-slate-200/80 dark:border-neutral-800" />
            {templatesSummarySlot}
          </>
        )}

        <div className="my-4 border-t border-slate-200/80 dark:border-neutral-800" />

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
              Mô tả
            </h2>
            {descriptionHeaderActionSlot}
          </div>

          {descriptionSlot ?? (
            <p className="mt-2 max-w-[75ch] text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-neutral-300">
              {trimmedDescription ? (
                description
              ) : (
                <span className="text-slate-400 italic dark:text-neutral-500">
                  Chưa có mô tả cho đợt xét duyệt này.
                </span>
              )}
            </p>
          )}
        </div>
      </DriveSurface>
    </div>
  );
}
