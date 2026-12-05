'use client';

import { Building2, Calendar, Phone } from 'lucide-react';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import { formatStudentCohort } from '@/features/departments/components/major-students-table';
import type { Student } from '@/features/departments/types/departments.types';
import { StudentAvatar } from '@/features/programs/components/student-avatar';
import { handleInteractiveCardKeyDown, shouldIgnoreCardActivation } from '@/lib/interactive-card';

import {
  formatStudentDob,
  getStudentStatusMeta,
  resolveStudentUnitDisplay,
} from '../lib/students-view-constants';
import { MajorStudentsActionMenu } from './major-students-action-menu';

interface MajorStudentsGridModeProps {
  canDeleteStudent: (student: Student) => boolean;
  canEditStudent: (student: Student) => boolean;
  facultyNameMap: Map<string, string>;
  majorNameMap: Map<string, string>;
  onDelete: (student: Student) => void;
  onEdit: (student: Student) => void;
  onView: (student: Student) => void;
  students: Student[];
  viewMode: ViewMode;
}

export function MajorStudentsGridMode({
  canDeleteStudent,
  canEditStudent,
  facultyNameMap,
  majorNameMap,
  onDelete,
  onEdit,
  onView,
  students,
  viewMode,
}: MajorStudentsGridModeProps) {
  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {students.map((student) => {
          const statusMeta = getStudentStatusMeta(student.status);
          const cohortLabel = formatStudentCohort(student);
          const unit = resolveStudentUnitDisplay(student, facultyNameMap, majorNameMap);
          const dobLabel = formatStudentDob(student.dateOfBirth);
          const canEdit = canEditStudent(student);
          const canDelete = canDeleteStudent(student);

          return (
            <div
              key={student.id}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                if (!shouldIgnoreCardActivation(event)) {
                  onView(student);
                }
              }}
              onKeyDown={(event) => handleInteractiveCardKeyDown(event, () => onView(student))}
              className="group bg-drive-card hover:bg-drive-card-hover active:bg-drive-card-hover focus-visible:ring-accent/40 flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 dark:active:bg-neutral-800"
            >
              <div>
                {/* Header thẻ: Avatar + MSSV + Menu 3 chấm */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <StudentAvatar
                      avatarUrl={student.avatarUrl}
                      name={student.fullName}
                      size="md"
                    />
                    <div className="min-w-0">
                      <span className="block truncate font-mono text-xs font-semibold text-slate-700 tabular-nums dark:text-neutral-300">
                        {student.studentCode}
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                        {cohortLabel}
                        {student.className ? ` · ${student.className}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="-mr-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <MajorStudentsActionMenu
                      canDelete={canDelete}
                      canEdit={canEdit}
                      onDelete={onDelete}
                      onEdit={onEdit}
                      onView={onView}
                      student={student}
                    />
                  </div>
                </div>

                {/* Họ tên & Email */}
                <div className="mt-3">
                  <h3
                    title={student.fullName}
                    className="group-hover:text-accent truncate text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {student.fullName}
                  </h3>
                  <p
                    title={student.email || undefined}
                    className="mt-0.5 truncate text-xs text-slate-500 dark:text-neutral-400"
                  >
                    {student.email || student.placeOfBirth || '—'}
                  </p>
                </div>

                {/* Ngành & liên hệ */}
                <div className="mt-2.5 space-y-1 text-xs text-slate-500 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <Building2 className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span title={unit.primary} className="truncate">
                      {unit.primary}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5 tabular-nums">
                      <Phone className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                      <span className="truncate">{student.phone || '—'}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                      <Calendar className="size-3 shrink-0 opacity-70" aria-hidden="true" />
                      <span>{dobLabel}</span>
                    </span>
                  </div>
                </div>
              </div>

              {/* Chân thẻ */}
              <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/60 pt-2.5 text-xs dark:border-neutral-700/60">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-neutral-300">
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
                <span className="text-drive-blue font-semibold group-hover:underline dark:text-blue-300">
                  Xem chi tiết
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
