'use client';

import { CheckCheck, ListChecks, X } from 'lucide-react';
import { Fragment, useMemo } from 'react';

import { TableRowsSkeleton } from '@/components/ui/skeleton';
import { SimpleTooltip } from '@/components/ui/tooltip';

import type { RbacAction, RbacResource, RbacScope } from '../types/roles.types';
import { MatrixCell, type MatrixGroupItem } from './permission-matrix-meta';
import { PermissionMatrixMobileList } from './permission-matrix-mobile-list';

interface PermissionMatrixTableProps {
  canEditCurrentRole: boolean;
  isLoading: boolean;
  matrixGroups: MatrixGroupItem[];
  matrixState: Map<string, RbacScope>;
  onRowDeselectAll: (resource: RbacResource) => void;
  onRowSelectAll: (resource: RbacResource) => void;
  onRowSelectCrud: (resource: RbacResource) => void;
  onToggleAction: (resource: RbacResource, action: RbacAction) => void;
  resourceSearch: string;
}

export function PermissionMatrixTable({
  matrixGroups,
  matrixState,
  canEditCurrentRole,
  isLoading,
  resourceSearch,
  onToggleAction,
  onRowSelectAll,
  onRowSelectCrud,
  onRowDeselectAll,
}: PermissionMatrixTableProps) {
  const filteredGroups = useMemo(() => {
    if (!resourceSearch.trim()) {
      return matrixGroups;
    }
    const q = resourceSearch.toLowerCase().trim();
    return matrixGroups
      .map((g) => ({
        ...g,
        resources: g.resources.filter(
          (r) =>
            r.label.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q) ||
            r.resource.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.resources.length > 0);
  }, [matrixGroups, resourceSearch]);

  const totalFilteredResources = useMemo(
    () => filteredGroups.reduce((acc, g) => acc + g.resources.length, 0),
    [filteredGroups],
  );

  const renderTableBody = () => {
    if (isLoading) {
      return <TableRowsSkeleton columns={canEditCurrentRole ? 7 : 6} rows={8} />;
    }

    if (totalFilteredResources === 0) {
      return (
        <tr>
          <td
            colSpan={canEditCurrentRole ? 7 : 6}
            className="text-fg-muted py-12 text-center text-xs"
          >
            <p className="font-semibold">Không tìm thấy tài nguyên nào</p>
            <p className="text-fg-subtle mt-1 text-[11px]">
              Thử tìm kiếm với từ khóa khác như &quot;Tiêu chí&quot;, &quot;Ngành&quot;, &quot;Cấu
              hình&quot;...
            </p>
          </td>
        </tr>
      );
    }

    return filteredGroups.map((group) => {
      const GroupIcon = group.icon;

      return (
        <Fragment key={group.id}>
          {/* Category Header Row */}
          <tr className="bg-surface-2/80 border-line border-y">
            <td colSpan={canEditCurrentRole ? 7 : 6} className="py-2.5 pr-3 pl-4.5 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GroupIcon className="text-accent size-4" />
                  <span className="text-accent font-bold tracking-tight">{group.label}</span>
                </div>
                <span className="bg-surface text-fg-subtle border-line rounded border px-2 py-0.5 text-[10px] font-semibold">
                  {group.resources.length} tài nguyên
                </span>
              </div>
            </td>
          </tr>

          {/* Resources Rows */}
          {group.resources.map((meta) => {
            const res = meta.resource;
            const hasRead = meta.actions.includes('READ');
            const isReadChecked = matrixState.has(`${res}_READ`);

            const hasCreate = meta.actions.includes('CREATE');
            const isCreateChecked = matrixState.has(`${res}_CREATE`);

            const hasUpdate = meta.actions.includes('UPDATE');
            const isUpdateChecked = matrixState.has(`${res}_UPDATE`);

            const hasDelete = meta.actions.includes('DELETE');
            const isDeleteChecked = matrixState.has(`${res}_DELETE`);

            const hasApprove = meta.actions.includes('APPROVE');
            const isApproveChecked = matrixState.has(`${res}_APPROVE`);

            return (
              <tr key={res} className="hover:bg-surface-2/50 transition-colors">
                {/* Resource Name & Subtitle */}
                <td className="py-2.5 pr-3 pl-4.5">
                  <div className="space-y-0.5">
                    <p className="text-fg text-xs leading-tight font-semibold whitespace-nowrap">
                      {meta.label}
                    </p>
                    {meta.description && (
                      <p className="text-fg-subtle line-clamp-1 text-[11px] leading-normal">
                        {meta.description}
                      </p>
                    )}
                  </div>
                </td>

                {/* READ */}
                <td className="px-1.5 py-2.5 text-center">
                  <MatrixCell
                    hasAction={hasRead}
                    checked={isReadChecked}
                    editable={canEditCurrentRole}
                    onToggle={() => onToggleAction(res, 'READ')}
                    ariaLabel={`Quyền xem ${meta.label}`}
                  />
                </td>

                {/* CREATE */}
                <td className="px-1.5 py-2.5 text-center">
                  <MatrixCell
                    hasAction={hasCreate}
                    checked={isCreateChecked}
                    editable={canEditCurrentRole}
                    onToggle={() => onToggleAction(res, 'CREATE')}
                    ariaLabel={`Quyền tạo ${meta.label}`}
                  />
                </td>

                {/* UPDATE */}
                <td className="px-1.5 py-2.5 text-center">
                  <MatrixCell
                    hasAction={hasUpdate}
                    checked={isUpdateChecked}
                    editable={canEditCurrentRole}
                    onToggle={() => onToggleAction(res, 'UPDATE')}
                    ariaLabel={`Quyền sửa ${meta.label}`}
                  />
                </td>

                {/* DELETE */}
                <td className="px-1.5 py-2.5 text-center">
                  <MatrixCell
                    hasAction={hasDelete}
                    checked={isDeleteChecked}
                    editable={canEditCurrentRole}
                    onToggle={() => onToggleAction(res, 'DELETE')}
                    ariaLabel={`Quyền xóa ${meta.label}`}
                  />
                </td>

                {/* APPROVE */}
                <td className="px-1.5 py-2.5 text-center">
                  <MatrixCell
                    hasAction={hasApprove}
                    checked={isApproveChecked}
                    editable={canEditCurrentRole}
                    onToggle={() => onToggleAction(res, 'APPROVE')}
                    ariaLabel={`Quyền duyệt ${meta.label}`}
                  />
                </td>

                {/* ROW QUICK ACTIONS */}
                {canEditCurrentRole && (
                  <td className="py-2.5 pr-4.5 pl-2 text-center whitespace-nowrap">
                    <div className="flex items-center justify-center gap-0.5">
                      <SimpleTooltip content={`Chọn tất cả quyền cho ${meta.label}`}>
                        <button
                          type="button"
                          onClick={() => onRowSelectAll(res)}
                          aria-label={`Chọn tất cả quyền cho ${meta.label}`}
                          className="text-accent hover:bg-accent-soft/40 focus-visible:ring-accent grid size-7 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <CheckCheck className="size-4" />
                        </button>
                      </SimpleTooltip>
                      <SimpleTooltip content={`Chọn quyền CRUD cho ${meta.label}`}>
                        <button
                          type="button"
                          onClick={() => onRowSelectCrud(res)}
                          aria-label={`Chọn quyền CRUD cho ${meta.label}`}
                          className="text-fg-muted hover:bg-surface-2 hover:text-fg focus-visible:ring-accent grid size-7 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <ListChecks className="size-4" />
                        </button>
                      </SimpleTooltip>
                      <SimpleTooltip content={`Bỏ chọn tất cả quyền cho ${meta.label}`}>
                        <button
                          type="button"
                          onClick={() => onRowDeselectAll(res)}
                          aria-label={`Bỏ chọn tất cả quyền cho ${meta.label}`}
                          className="text-danger hover:bg-danger-soft/40 focus-visible:ring-danger grid size-7 place-items-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none"
                        >
                          <X className="size-4" />
                        </button>
                      </SimpleTooltip>
                    </div>
                  </td>
                )}
              </tr>
            );
          })}
        </Fragment>
      );
    });
  };

  return (
    <>
      <PermissionMatrixMobileList
        canEditCurrentRole={canEditCurrentRole}
        filteredGroups={filteredGroups}
        isLoading={isLoading}
        matrixState={matrixState}
        onRowDeselectAll={onRowDeselectAll}
        onRowSelectAll={onRowSelectAll}
        onToggleAction={onToggleAction}
        totalFilteredResources={totalFilteredResources}
      />

      <div className="border-line bg-surface hidden overflow-hidden rounded-xl border shadow-xs md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead className="table-header-brand">
              <tr className="bg-surface-2 text-fg-muted border-line border-b text-xs font-semibold">
                <th className="py-3.5 pr-3 pl-4.5 font-semibold">Tài nguyên & Phạm vi</th>
                <th className="w-14 px-1.5 py-3.5 text-center">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <span className="size-1.5 rounded-full bg-blue-600" />
                    Xem
                  </span>
                </th>
                <th className="w-14 px-1.5 py-3.5 text-center">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <span className="size-1.5 rounded-full bg-emerald-600" />
                    Tạo
                  </span>
                </th>
                <th className="w-14 px-1.5 py-3.5 text-center">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <span className="size-1.5 rounded-full bg-amber-600" />
                    Sửa
                  </span>
                </th>
                <th className="w-14 px-1.5 py-3.5 text-center">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <span className="size-1.5 rounded-full bg-rose-600" />
                    Xóa
                  </span>
                </th>
                <th className="w-14 px-1.5 py-3.5 text-center">
                  <span className="inline-flex items-center gap-1 font-semibold">
                    <span className="bg-accent size-1.5 rounded-full" />
                    Duyệt
                  </span>
                </th>
                {canEditCurrentRole && (
                  <th className="w-32 py-3.5 pr-4.5 pl-2 text-center font-semibold whitespace-nowrap">
                    Thao tác
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-line text-fg divide-y">{renderTableBody()}</tbody>
          </table>
        </div>
      </div>
    </>
  );
}
