'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarX2, Clock, Eye, FileText, GraduationCap } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  admissionCyclesQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type { StudentAchievement } from '@/features/achievements/types/achievement.types';

interface AdmissionCycleListProps {
  achievements: StudentAchievement[];
  onApplicationChanged: () => Promise<void>;
}

export function AdmissionCycleList({
  achievements,
  onApplicationChanged,
}: AdmissionCycleListProps) {
  const searchParams = useSearchParams();
  const cycleIdParam = searchParams.get('cycleId');

  const cyclesQuery = useQuery(admissionCyclesQueryOptions());
  const applicationsQuery = useQuery(myApplicationsQueryOptions());

  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(cycleIdParam);
  const [initialStepperTab, setInitialStepperTab] = useState<'CRITERIA_INFO' | 'APPLY_STEPPER'>(
    'CRITERIA_INFO',
  );

  useEffect(() => {
    if (cycleIdParam) {
      setSelectedCycleId(cycleIdParam);
    }
  }, [cycleIdParam]);

  const cycles = cyclesQuery.data ?? [];
  const applications = applicationsQuery.data ?? [];
  const appByCycleId = useMemo(
    () => new Map(applications.map((app) => [app.cycleId, app])),
    [applications],
  );

  const now = Date.now();

  if (cyclesQuery.isLoading) {
    return <ApplicationSkeleton />;
  }

  // 1. Khi đang chọn xem chi tiết / nộp hồ sơ đợt xét tuyển -> Hiển thị toàn trang
  if (selectedCycleId) {
    return (
      <StudentApplicationStepper
        cycleId={selectedCycleId}
        achievements={achievements}
        initialTab={initialStepperTab}
        onApplicationChanged={onApplicationChanged}
        onClose={() => {
          setSelectedCycleId(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />
    );
  }

  // 2. Khi không có đợt xét tuyển nào
  if (cycles.length === 0) {
    return (
      <section
        aria-labelledby="active-cycle-empty-title"
        className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-7 text-center shadow-xs"
      >
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <CalendarX2 className="size-7" />
        </div>
        <h3 id="active-cycle-empty-title" className="mt-3.5 text-base font-bold text-slate-900">
          Hiện tại không có đợt xét tuyển nào
        </h3>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
          Khi Khoa hoặc Nhà trường mở đợt xét tuyển mới cho ngành học của bạn, thông tin đợt xét
          tuyển và các tiêu chí đánh giá sẽ hiển thị tại đây để bạn đăng ký.
        </p>
      </section>
    );
  }

  // 3. Khi có danh sách đợt xét tuyển
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <GraduationCap className="size-5 text-[#002b6b]" />
            Đợt xét tuyển Kỹ sư tài năng ({cycles.length})
          </h2>
          <p className="text-xs text-slate-500">
            Các đợt xét tuyển đang mở dành cho ngành học của bạn. Hãy chọn đợt để xem tiêu chí và
            nộp hồ sơ.
          </p>
        </div>
      </div>

      <div className="grid gap-4">
        {cycles.map((cycle) => {
          const app = appByCycleId.get(cycle.id);
          const isExpired = now > new Date(cycle.applicationEndAt).getTime();
          const isNeedsSupplement = app?.status === 'NEEDS_SUPPLEMENT';
          const isRejected = app?.status === 'REJECTED' || app?.result === 'NOT_ADMITTED';
          const hasDraft = Boolean(app && app.status === 'DRAFT');
          const isSubmitted = Boolean(app && !hasDraft && !isNeedsSupplement && !isRejected);
          const mandatoryCount = cycle.criteria.filter((c) => c.isMandatory).length;
          const isSupplementary = cycle.roundNumber > 1;

          return (
            <article
              key={cycle.id}
              onClick={() => {
                setSelectedCycleId(cycle.id);
                setInitialStepperTab(
                  isRejected || isSubmitted || isNeedsSupplement
                    ? 'APPLY_STEPPER'
                    : 'CRITERIA_INFO',
                );
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group relative cursor-pointer overflow-hidden rounded-2xl border border-[#395ca5]/20 bg-gradient-to-br from-white via-white to-[#f0f4fd] p-5 shadow-[0_2px_12px_rgba(0,43,107,0.04)] transition-all duration-200 hover:border-[#002b6b]/40 hover:shadow-md sm:p-6"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[#395ca5]/20 bg-[#e9efff] text-[#002b6b] shadow-2xs">
                    <GraduationCap className="size-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-[#395ca5]/30 bg-[#e9efff]/80 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#002b6b]">
                        {cycle.scoringRuleSet.code}
                      </span>
                      <span className="rounded-md border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {cycle.scoringRuleSet.versionCode}
                      </span>
                      <span
                        className={`rounded-md px-2.5 py-0.5 text-[11px] font-bold ${
                          isSupplementary
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        Đợt {cycle.roundNumber} {isSupplementary ? '(Bổ sung)' : ''}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isExpired
                            ? 'border border-rose-200 bg-rose-50 text-rose-700'
                            : isNeedsSupplement
                              ? 'border border-orange-300 bg-orange-50 text-orange-700'
                              : isRejected
                                ? 'border border-rose-200 bg-rose-50 text-rose-700'
                                : isSubmitted
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                  : hasDraft
                                    ? 'border border-amber-200 bg-amber-50 text-amber-700'
                                    : 'border border-blue-200 bg-blue-50 text-blue-700'
                        }`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${
                            isExpired
                              ? 'bg-rose-500'
                              : isNeedsSupplement
                                ? 'animate-pulse bg-orange-500'
                                : isRejected
                                  ? 'bg-rose-500'
                                  : isSubmitted
                                    ? 'bg-emerald-500'
                                    : hasDraft
                                      ? 'bg-amber-500'
                                      : 'animate-pulse bg-blue-500'
                          }`}
                        />
                        {isExpired
                          ? 'Đã hết hạn'
                          : isNeedsSupplement
                            ? 'Cần bổ sung hồ sơ'
                            : isRejected
                              ? 'Hồ sơ không đạt'
                              : isSubmitted
                                ? 'Đã nộp hồ sơ'
                                : hasDraft
                                  ? 'Đang soạn nháp'
                                  : 'Đang nhận hồ sơ'}
                      </span>
                    </div>

                    <h3 className="mt-2 text-lg font-bold text-slate-900">{cycle.name}</h3>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Clock className="size-3.5 text-slate-400" />
                        <span>
                          Hạn nộp:{' '}
                          <strong className="font-semibold text-slate-800">
                            {new Intl.DateTimeFormat('vi-VN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            }).format(new Date(cycle.applicationEndAt))}
                          </strong>
                        </span>
                      </div>
                      <span className="text-slate-300">•</span>
                      <div className="flex items-center gap-1.5">
                        <FileText className="size-3.5 text-slate-400" />
                        <span>
                          {cycle.criteria.length} tiêu chí ({mandatoryCount} bắt buộc)
                        </span>
                      </div>
                      {cycle.allowPaperSubmission && (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="font-semibold text-emerald-700">
                            ✓ Cho phép nộp đơn giấy tại Khoa
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">
                  <Button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedCycleId(cycle.id);
                      setInitialStepperTab(
                        isRejected || isSubmitted || isNeedsSupplement
                          ? 'APPLY_STEPPER'
                          : 'CRITERIA_INFO',
                      );
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="h-10 cursor-pointer border border-[#002b6b]/40 bg-white font-semibold text-[#002b6b] shadow-2xs transition-all group-hover:border-[#002b6b] group-hover:bg-[#002b6b] group-hover:text-white hover:border-[#002b6b] hover:bg-[#002b6b] hover:text-white"
                  >
                    <Eye className="mr-1.5 size-4" />
                    {isNeedsSupplement
                      ? 'Bổ sung hồ sơ ngay'
                      : isRejected
                        ? 'Xem kết quả hồ sơ'
                        : isSubmitted
                          ? 'Xem hồ sơ đã nộp'
                          : hasDraft
                            ? 'Tiếp tục soạn hồ sơ'
                            : 'Xem thông tin & Nộp hồ sơ'}
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
