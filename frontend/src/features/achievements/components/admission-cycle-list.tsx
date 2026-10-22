'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertCircle, CalendarX2, Clock, GraduationCap } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';

import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { ApplicationSkeleton } from '@/components/ui/skeleton';
import { StudentApplicationStepper } from '@/features/achievements/components/student-application-stepper';
import {
  admissionCyclesQueryOptions,
  myApplicationsQueryOptions,
} from '@/features/achievements/hooks/achievements.queries';
import {
  blockedReasonMessage,
  deriveStudentApplicationState,
} from '@/features/achievements/lib/student-application-state';
import type {
  StudentAchievement,
  StudentApplication,
} from '@/features/achievements/types/achievement.types';
import { IntakePausedBadge } from '@/features/admission-cycles/components/admission-cycle-status-badge';
import { myProfileQueryOptions } from '@/features/programs/hooks/programs.queries';

interface AdmissionCycleListProps {
  achievements: StudentAchievement[];
  backButton?: React.ReactNode;
  onApplicationChanged: () => Promise<void>;
  selectedCycleId?: string | null;
  onSelectCycleId?: (id: string | null) => void;
}

export function AdmissionCycleList({
  achievements,
  backButton,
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
    'APPLY_STEPPER',
  );

  useEffect(() => {
    if (cycleIdParam) {
      setSelectedCycleId(cycleIdParam);
    }
  }, [cycleIdParam]);

  const cycles = cyclesQuery.data ?? [];
  const applications = applicationsQuery.data ?? [];
  // A cycle can hold several attempts. The card always shows the current one,
  // which is the highest attempt number, never whichever arrived last.
  const currentApplicationByCycleId = useMemo(() => {
    const current = new Map<string, StudentApplication>();
    for (const application of applications) {
      const known = current.get(application.cycleId);
      if (!known || application.attemptNumber > known.attemptNumber) {
        current.set(application.cycleId, application);
      }
    }
    return current;
  }, [applications]);

  const now = Date.now();
  // Sinh viên đang có lớp KSTN không thấy đợt đầu vào như cơ hội có thể nộp
  // (backend chặn); hiện banner giải thích, hồ sơ lịch sử vẫn xem được.
  const hasCurrentClassAssignment = applications.some((application) =>
    Boolean(application.enrollment?.classId),
  );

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
        backButton={
          backButton ?? (
            <BackButton
              onClick={() => setSelectedCycleId(null)}
              title="Quay lại danh sách đợt xét tuyển"
            />
          )
        }
        onApplicationChanged={onApplicationChanged}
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
      {hasCurrentClassAssignment && (
        <div
          role="note"
          className="rounded-xl border border-slate-300 bg-slate-100 p-4 text-xs leading-relaxed text-slate-700"
        >
          <strong className="font-bold text-slate-900">Bạn đang có lớp KSTN</strong> nên không thể
          nộp hồ sơ xét tuyển đầu vào. Hồ sơ lịch sử vẫn xem được ở mục Hồ sơ của tôi.
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <GraduationCap className="text-accent size-5" />
            Đợt xét tuyển ({cycles.length})
          </h2>
        </div>
      </div>

      <div className="grid gap-4">
        {cycles.map((cycle) => {
          const app = currentApplicationByCycleId.get(cycle.id) ?? null;
          const viewState = deriveStudentApplicationState({
            application: app,
            cycle,
            now,
            profileComplete: isProfileComplete,
          });
          const isRejected = viewState.mode === 'REJECTED';
          const isNeedsSupplement = viewState.mode === 'SUPPLEMENT';
          const hasDraft = viewState.mode === 'DRAFT';
          const isSubmitted = viewState.hasSubmittedSuccessfully;
          const isExpired = viewState.cycleClosed;
          const isIntakePaused = cycle.intakePaused === true && cycle.status === 'IN_PROGRESS';
          const blockedMessage =
            !isSubmitted && !hasDraft ? blockedReasonMessage(viewState.blockedReasonCode) : null;
          // Bỏ màn hình trung gian (tab xem tiêu chí): đưa sinh viên thẳng vào
          // form nộp hồ sơ (APPLY_STEPPER). Chỉ giữ tab tiêu chí khi form không
          // có gì để làm: đợt đã kết thúc mà chưa từng nộp, hoặc hồ sơ cá nhân
          // chưa đủ mà cũng chưa có bản nháp nào. Form nộp hồ sơ không còn nút
          // quay lại tab tiêu chí.
          const landsDirectlyInForm =
            isSubmitted ||
            isRejected ||
            isNeedsSupplement ||
            hasDraft ||
            (isProfileComplete && !isExpired);
          const entryTab: 'CRITERIA_INFO' | 'APPLY_STEPPER' = landsDirectlyInForm
            ? 'APPLY_STEPPER'
            : 'CRITERIA_INFO';

          return (
            <article
              key={cycle.id}
              onClick={() => {
                if (isSubmitted) {
                  router.push(
                    `/dashboard/applications?id=${encodeURIComponent(app?.id || cycle.id)}&cycleId=${encodeURIComponent(cycle.id)}`,
                  );
                  return;
                }
                setSelectedCycleId(cycle.id);
                setInitialStepperTab(entryTab);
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
                    {cycle.intakePaused && (
                      <div className="flex flex-wrap items-center gap-2">
                        <IntakePausedBadge />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="mt-2 text-lg font-bold text-slate-900">{cycle.name}</h3>
                      {cycle.type === 'PROMOTION' && !isSubmitted && !hasDraft && (
                        <span
                          title="Đợt xét lên lớp bắt buộc cho sinh viên chương trình. Bạn cần hoàn thành gấp!"
                          className="mt-2 inline-flex cursor-help items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-600 shadow-2xs transition-all hover:bg-red-100"
                        >
                          <AlertCircle className="size-3.5 text-red-600" />
                          Cần hoàn thành gấp
                        </span>
                      )}
                    </div>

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
                <div className="flex shrink-0 flex-col items-start gap-2 border-t border-slate-100 pt-3 sm:items-end lg:border-t-0 lg:pt-0">
                  {hasDraft ? (
                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                        <span className="size-1.5 rounded-full bg-amber-500" />
                        Bản nháp
                      </span>
                      {app?.lastSavedAt && (
                        <span className="text-[11px] text-slate-500">
                          Lưu lần cuối:{' '}
                          {new Intl.DateTimeFormat('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                          }).format(new Date(app.lastSavedAt))}
                        </span>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        className="bg-accent hover:bg-accent-strong mt-1 cursor-pointer text-white"
                      >
                        Tiếp tục hồ sơ
                      </Button>
                    </div>
                  ) : isSubmitted ? (
                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${viewState.statusPresentation.badgeClassName}`}
                      >
                        <span
                          className={`size-1.5 rounded-full ${viewState.statusPresentation.dotClassName}`}
                        />
                        {viewState.statusPresentation.label}
                      </span>
                      {app?.submittedAt && (
                        <span className="text-[11px] text-slate-500">
                          Ngày nộp:{' '}
                          {new Intl.DateTimeFormat('vi-VN', {
                            day: '2-digit',
                            month: '2-digit',
                            year: 'numeric',
                          }).format(new Date(app.submittedAt))}
                        </span>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          router.push(
                            `/dashboard/applications?id=${encodeURIComponent(app?.id || cycle.id)}&cycleId=${encodeURIComponent(cycle.id)}`,
                          );
                        }}
                        className="mt-1 cursor-pointer border-slate-300"
                      >
                        Xem hồ sơ
                      </Button>
                    </div>
                  ) : isRejected ? (
                    <div className="flex flex-col items-start gap-1 sm:items-end">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                        <span className="size-1.5 rounded-full bg-rose-500" />
                        {viewState.canReapply ? 'Cần chỉnh sửa' : 'Bị từ chối'}
                      </span>
                      {app?.decisionReason && (
                        <span
                          className="max-w-xs truncate text-[11px] text-rose-600"
                          title={app.decisionReason}
                        >
                          Lý do: {app.decisionReason}
                        </span>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={(e) => {
                          if (!viewState.canEdit) {
                            e.stopPropagation();
                            router.push(
                              `/dashboard/applications?id=${encodeURIComponent(app?.id || cycle.id)}&cycleId=${encodeURIComponent(cycle.id)}`,
                            );
                          }
                        }}
                        className="bg-accent hover:bg-accent-strong mt-1 cursor-pointer text-white"
                      >
                        {viewState.canEdit ? 'Chỉnh sửa hồ sơ' : 'Xem chi tiết'}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      title={
                        cycle.type === 'PROMOTION'
                          ? 'Đợt xét lên lớp - Cần hoàn thành gấp'
                          : undefined
                      }
                      className={
                        cycle.type === 'PROMOTION'
                          ? 'cursor-pointer bg-red-600 text-white shadow-2xs hover:bg-red-700'
                          : 'bg-accent hover:bg-accent-strong cursor-pointer text-white'
                      }
                    >
                      {cycle.type === 'PROMOTION'
                        ? 'Nộp hồ sơ'
                        : landsDirectlyInForm
                          ? 'Nộp hồ sơ'
                          : 'Xem tiêu chí'}
                    </Button>
                  )}
                  {blockedMessage && (
                    <span className="max-w-xs text-right text-[11px] leading-relaxed text-slate-500">
                      {blockedMessage}
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
