'use client';

import { ArrowRight, ArrowUpRight, Calendar, ChevronDown } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useState } from 'react';

import { cn } from '@/lib/utils';

import type {
  LandingActiveCycle,
  LandingCyclePhase,
  LandingCycleType,
} from '../types/landing.types';

interface LatestCyclesBulletinProps {
  activeCycles: LandingActiveCycle[];
}

const DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});

const PHASE_META: Record<
  LandingCyclePhase,
  { badgeClass: string; dotClass: string; label: string }
> = {
  ACCEPTING: {
    label: 'Đang nhận hồ sơ',
    badgeClass: 'bg-(--lp-emerald-bg) text-(--lp-emerald-fg)',
    dotClass: 'bg-emerald-500',
  },
  UPCOMING: {
    label: 'Sắp mở nhận đơn',
    badgeClass: 'bg-(--lp-accent-soft) text-(--lp-accent-soft-fg)',
    dotClass: 'bg-(--lp-accent)',
  },
  REVIEWING: {
    label: 'Đang xét duyệt',
    badgeClass: 'bg-(--lp-amber-bg) text-(--lp-amber-fg)',
    dotClass: 'bg-amber-500',
  },
  PAUSED: {
    label: 'Tạm dừng nhận đơn',
    badgeClass: 'bg-(--lp-surface-soft) text-(--lp-fg-muted)',
    dotClass: 'bg-slate-400',
  },
};

const CYCLE_TYPE_LABELS: Record<LandingCycleType, string> = {
  ADMISSION: 'Tuyển sinh mới',
  SUPPLEMENTARY_RECRUITMENT: 'Tuyển bổ sung',
  PROMOTION: 'Xét chuyển tiếp',
  COMPLETION: 'Xét hoàn thành',
};

function formatDateVi(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return '';
  }
  return DATE_FORMATTER.format(parsed);
}

export function LatestCyclesBulletin({ activeCycles }: LatestCyclesBulletinProps) {
  const [showAll, setShowAll] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const visibleCycles = showAll ? activeCycles : activeCycles.slice(0, 3);
  const hiddenCount = activeCycles.length - visibleCycles.length;

  return (
    <section
      id="ban-tin"
      aria-labelledby="bulletin-section-title"
      className="mx-auto max-w-[1160px] scroll-mt-24 px-4 pb-12 sm:px-6 lg:px-8 lg:pb-16"
    >
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="relative flex size-2.5" aria-hidden="true">
              {activeCycles.length > 0 && !prefersReducedMotion ? (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-65" />
              ) : null}
              <span
                className={cn(
                  'relative inline-flex size-2.5 rounded-full',
                  activeCycles.length > 0 ? 'bg-emerald-500' : 'bg-(--lp-fg-subtle)',
                )}
              />
            </span>
            <h2
              id="bulletin-section-title"
              className="font-[family-name:var(--font-hanken)] text-sm font-bold tracking-[-0.01em] text-(--lp-fg) sm:text-[15px]"
            >
              Bản tin đợt đang diễn ra
            </h2>
          </div>

          <Link
            href="/login?redirect=/dashboard/cycles"
            className="group inline-flex items-center gap-1 text-xs font-semibold text-(--lp-accent-text) transition-opacity hover:opacity-85"
          >
            Xem đầy đủ trong cổng
            <ArrowRight
              className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>

        {activeCycles.length === 0 ? (
          <div
            style={{
              backgroundColor: 'var(--lp-window-sheet)',
              boxShadow: '0 0 0 1px var(--lp-ring)',
            }}
            className="flex flex-col justify-between gap-3 rounded-2xl px-5 py-4 sm:flex-row sm:items-center"
          >
            <p className="text-sm text-(--lp-fg-muted)">
              Hiện chưa có đợt tuyển sinh nào đang mở. Bạn vẫn có thể mở tài khoản trước và lưu trữ
              sẵn minh chứng để kịp nộp khi đợt mới bắt đầu.
            </p>
            <Link
              href="/register/student"
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-(--lp-accent-text) hover:underline"
            >
              Mở tài khoản trước
              <ArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div
            style={{
              backgroundColor: 'var(--lp-window-sheet)',
              boxShadow: 'var(--lp-item-shadow), 0 0 0 1px var(--lp-ring)',
            }}
            className="overflow-hidden rounded-2xl"
          >
            <ul className="divide-y divide-(--lp-divider)">
              {visibleCycles.map((cycle, index) => {
                const phase = PHASE_META[cycle.phase];
                const typeLabel = CYCLE_TYPE_LABELS[cycle.type];
                const endLabel = formatDateVi(cycle.applicationEndAt);
                const startLabel = formatDateVi(cycle.applicationStartAt);

                const subParts = [
                  cycle.majorName ?? cycle.programName,
                  cycle.entryCohortCode ? `Khóa ${cycle.entryCohortCode}` : null,
                  cycle.academicYear ? `Năm học ${cycle.academicYear}` : null,
                ].filter(Boolean);

                return (
                  <li
                    key={cycle.id}
                    className={cn(
                      'flex flex-col justify-between gap-4 px-5 py-4 transition-colors sm:flex-row sm:items-center',
                      index === 0 ? 'bg-(--lp-surface-soft)/55' : 'hover:bg-(--lp-surface-soft)/45',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                            phase.badgeClass,
                          )}
                        >
                          <span
                            className={cn('size-1.5 rounded-full', phase.dotClass)}
                            aria-hidden="true"
                          />
                          {phase.label}
                        </span>
                        <span className="text-[11px] font-medium text-(--lp-fg-subtle)">
                          {typeLabel}
                        </span>
                      </div>

                      <h3 className="mt-1.5 truncate font-[family-name:var(--font-hanken)] text-[15px] font-bold text-(--lp-fg) sm:text-base">
                        {cycle.name}
                      </h3>

                      {subParts.length > 0 ? (
                        <p className="mt-0.5 truncate text-xs text-(--lp-fg-muted)">
                          {subParts.join(' · ')}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                      <div className="inline-flex items-center gap-1.5 text-xs text-(--lp-fg-muted)">
                        <Calendar className="size-3.5 text-(--lp-accent-text)" aria-hidden="true" />
                        <span>
                          {cycle.phase === 'UPCOMING' && startLabel
                            ? `Mở từ ${startLabel}`
                            : endLabel
                              ? `Hạn nộp ${endLabel}`
                              : 'Đang mở'}
                        </span>
                      </div>

                      <Link
                        href="/login?redirect=/dashboard/cycles"
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200',
                          cycle.phase === 'ACCEPTING'
                            ? 'bg-(--lp-accent) text-white hover:bg-(--lp-accent-hover)'
                            : 'bg-(--lp-accent-soft) text-(--lp-accent-soft-fg) hover:opacity-90',
                        )}
                      >
                        {cycle.phase === 'ACCEPTING' ? 'Nộp hồ sơ' : 'Xem chi tiết'}
                        <ArrowUpRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>

            {hiddenCount > 0 ? (
              <div
                style={{ borderColor: 'var(--lp-divider)' }}
                className="border-t bg-(--lp-surface-soft)/40 px-5 py-2.5 text-center"
              >
                <button
                  type="button"
                  onClick={() => setShowAll(true)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-(--lp-accent-text) hover:underline"
                >
                  Xem thêm {hiddenCount} đợt đang diễn ra
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        )}
      </motion.div>
    </section>
  );
}
