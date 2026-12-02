'use client';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { CycleProposalCandidate } from '@/features/admission-cycles/types/admission-cycle.types';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import type { ClassStudent } from '@/features/programs/types/programs.types';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';
import { cn } from '@/lib/utils';

import { formatStudentDate, getStudentEvaluationChipMeta } from '../lib/program-class-helpers';
import { ProgramClassStudentActions } from './program-class-student-actions';

interface ProgramClassStudentCardsProps {
  candidateByStudentCodeMap: Map<string, CycleProposalCandidate>;
  canManageStudents: boolean;
  hasOtherClasses: boolean;
  onEdit: (student: ClassStudent) => void;
  onInspect: (student: ClassStudent) => void;
  onMove: (student: ClassStudent) => void;
  onRemove: (student: ClassStudent) => void;
  page: number;
  pageLimit: number;
  students: ClassStudent[];
  viewMode: ViewMode;
}

/**
 * Symmetrical Google Drive M3 Student Cards (borderless tonal Drive style).
 * Always rendered on mobile (`< sm`), and on `sm+` when `viewMode === 'grid'`.
 */
export function ProgramClassStudentCards({
  candidateByStudentCodeMap,
  canManageStudents,
  hasOtherClasses,
  onEdit,
  onInspect,
  onMove,
  onRemove,
  page,
  pageLimit,
  students,
  viewMode,
}: ProgramClassStudentCardsProps) {
  return (
    <div
      className={cn(
        'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
        viewMode === 'list' ? 'sm:hidden' : '',
      )}
    >
      {students.map((student, idx) => {
        const stt = (page - 1) * pageLimit + idx + 1;
        const hasCandidate = candidateByStudentCodeMap.has(student.studentCode);
        const evalChip = getStudentEvaluationChipMeta(student.evaluationStatus);
        const dobLabel = formatStudentDate(student.dateOfBirth);

        return (
          <article
            key={student.id}
            role="button"
            tabIndex={0}
            onClick={(event) => {
              if (!shouldIgnoreCardActivation(event)) {
                onInspect(student);
              }
            }}
            onKeyDown={(event) => handleInteractiveCardKeyDown(event, () => onInspect(student))}
            className="group bg-drive-card hover:bg-drive-card-hover active:bg-drive-card-hover focus-visible:ring-accent/40 flex cursor-pointer flex-col justify-between rounded-2xl p-4 shadow-2xs transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 dark:active:bg-neutral-800"
          >
            <div>
              {/* Card Header: Avatar + Name + MSSV + Menu */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <StudentAvatar avatarUrl={student.avatarUrl} name={student.name} size="md" />
                  <div className="min-w-0 flex-1">
                    <h3
                      title={student.name}
                      className="group-hover:text-drive-blue truncate text-sm font-semibold text-slate-900 transition-colors dark:text-neutral-100 dark:group-hover:text-blue-300"
                    >
                      {student.name}
                    </h3>
                    <p className="mt-0.5 truncate font-mono text-xs text-slate-500 tabular-nums dark:text-neutral-400">
                      {student.studentCode}
                    </p>
                  </div>
                </div>

                <div className="-mt-1 -mr-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <ProgramClassStudentActions
                    student={student}
                    canManageStudents={canManageStudents}
                    hasCandidate={hasCandidate}
                    hasOtherClasses={hasOtherClasses}
                    showQuickActions={false}
                    onInspect={onInspect}
                    onEdit={onEdit}
                    onMove={onMove}
                    onRemove={onRemove}
                  />
                </div>
              </div>

              {/* Year + Evaluation Chips */}
              {(typeof student.currentKstnYear === 'number' || evalChip) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  {typeof student.currentKstnYear === 'number' ? (
                    <span className="inline-flex items-center rounded-full border border-slate-200/90 bg-slate-100/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      Năm {student.currentKstnYear}
                    </span>
                  ) : null}
                  {evalChip ? (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                        evalChip.badgeClass,
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn('size-1.5 shrink-0 rounded-full', evalChip.dotClass)}
                      />
                      <span>{evalChip.label}</span>
                    </span>
                  ) : null}
                </div>
              )}

              {/* Contact Metadata */}
              <div className="mt-3 space-y-2 border-t border-slate-200/60 pt-3 text-xs dark:border-neutral-700/60">
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium text-slate-400 dark:text-neutral-500">
                    Email
                  </span>
                  {student.institutionalEmail ? (
                    <span
                      title={student.institutionalEmail}
                      className="block truncate font-medium text-slate-700 dark:text-neutral-200"
                    >
                      {student.institutionalEmail}
                    </span>
                  ) : (
                    <span className="text-slate-400 italic dark:text-neutral-500">
                      Chưa công khai
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-slate-400 dark:text-neutral-500">
                      Số điện thoại
                    </span>
                    {student.phone ? (
                      <span className="block truncate font-medium text-slate-700 tabular-nums dark:text-neutral-200">
                        {student.phone}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic dark:text-neutral-500">
                        Chưa công khai
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-slate-400 dark:text-neutral-500">
                      Ngày sinh
                    </span>
                    {dobLabel ? (
                      <span className="block truncate font-medium text-slate-700 tabular-nums dark:text-neutral-200">
                        {dobLabel}
                      </span>
                    ) : (
                      <span className="text-slate-400 italic dark:text-neutral-500">
                        Chưa công khai
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Card Footer */}
            <div className="mt-3 flex items-center justify-between border-t border-slate-200/60 pt-2.5 text-xs dark:border-neutral-700/60">
              <span className="font-mono text-[11px] font-semibold text-slate-400 tabular-nums dark:text-neutral-500">
                #{stt}
              </span>
              <span className="text-drive-blue font-semibold group-hover:underline dark:text-blue-300">
                {hasCandidate ? 'Xem hồ sơ ứng viên' : 'Xem hồ sơ'}
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
