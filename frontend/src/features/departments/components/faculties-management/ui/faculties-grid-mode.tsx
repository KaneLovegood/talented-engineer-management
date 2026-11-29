'use client';

import { Building2, GraduationCap } from 'lucide-react';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { Faculty, Major } from '@/features/departments/types/departments.types';

import { formatFacultyMajorsDisplay, getFacultyStatusMeta } from '../lib/faculties-view-constants';
import { FacultiesActionMenu } from './faculties-action-menu';

interface FacultiesGridModeProps {
  canManage: boolean;
  canManageMajors: boolean;
  faculties: Faculty[];
  majorsByFaculty: Map<string, Major[]>;
  onDelete: (faculty: Faculty) => void;
  onEdit: (faculty: Faculty) => void;
  onViewDetail: (faculty: Faculty) => void;
  viewMode: ViewMode;
}

export function FacultiesGridMode({
  canManage,
  canManageMajors,
  faculties,
  majorsByFaculty,
  onDelete,
  onEdit,
  onViewDetail,
  viewMode,
}: FacultiesGridModeProps) {
  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {faculties.map((faculty) => {
          const statusMeta = getFacultyStatusMeta(faculty.isActive);
          const facultyMajors = majorsByFaculty.get(faculty.code) ?? [];
          const majorsInfo = formatFacultyMajorsDisplay(facultyMajors);

          return (
            <div
              key={faculty.code}
              tabIndex={0}
              role="button"
              onClick={(event) => {
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                onViewDetail(faculty);
              }}
              onKeyDown={(event) => {
                if (event.key !== 'Enter') {
                  return;
                }
                const target = event.target as HTMLElement;
                if (
                  target.closest(
                    'button, [role="menuitem"], [data-slot="dropdown-menu-trigger"], a',
                  )
                ) {
                  return;
                }
                onViewDetail(faculty);
              }}
              className="group bg-drive-card hover:bg-drive-card-hover focus-visible:ring-accent/40 flex cursor-pointer flex-col justify-between rounded-2xl p-4 transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800"
            >
              <div>
                {/* Header thẻ: Icon + Mã khoa + Menu 3 chấm chuẩn Google Drive */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <Building2 className="size-5" aria-hidden="true" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-neutral-400">
                      {faculty.code}
                    </span>
                  </div>

                  <div className="-mr-1 shrink-0">
                    <FacultiesActionMenu
                      canManage={canManage}
                      canManageMajors={canManageMajors}
                      faculty={faculty}
                      onDelete={onDelete}
                      onEdit={onEdit}
                      onViewDetail={onViewDetail}
                    />
                  </div>
                </div>

                {/* Tên khoa */}
                <div className="mt-3">
                  <h3
                    title={faculty.name}
                    className="group-hover:text-accent line-clamp-2 text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {faculty.name}
                  </h3>
                </div>

                {/* Thông tin phụ: Số ngành trực thuộc */}
                <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-neutral-400">
                  <GraduationCap className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                  <span title={majorsInfo.tooltipItems.join(', ')} className="truncate">
                    {majorsInfo.countLabel}
                    {majorsInfo.count > 0 ? ` · ${majorsInfo.preview}` : ''}
                  </span>
                </div>
              </div>

              {/* Chân thẻ chuẩn Google Drive: Chấm trạng thái tinh gọn */}
              <div className="mt-3.5 flex items-center justify-between border-t border-slate-200/60 pt-2.5 text-xs dark:border-neutral-700/60">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-neutral-300">
                  <span className={`size-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
