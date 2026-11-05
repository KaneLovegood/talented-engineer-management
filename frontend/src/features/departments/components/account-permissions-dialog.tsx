'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { getCurrentUser } from '@/features/auth/api/auth.api';
import { useRbac } from '@/features/auth/hooks/use-rbac';
import { roleDetailQueryOptions, rolesQueryKeys } from '@/features/roles/hooks/roles.queries';
import type { PermissionDefinition } from '@/features/roles/types/roles.types';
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
  const [grants, setGrants] = useState<Set<string>>(
    () => new Set([...lecturer.directPermissions, ...lecturer.permissionGrants]),
  );
  const [revocations, setRevocations] = useState<Set<string>>(
    () => new Set(lecturer.permissionRevocations),
  );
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
  const overrideCount = isSystemAdministratorRole ? 0 : grants.size + revocations.size;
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
            <div className="grid gap-3 sm:grid-cols-2">
              {groups.map(([resource, permissions]) => (
                <fieldset key={resource} className="border-line rounded-lg border p-3">
                  <legend className="text-fg px-1 text-sm font-semibold">
                    {RESOURCE_LABELS[resource] ?? resource}
                  </legend>
                  <div className="mt-1 space-y-1">
                    {permissions.map((permission) => {
                      const checked = isChecked(permission.code);
                      const canGrant =
                        !isSystemAdministratorRole &&
                        (isSystemAdmin || allowedCodes.has(permission.code));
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
                        <label
                          key={permission.code}
                          className="hover:bg-surface-2 flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm"
                          title={permission.description}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={
                              isSystemAdministratorRole ||
                              (!canGrant &&
                                !checked &&
                                !(
                                  revocations.has(permission.code) &&
                                  rolePermissionCodes.has(permission.code)
                                )) ||
                              isSaving
                            }
                            onChange={() => togglePermission(permission.code)}
                            className="border-input text-accent focus-visible:ring-accent mt-0.5 size-4 rounded focus-visible:ring-2"
                          />
                          <span className="text-fg flex min-w-0 flex-1 items-center justify-between gap-2">
                            <span className="truncate">{permission.name}</span>
                            <span className="text-fg-muted shrink-0 text-[11px]">
                              {source || ACTION_LABELS[permission.action] || permission.action}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              ))}
            </div>
          )}
        </div>

        <footer className="border-line flex items-center justify-between gap-4 border-t px-5 py-3">
          <span className="text-fg-muted text-xs">{overrideCount} thay đổi riêng</span>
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
      </section>
    </div>
  );
}
