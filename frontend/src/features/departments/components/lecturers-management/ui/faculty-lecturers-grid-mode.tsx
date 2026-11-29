'use client';

import { Building2, ShieldCheck, User as UserIcon } from 'lucide-react';

import type { ViewMode } from '@/components/ui/view-mode-switch';
import type { Lecturer } from '@/features/departments/types/departments.types';
import type { CoordinatorDelegation } from '@/features/users/types/users.types';

import { formatLecturerUnitDisplay, getLecturerStatusMeta } from '../lib/lecturers-view-constants';
import { FacultyLecturersActionMenu } from './faculty-lecturers-action-menu';

interface FacultyLecturersGridModeProps {
  canUpdateAccountPermissions: boolean;
  canUpdateCoordinator: boolean;
  coordinatorsById: Map<string, CoordinatorDelegation>;
  facultyNameMap: Map<string, string>;
  getRoleLabel: (roleCode: string) => string;
  lecturers: Lecturer[];
  majorNameMap: Map<string, string>;
  onAssignCoordinator: (coordinator: CoordinatorDelegation) => void;
  onEditRole: (lecturer: Lecturer) => void;
  viewMode: ViewMode;
}

export function FacultyLecturersGridMode({
  canUpdateAccountPermissions,
  canUpdateCoordinator,
  coordinatorsById,
  facultyNameMap,
  getRoleLabel,
  lecturers,
  majorNameMap,
  onAssignCoordinator,
  onEditRole,
  viewMode,
}: FacultyLecturersGridModeProps) {
  return (
    <div
      className={`min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 ${
        viewMode === 'list' ? 'sm:hidden' : ''
      }`}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {lecturers.map((lec) => {
          const statusMeta = getLecturerStatusMeta(lec.status);
          const roleLabel = getRoleLabel(lec.role);
          const unit = formatLecturerUnitDisplay(lec, facultyNameMap, majorNameMap);
          const showAssignCoordinator =
            canUpdateCoordinator && lec.role === 'KSTN_PROGRAM_COORDINATOR';
          const coordinator = coordinatorsById.get(lec.id);
          const hasMenu = canUpdateAccountPermissions || showAssignCoordinator;
          const isInteractive =
            canUpdateAccountPermissions || (showAssignCoordinator && Boolean(coordinator));

          const activateCard = () => {
            if (canUpdateAccountPermissions) {
              onEditRole(lec);
            } else if (showAssignCoordinator && coordinator) {
              onAssignCoordinator(coordinator);
            }
          };

          return (
            <div
              key={lec.id}
              tabIndex={isInteractive ? 0 : undefined}
              role={isInteractive ? 'button' : undefined}
              onClick={(event) => {
                if (!isInteractive) {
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
                activateCard();
              }}
              onKeyDown={(event) => {
                if (!isInteractive || event.key !== 'Enter') {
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
                activateCard();
              }}
              className={`group bg-drive-card hover:bg-drive-card-hover focus-visible:ring-accent/40 flex flex-col justify-between rounded-2xl p-4 transition-all duration-200 outline-none select-none hover:shadow-xs focus-visible:ring-2 dark:bg-neutral-800/60 dark:hover:bg-neutral-800 ${
                isInteractive ? 'cursor-pointer' : ''
              }`}
            >
              <div>
                {/* Header thẻ: Icon + Mã giảng viên + Menu 3 chấm chuẩn Google Drive */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="text-accent bg-accent-soft/40 flex size-9 shrink-0 items-center justify-center rounded-xl shadow-2xs dark:bg-neutral-700/70">
                      <UserIcon className="size-5" aria-hidden="true" />
                    </div>
                    <span className="truncate font-mono text-xs font-semibold text-slate-600 tabular-nums dark:text-neutral-400">
                      {lec.institutionalCode || '—'}
                    </span>
                  </div>

                  {hasMenu && (
                    <div className="-mr-1 shrink-0">
                      <FacultyLecturersActionMenu
                        canUpdateAccountPermissions={canUpdateAccountPermissions}
                        canUpdateCoordinator={canUpdateCoordinator}
                        coordinator={coordinator}
                        lecturer={lec}
                        onAssignCoordinator={onAssignCoordinator}
                        onEditRole={onEditRole}
                      />
                    </div>
                  )}
                </div>

                {/* Họ tên & Email */}
                <div className="mt-3">
                  <h3
                    title={lec.name}
                    className="group-hover:text-accent truncate text-sm leading-snug font-semibold text-slate-900 transition-colors dark:text-neutral-100"
                  >
                    {lec.name}
                  </h3>
                  <p
                    title={lec.email || undefined}
                    className="mt-0.5 truncate text-xs text-slate-500 dark:text-neutral-400"
                  >
                    {lec.email || '—'}
                  </p>
                </div>

                {/* Vai trò & Đơn vị */}
                <div className="mt-2.5 space-y-1 text-xs text-slate-500 dark:text-neutral-400">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span className="truncate">{roleLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Building2 className="size-3.5 shrink-0 opacity-70" aria-hidden="true" />
                    <span title={unit.tooltipItems.join(', ')} className="truncate">
                      {unit.summary}
                    </span>
                  </div>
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
