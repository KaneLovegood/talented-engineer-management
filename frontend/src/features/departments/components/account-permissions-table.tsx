'use client';

import { CheckCheck, ChevronRight, RotateCcw } from 'lucide-react';
import { Fragment } from 'react';

import { Button } from '@/components/ui/button';
import { SimpleTooltip } from '@/components/ui/tooltip';
import {
  MatrixCell,
  type MatrixGroupItem,
} from '@/features/roles/components/permission-matrix-meta';
import type { RbacAction, RbacResource } from '@/features/roles/types/roles.types';

export const ACTION_LABELS: Record<RbacAction, string> = {
  READ: 'Xem',
  CREATE: 'Tạo',
  UPDATE: 'Sửa',
  DELETE: 'Xóa',
  APPROVE: 'Duyệt',
};

export const ACTION_COLUMNS: RbacAction[] = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'];

export const SPECIAL_PERMISSIONS: Record<
  string,
  Array<{ code: string; description: string; name: string }>
> = {
  PROGRAM: [
    {
      code: 'PROGRAM_INCREMENT_TALENTED_ENGINEER_YEAR',
      name: 'Tăng năm Kỹ sư tài năng',
      description: 'Cho phép nâng năm đào tạo cho các khóa Kỹ sư tài năng của chương trình',
    },
  ],
};

interface AccountPermissionsTableProps {
  canGrant: (code: string) => boolean;
  filteredGroups: MatrixGroupItem[];
  grants: Set<string>;
  isChecked: (code: string) => boolean;
  isSaving: boolean;
  isSystemAdministratorRole: boolean;
  onClearSearch: () => void;
  onRowDeselectAll: (resource: RbacResource, actions: RbacAction[]) => void;
  onRowSelectAll: (resource: RbacResource, actions: RbacAction[]) => void;
  revocations: Set<string>;
  rolePermissionCodes: Set<string>;
  search: string;
  togglePermission: (code: string) => void;
}

export function AccountPermissionsTable({
  filteredGroups,
  isChecked,
  canGrant,
  togglePermission,
  rolePermissionCodes,
  revocations,
  grants,
  isSystemAdministratorRole,
  isSaving,
  onRowSelectAll,
  onRowDeselectAll,
  search,
  onClearSearch,
}: AccountPermissionsTableProps) {
  if (filteredGroups.length === 0) {
    return (
      <div className="py-12 text-center">
        <p className="text-fg-muted text-sm">Không tìm thấy tài nguyên nào phù hợp.</p>
        {search && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="mt-2 text-xs"
            onClick={onClearSearch}
          >
            Xóa bộ lọc tìm kiếm
          </Button>
        )}
      </div>
    );
  }

  const getSourceLabel = (code: string) => {
    if (isSystemAdministratorRole) {
      return 'Theo vai trò';
    }
    if (revocations.has(code)) {
      return 'Tắt riêng';
    }
    if (rolePermissionCodes.has(code)) {
      return 'Theo vai trò';
    }
    if (grants.has(code)) {
      return 'Bổ sung riêng';
    }
    return '';
  };

  return (
    <div className="border-line bg-surface overflow-hidden rounded-xl border shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <thead className="table-header-brand">
            <tr className="border-line border-b text-xs font-semibold">
              <th className="py-3.5 pr-4 pl-5 font-semibold">Tài nguyên & chức năng</th>
              {ACTION_COLUMNS.map((action) => (
                <th
                  key={action}
                  className="w-20 px-2 py-3.5 text-center font-semibold tracking-wide"
                >
                  {ACTION_LABELS[action]}
                </th>
              ))}
              {!isSystemAdministratorRole && (
                <th className="w-24 px-3 py-3.5 text-center font-semibold">Thao tác</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-line text-fg divide-y">
            {filteredGroups.map((group) => {
              const GroupIcon = group.icon;
              return (
                <Fragment key={group.id}>
                  {/* Category Header Row */}
                  <tr className="bg-surface-2/90 border-line border-y">
                    <td
                      colSpan={ACTION_COLUMNS.length + (isSystemAdministratorRole ? 1 : 2)}
                      className="py-2.5 pr-4 pl-5"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <GroupIcon className="text-accent size-4" />
                          <span className="text-accent text-xs font-bold tracking-tight uppercase">
                            {group.label}
                          </span>
                        </div>
                        <span className="bg-surface text-fg-subtle border-line rounded border px-2 py-0.5 text-[10px] font-semibold">
                          {group.resources.length} tài nguyên
                        </span>
                      </div>
                    </td>
                  </tr>

                  {/* Resource Rows */}
                  {group.resources.map((item) => {
                    const res = item.resource;
                    const specials = SPECIAL_PERMISSIONS[res] ?? [];

                    return (
                      <Fragment key={res}>
                        <tr className="hover:bg-surface-2/50 transition-colors">
                          <td className="py-3 pr-4 pl-5">
                            <div className="space-y-0.5">
                              <p className="text-fg text-xs leading-tight font-semibold">
                                {item.label}
                              </p>
                              <p className="text-fg-subtle line-clamp-1 text-[11px] leading-normal">
                                {item.description}
                              </p>
                            </div>
                          </td>

                          {/* Standard Action Columns */}
                          {ACTION_COLUMNS.map((action) => {
                            const code = `${res}_${action}`;
                            const hasAction = item.actions.includes(action);
                            const checked = isChecked(code);
                            const disabled =
                              isSystemAdministratorRole ||
                              (!canGrant(code) &&
                                !checked &&
                                !(revocations.has(code) && rolePermissionCodes.has(code))) ||
                              isSaving;
                            const source = getSourceLabel(code);

                            return (
                              <td key={action} className="px-2 py-3 text-center">
                                <div
                                  className="flex items-center justify-center"
                                  title={
                                    hasAction
                                      ? `${ACTION_LABELS[action]} ${item.label}${source ? ` (${source})` : ''}`
                                      : undefined
                                  }
                                >
                                  <MatrixCell
                                    hasAction={hasAction}
                                    checked={checked}
                                    editable={!disabled}
                                    onToggle={() => togglePermission(code)}
                                    ariaLabel={`${ACTION_LABELS[action]} ${item.label}`}
                                  />
                                </div>
                              </td>
                            );
                          })}

                          {/* Row Quick Actions */}
                          {!isSystemAdministratorRole && (
                            <td className="px-3 py-3 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <SimpleTooltip content={`Cấp tất cả quyền cho ${item.label}`}>
                                  <button
                                    type="button"
                                    onClick={() => onRowSelectAll(res, item.actions)}
                                    disabled={isSaving}
                                    aria-label={`Cấp tất cả quyền ${item.label}`}
                                    className="text-accent hover:bg-accent-soft/40 focus-visible:ring-accent grid size-7 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
                                  >
                                    <CheckCheck className="size-4" />
                                  </button>
                                </SimpleTooltip>
                                <SimpleTooltip content={`Gỡ tất cả quyền của ${item.label}`}>
                                  <button
                                    type="button"
                                    onClick={() => onRowDeselectAll(res, item.actions)}
                                    disabled={isSaving}
                                    aria-label={`Gỡ tất cả quyền ${item.label}`}
                                    className="text-fg-subtle hover:text-danger hover:bg-danger-soft/40 focus-visible:ring-danger grid size-7 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-40"
                                  >
                                    <RotateCcw className="size-3.5" />
                                  </button>
                                </SimpleTooltip>
                              </div>
                            </td>
                          )}
                        </tr>

                        {/* Special permissions sub-row */}
                        {specials.map((special) => {
                          const checked = isChecked(special.code);
                          const disabled =
                            isSystemAdministratorRole ||
                            (!canGrant(special.code) &&
                              !checked &&
                              !(
                                revocations.has(special.code) &&
                                rolePermissionCodes.has(special.code)
                              )) ||
                            isSaving;
                          const source = getSourceLabel(special.code);

                          return (
                            <tr
                              key={special.code}
                              className="bg-surface-2/30 hover:bg-surface-2/60 transition-colors"
                            >
                              <td className="py-2.5 pr-4 pl-10">
                                <div className="flex items-center gap-2">
                                  <ChevronRight className="text-fg-subtle size-3.5 shrink-0" />
                                  <div className="space-y-0.5">
                                    <div className="flex items-center gap-2">
                                      <p className="text-fg text-xs font-semibold">
                                        {special.name}
                                      </p>
                                      <span className="bg-accent-soft text-accent py-0.2 rounded px-1.5 text-[10px] font-medium">
                                        Quyền mở rộng
                                      </span>
                                    </div>
                                    <p className="text-fg-subtle line-clamp-1 text-[11px]">
                                      {special.description}
                                      {source ? ` · ${source}` : ''}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td
                                colSpan={ACTION_COLUMNS.length}
                                className="px-2 py-2.5 text-center"
                              >
                                <div className="flex items-center justify-center gap-2">
                                  <MatrixCell
                                    hasAction={true}
                                    checked={checked}
                                    editable={!disabled}
                                    onToggle={() => togglePermission(special.code)}
                                    ariaLabel={special.name}
                                  />
                                  <span className="text-fg-muted text-[11px]">
                                    {checked ? 'Đang cấp' : 'Chưa cấp'}
                                  </span>
                                </div>
                              </td>
                              {!isSystemAdministratorRole && <td />}
                            </tr>
                          );
                        })}
                      </Fragment>
                    );
                  })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
