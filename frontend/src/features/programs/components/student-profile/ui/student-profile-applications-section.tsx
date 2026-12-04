'use client';

import { ArrowUpRight, FileText, GraduationCap, ListChecks } from 'lucide-react';
import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { CycleFormBand } from '@/features/admission-cycles/components/shared/cycle-f-band';
import type { ClassStudentApplicationSummary } from '@/features/programs/types/programs.types';
import { cn } from '@/lib/utils';

import {
  formatApplicationDate,
  getApplicationStatusMeta,
  getCycleTypeLabel,
} from '../lib/student-profile-helpers';
import type { StudentDocumentTab } from './student-profile-info-sections';

interface StudentProfileApplicationsSectionProps {
  applications: ClassStudentApplicationSummary[];
  onOpenApplication: (applicationId: string, tab: StudentDocumentTab) => void;
}

/**
 * Lists all KSTN admission/evaluation applications submitted by the student,
 * with direct Google M3 action pills to inspect submitted criteria, application letter,
 * and study plan across desktop, tablet, and mobile.
 */
export function StudentProfileApplicationsSection({
  applications,
  onOpenApplication,
}: StudentProfileApplicationsSectionProps) {
  return (
    <CycleFormBand
      title="Tiêu chí & đơn đã nộp"
      caption="Đơn đăng ký, tiêu chí minh chứng và kế hoạch học tập theo từng đợt"
      badge={
        applications.length > 0 ? (
          <span className="bg-accent-soft text-accent inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold tabular-nums">
            {applications.length} hồ sơ
          </span>
        ) : undefined
      }
    >
      {applications.length === 0 ? (
        <div className="bg-drive-card/55 rounded-2xl px-5 py-8 text-center dark:bg-neutral-800/40">
          <p className="text-sm font-semibold text-slate-900 dark:text-neutral-100">
            Chưa có hồ sơ hoặc đơn đã nộp
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-neutral-400">
            Sinh viên chưa có đơn xét tuyển hoặc đánh giá định kỳ nào trong chương trình này.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {applications.map((app) => {
            const statusMeta = getApplicationStatusMeta(app.status, app.outcomeStatus);
            const cycleTypeLabel = getCycleTypeLabel(app.cycleType);
            const submittedLabel = formatApplicationDate(app.submittedAt);

            return (
              <article
                key={app.id}
                className="bg-drive-card/65 rounded-2xl p-4 sm:p-5 dark:bg-neutral-800/60"
              >
                {/* Header: Tên đợt + trạng thái + tổng điểm */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
                        {app.cycleName}
                      </h3>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                          statusMeta.badgeClass,
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn('size-1.5 shrink-0 rounded-full', statusMeta.dotClass)}
                        />
                        <span>{statusMeta.label}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-neutral-400">
                      <span>{cycleTypeLabel}</span>
                      {app.cycleAcademicYear ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Năm học {app.cycleAcademicYear}</span>
                        </>
                      ) : null}
                      {app.submissionMethod === 'PAPER' ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Hồ sơ giấy</span>
                        </>
                      ) : null}
                      {submittedLabel ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">Nộp lúc {submittedLabel}</span>
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Tổng điểm */}
                  <div className="flex items-baseline gap-1.5 self-start rounded-xl bg-white/85 px-3 py-1.5 sm:flex-col sm:items-end sm:gap-0 sm:bg-transparent sm:p-0 dark:bg-neutral-900/60 dark:sm:bg-transparent">
                    <span className="text-base font-bold text-slate-900 tabular-nums sm:text-lg dark:text-neutral-100">
                      {app.totalScore}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                      Tổng điểm{app.rank ? ` · Hạng #${app.rank}` : ''}
                    </span>
                  </div>
                </div>

                {/* Thanh nút mở trực tiếp Tiêu chí nộp, Đơn đăng ký, Kế hoạch học tập */}
                <div className="mt-4 flex flex-col gap-2 border-t border-slate-200/70 pt-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between dark:border-neutral-700/70">
                  <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:flex sm:flex-wrap sm:items-center">
                    <Button
                      type="button"
                      variant="drive-primary"
                      shape="pill"
                      size="pill-sm"
                      onClick={() => onOpenApplication(app.id, 'CRITERIA')}
                      className="h-9.5 w-full px-4 text-xs font-semibold sm:h-9 sm:w-auto"
                    >
                      <ListChecks className="size-4 shrink-0" aria-hidden="true" />
                      <span>
                        Xem tiêu chí nộp
                        {app.criteriaCount > 0 ? ` (${app.criteriaCount})` : ''}
                      </span>
                    </Button>

                    <Button
                      type="button"
                      variant="drive-outline"
                      shape="pill"
                      size="pill-sm"
                      onClick={() => onOpenApplication(app.id, 'LETTER')}
                      className="h-9.5 w-full bg-white px-4 text-xs font-semibold sm:h-9 sm:w-auto dark:bg-neutral-900/80"
                    >
                      <FileText className="size-4 shrink-0" aria-hidden="true" />
                      <span>Xem đơn đăng ký</span>
                    </Button>

                    {app.hasStudyPlan ? (
                      <Button
                        type="button"
                        variant="drive-outline"
                        shape="pill"
                        size="pill-sm"
                        onClick={() => onOpenApplication(app.id, 'STUDY_PLAN')}
                        className="h-9.5 w-full bg-white px-4 text-xs font-semibold min-[420px]:col-span-2 sm:col-span-1 sm:h-9 sm:w-auto dark:bg-neutral-900/80"
                      >
                        <GraduationCap className="size-4 shrink-0" aria-hidden="true" />
                        <span>Kế hoạch học tập</span>
                      </Button>
                    ) : null}
                  </div>

                  <Link
                    href={`/dashboard/admission-cycles/${app.cycleId}/applications/${app.id}`}
                    className="text-drive-blue hover:bg-accent-soft/50 inline-flex h-9 items-center justify-center gap-1 rounded-full px-3 text-xs font-semibold transition-colors sm:justify-start dark:text-blue-300"
                  >
                    <span>Chi tiết chấm điểm</span>
                    <ArrowUpRight className="size-3.5 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </CycleFormBand>
  );
}
