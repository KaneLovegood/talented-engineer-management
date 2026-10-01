'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarX2, Clock, Eye, GraduationCap } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  admissionCyclesQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import type { StudentAchievement } from '@/features/achievements/types/achievement.types';
import { IntakePausedBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';

interface AdmissionCycleListProps {
  achievements: StudentAchievement[];
  onApplicationChanged: () => Promise<void>;
  selectedCycleId?: string | null;
  onSelectCycleId?: (id: string | null) => void;
}

export function AdmissionCycleList({
  achievements,
  onApplicationChanged,
  selectedCycleId: externalSelectedCycleId,
  onSelectCycleId,
}: AdmissionCycleListProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const cycleIdParam = searchParams.get('cycleId');

  const cyclesQuery = useQuery(admissionCyclesQueryOptions());
  const applicationsQuery = useQuery(myApplicationsQueryOptions());
  const profileQuery = useQuery(myProfileQueryOptions(true));
  const isProfileComplete = Boolean(
    profileQuery.data?.phone?.trim() &&
    profileQuery.data?.dateOfBirth?.trim() &&
    profileQuery.data?.className?.trim(),
  );

  const [internalSelectedCycleId, setInternalSelectedCycleId] = useState<string | null>(
    cycleIdParam,
  );
  const selectedCycleId =
    externalSelectedCycleId !== undefined ? externalSelectedCycleId : internalSelectedCycleId;
  const setSelectedCycleId = onSelectCycleId ?? setInternalSelectedCycleId;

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
      <div className="flex flex-1 flex-col space-y-6">
        {/* Main notice banner */}
        <section
          aria-labelledby="active-cycle-empty-title"
          className="flex flex-1 flex-col items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs"
        >
          <div className="text-accent mx-auto flex size-16 items-center justify-center rounded-2xl bg-blue-50 ring-8 ring-blue-50/50">
            <CalendarX2 className="text-accent size-8" />
          </div>
          <h3 id="active-cycle-empty-title" className="mt-4 text-lg font-bold text-slate-900">
            Hiện tại chưa có đợt xét tuyển KSTN nào đang mở
          </h3>
          <p className="mx-auto mt-1.5 max-w-xl text-xs leading-relaxed text-slate-600 sm:text-sm">
            Hệ thống xét tuyển lớp Kỹ sư Tài năng theo từng đợt được công bố bởi Nhà trường và Khoa.
            Khi đợt tuyển sinh mở, sinh viên có thể đăng ký trực tuyến, nộp minh chứng và theo dõi
            tiến độ xét duyệt trực tiếp tại đây.
          </p>
        </section>

        {/* Steps / Guidance Preview */}
        <div className="grid shrink-0 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="bg-accent flex size-7 items-center justify-center rounded-lg text-xs font-bold text-white">
                1
              </span>
              <h4 className="text-sm font-bold text-slate-900">Chuẩn bị thành tích</h4>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
              Chủ động khai báo trước các chứng chỉ ngoại ngữ, giải thưởng học thuật, nghiên cứu
              khoa học tại mục <strong>Quản lý thành tích cá nhân</strong>.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="bg-accent flex size-7 items-center justify-center rounded-lg text-xs font-bold text-white">
                2
              </span>
              <h4 className="text-sm font-bold text-slate-900">Theo dõi đợt mở</h4>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
              Khi Khoa công bố kế hoạch tuyển sinh theo niên khóa, đợt xét tuyển tương ứng cho ngành
              của bạn sẽ xuất hiện cùng danh sách tiêu chí.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-3">
              <span className="bg-accent flex size-7 items-center justify-center rounded-lg text-xs font-bold text-white">
                3
              </span>
              <h4 className="text-sm font-bold text-slate-900">Nộp hồ sơ</h4>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
              Chọn đợt tuyển sinh, đính kèm các minh chứng hợp lệ và theo dõi tiến độ chấm điểm, xếp
              hạng từ Hội đồng xét tuyển.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 3. Khi có danh sách đợt xét tuyển
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <GraduationCap className="text-accent size-5" />
            Đợt xét tuyển ({cycles.length})
          </h2>
          <p className="text-xs text-slate-500">
            Các đợt đang mở dành cho bạn: tuyển đầu vào, xét lên lớp và hoàn thành chương trình. Hãy
            chọn đợt để xem tiêu chí và khai báo hồ sơ.
          </p>
        </div>
      </div>

      <div className="grid gap-4">
        {cycles.map((cycle) => {
          const app = appByCycleId.get(cycle.id);
          const isEnded = cycle.status === 'ENDED';
          const isExpired = isEnded || now > new Date(cycle.applicationEndAt).getTime();
          const isIntakePaused = Boolean(cycle.intakePaused && cycle.status === 'IN_PROGRESS');
          const isNeedsSupplement = app?.status === 'NEEDS_SUPPLEMENT';
          const isRejected = app?.status === 'REJECTED' || app?.result === 'NOT_ADMITTED';
          // A promotion/completion roster row starts as AWAITING_SUBMISSION and is
          // still waiting on the student, exactly like an admission draft.
          const hasDraft = Boolean(
            app && (app.status === 'DRAFT' || app.status === 'AWAITING_SUBMISSION'),
          );
          const isSubmitted = Boolean(app && !hasDraft && !isNeedsSupplement && !isRejected);
          const isSupplementary = cycle.roundNumber > 1;

          return (
            <article
              key={cycle.id}
              onClick={() => {
                if (isSubmitted && app) {
                  const appId = app.id || app.cycleId || cycle.id;
                  router.push(`/dashboard/applications?id=${appId}&cycleId=${cycle.id}`);
                  return;
                }
                setSelectedCycleId(cycle.id);
                setInitialStepperTab(
                  isRejected || isSubmitted || isNeedsSupplement
                    ? 'APPLY_STEPPER'
                    : 'CRITERIA_INFO',
                );
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="group border-accent/20 hover:border-accent/40 from-surface via-surface to-accent-soft/20 relative cursor-pointer overflow-hidden rounded-2xl border bg-gradient-to-br p-5 shadow-sm transition-all duration-200 hover:shadow-md sm:p-6"
            >
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <div className="border-accent/20 bg-accent-soft text-accent grid size-12 shrink-0 place-items-center rounded-2xl border shadow-2xs">
                    <GraduationCap className="size-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="border-accent/30 bg-accent-soft/80 text-accent rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-bold">
                        {cycle.scoringRuleSet.code}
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
                      {isIntakePaused && <IntakePausedBadge />}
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
                          ? 'Đã kết thúc'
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
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end border-t border-slate-100 pt-3 lg:border-t-0 lg:pt-0">
                  <Button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isSubmitted && app) {
                        const appId = app.id || app.cycleId || cycle.id;
                        router.push(`/dashboard/applications?id=${appId}&cycleId=${cycle.id}`);
                        return;
                      }
                      setSelectedCycleId(cycle.id);
                      setInitialStepperTab(
                        isRejected || isSubmitted || isNeedsSupplement
                          ? 'APPLY_STEPPER'
                          : 'CRITERIA_INFO',
                      );
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="border-accent/40 text-accent group-hover:border-accent group-hover:bg-accent hover:border-accent hover:bg-accent h-10 cursor-pointer border bg-white font-semibold shadow-2xs transition-all group-hover:text-white hover:text-white"
                  >
                    <Eye className="mr-1.5 size-4" />
                    {isExpired
                      ? isSubmitted || isRejected
                        ? 'Xem kết quả hồ sơ'
                        : 'Xem thông tin đợt xét tuyển'
                      : isNeedsSupplement
                        ? 'Bổ sung hồ sơ ngay'
                        : isRejected
                          ? 'Xem kết quả hồ sơ'
                          : isSubmitted
                            ? 'Xem hồ sơ đã nộp'
                            : isIntakePaused
                              ? hasDraft
                                ? 'Tiếp tục soạn nháp (Tạm dừng nộp)'
                                : 'Xem thông tin đợt (Tạm dừng nộp)'
                              : hasDraft
                                ? isProfileComplete
                                  ? 'Tiếp tục soạn hồ sơ'
                                  : 'Xem thông tin đợt xét tuyển'
                                : isProfileComplete
                                  ? 'Xem thông tin & Nộp hồ sơ'
                                  : 'Xem thông tin đợt xét tuyển'}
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
