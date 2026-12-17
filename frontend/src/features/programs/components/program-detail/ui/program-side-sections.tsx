'use client';

import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import { DriveAddButton } from '@/components/ui/drive-add-button';
import { MaterialInfoIcon } from '@/components/ui/material-icons';
import { usePersistentViewMode, ViewModeSwitch } from '@/components/ui/view-mode-switch';
import { ProgramClassesView } from '@/features/programs/components/program-detail/ui/program-classes-view';
import {
  ProgramCyclesSection,
  type ProgramCycleSummary,
} from '@/features/programs/components/program-detail/ui/program-cycles-section';
import { ScrollDownHint } from '@/features/programs/components/program-detail/ui/scroll-down-hint';
import type { ProgramClass } from '@/features/programs/types/programs.types';

interface ProgramSideSectionsProps {
  canCreateCycle: boolean;
  canManageClasses: boolean;
  canViewCycleHistory: boolean;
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
  canViewCycleHistory,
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
  const [viewMode, setViewMode] = usePersistentViewMode(
    'kstn_view_mode_program_detail_classes',
    'grid',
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
          <DismissibleNotice
            role="status"
            dismissKey={programId}
            className="flex items-start gap-3 rounded-2xl border border-amber-300/80 bg-amber-50/90 p-4 text-xs text-amber-900 shadow-2xs dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
          >
            <MaterialInfoIcon className="mt-0.5 size-5 shrink-0 text-amber-700 dark:text-amber-300" />
            <div>
              <p className="text-sm font-bold">Thông báo xếp lớp:</p>
              <p className="mt-1 leading-relaxed font-medium">
                Bạn đã trúng tuyển vào chương trình KSTN nhưng hiện chưa được xếp lớp. Vui lòng theo
                dõi thông báo từ Khoa.
              </p>
            </div>
          </DismissibleNotice>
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

      {!isEditing && (
        <ProgramCyclesSection
          key={programId}
          canCreateCycle={canCreateCycle}
          canViewCycleHistory={canViewCycleHistory}
          cyclesLoading={cyclesLoading}
          programCycles={programCycles}
          programId={programId}
        />
      )}

      {/* Gợi ý cuộn xuống động (Google Drive M3 floating scroll hint) */}
      <ScrollDownHint isEditing={isEditing} targetId="program-side-sections" />
    </div>
  );
}
