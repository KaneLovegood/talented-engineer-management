'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { DriveAddButton } from '@/components/ui/drive-add-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  MaterialAddIcon,
  MaterialContentCopyIcon,
  MaterialEventIcon,
  MaterialInfoIcon,
  MaterialMoreVertIcon,
  MaterialOpenInNewIcon,
  MaterialVisibilityIcon,
} from '@/components/ui/material-icons';
import { SimpleTooltip } from '@/components/ui/tooltip';
import { usePersistentViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import { getCycleStatusMeta } from '@/features/admission-cycles/components/admission-cycles-view/lib/admission-cycles-view-constants';
import {
  type AdmissionCycleStatus,
  type AdmissionCycleType,
  getReviewCycleTypeLabel,
} from '@/features/admission-cycles/types/admission-cycle.types';
import { ProgramClassesView } from '@/features/programs/components/program-detail/ui/program-classes-view';
import { ScrollDownHint } from '@/features/programs/components/program-detail/ui/scroll-down-hint';
import type { ProgramClass } from '@/features/programs/types/programs.types';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';
import { formatDateTime } from '@/lib/utils';

interface ProgramCycleSummary {
  academicYear?: string;
  applicationEndAt?: string | null;
  id: string;
  intakePaused?: boolean;
  name: string;
  quota?: number | null;
  roundNumber?: number;
  status?: AdmissionCycleStatus;
  type?: AdmissionCycleType;
}

interface ProgramSideSectionsProps {
  canCreateCycle: boolean;
  canManageClasses: boolean;
  classes: ProgramClass[];
  classesLoading: boolean;
  cyclesLoading: boolean;
  isEditing: boolean;
  isStudent: boolean;
  mismatchedClasses: Array<{ id: string; suggestedCode: string }>;
  onApplyClassSuggestion: (classId: string, suggestedCode: string) => void;
  onDeleteClass: (cls: ProgramClass) => void;
  onEditClass: (cls: ProgramClass) => void;
  onOpenAddClass: () => void;
  programCycles: ProgramCycleSummary[];
  programId: string;
}

// Khối Lớp học & Đợt xét duyệt chuẩn Google Workspace / Drive M3
export function ProgramSideSections({
  canCreateCycle,
  canManageClasses,
  classes,
  classesLoading,
  cyclesLoading,
  isEditing,
  isStudent,
  mismatchedClasses,
  onApplyClassSuggestion,
  onDeleteClass,
  onEditClass,
  onOpenAddClass,
  programCycles,
  programId,
}: ProgramSideSectionsProps) {
  const router = useRouter();
  const [viewMode, setViewMode] = usePersistentViewMode(
    'kstn_view_mode_program_detail_classes',
    'grid',
  );
  const [cycleViewMode, setCycleViewMode] = usePersistentViewMode(
    'kstn_view_mode_program_detail_cycles',
    'grid',
  );

  const handleCopyCycleLink = async (e: React.MouseEvent, cycleId: string) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      const origin = typeof window !== 'undefined' ? window.location.origin : '';
      const url = `${origin}/dashboard/admission-cycles/${cycleId}`;
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      toast.success('Đã sao chép liên kết đợt xét tuyển');
    } catch {
      toast.error('Không thể sao chép vào bộ nhớ tạm');
    }
  };

  const renderCycleMenu = (cycle: ProgramCycleSummary) => (
    <DropdownMenu>
      <DropdownMenuTrigger
        type="button"
        title="Tùy chọn thao tác"
        aria-label={`Tùy chọn cho đợt ${cycle.name}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
        className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 active:bg-slate-300 data-[popup-open]:bg-slate-200/80 data-[popup-open]:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white dark:data-[popup-open]:bg-neutral-700"
      >
        <MaterialMoreVertIcon className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="end" className="min-w-[190px]">
        <DropdownMenuItem
          onClick={(e) => {
            e.stopPropagation();
            router.push(`/dashboard/admission-cycles/${cycle.id}`);
          }}
        >
          <MaterialOpenInNewIcon className="size-4 text-slate-500" />
          <span>Xem chi tiết đợt xét tuyển</span>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={(e) => handleCopyCycleLink(e, cycle.id)}>
          <MaterialContentCopyIcon className="size-4 text-slate-500" />
          <span>Sao chép liên kết</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div id="program-side-sections" className="flex w-full scroll-mt-20 flex-col gap-6">
      {/* KHỐI 1: DANH SÁCH LỚP HỌC (Hairline band, không bao bởi khung viền ngoài) */}
      <section
        aria-labelledby="program-classes-heading"
        className="space-y-4 border-t border-slate-200/80 pt-5 dark:border-neutral-800"
      >
        {/* Thông báo sinh viên nếu chưa xếp lớp */}
        {isStudent && classes.length === 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 p-4 text-xs text-amber-900 shadow-2xs dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            <MaterialInfoIcon className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <p className="text-sm font-bold">Thông báo xếp lớp:</p>
              <p className="mt-1 leading-relaxed font-medium">
                Bạn đã trúng tuyển vào chương trình KSTN nhưng hiện chưa được xếp lớp. Vui lòng theo
                dõi thông báo từ Khoa.
              </p>
            </div>
          </div>
        )}

        {/* Header Danh sách lớp học */}
        <div className="flex items-center justify-between gap-3">
          <h2
            id="program-classes-heading"
            className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-neutral-100"
          >
            <span>Danh sách lớp học</span>
            <span
              title={`${classes.length} lớp học`}
              className="bg-accent-soft text-accent inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
            >
              {classes.length}
            </span>
          </h2>

          <div className="flex items-center gap-2.5">
            {canManageClasses && (
              <DriveAddButton
                label="Thêm lớp"
                tooltip="Tạo lớp học mới cho chương trình"
                onClick={onOpenAddClass}
              />
            )}
            <ViewModeSwitch
              label="Chế độ hiển thị lớp học"
              value={viewMode}
              onChange={setViewMode}
              className="hidden sm:flex"
            />
          </div>
        </div>

        {/* Nội dung danh sách lớp (Grid & List Mode) */}
        <ProgramClassesView
          canManageClasses={canManageClasses}
          classes={classes}
          classesLoading={classesLoading}
          isEditing={isEditing}
          isStudent={isStudent}
          mismatchedClasses={mismatchedClasses}
          onApplyClassSuggestion={onApplyClassSuggestion}
          onDeleteClass={onDeleteClass}
          onEditClass={onEditClass}
          onOpenAddClass={onOpenAddClass}
          programId={programId}
          viewMode={viewMode}
        />
      </section>

      {/* KHỐI 2: CÁC ĐỢT XÉT DUYỆT (Hairline band, không bao bởi khung viền ngoài) */}
      {!isEditing && (
        <section
          aria-labelledby="program-cycles-heading"
          className="space-y-4 border-t border-slate-200/80 pt-5 dark:border-neutral-800"
        >
          <div className="flex items-center justify-between gap-3">
            <h2
              id="program-cycles-heading"
              className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-neutral-100"
            >
              <span>Các đợt xét duyệt</span>
              <span
                title={`${programCycles.length} đợt xét tuyển`}
                className="bg-accent-soft text-accent inline-flex h-5 min-w-5 items-center justify-center rounded-full px-2 font-mono text-xs font-bold"
              >
                {programCycles.length}
              </span>
            </h2>

            <div className="flex items-center gap-2.5">
              {canCreateCycle && (
                <DriveAddButton
                  label="Thêm đợt"
                  tooltip="Thêm đợt xét tuyển mới"
                  href={`/dashboard/admission-cycles/new?programId=${programId}`}
                />
              )}
              <ViewModeSwitch
                label="Chế độ hiển thị đợt xét duyệt"
                value={cycleViewMode}
                onChange={setCycleViewMode}
                className="hidden sm:flex"
              />
            </div>
          </div>

          {cyclesLoading && (
            <div className="flex items-center justify-center py-10 text-sm font-medium text-slate-500">
              Đang tải danh sách đợt xét duyệt...
            </div>
          )}

          {!cyclesLoading && programCycles.length === 0 && (
            <div className="bg-drive-card/55 flex flex-col items-center justify-center rounded-2xl p-8 text-center sm:p-12 dark:bg-neutral-800/40">
              <div className="bg-drive-blue-container text-drive-blue mb-3 flex size-14 items-center justify-center rounded-2xl shadow-2xs">
                <MaterialEventIcon className="size-7" />
              </div>
              <p className="text-fg text-base font-bold">Chưa có đợt xét duyệt nào đang diễn ra</p>
              <p className="text-fg-muted mt-1 max-w-md text-xs leading-relaxed sm:text-sm">
                Tạo đợt xét tuyển mới để bắt đầu tiếp nhận hồ sơ xét tuyển sinh viên vào chương
                trình.
              </p>
              {canCreateCycle && (
                <Link
                  href={`/dashboard/admission-cycles/new?programId=${programId}`}
                  className="mt-4"
                >
                  <Button
                    variant="drive-primary"
                    shape="pill"
                    type="button"
                    size="sm"
                    className="h-9 px-4.5 text-xs font-semibold shadow-xs"
                  >
                    <MaterialAddIcon className="mr-1.5 size-4" /> Tạo đợt xét tuyển
                  </Button>
                </Link>
              )}
            </div>
          )}

          {/* Grid View: Luôn hiển thị trên mobile dạng thẻ, hoặc trên desktop khi cycleViewMode === 'grid' */}
          {!cyclesLoading && programCycles.length > 0 && (
            <div
              className={`grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
                cycleViewMode === 'list' ? 'sm:hidden' : ''
              }`}
            >
              {programCycles.map((cycle) => {
                const cycleDetailHref = `/dashboard/admission-cycles/${cycle.id}`;
                return (
                  <div
                    key={cycle.id}
                    role="link"
                    tabIndex={0}
                    onClick={(e) => {
                      if (!shouldIgnoreCardActivation(e)) {
                        router.push(cycleDetailHref);
                      }
                    }}
                    onKeyDown={(e) =>
                      handleInteractiveCardKeyDown(e, () => router.push(cycleDetailHref))
                    }
                    className="group bg-drive-card hover:bg-drive-card-hover active:bg-drive-card-hover focus-visible:ring-accent/40 flex cursor-pointer flex-col justify-between rounded-2xl p-4.5 shadow-2xs transition-all duration-200 outline-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 dark:active:bg-neutral-800"
                  >
                    {/* Header card đợt: Icon + Title + Subtitle + Menu 3 chấm chuẩn Google Drive */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <div className="text-accent flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-2xs dark:bg-neutral-700/70">
                          <MaterialEventIcon className="size-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p
                            className="group-hover:text-accent line-clamp-1 text-sm font-bold text-slate-900 transition-colors dark:text-neutral-100"
                            title={cycle.name}
                          >
                            {cycle.name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500 dark:text-neutral-400">
                            {cycle.academicYear ?? 'Hiện tại'}
                          </p>
                        </div>
                      </div>

                      {/* Nút menu 3 chấm phong cách Google Drive M3 */}
                      <div className="-mt-1 -mr-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {renderCycleMenu(cycle)}
                      </div>
                    </div>

                    {/* Hành động dưới đáy */}
                    <Link
                      href={cycleDetailHref}
                      onClick={(e) => e.stopPropagation()}
                      className="text-accent mt-3.5 flex items-center justify-between border-t border-slate-200/70 pt-2.5 text-xs font-semibold transition-colors dark:border-neutral-700/70"
                    >
                      <span className="group-hover:underline">Xem chi tiết đợt</span>
                      <MaterialOpenInNewIcon className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </Link>
                  </div>
                );
              })}
            </div>
          )}

          {/* List View: Chỉ hiển thị trên desktop khi cycleViewMode === 'list' */}
          {!cyclesLoading && programCycles.length > 0 && cycleViewMode === 'list' && (
            <div
              className="hidden overflow-x-auto sm:block"
              role="table"
              aria-label="Danh sách các đợt xét duyệt"
            >
              <div className="min-w-[680px]">
                <div
                  role="row"
                  className="table-header-brand grid grid-cols-[minmax(0,1fr)_160px_150px_140px] items-center gap-3 rounded-t-2xl border-b px-4 py-2.5 text-xs font-semibold select-none sm:text-sm"
                >
                  <div role="columnheader">Tên đợt</div>
                  <div role="columnheader">Loại đợt</div>
                  <div role="columnheader">Hạn nhận hồ sơ</div>
                  <div role="columnheader" className="pr-1 text-right">
                    Thao tác
                  </div>
                </div>
                <div className="w-full">
                  {programCycles.map((cycle) => {
                    const statusMeta = getCycleStatusMeta(
                      cycle.status ?? 'IN_PROGRESS',
                      cycle.intakePaused,
                    );
                    const isSupplementary = (cycle.roundNumber ?? 1) > 1;
                    const typeLabel = cycle.type
                      ? getReviewCycleTypeLabel(cycle.type)
                      : 'Tuyển đầu vào';
                    const formattedDeadline = cycle.applicationEndAt
                      ? formatDateTime(cycle.applicationEndAt)
                      : '';
                    const [deadlineTime, deadlineDate] = formattedDeadline.includes(' ')
                      ? formattedDeadline.split(' ')
                      : ['', formattedDeadline];
                    const cycleDetailHref = `/dashboard/admission-cycles/${cycle.id}`;

                    return (
                      <div
                        key={cycle.id}
                        role="row"
                        tabIndex={0}
                        onClick={(e) => {
                          if (!shouldIgnoreCardActivation(e)) {
                            router.push(cycleDetailHref);
                          }
                        }}
                        onKeyDown={(e) =>
                          handleInteractiveCardKeyDown(e, () => router.push(cycleDetailHref))
                        }
                        className="group grid min-h-12 cursor-pointer grid-cols-[minmax(0,1fr)_160px_150px_140px] items-center gap-3 border-b border-slate-200 px-4 py-2.5 text-sm text-slate-700 transition-colors duration-150 select-none hover:bg-slate-100 dark:border-neutral-800 dark:text-neutral-300 dark:hover:bg-neutral-800/70"
                      >
                        <div role="cell" className="min-w-0 pr-2">
                          <div className="flex items-start gap-2.5">
                            <div className="pt-1.5">
                              <SimpleTooltip content={statusMeta.label}>
                                <span
                                  className={`block size-2 shrink-0 rounded-full ${statusMeta.dotClass}`}
                                  aria-label={statusMeta.label}
                                />
                              </SimpleTooltip>
                            </div>
                            <div className="min-w-0 flex-1">
                              <div
                                className="group-hover:text-accent truncate text-xs font-semibold text-slate-900 transition-colors sm:text-sm dark:text-neutral-100"
                                title={cycle.name}
                              >
                                {cycle.name}
                              </div>
                              <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                                {cycle.quota
                                  ? `Chỉ tiêu: ${cycle.quota} sinh viên`
                                  : (cycle.academicYear ?? 'Chưa đặt chỉ tiêu')}
                              </div>
                            </div>
                          </div>
                        </div>

                        <div role="cell" className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 sm:text-sm dark:text-neutral-100">
                            {typeLabel}
                          </div>
                          <div className="truncate text-xs text-slate-500 dark:text-neutral-400">
                            Đợt {cycle.roundNumber ?? 1} {isSupplementary ? '(Bổ sung)' : ''}
                          </div>
                        </div>

                        <div role="cell" className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900 tabular-nums sm:text-sm dark:text-neutral-100">
                            {deadlineDate || (cycle.academicYear ?? 'Hiện tại')}
                          </div>
                          <div className="truncate text-xs text-slate-500 tabular-nums dark:text-neutral-400">
                            {deadlineDate ? deadlineTime : 'Năm học'}
                          </div>
                        </div>

                        <div role="cell" className="flex items-center justify-end gap-0.5 pr-1">
                          <div className="pointer-events-none flex items-center gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
                            <SimpleTooltip content="Xem chi tiết đợt">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  router.push(cycleDetailHref);
                                }}
                                aria-label="Xem chi tiết đợt"
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                              >
                                <MaterialVisibilityIcon className="size-4" />
                              </button>
                            </SimpleTooltip>
                            <SimpleTooltip content="Sao chép liên kết">
                              <button
                                type="button"
                                onClick={(e) => handleCopyCycleLink(e, cycle.id)}
                                aria-label="Sao chép liên kết đợt xét tuyển"
                                className="flex size-8 cursor-pointer items-center justify-center rounded-full text-slate-500 transition-colors hover:bg-slate-200/80 hover:text-slate-900 dark:text-neutral-400 dark:hover:bg-neutral-700 dark:hover:text-white"
                              >
                                <MaterialContentCopyIcon className="size-4" />
                              </button>
                            </SimpleTooltip>
                          </div>
                          {renderCycleMenu(cycle)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Gợi ý cuộn xuống động (Google Drive M3 floating scroll hint) */}
      <ScrollDownHint isEditing={isEditing} targetId="program-side-sections" />
    </div>
  );
}
