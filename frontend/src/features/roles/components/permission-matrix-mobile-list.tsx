'use client';

import { Check, CheckCheck, ChevronDown, X } from 'lucide-react';
import { useState } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import type { RbacAction, RbacResource, RbacScope } from '../types/roles.types';
import type { MatrixGroupItem } from './permission-matrix-meta';

interface PermissionMatrixMobileListProps {
  canEditCurrentRole: boolean;
  filteredGroups: MatrixGroupItem[];
  isLoading: boolean;
  matrixState: Map<string, RbacScope>;
  onRowDeselectAll: (resource: RbacResource) => void;
  onRowSelectAll: (resource: RbacResource) => void;
  onToggleAction: (resource: RbacResource, action: RbacAction) => void;
  totalFilteredResources: number;
}

const ACTION_META: ReadonlyArray<{
  action: RbacAction;
  activeClass: string;
  dotClass: string;
  label: string;
}> = [
  {
    action: 'READ',
    label: 'Xem',
    dotClass: 'bg-blue-600',
    activeClass:
      'border-blue-600 bg-blue-600 text-white dark:border-blue-500 dark:bg-blue-600 dark:text-white',
  },
  {
    action: 'CREATE',
    label: 'Tạo',
    dotClass: 'bg-emerald-600',
    activeClass:
      'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-600 dark:text-white',
  },
  {
    action: 'UPDATE',
    label: 'Sửa',
    dotClass: 'bg-amber-600',
    activeClass:
      'border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-600 dark:text-white',
  },
  {
    action: 'DELETE',
    label: 'Xóa',
    dotClass: 'bg-rose-600',
    activeClass:
      'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-600 dark:text-white',
  },
  {
    action: 'APPROVE',
    label: 'Duyệt',
    dotClass: 'bg-accent',
    activeClass: 'border-accent bg-accent text-accent-on',
  },
];

export function PermissionMatrixMobileList({
  canEditCurrentRole,
  filteredGroups,
  isLoading,
  matrixState,
  onRowDeselectAll,
  onRowSelectAll,
  onToggleAction,
  totalFilteredResources,
}: PermissionMatrixMobileListProps) {
  const [collapsedGroupIds, setCollapsedGroupIds] = useState<Set<string>>(() => new Set());

  const toggleGroup = (groupId: string) => {
    setCollapsedGroupIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-3 md:hidden">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="border-line bg-surface space-y-3 rounded-2xl border p-4">
            <Skeleton className="h-4 w-44 rounded" />
            <Skeleton className="h-3 w-full rounded" />
            <div className="flex flex-wrap gap-2">
              <Skeleton className="h-10 w-20 rounded-xl" />
              <Skeleton className="h-10 w-20 rounded-xl" />
              <Skeleton className="h-10 w-20 rounded-xl" />
              <Skeleton className="h-10 w-20 rounded-xl" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (totalFilteredResources === 0) {
    return (
      <div className="border-line bg-surface text-fg-muted rounded-2xl border px-4 py-12 text-center text-xs md:hidden">
        <p className="text-fg text-sm font-semibold">Không tìm thấy tài nguyên nào</p>
        <p className="text-fg-subtle mt-1 text-xs">
          Thử tìm kiếm với từ khóa khác như &quot;Tiêu chí&quot;, &quot;Ngành&quot;, &quot;Sinh
          viên&quot;...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 md:hidden">
      {filteredGroups.map((group) => {
        const GroupIcon = group.icon;
        const isCollapsed = collapsedGroupIds.has(group.id);
        let grantedCount = 0;
        let totalCount = 0;
        for (const r of group.resources) {
          for (const act of r.actions) {
            if (ACTION_META.some((m) => m.action === act)) {
              totalCount += 1;
              if (matrixState.has(`${r.resource}_${act}`)) {
                grantedCount += 1;
              }
            }
          }
        }

        return (
          <section
            key={group.id}
            className="border-line bg-surface overflow-hidden rounded-2xl border shadow-2xs"
          >
            {/* Collapsible Category Header */}
            <button
              type="button"
              onClick={() => toggleGroup(group.id)}
              aria-expanded={!isCollapsed}
              className="bg-surface-2/70 active:bg-surface-2 flex min-h-12 w-full items-center justify-between gap-2 px-4 py-3 text-left transition-colors"
            >
              <div className="flex min-w-0 items-center gap-2">
                <GroupIcon className="text-accent size-4 shrink-0" />
                <span className="text-accent truncate text-sm font-bold tracking-tight">
                  {group.label}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="bg-surface text-fg-muted border-line rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                  {grantedCount}/{totalCount}
                </span>
                <ChevronDown
                  className={`text-fg-muted size-4 transition-transform duration-200 ${
                    isCollapsed ? '-rotate-90' : ''
                  }`}
                  aria-hidden="true"
                />
              </div>
            </button>

            {/* Resource Rows (clean 1px dividers, no nested cards) */}
            {!isCollapsed && (
              <div className="divide-line border-line divide-y border-t">
                {group.resources.map((meta) => {
                  const res = meta.resource;
                  const availableActions = ACTION_META.filter((item) =>
                    meta.actions.includes(item.action),
                  );
                  const checkedCount = availableActions.filter((item) =>
                    matrixState.has(`${res}_${item.action}`),
                  ).length;
                  const isAllSelected =
                    availableActions.length > 0 && checkedCount === availableActions.length;

                  return (
                    <div key={res} className="space-y-3 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <h3 className="text-fg text-sm leading-snug font-semibold">
                            {meta.label}
                          </h3>
                          {meta.description && (
                            <p className="text-fg-muted text-xs leading-relaxed">
                              {meta.description}
                            </p>
                          )}
                        </div>

                        {canEditCurrentRole && availableActions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              isAllSelected ? onRowDeselectAll(res) : onRowSelectAll(res)
                            }
                            aria-label={
                              isAllSelected
                                ? `Bỏ chọn tất cả quyền cho ${meta.label}`
                                : `Chọn tất cả quyền cho ${meta.label}`
                            }
                            className={`focus-visible:ring-accent inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                              isAllSelected
                                ? 'border-rose-200 bg-rose-50/70 text-rose-700 active:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
                                : 'border-accent/30 bg-accent-soft/35 text-accent active:bg-accent-soft/60'
                            }`}
                          >
                            {isAllSelected ? (
                              <>
                                <X className="size-3" aria-hidden="true" />
                                <span>Bỏ hết</span>
                              </>
                            ) : (
                              <>
                                <CheckCheck className="size-3.5" aria-hidden="true" />
                                <span>Tất cả</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {/* Tactile 44px-friendly Action Toggle Pills */}
                      <div className="grid grid-cols-2 gap-2 min-[380px]:grid-cols-3 sm:grid-cols-5">
                        {availableActions.map((item) => {
                          const checked = matrixState.has(`${res}_${item.action}`);
                          const ariaLabel = `Quyền ${item.label.toLowerCase()} ${meta.label}`;

                          if (!canEditCurrentRole) {
                            return (
                              <div
                                key={item.action}
                                aria-label={`${ariaLabel}: ${checked ? 'Có quyền' : 'Không có quyền'}`}
                                className={`flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold select-none ${
                                  checked
                                    ? `${item.activeClass} shadow-2xs`
                                    : 'border-line bg-surface-2/60 text-fg-subtle opacity-65'
                                }`}
                              >
                                {checked ? (
                                  <Check className="size-3.5 shrink-0 stroke-[2.75]" />
                                ) : (
                                  <span
                                    className={`size-1.5 shrink-0 rounded-full opacity-50 ${item.dotClass}`}
                                  />
                                )}
                                <span>{item.label}</span>
                              </div>
                            );
                          }

                          return (
                            <button
                              key={item.action}
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              aria-label={ariaLabel}
                              onClick={() => onToggleAction(res, item.action)}
                              className={`focus-visible:ring-accent flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-[background-color,border-color,color,transform] focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none active:scale-[0.97] ${
                                checked
                                  ? `${item.activeClass} shadow-2xs`
                                  : 'border-line bg-surface text-fg active:bg-surface-2'
                              }`}
                            >
                              {checked ? (
                                <Check
                                  className="size-3.5 shrink-0 stroke-[2.75]"
                                  aria-hidden="true"
                                />
                              ) : (
                                <span
                                  className={`size-2 shrink-0 rounded-full ${item.dotClass}`}
                                  aria-hidden="true"
                                />
                              )}
                              <span>{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
