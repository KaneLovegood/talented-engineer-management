'use client';

import { AlertCircle, Clock, Eye, GraduationCap, Sparkles } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import type {
  ActiveCycle,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import type { AdmissionCycle } from '@/features/admission-cycles/types/admission-cycle.types';
import { formatDate } from '@/lib/utils';

interface StudentOpenCycleCardProps {
  cycle: (AdmissionCycle | ActiveCycle) & { programName?: string; facultyName?: string };
  applications: StudentApplication[];
}

export function StudentOpenCycleCard({ cycle, applications }: StudentOpenCycleCardProps) {
  const matchingApp = applications.find((a) => a.cycleId.toLowerCase() === cycle.id.toLowerCase());
  const isAppSubmitted =
    matchingApp && matchingApp.status !== 'DRAFT' && matchingApp.status !== 'NEEDS_SUPPLEMENT';
  const isPromotionUrgent = cycle.type === 'PROMOTION' && !isAppSubmitted;

  return (
    <article
      className={`rounded-xl border bg-white p-5 transition-all sm:p-6 ${
        isPromotionUrgent
          ? 'border-red-200 bg-red-50/20 hover:border-red-300'
          : 'border-[#EAEAEA] hover:border-slate-300 hover:bg-[#FBFBFA]/60'
      }`}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Icon, Title & Meta */}
        <div className="flex min-w-0 flex-1 items-start gap-4">
          <div
            className={`hidden size-10 shrink-0 place-items-center rounded-lg border sm:grid ${
              isPromotionUrgent
                ? 'border-red-200 bg-red-50 text-red-600'
                : 'text-accent border-slate-200/80 bg-[#F7F6F3]'
            }`}
          >
            <GraduationCap className="size-5" />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-accent text-base font-semibold tracking-tight">{cycle.name}</h3>
              {isPromotionUrgent && (
                <span
                  title="Đợt xét lên lớp bắt buộc cho sinh viên chương trình. Bạn cần hoàn thành gấp!"
                  className="inline-flex cursor-help items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-600 shadow-2xs transition-all hover:bg-red-100"
                >
                  <AlertCircle className="size-3.5 text-red-600" />
                  Cần hoàn thành gấp
                </span>
              )}
            </div>

            <p className="text-xs font-normal text-slate-500">
              {cycle.programName || 'Chương trình Kỹ sư Tài năng'}
              {cycle.facultyName ? ` • ${cycle.facultyName}` : ''}
            </p>
          </div>
        </div>

        {/* Right: Key Info + Action Button */}
        <div className="flex shrink-0 flex-col gap-4 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:gap-6 lg:border-t-0 lg:border-l lg:border-slate-100 lg:pt-0 lg:pl-6">
          <div className="space-y-0.5">
            <span className="block text-[11px] font-medium text-slate-400">
              Thời gian nhận hồ sơ
            </span>
            <span className="flex items-center gap-1.5 font-mono text-xs text-slate-700">
              <Clock className="size-3.5 text-slate-400" />
              {formatDate(cycle.applicationStartAt)} – {formatDate(cycle.applicationEndAt)}
            </span>
          </div>

          {isAppSubmitted ? (
            <Link
              href={`/dashboard/applications?id=${encodeURIComponent(matchingApp.id || matchingApp.cycleId)}&cycleId=${encodeURIComponent(cycle.id)}`}
              className="shrink-0"
            >
              <Button
                variant="outline"
                className="border-accent/30 text-accent hover:bg-accent h-9 w-full rounded-lg px-4 text-xs font-semibold shadow-2xs hover:text-white sm:w-auto"
              >
                <Eye className="mr-1.5 size-3.5" />
                Xem hồ sơ
              </Button>
            </Link>
          ) : isPromotionUrgent ? (
            <Link
              href={`/dashboard/cycles?cycleId=${cycle.id}`}
              className="shrink-0"
              title="Đợt xét lên lớp - Cần hoàn thành gấp"
            >
              <Button className="h-9 w-full rounded-lg bg-red-600 px-4 text-xs font-semibold text-white shadow-2xs transition-all hover:bg-red-700 active:scale-[0.98] sm:w-auto">
                <Sparkles className="mr-1.5 size-3.5" />
                Nộp hồ sơ
              </Button>
            </Link>
          ) : (
            <Link href={`/dashboard/cycles?cycleId=${cycle.id}`} className="shrink-0">
              <Button className="bg-accent hover:bg-accent-strong h-9 w-full rounded-lg px-4 text-xs font-semibold text-white shadow-2xs transition-all active:scale-[0.98] sm:w-auto">
                <Eye className="mr-1.5 size-3.5" />
                Xem chi tiết
              </Button>
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
