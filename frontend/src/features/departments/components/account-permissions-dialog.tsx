'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, ShieldCheck, X } from 'lucide-react';
import { Fragment, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { MatrixCell, RESOURCE_INFO } from '@/features/roles/components/permission-matrix-meta';
import { roleDetailQueryOptions, rolesQueryKeys } from '@/features/roles/hooks/roles.queries';
import type { PermissionDefinition, RbacAction } from '@/features/roles/types/roles.types';
import { updateUser } from '@/features/users/api/users.api';
import { assignablePermissionsQueryOptions } from '@/features/users/hooks/users.queries';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';
import { notification, notifyApiError } from '@/lib/notification';

import { departmentQueryKeys } from '../hooks/departments.queries';
import type { Lecturer } from '../types/departments.types';

interface AccountPermissionsDialogProps {
  lecturer: Lecturer;
  onClose: () => void;
}

const RESOURCE_LABELS: Record<string, string> = {
  ACHIEVEMENT: 'Thành tích',
  COORDINATOR: 'Người phụ trách',
  CRITERIA: 'Tiêu chí đánh giá',
  FACULTY: 'Khoa',
  MAJOR: 'Ngành',
  PROGRAM: 'Chương trình',
  PROGRAM_CYCLE: 'Đợt xét tuyển',
  ROLE: 'Vai trò',
  SEO_CONFIG: 'SEO',
  SYSTEM_CONFIG: 'Cấu hình hệ thống',
  USER: 'Tài khoản',
};

const ACTION_LABELS: Record<string, string> = {
  APPROVE: 'Duyệt',
  CREATE: 'Tạo',
  DELETE: 'Xóa',
  READ: 'Xem',
  UPDATE: 'Sửa',
};

const ACTION_COLUMNS: RbacAction[] = ['READ', 'CREATE', 'UPDATE', 'DELETE', 'APPROVE'];

function groupPermissions(permissions: PermissionDefinition[]) {
  const groups = new Map<string, PermissionDefinition[]>();
  for (const permission of permissions) {
    const items = groups.get(permission.resource) ?? [];
    items.push(permission);
    groups.set(permission.resource, items);
  }
  return [...groups.entries()].sort(([left], [right]) =>
    (RESOURCE_LABELS[left] ?? left).localeCompare(RESOURCE_LABELS[right] ?? right, 'vi'),
  );
}

function areSetsEqual(left: Set<string>, right: Set<string>) {
  return left.size === right.size && [...left].every((value) => right.has(value));
}

export function AccountPermissionsDialog({ lecturer, onClose }: AccountPermissionsDialogProps) {
  const queryClient = useQueryClient();
  const { user, isSystemAdmin } = useRbac();
  const catalogQuery = useQuery(assignablePermissionsQueryOptions());
  const isSystemAdministratorRole = lecturer.role === 'SYSTEM_ADMINISTRATOR';
  const roleQuery = useQuery({
    ...roleDetailQueryOptions(lecturer.role),
    enabled: !isSystemAdministratorRole,
  });
  const allowedCodes = useMemo(() => new Set(user?.permissions ?? []), [user?.permissions]);
  const rolePermissionCodes = useMemo(
    () =>
      new Set(
        isSystemAdministratorRole
          ? (catalogQuery.data?.map((permission) => permission.code) ?? [])
          : (roleQuery.data?.permissions.map((item) => item.permissionCode) ?? []),
      ),
    [catalogQuery.data, isSystemAdministratorRole, roleQuery.data?.permissions],
  );
  const [initialOverrides] = useState(() => ({
    grants: new Set([...lecturer.directPermissions, ...lecturer.permissionGrants]),
    revocations: new Set(lecturer.permissionRevocations),
  }));
  const [grants, setGrants] = useState(() => new Set(initialOverrides.grants));
  const [revocations, setRevocations] = useState(() => new Set(initialOverrides.revocations));
  const isChecked = (code: string) =>
    isSystemAdministratorRole ||
    (!revocations.has(code) && (rolePermissionCodes.has(code) || grants.has(code)));

  const groups = useMemo(() => {
    const visible = (catalogQuery.data ?? []).filter(
      (permission) =>
        isSystemAdmin ||
        allowedCodes.has(permission.code) ||
        rolePermissionCodes.has(permission.code) ||
        grants.has(permission.code) ||
        revocations.has(permission.code),
    );
    return groupPermissions(visible);
  }, [allowedCodes, catalogQuery.data, grants, isSystemAdmin, revocations, rolePermissionCodes]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const updateMutation = useMutation({
    mutationFn: () =>
      updateUser(lecturer.id, {
        directPermissions: [],
        permissionGrants: [...grants],
        permissionRevocations: [...revocations],
      }),
    onSuccess: () => {
      notification.success('Đã cập nhật quyền riêng cho tài khoản.');
      void queryClient.invalidateQueries({ queryKey: departmentQueryKeys.all });
      void queryClient.invalidateQueries({
        queryKey: rolesQueryKeys.effectivePermissions(lecturer.id),
      });
      if (lecturer.id === user?.id) {
        void getCurrentUser(true);
      }
      onClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cập nhật quyền cho tài khoản.' });
    },
  });

  const togglePermission = (code: string) => {
    const checked = isChecked(code);
    setGrants((current) => {
      const next = new Set(current);
      if (checked || rolePermissionCodes.has(code)) {
        next.delete(code);
      } else {
        next.add(code);
      }
      return next;
    });
    setRevocations((current) => {
      const next = new Set(current);
      if (checked && rolePermissionCodes.has(code)) {
        next.add(code);
      } else {
        next.delete(code);
      }
      return next;
    });
  };

  const isLoading = catalogQuery.isPending || (!isSystemAdministratorRole && roleQuery.isPending);
  const isError = catalogQuery.isError || (!isSystemAdministratorRole && roleQuery.isError);
  const roleName =
    roleQuery.data?.name ?? ROLE_LABELS[lecturer.role as keyof typeof ROLE_LABELS] ?? lecturer.role;
  const isDirty =
    !areSetsEqual(grants, initialOverrides.grants) ||
    !areSetsEqual(revocations, initialOverrides.revocations);
  const dirtyCount =
    [...new Set([...grants, ...initialOverrides.grants])].filter(
      (code) => grants.has(code) !== initialOverrides.grants.has(code),
    ).length +
    [...new Set([...revocations, ...initialOverrides.revocations])].filter(
      (code) => revocations.has(code) !== initialOverrides.revocations.has(code),
    ).length;
  const isSaving = updateMutation.isPending;

  return (
    <div
      className="bg-overlay fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        aria-labelledby="account-permissions-title"
        aria-modal="true"
        className="bg-surface border-line flex max-h-[min(90dvh,760px)] w-full max-w-3xl flex-col rounded-xl border shadow-lg"
        role="dialog"
      >
        <header className="border-line flex items-start justify-between gap-4 border-b px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <ShieldCheck className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="account-permissions-title" className="text-fg text-lg font-semibold">
                Phân quyền tài khoản
              </h2>
              <p className="text-fg-muted mt-1 truncate text-sm">
                {lecturer.name} · {lecturer.institutionalCode} · Vai trò: {roleName}
              </p>
              <p className="text-fg-muted mt-1 text-xs">
                Quyền được kế thừa từ vai trò. Chỉ các thay đổi riêng mới được lưu cho tài khoản.
              </p>
              {isSystemAdministratorRole && (
                <p className="text-fg-muted mt-1 text-xs">
                  Vai trò Quản trị viên hệ thống luôn có toàn quyền; quyền của vai trò này không thể
                  tắt riêng theo tài khoản.
                </p>
              )}
            </div>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Đóng" onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {isLoading ? (
            <p role="status" className="text-fg-muted py-10 text-center text-sm">
              Đang tải quyền của vai trò…
            </p>
          ) : isError ? (
            <div className="py-10 text-center">
              <p className="text-danger text-sm">Không thể tải danh sách quyền.</p>
              <Button
                type="button"
                variant="outline"
                className="mt-3"
                onClick={() => {
                  void catalogQuery.refetch();
                  if (!isSystemAdministratorRole) {
                    void roleQuery.refetch();
                  }
                }}
              >
                Thử lại
              </Button>
            </div>
          ) : groups.length === 0 ? (
            <p className="text-fg-muted py-10 text-center text-sm">
              Bạn không có quyền để phân bổ cho tài khoản này.
            </p>
          ) : (
            <div className="border-line bg-surface overflow-hidden rounded-xl border shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="table-header-brand">
                    <tr className="border-line border-b text-xs font-semibold">
                      <th className="py-3.5 pr-3 pl-4.5 font-semibold">Tài nguyên & quyền hạn</th>
                      {ACTION_COLUMNS.map((action) => (
                        <th key={action} className="w-16 px-1.5 py-3.5 text-center font-semibold">
                          {ACTION_LABELS[action]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-line text-fg divide-y">
                    {groups.map(([resource, permissions]) => (
                      <Fragment key={resource}>
                        <tr className="bg-surface-2/80 border-line border-y">
                          <td colSpan={ACTION_COLUMNS.length + 1} className="py-2.5 pr-3 pl-4.5">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-accent text-xs font-bold tracking-tight">
                                {RESOURCE_INFO[resource]?.label ??
                                  RESOURCE_LABELS[resource] ??
                                  resource}
                              </span>
                              <span className="bg-surface text-fg-subtle border-line rounded border px-2 py-0.5 text-[10px] font-semibold">
                                {permissions.length} quyền
                              </span>
                            </div>
                          </td>
                        </tr>
                        {permissions.map((permission) => {
                          const checked = isChecked(permission.code);
                          const canGrant =
                            !isSystemAdministratorRole &&
                            (isSystemAdmin || allowedCodes.has(permission.code));
                          const disabled =
                            isSystemAdministratorRole ||
                            (!canGrant &&
                              !checked &&
                              !(
                                revocations.has(permission.code) &&
                                rolePermissionCodes.has(permission.code)
                              )) ||
                            isSaving;
                          const source = isSystemAdministratorRole
                            ? 'Theo vai trò'
                            : revocations.has(permission.code)
                              ? 'Tắt riêng'
                              : rolePermissionCodes.has(permission.code)
                                ? 'Theo vai trò'
                                : grants.has(permission.code)
                                  ? 'Bổ sung riêng'
                                  : '';

                          return (
                            <tr
                              key={permission.code}
                              className="hover:bg-surface-2/50 transition-colors"
                            >
                              <td className="py-2.5 pr-3 pl-4.5">
                                <div className="space-y-0.5">
                                  <p className="text-fg text-xs leading-tight font-semibold">
                                    {permission.name}
                                  </p>
                                  <p className="text-fg-subtle line-clamp-1 text-[11px] leading-normal">
                                    {permission.description}
                                    {source ? ` · ${source}` : ''}
                                  </p>
                                </div>
                              </td>
                              {ACTION_COLUMNS.map((action) => (
                                <td key={action} className="px-1.5 py-2.5 text-center">
                                  <MatrixCell
                                    hasAction={permission.action === action}
                                    checked={checked}
                                    editable={!disabled}
                                    onToggle={() => togglePermission(permission.code)}
                                    ariaLabel={`${ACTION_LABELS[action]} ${permission.name}`}
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {isDirty && (
          <footer className="border-line flex items-center justify-between gap-4 border-t px-5 py-3">
            <span className="text-fg-muted text-xs">{dirtyCount} thay đổi riêng</span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                Hủy
              </Button>
              <Button
                type="button"
                variant="navy"
                disabled={isLoading || isError || isSaving || isSystemAdministratorRole}
                onClick={() => updateMutation.mutate()}
              >
                {isSaving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                Lưu quyền
              </Button>
            </div>
          </footer>
        )}
      </section>
    </div>
  );
}
