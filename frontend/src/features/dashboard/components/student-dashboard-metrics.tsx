import { Award, FileText, ShieldCheck } from 'lucide-react';

interface StudentDashboardMetricsProps {
  latestScore: number | null;
  totalApplications: number;
  actionableCount: number;
  openCyclesCount: number;
  studentClassName?: string;
}

export function StudentDashboardMetrics({
  latestScore,
  totalApplications,
  actionableCount,
  openCyclesCount,
  studentClassName,
}: StudentDashboardMetricsProps) {
  const scoreDisplay =
    latestScore !== null && Number.isFinite(latestScore)
      ? `${Number(latestScore).toFixed(2)}`
      : '--';

  const metrics = [
    {
      label: 'Điểm đánh giá KSTN',
      value: scoreDisplay,
      subtitle:
        latestScore !== null && Number.isFinite(latestScore)
          ? 'Hồ sơ xét tuyển gần nhất'
          : 'Chưa có điểm đánh giá',
      icon: Award,
      circleClass: 'bg-accent-soft text-accent',
      highlight: false,
    },
    {
      label: 'Hồ sơ xét tuyển',
      value: `${totalApplications} hồ sơ`,
      subtitle:
        actionableCount > 0
          ? `${actionableCount} hồ sơ cần bạn xử lý`
          : `${openCyclesCount} đợt đang mở tiếp nhận`,
      icon: FileText,
      circleClass: actionableCount > 0 ? 'bg-warn-soft text-warn' : 'bg-accent-soft text-accent',
      highlight: actionableCount > 0,
    },
    {
      label: 'Tình trạng sinh viên',
      value: studentClassName ?? 'KSTN K18',
      subtitle: 'Chương trình Kỹ sư Tài năng',
      icon: ShieldCheck,
      circleClass: 'bg-ok-soft text-ok',
      highlight: false,
    },
  ];

  return (
    <section
      aria-label="Chỉ số tổng quan sinh viên"
      className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3"
    >
      {metrics.map((item) => {
        const Icon = item.icon;
        return (
          <article
            key={item.label}
            className={`border-line bg-surface hover:border-line-strong flex min-h-[110px] items-center justify-between rounded-2xl border p-5 shadow-xs transition-all hover:shadow-sm sm:p-6 ${
              item.highlight ? 'border-warn/40 bg-warn-soft/15' : ''
            }`}
          >
            <div className="min-w-0 flex-1 pr-3">
              <p className="text-fg-muted text-[11px] font-semibold tracking-wider uppercase sm:text-xs">
                {item.label}
              </p>
              <p className="text-fg mt-1 font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight sm:text-3xl">
                {item.value}
              </p>
              <p className="text-fg-muted mt-1 truncate text-xs">{item.subtitle}</p>
            </div>
            <span
              className={`grid size-12 shrink-0 place-items-center rounded-full sm:size-14 ${item.circleClass}`}
            >
              <Icon aria-hidden="true" className="size-6" />
            </span>
          </article>
        );
      })}
    </section>
  );
}
