import { ArrowRight, Award, BookOpen, GraduationCap, Users } from 'lucide-react';
import Link from 'next/link';

import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function StudentDashboardBanners() {
  return (
    <section aria-label="Thông tin chương trình và tiện ích" className="grid gap-5 lg:grid-cols-12">
      {/* Banner 1: KSTN Excellence Banner (Deep Navy) */}
      <article className="bg-accent text-accent-on relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 shadow-sm sm:p-7 lg:col-span-7">
        <div className="relative z-10 space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur-xs">
            <Award aria-hidden="true" className="size-3.5 text-amber-300" />
            <span>Chương trình Kỹ sư Tài năng IUH</span>
          </div>

          <h3 className="font-[family-name:var(--font-hanken)] text-xl font-bold tracking-tight sm:text-2xl">
            Phát triển năng lực & Khẳng định vị thế
          </h3>

          <p className="max-w-xl text-xs leading-relaxed text-white/80 sm:text-sm">
            Chương trình đào tạo chất lượng cao dành cho sinh viên xuất sắc, chú trọng nghiên cứu
            khoa học, tiếp cận công nghệ tiên tiến và cơ hội học bổng doanh nghiệp hàng đầu.
          </p>
        </div>

        <div className="relative z-10 mt-6 pt-2">
          <Link
            href="/dashboard/cycles"
            className={cn(
              buttonVariants({ variant: 'secondary' }),
              'h-9 bg-white text-xs font-semibold text-slate-900 shadow-sm hover:bg-white/90',
            )}
          >
            Khám phá các đợt xét tuyển KSTN
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>

        {/* Background Decorative Icon */}
        <Award
          aria-hidden="true"
          className="pointer-events-none absolute -right-6 -bottom-6 size-48 text-white/10"
        />
      </article>

      {/* Banner 2: Study Plan & Shortcuts (Clean Card) */}
      <article className="border-line bg-surface flex flex-col justify-between space-y-5 rounded-2xl border p-6 shadow-xs sm:p-7 lg:col-span-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="bg-surface-2 text-accent grid size-8 place-items-center rounded-lg">
              <GraduationCap aria-hidden="true" className="size-4" />
            </span>
            <h3 className="text-fg font-[family-name:var(--font-hanken)] text-base font-semibold">
              Lộ trình & Tiện ích sinh viên
            </h3>
          </div>
          <p className="text-fg-muted text-xs leading-5">
            Quản lý minh chứng thành tích và theo dõi hoạt động lớp KSTN của bạn.
          </p>
        </div>

        <div className="border-line divide-line divide-y border-t text-xs">
          <Link
            href="/dashboard/achievements"
            className="text-fg hover:text-accent flex items-center justify-between py-3 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <span className="bg-surface-2 text-accent grid size-7 place-items-center rounded-md">
                <BookOpen aria-hidden="true" className="size-3.5" />
              </span>
              <span>
                <strong className="block font-medium">Quản lý thành tích cá nhân</strong>
                <span className="text-fg-muted text-[11px]">
                  Khai báo giải thưởng, chứng chỉ tiếng Anh, NCKH
                </span>
              </span>
            </span>
            <ArrowRight aria-hidden="true" className="text-fg-subtle size-3.5" />
          </Link>

          <Link
            href="/dashboard/my-class"
            className="text-fg hover:text-accent flex items-center justify-between py-3 transition-colors"
          >
            <span className="flex items-center gap-2.5">
              <span className="bg-surface-2 text-accent grid size-7 place-items-center rounded-md">
                <Users aria-hidden="true" className="size-3.5" />
              </span>
              <span>
                <strong className="block font-medium">Lớp sinh viên KSTN của tôi</strong>
                <span className="text-fg-muted text-[11px]">
                  Thông tin ban cán sự, cố vấn và thành viên
                </span>
              </span>
            </span>
            <ArrowRight aria-hidden="true" className="text-fg-subtle size-3.5" />
          </Link>
        </div>
      </article>
    </section>
  );
}
