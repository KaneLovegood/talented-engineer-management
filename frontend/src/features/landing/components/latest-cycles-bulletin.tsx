'use client';

import { ArrowRight, ArrowUpRight, CalendarDays, ChevronDown } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import type { LandingActiveCycle, LandingCycleType } from '../types/landing.types';

interface LatestCyclesBulletinProps {
  activeCycles: LandingActiveCycle[];
}

const DATE_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});

const CYCLE_TYPE_LABELS: Record<LandingCycleType, string> = {
  ADMISSION: 'Tuyển sinh',
  SUPPLEMENTARY_RECRUITMENT: 'Tuyển bổ sung',
  PROMOTION: 'Xét chuyển tiếp',
  COMPLETION: 'Xét hoàn thành',
};

function getSchedule(cycle: LandingActiveCycle) {
  if (cycle.phase === 'PAUSED') {
    return 'Tạm dừng nhận hồ sơ';
  }
  if (cycle.phase === 'REVIEWING') {
    return 'Đang xét duyệt';
  }

  const upcoming = cycle.phase === 'UPCOMING';
  const date = new Date(upcoming ? cycle.applicationStartAt : cycle.applicationEndAt);
  if (Number.isNaN(date.getTime())) {
    return upcoming ? 'Sắp nhận hồ sơ' : 'Đang nhận hồ sơ';
  }

  return `${upcoming ? 'Nhận hồ sơ từ' : 'Nhận hồ sơ đến'} ${DATE_FORMATTER.format(date)}`;
}

function getCycleCopy(cycle: LandingActiveCycle) {
  const { name, academicYear, majorName, programName, entryCohortCode } = cycle;
  const yearSuffix = ` (${academicYear})`;
  const title =
    academicYear && name.endsWith(yearSuffix) ? name.slice(0, -yearSuffix.length) : name;
  const program = majorName ?? programName;
  const details = [
    CYCLE_TYPE_LABELS[cycle.type],
    program && !title.includes(program) ? program : null,
    entryCohortCode ? `Khóa ${entryCohortCode}` : null,
    academicYear && !title.includes(academicYear) ? `Năm học ${academicYear}` : null,
  ];

  return { title, subtitle: details.filter(Boolean).join(' · ') };
}

function cycleLoginHref(id: string) {
  const redirect = `/dashboard/cycles?cycleId=${encodeURIComponent(id)}`;
  return `/login?redirect=${encodeURIComponent(redirect)}`;
}

export function LatestCyclesBulletin({ activeCycles }: LatestCyclesBulletinProps) {
  const [showAll, setShowAll] = useState(false);
  const [featured, ...others] = activeCycles;
  const visibleOthers = showAll ? others : others.slice(0, 2);
  const hiddenCount = others.length - visibleOthers.length;
  const { title, subtitle } = featured
    ? getCycleCopy(featured)
    : {
        title: 'Chuẩn bị hồ sơ xét tuyển',
        subtitle:
          'Hiện chưa có đợt xét tuyển nào. Bạn có thể tạo tài khoản và lưu sẵn minh chứng cho đợt tiếp theo.',
      };

  return (
    <section
      id="ban-tin"
      aria-labelledby="bulletin-section-title"
      className="mx-auto max-w-[1160px] scroll-mt-24 px-4 pb-16 sm:px-6 lg:px-8 lg:pb-24"
    >
      <div className="landing-cycle-cover relative isolate overflow-hidden rounded-3xl text-white">
        <Image
          src="/landing/iuh-emblem-atrium.webp"
          alt=""
          width={1600}
          height={1200}
          sizes="(max-width: 1160px) 100vw, 1096px"
          className="absolute inset-x-0 bottom-0 -z-20 h-88 w-full object-cover object-[65%_bottom] sm:h-full sm:object-[center_85%]"
        />

        <div className="p-6 pb-40 sm:w-2/3 sm:p-8 lg:p-12">
          <h2
            id="bulletin-section-title"
            className="font-[family-name:var(--font-hanken)] text-2xl leading-[1.16] font-bold tracking-[-0.025em] text-balance wrap-anywhere max-[360px]:text-xl sm:text-[32px] lg:text-[44px]"
          >
            {title}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-balance wrap-anywhere text-white/90 lg:text-base">
            {subtitle}
          </p>

          {featured && (
            <p className="mt-5 flex items-center gap-2 text-sm font-semibold tabular-nums lg:text-base">
              <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
              {getSchedule(featured)}
            </p>
          )}

          {featured?.phase !== 'ACCEPTING' && (
            <Link
              href={featured ? cycleLoginHref(featured.id) : '/register/student'}
              className={cn(
                buttonVariants({ size: 'pill', shape: 'pill' }),
                'group mt-6 h-11 gap-2 border-transparent bg-white px-5 text-sm font-bold text-(--cover-ink) hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-(--cover-ink) sm:h-12 sm:px-6 lg:mt-8',
              )}
            >
              {featured ? 'Xem chi tiết' : 'Mở tài khoản sinh viên'}
              <ArrowRight
                aria-hidden="true"
                className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
              />
            </Link>
          )}
        </div>
      </div>

      {others.length > 0 && (
        <div className="mt-8">
          <h2 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight">
            Các đợt khác
          </h2>
          <ul className="mt-4 space-y-6">
            {visibleOthers.map((cycle) => {
              const copy = getCycleCopy(cycle);
              return (
                <li key={cycle.id}>
                  <Link
                    href={cycleLoginHref(cycle.id)}
                    className="group flex items-center justify-between gap-4 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--lp-accent-text)"
                  >
                    <div className="min-w-0 wrap-anywhere">
                      <h3 className="font-[family-name:var(--font-hanken)] text-xl font-bold group-hover:text-(--lp-accent-text)">
                        {copy.title}
                      </h3>
                      <p className="mt-1 text-sm text-(--lp-fg-muted)">{copy.subtitle}</p>
                      <p className="mt-2 text-sm font-semibold">{getSchedule(cycle)}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-(--lp-accent-text)">
                      <span className="sr-only sm:not-sr-only">Xem chi tiết</span>
                      <ArrowUpRight className="size-5" aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full text-sm font-semibold text-(--lp-accent-text) underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              Xem thêm {hiddenCount} đợt
              <ChevronDown className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
