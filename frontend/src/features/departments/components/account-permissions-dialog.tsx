'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, Search, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { roleDetailQueryOptions, rolesQueryKeys } from '@/features/roles/hooks/roles.queries';
import { usePermissionMatrixResources } from '@/features/roles/hooks/use-permission-matrix-resources';
import type { RbacAction, RbacResource } from '@/features/roles/types/roles.types';
import { updateUser } from '@/features/users/api/users.api';
import { assignablePermissionsQueryOptions } from '@/features/users/hooks/users.queries';
import { ROLE_LABELS } from '@/features/users/lib/profile-role-meta';
import { notification, notifyApiError } from '@/lib/notification';

import { departmentQueryKeys } from '../hooks/departments.queries';
import type { Lecturer } from '../types/departments.types';
import { AccountPermissionsTable, SPECIAL_PERMISSIONS } from './account-permissions-table';

interface AccountPermissionsDialogProps {
  lecturer: Lecturer;
  onClose: () => void;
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

  const [search, setSearch] = useState('');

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

  const canGrant = (code: string) =>
    !isSystemAdministratorRole && (isSystemAdmin || allowedCodes.has(code));

  const { matrixGroups } = usePermissionMatrixResources(catalogQuery.data ?? []);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return matrixGroups;
    }
    return matrixGroups
      .map((group) => ({
        ...group,
        resources: group.resources.filter(
          (r) =>
            r.label.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q) ||
            r.resource.toLowerCase().includes(q) ||
            (SPECIAL_PERMISSIONS[r.resource] ?? []).some(
              (sp) =>
                sp.name.toLowerCase().includes(q) ||
                sp.description.toLowerCase().includes(q) ||
                sp.code.toLowerCase().includes(q),
            ),
        ),
      }))
      .filter((group) => group.resources.length > 0);
  }, [matrixGroups, search]);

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

  const handleRowSelectAll = (resource: RbacResource, actions: RbacAction[]) => {
    if (isSystemAdministratorRole) {
      return;
    }
    const codes = actions.map((act) => `${resource}_${act}`);
    setGrants((current) => {
      const next = new Set(current);
      codes.forEach((code) => {
        if (!rolePermissionCodes.has(code) && canGrant(code)) {
          next.add(code);
        }
      });
      return next;
    });
    setRevocations((current) => {
      const next = new Set(current);
      codes.forEach((code) => next.delete(code));
      return next;
    });
  };

  const handleRowDeselectAll = (resource: RbacResource, actions: RbacAction[]) => {
    if (isSystemAdministratorRole) {
      return;
    }
    const codes = actions.map((act) => `${resource}_${act}`);
    setGrants((current) => {
      const next = new Set(current);
      codes.forEach((code) => next.delete(code));
      return next;
    });
    setRevocations((current) => {
      const next = new Set(current);
      codes.forEach((code) => {
        if (rolePermissionCodes.has(code)) {
          next.add(code);
        }
      });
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
      className="bg-overlay fixed inset-0 z-50 flex items-center justify-center p-3 backdrop-blur-xs sm:p-4"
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
        className="bg-surface border-line flex max-h-[min(92dvh,840px)] w-[95vw] max-w-5xl flex-col rounded-2xl border shadow-2xl"
        role="dialog"
      >
        {/* Header */}
        <header className="border-line flex flex-col gap-3 border-b px-6 py-4.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="bg-accent-soft text-accent grid size-10 shrink-0 place-items-center rounded-xl">
              <ShieldCheck className="size-5.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="account-permissions-title" className="text-fg text-lg font-bold">
                  Phân quyền tài khoản
                </h2>
                <span className="bg-accent-soft text-accent rounded-full px-2.5 py-0.5 text-xs font-semibold">
                  {roleName}
                </span>
              </div>
              <p className="text-fg-muted mt-1 truncate text-xs sm:text-sm">
                <span className="text-fg font-semibold">{lecturer.name}</span>
                <span className="mx-1.5 opacity-40">·</span>
                <span>Mã: {lecturer.institutionalCode}</span>
                <span className="mx-1.5 opacity-40">·</span>
                <span>Quyền kế thừa từ vai trò và tùy chỉnh bổ sung</span>
              </p>
              {isSystemAdministratorRole && (
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                  Vai trò Quản trị viên hệ thống luôn có toàn quyền trên mọi tài nguyên.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center">
            {/* Search filter input */}
            <div className="relative w-48 sm:w-64">
              <Search className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tài nguyên, quyền..."
                className="bg-surface border-line text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-9 w-full rounded-lg border pr-7 pl-8.5 text-xs transition-colors outline-none focus:ring-2"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Xóa tìm kiếm"
                  className="text-fg-subtle hover:text-fg absolute top-1/2 right-2 -translate-y-1/2 p-0.5"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <Button type="button" variant="ghost" size="icon" aria-label="Đóng" onClick={onClose}>
              <X className="size-5" aria-hidden="true" />
            </Button>
          </div>
        </header>

        {/* Matrix Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <LoaderCircle className="text-accent size-8 animate-spin" />
              <p className="text-fg-muted mt-3 text-sm">Đang tải ma trận quyền hạn…</p>
            </div>
          ) : isError ? (
            <div className="py-12 text-center">
              <p className="text-danger text-sm font-semibold">Không thể tải danh sách quyền.</p>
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
          ) : (
            <AccountPermissionsTable
              filteredGroups={filteredGroups}
              isChecked={isChecked}
              canGrant={canGrant}
              togglePermission={togglePermission}
              rolePermissionCodes={rolePermissionCodes}
              revocations={revocations}
              grants={grants}
              isSystemAdministratorRole={isSystemAdministratorRole}
              isSaving={isSaving}
              onRowSelectAll={handleRowSelectAll}
              onRowDeselectAll={handleRowDeselectAll}
              search={search}
              onClearSearch={() => setSearch('')}
            />
          )}
        </div>

        {/* Footer */}
        <footer className="border-line bg-surface-2/40 flex items-center justify-between gap-4 border-t px-6 py-3.5">
          <div className="text-fg-muted flex items-center gap-2 text-xs">
            {isDirty ? (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                {dirtyCount} thay đổi chưa lưu
              </span>
            ) : (
              <span>Chưa có thay đổi riêng</span>
            )}
          </div>
          <div className="flex gap-2.5">
            <Button type="button" variant="outline" onClick={onClose}>
              {isDirty ? 'Hủy bỏ' : 'Đóng'}
            </Button>
            {isDirty && (
              <Button
                type="button"
                variant="navy"
                disabled={isLoading || isError || isSaving || isSystemAdministratorRole}
                onClick={() => updateMutation.mutate()}
              >
                {isSaving && <LoaderCircle className="animate-spin" aria-hidden="true" />}
                Lưu quyền riêng
              </Button>
            )}
          </div>
        </footer>
      </section>
    </div>
  );
}
