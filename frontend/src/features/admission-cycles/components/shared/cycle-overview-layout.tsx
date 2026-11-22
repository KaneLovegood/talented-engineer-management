'use client';

import type { ReactNode } from 'react';

import {
  CycleProgramSummaryCard,
  type CycleProgramSummaryCardProps,
} from '@/features/admission-cycles/components/admission-cycle-detail/ui/cycle-program-summary-card';

import { CycleFormBand } from './cycle-f-band';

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
  scheduleBadgeSlot?: ReactNode;
  scheduleCardSlot: ReactNode;
  templatesSummarySlot?: ReactNode;
}

/**
 * Concept G — Google Structured Left-Label F-Pattern Sheet:
 * 4 clean hairline-divided bands shared by View (`Thông tin đợt`) and restricted `IN_PROGRESS`
 * Edit mode, aligned 1:1 with Create & `DRAFT` Edit.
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
  scheduleBadgeSlot,
  scheduleCardSlot,
  templatesSummarySlot,
}: CycleOverviewLayoutProps) {
  const trimmedDescription = description?.trim() ?? '';

  return (
    <div className="flex flex-col gap-3">
      {heroSlot}
      {alertBanner}

      <div>
        {/* Band 1: Chương trình áp dụng */}
        <CycleFormBand title="Chương trình áp dụng" caption="Phạm vi & chỉ tiêu">
          <CycleProgramSummaryCard {...programCardProps} />
        </CycleFormBand>

        {/* Band 2: Lịch & tiến độ (Twin equal-height tonal panels: Callout Donut + Google Calendar) */}
        <CycleFormBand
          title={analyticsSlot ? 'Lịch & tiến độ' : 'Thời gian nhận hồ sơ'}
          badge={scheduleBadgeSlot}
        >
          {analyticsSlot ? (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 xl:items-stretch">
              <div className="min-w-0 xl:col-span-7">{analyticsSlot}</div>
              <div className="min-w-0 xl:col-span-5">{scheduleCardSlot}</div>
            </div>
          ) : (
            <div className="max-w-lg">{scheduleCardSlot}</div>
          )}
        </CycleFormBand>

        {/* Band 3: Bộ tiêu chí áp dụng (+ Optional Templates) */}
        <CycleFormBand title="Bộ tiêu chí áp dụng" badge={criteriaHeaderActionSlot}>
          <div className="space-y-3">
            {criteriaSlot}
            {templatesSummarySlot}
          </div>
        </CycleFormBand>

        {/* Band 4: Mô tả */}
        <CycleFormBand title="Mô tả" badge={descriptionHeaderActionSlot}>
          {descriptionSlot ?? (
            <p className="max-w-[75ch] text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-neutral-300">
              {trimmedDescription ? (
                description
              ) : (
                <span className="text-slate-400 italic dark:text-neutral-500">
                  Chưa có mô tả cho đợt xét duyệt này.
                </span>
              )}
            </p>
          )}
        </CycleFormBand>
      </div>
    </div>
  );
}
