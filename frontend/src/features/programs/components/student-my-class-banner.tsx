import { Award, CalendarDays, GraduationCap, School, Users } from 'lucide-react';

interface StudentMyClassBannerProps {
  className: string;
  programName: string;
  cohortCode: string;
  currentKstnYear?: number | null;
  totalMembers?: number;
}

export function StudentMyClassBanner({
  className,
  programName,
  cohortCode,
  currentKstnYear,
  totalMembers,
}: StudentMyClassBannerProps) {
  return (
    <article
      aria-label={`Thông tin ${className}`}
      className="from-accent relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r via-[#003078] to-[#0a1e4a] p-6 text-white shadow-md sm:rounded-3xl sm:p-8"
    >
      {/* Decorative Watermark & Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-white/5 blur-3xl"
      />
      <GraduationCap
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -bottom-8 size-48 text-white/10 sm:size-60"
      />

      <div className="relative z-10 space-y-4">
        {/* Top Badges */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
            <Award aria-hidden="true" className="size-3.5 text-amber-300" />
            Lớp sinh hoạt KSTN
          </span>
          {cohortCode ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-xs">
              Khóa {cohortCode}
            </span>
          ) : null}
          {currentKstnYear ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white/90 backdrop-blur-xs">
              <CalendarDays aria-hidden="true" className="size-3 text-white/80" />
              Năm thứ {currentKstnYear}
            </span>
          ) : null}
        </div>

        {/* Main Class Title & Program Subtitle */}
        <div>
          <h2 className="font-[family-name:var(--font-hanken)] text-2xl font-bold tracking-tight text-white sm:text-3xl lg:text-4xl">
            {className}
          </h2>
          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-white/80 sm:text-sm">
            Chương trình {programName} • Hệ đào tạo Kỹ sư Tài năng IUH
          </p>
        </div>

        {/* Quick Classroom Stats Footer */}
        <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-white/90 sm:gap-6 sm:text-sm">
          {totalMembers !== undefined ? (
            <div className="flex items-center gap-1.5">
              <Users aria-hidden="true" className="size-4 text-amber-300" />
              <span>
                Sĩ số: <strong className="font-semibold text-white">{totalMembers}</strong> sinh
                viên
              </span>
            </div>
          ) : null}
          <div className="flex items-center gap-1.5">
            <School aria-hidden="true" className="size-4 text-sky-300" />
            <span>Kỹ sư Tài năng IUH</span>
          </div>
          <div className="flex items-center gap-1.5">
            <GraduationCap aria-hidden="true" className="size-4 text-emerald-300" />
            <span>Chính khóa</span>
          </div>
        </div>
      </div>
    </article>
  );
}
