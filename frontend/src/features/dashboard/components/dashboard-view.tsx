'use client';

import {
  BarChart3,
  ClipboardClock,
  FileCheck2,
  GraduationCap,
  type LucideIcon,
  Megaphone,
  UsersRound,
} from 'lucide-react';

import { DashboardSession } from '@/features/auth/components/dashboard-session';

interface Metric {
  icon: LucideIcon;
  iconClassName: string;
  label: string;
  value: string;
  valueClassName: string;
}

const cardClassName =
  'rounded-xl border border-[#c4c6d2]/30 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.05)]';

const metrics: Metric[] = [
  {
    label: 'Chương trình đang hoạt động',
    value: '4',
    icon: GraduationCap,
    iconClassName: 'bg-[#d9e2ff] text-[#002b6b]',
    valueClassName: 'text-[#002b6b]',
  },
  {
    label: 'Đợt tuyển sinh đang mở',
    value: '2',
    icon: Megaphone,
    iconClassName: 'bg-[#edf7f8] text-[#4d6265]',
    valueClassName: 'text-[#4d6265]',
  },
  {
    label: 'Tổng hồ sơ đã nhận',
    value: '185',
    icon: UsersRound,
    iconClassName: 'bg-[#ffdad6] text-[#93000a]',
    valueClassName: 'text-[#93000a]',
  },
  {
    label: 'Hồ sơ chờ phê duyệt',
    value: '12',
    icon: ClipboardClock,
    iconClassName: 'bg-[#fff0cb] text-[#7a5900]',
    valueClassName: 'text-[#7a5900]',
  },
];

const facultyProgress = [
  { name: 'Khoa Công nghệ Thông tin', target: '45/50 hồ sơ', percent: 90 },
  { name: 'Khoa Điện - Điện tử', target: '38/40 hồ sơ', percent: 95 },
  { name: 'Khoa Cơ khí', target: '28/35 hồ sơ', percent: 80 },
  { name: 'Khoa Công nghệ Hóa học', target: '15/20 hồ sơ', percent: 75 },
];

function DonutChart() {
  return (
    <div className="relative size-44">
      <svg className="size-full -rotate-90" viewBox="0 0 160 160" aria-hidden="true">
        <circle cx="80" cy="80" r="62" fill="none" stroke="#e0e3e6" strokeWidth="18" />
        <circle
          cx="80"
          cy="80"
          r="62"
          fill="none"
          stroke="#002b6b"
          strokeWidth="18"
          strokeDasharray="389.56"
          strokeDashoffset="136.35"
          strokeLinecap="round"
        />
        <circle
          cx="80"
          cy="80"
          r="62"
          fill="none"
          stroke="#005db4"
          strokeWidth="18"
          strokeDasharray="389.56"
          strokeDashoffset="311.65"
          strokeLinecap="round"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-[family-name:var(--font-hanken)] text-3xl font-bold text-[#002b6b]">
          65%
        </span>
        <span className="text-xs text-[#434651]">Đã xử lý</span>
      </div>
    </div>
  );
}

function MetricCard({ metric }: { metric: Metric }) {
  const Icon = metric.icon;

  return (
    <article className={`${cardClassName} flex min-h-[116px] items-center justify-between p-5`}>
      <div className="min-w-0">
        <p className="max-w-[185px] text-[12px] leading-4 font-semibold tracking-[0.05em] text-[#434651] uppercase">
          {metric.label}
        </p>
        <p
          className={`mt-1 font-[family-name:var(--font-hanken)] text-[32px] leading-10 font-bold tracking-[-0.02em] ${metric.valueClassName}`}
        >
          {metric.value}
        </p>
      </div>
      <span
        className={`grid size-12 shrink-0 place-items-center rounded-full ${metric.iconClassName}`}
      >
        <Icon aria-hidden="true" className="size-5" strokeWidth={2.2} />
      </span>
    </article>
  );
}

function DashboardContent() {
  return (
    <main className="min-h-dvh bg-[#f7f9fc] pb-24 text-[#191c1e] lg:pb-8 lg:pl-[var(--sidebar-width)] transition-[padding-left] duration-200">
      <div className="mx-auto max-w-[1440px] px-4 pt-20 sm:px-6 lg:px-8">
        <section aria-labelledby="dashboard-title" className="space-y-8">
          <div>
            <h1
              id="dashboard-title"
              className="font-[family-name:var(--font-hanken)] text-[24px] leading-8 font-bold tracking-[-0.02em] sm:text-[32px] sm:leading-10 text-[#002b6b]"
            >
              Tổng quan hệ thống
            </h1>
            <p className="mt-1 text-sm leading-5 text-[#434651]">
              Theo dõi nhanh tình hình chương trình học nâng cao và chỉ số toàn trường
            </p>
          </div>

          <section
            aria-label="Chỉ số tổng quan"
            className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            {metrics.map((metric) => (
              <MetricCard key={metric.label} metric={metric} />
            ))}
          </section>

          <section aria-label="Báo cáo chi tiết" className="grid gap-6 xl:grid-cols-12">
            <div className="space-y-6 xl:col-span-5">
              <article className={`${cardClassName} p-5`}>
                <h2 className="text-lg leading-6 font-semibold">Tiến độ xét duyệt</h2>
                <div className="mt-6 flex justify-center">
                  <DonutChart />
                </div>
                <div className="mt-6 space-y-3 border-t border-[#c4c6d2]/30 pt-4 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#002b6b]" />
                      Đã duyệt chính thức
                    </span>
                    <span className="font-semibold">120 hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#005db4]" />
                      Đang trong quá trình đánh giá
                    </span>
                    <span className="font-semibold">53 hồ sơ</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2">
                      <span className="size-3 rounded-full bg-[#e0e3e6]" />
                      Chưa xử lý
                    </span>
                    <span className="font-semibold">12 hồ sơ</span>
                  </div>
                </div>
              </article>
            </div>

            <div className="space-y-6 xl:col-span-7">
              <article className={`${cardClassName} p-5`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-lg leading-6 font-semibold">Tiến độ theo khoa</h2>
                  <BarChart3 className="size-5 text-[#434651]" aria-hidden="true" />
                </div>
                <div className="mt-6 space-y-5">
                  {facultyProgress.map((program) => (
                    <div key={program.name}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-[#191c1e]">{program.name}</span>
                        <span className="text-xs text-[#434651]">{program.target}</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e0e3e6]">
                        <div
                          className="h-full rounded-full bg-[#002b6b]"
                          style={{ width: `${program.percent}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </section>
        </section>
      </div>
    </main>
  );
}

export function DashboardView() {
  return (
    <DashboardSession>
      {() => <DashboardContent />}
    </DashboardSession>
  );
}
