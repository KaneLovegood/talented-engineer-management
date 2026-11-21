'use client';

import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  Pencil,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';

import { Button, buttonVariants } from '@/components/ui/button';
import { IconTile } from '@/components/ui/drive-surface';
import { CycleOverviewLayout } from '@/features/admission-cycles/components/shared/cycle-overview-layout';
import { CycleScheduleCalendarCard } from '@/features/admission-cycles/components/shared/cycle-schedule-calendar-card';
import {
  type AdmissionCycleType,
  type CycleCreationOption,
  type CycleCriteriaVersionOption,
  REVIEW_CYCLE_TYPE_LABELS,
} from '@/features/admission-cycles/types/admission-cycle.types';
import type { TemplateLibraryItem } from '@/features/template-library/types/template-library.types';
import { useOpenChildWorkspaceTab } from '@/features/workspace-tabs/hooks/use-workspace-form-draft';
import { cn } from '@/lib/utils';

import { getScopeLabel, getSmartEligibleYear } from '../lib/cycle-create-utils';

const DAY_MS = 24 * 60 * 60 * 1000;

interface CycleCreateConfirmSectionProps {
  academicYear: string;
  admissionFormTemplates: TemplateLibraryItem[];
  allowPaperSubmission: boolean;
  applicationFormTemplateId: string;
  description: string;
  endDate: string;
  isEndBeforeStart: boolean;
  isRosterCycle: boolean;
  isStartInPast: boolean;
  isSubmitting: boolean;
  name: string;
  onCancel: () => void;
  onJumpToStep: (step: 1 | 2 | 3 | 4 | 5) => void;
  quota: string;
  rosterCount: number;
  selectedCriteria?: CycleCriteriaVersionOption;
  selectedProgram?: CycleCreationOption;
  sourceCycleId: string;
  startDate: string;
  studyPlanTemplateId: string;
  studyPlanTemplates: TemplateLibraryItem[];
  type: AdmissionCycleType;
}

/**
 * Final Step (Confirm) of the progressive Create flow.
 * Renders the EXACT same `CycleOverviewLayout` used by Detail View (`Thông tin đợt`),
 * paired with jump-to-question edit shortcuts and the final submit action bar.
 */
export function CycleCreateConfirmSection({
  academicYear,
  admissionFormTemplates,
  allowPaperSubmission,
  applicationFormTemplateId,
  description,
  endDate,
  isEndBeforeStart,
  isRosterCycle,
  isStartInPast,
  isSubmitting,
  name,
  onCancel,
  onJumpToStep,
  quota,
  rosterCount,
  selectedCriteria,
  selectedProgram,
  sourceCycleId,
  startDate,
  studyPlanTemplateId,
  studyPlanTemplates,
  type,
}: CycleCreateConfirmSectionProps) {
  const openChildTab = useOpenChildWorkspaceTab();

  const handleOpenChildTab = (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!event.ctrlKey && !event.metaKey && event.button === 0) {
      event.preventDefault();
      openChildTab(href);
    }
  };
  const durationDays = useMemo(() => {
    const startObj = startDate ? new Date(startDate) : null;
    const endObj = endDate ? new Date(endDate) : null;
    if (
      !startObj ||
      !endObj ||
      Number.isNaN(startObj.getTime()) ||
      Number.isNaN(endObj.getTime())
    ) {
      return null;
    }
    if (endObj.getTime() <= startObj.getTime()) {
      return null;
    }
    const startDayMs = new Date(
      startObj.getFullYear(),
      startObj.getMonth(),
      startObj.getDate(),
    ).getTime();
    const endDayMs = new Date(endObj.getFullYear(), endObj.getMonth(), endObj.getDate()).getTime();
    return Math.max(1, Math.round((endDayMs - startDayMs) / DAY_MS));
  }, [endDate, startDate]);

  const scheduleBadge = useMemo(() => {
    if (isEndBeforeStart) {
      return {
        className:
          'border-rose-200/90 bg-rose-50 text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/50 dark:text-rose-200',
        label: 'Lịch chưa hợp lệ',
      };
    }
    if (isStartInPast) {
      return {
        className:
          'border-amber-200/90 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200',
        label: 'Bắt đầu ở quá khứ',
      };
    }
    return {
      className:
        'bg-drive-blue-container text-drive-blue-on-container dark:bg-blue-950/70 dark:text-blue-200',
      label: durationDays ? `Tổng ${durationDays} ngày` : 'Bản nháp',
    };
  }, [durationDays, isEndBeforeStart, isStartInPast]);

  const eligibleYear = getSmartEligibleYear(selectedProgram);
  const roundNumber = selectedProgram?.nextRoundNumber ?? 1;
  const cycleScopeText = [
    academicYear,
    REVIEW_CYCLE_TYPE_LABELS[type],
    `Đợt ${roundNumber}${roundNumber > 1 ? ' (Bổ sung)' : ''}`,
    !isRosterCycle ? `Năm ${eligibleYear}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const selectedAdmissionTpl = admissionFormTemplates.find(
    (t) => t.id === applicationFormTemplateId,
  );
  const selectedStudyPlanTpl = studyPlanTemplates.find((t) => t.id === studyPlanTemplateId);

  const canSubmit = Boolean(
    selectedProgram &&
    selectedCriteria &&
    name.trim() &&
    !isStartInPast &&
    !isEndBeforeStart &&
    (!sourceCycleId || rosterCount > 0),
  );

  const renderEditJump = (step: 1 | 2 | 3 | 4 | 5, label: string) => (
    <button
      type="button"
      onClick={() => onJumpToStep(step)}
      className="text-drive-blue hover:bg-drive-blue-container/60 inline-flex h-7 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold transition-colors dark:text-blue-300 dark:hover:bg-blue-950/60"
    >
      <Pencil className="size-3" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );

  return (
    <section
      id="create-step-6"
      aria-labelledby="create-step-6-title"
      className="animate-in fade-in-0 slide-in-from-bottom-6 zoom-in-[0.985] scroll-mt-6 rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs duration-300 ease-out motion-reduce:animate-none sm:p-6 dark:border-neutral-800 dark:bg-neutral-900"
    >
      {/* Confirm Banner Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-4 dark:border-neutral-800">
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            <CheckCircle2 className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2
              id="create-step-6-title"
              className="text-base font-bold text-slate-900 sm:text-lg dark:text-neutral-100"
            >
              Xác nhận thông tin đợt trước khi tạo
            </h2>
            <p className="text-xs text-slate-500 dark:text-neutral-400">
              Giao diện này cũng chính là trang xem chi tiết đợt sau khi tạo. Nhấn &quot;Sửa&quot; ở
              bất kỳ mục nào để điều chỉnh lại.
            </p>
          </div>
        </div>
      </div>

      {/* Exact Shared View Layout */}
      <CycleOverviewLayout
        heroSlot={
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <h3 className="min-w-0 truncate text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-neutral-100">
                {name.trim() || 'Chưa đặt tên đợt'}
              </h3>
              {renderEditJump(5, 'Sửa tên')}
            </div>

            <span className="inline-flex h-8 shrink-0 items-center gap-1.5 self-start rounded-full border border-amber-200/90 bg-amber-50 px-3 text-xs font-semibold text-amber-800 sm:self-center dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-500" />
              <span>Bản nháp</span>
            </span>
          </div>
        }
        programCardProps={{
          cycleScopeText,
          headerActionSlot: renderEditJump(1, 'Sửa'),
          programCode: selectedProgram?.entryCohortCode ?? null,
          programName: selectedProgram?.name ?? 'Chưa chọn chương trình',
          quotaLabel: !isRosterCycle
            ? quota
              ? `${quota} sinh viên`
              : 'Không giới hạn'
            : sourceCycleId
              ? `${rosterCount} sinh viên bổ sung`
              : null,
          submissionMethodLabel: allowPaperSubmission ? 'Trực tuyến & bản giấy' : 'Chỉ trực tuyến',
        }}
        scheduleCardSlot={
          <CycleScheduleCalendarCard
            mode="view"
            cycleName={name.trim() || undefined}
            startDate={startDate}
            endDate={endDate}
            badgeLabel={scheduleBadge.label}
            badgeClassName={scheduleBadge.className}
            headerActionSlot={renderEditJump(4, 'Sửa')}
          />
        }
        criteriaHeaderActionSlot={renderEditJump(3, 'Sửa')}
        criteriaSlot={
          selectedCriteria ? (
            <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200/75 bg-white p-3.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-4.5 dark:border-neutral-800 dark:bg-neutral-900">
              <div className="flex min-w-0 items-center gap-3">
                <IconTile className="size-9 rounded-xl">
                  <BookOpenCheck className="size-4.5" />
                </IconTile>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900 sm:text-base dark:text-neutral-100">
                    {selectedCriteria.name}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500 sm:text-sm dark:text-neutral-400">
                    Phiên bản v{selectedCriteria.versionNumber} · {selectedCriteria.criterionCount}{' '}
                    tiêu chí · {getScopeLabel(selectedCriteria.publicationScope)}
                  </p>
                </div>
              </div>

              <Link
                href={`/dashboard/scoring?action=manage&ruleSetId=${selectedCriteria.scoringRuleSetId}&versionId=${selectedCriteria.id}`}
                onClick={handleOpenChildTab(
                  `/dashboard/scoring?action=manage&ruleSetId=${selectedCriteria.scoringRuleSetId}&versionId=${selectedCriteria.id}`,
                )}
                className={cn(
                  buttonVariants({ variant: 'drive-tonal', shape: 'pill' }),
                  'h-8 self-start px-3 text-xs font-semibold sm:self-center',
                )}
              >
                <span>Đi đến</span>
                <ExternalLink className="size-3.5" />
              </Link>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <span className="flex items-center gap-2 font-medium">
                <AlertCircle className="size-4 shrink-0 text-amber-600" />
                <span>Chưa chọn bộ tiêu chí phù hợp. Vui lòng quay lại Câu 3 để chọn.</span>
              </span>
              {renderEditJump(3, 'Chọn ngay')}
            </div>
          )
        }
        templatesSummarySlot={
          !isRosterCycle ? (
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-neutral-400">
                  Biểu mẫu đính kèm
                </h3>
                {renderEditJump(5, 'Sửa')}
              </div>
              <dl className="mt-2 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200/75 bg-white px-3.5 py-2.5 dark:border-neutral-800 dark:bg-neutral-900">
                  <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">
                    Mẫu đơn xét tuyển
                  </dt>
                  <dd className="mt-0.5 font-semibold text-slate-800 dark:text-neutral-200">
                    {selectedAdmissionTpl?.name ?? 'Dùng mẫu mặc định'}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200/75 bg-white px-3.5 py-2.5 dark:border-neutral-800 dark:bg-neutral-900">
                  <dt className="text-[10.5px] font-medium text-slate-400 dark:text-neutral-500">
                    Mẫu kế hoạch học tập
                  </dt>
                  <dd className="mt-0.5 font-semibold text-slate-800 dark:text-neutral-200">
                    {selectedStudyPlanTpl?.name ?? 'Dùng mẫu kế hoạch hiện tại'}
                  </dd>
                </div>
              </dl>
            </div>
          ) : undefined
        }
        descriptionHeaderActionSlot={renderEditJump(5, 'Sửa')}
        description={description}
      />

      {/* Final Submit Action Bar */}
      <div className="mt-5 flex flex-col-reverse gap-2.5 border-t border-slate-200/80 pt-4 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800">
        <p className="text-xs text-slate-500 dark:text-neutral-400">
          {canSubmit
            ? 'Đợt mới sẽ được tạo ở trạng thái Bản nháp; bạn có thể kích hoạt ngay sau khi tạo.'
            : 'Vui lòng hoàn tất đủ các mục bắt buộc trước khi tạo đợt.'}
        </p>

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="drive-outline"
            shape="pill"
            disabled={isSubmitting}
            onClick={onCancel}
            className="h-10 px-5 text-sm font-semibold"
          >
            Hủy
          </Button>
          <Button
            type="submit"
            variant="drive-primary"
            shape="pill"
            disabled={isSubmitting || !canSubmit}
            className="h-10 px-6 text-sm font-semibold shadow-xs"
          >
            {isSubmitting && <LoaderCircle className="mr-2 size-4 animate-spin" />}
            {isSubmitting ? 'Đang tạo...' : 'Tạo đợt xét duyệt'}
          </Button>
        </div>
      </div>
    </section>
  );
}
