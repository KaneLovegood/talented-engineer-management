'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { DismissibleNotice } from '@/components/ui/dismissible-notice';
import {
  permissionsCatalogQueryOptions,
  roleDetailQueryOptions,
} from '@/features/roles/hooks/roles.queries';
import { notification, notifyApiError } from '@/lib/notification';

import { updateUser } from '../api/users.api';
import { usersQueryKeys } from '../hooks/users.queries';
import type { User } from '../types/users.types';

interface UserPermissionOverridesDialogProps {
  onClose: () => void;
  user: User;
}

function areSetsEqual(left: Set<string>, right: Set<string>) {
  return left.size === right.size && [...left].every((value) => right.has(value));
}

export function UserPermissionOverridesDialog({
  onClose,
  user,
}: UserPermissionOverridesDialogProps) {
  const queryClient = useQueryClient();
  const isSystemAdminTarget = user.role === 'SYSTEM_ADMINISTRATOR';
  const catalogRoleScope = user.role === 'STUDENT' ? 'STUDENT' : undefined;
  const catalogQuery = useQuery(permissionsCatalogQueryOptions(catalogRoleScope));
  const roleQuery = useQuery(roleDetailQueryOptions(user.role));
  const [search, setSearch] = useState('');
  const [initialOverrides] = useState(() => ({
    grants: new Set(user.permissionGrants ?? []),
    revocations: new Set(user.permissionRevocations ?? []),
  }));
  const [grants, setGrants] = useState(() => new Set(initialOverrides.grants));
  const [revocations, setRevocations] = useState(() => new Set(initialOverrides.revocations));

  const basePermissions = useMemo(
    () => new Set(roleQuery.data?.permissions.map((permission) => permission.permissionCode) ?? []),
    [roleQuery.data?.permissions],
  );
  const permissions = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return (catalogQuery.data ?? []).filter(
      (permission) =>
        !query ||
        permission.name.toLocaleLowerCase().includes(query) ||
        permission.code.toLocaleLowerCase().includes(query) ||
        permission.resource.toLocaleLowerCase().includes(query),
    );
  }, [catalogQuery.data, search]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateUser(user.id, {
        permissionGrants: [...grants],
        permissionRevocations: [...revocations],
      }),
    onSuccess: () => {
      notification.success('Đã cập nhật quyền riêng cho tài khoản.');
      void queryClient.invalidateQueries({ queryKey: usersQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['roles', 'effectivePermissions', user.id] });
      onClose();
    },
    onError: (error) => notifyApiError(error, { fallback: 'Không thể cập nhật quyền tài khoản.' }),
  });

  const togglePermission = (code: string) => {
    const nextGrants = new Set(grants);
    const nextRevocations = new Set(revocations);
    const isBase = basePermissions.has(code);
    const isEnabled = (isBase || nextGrants.has(code)) && !nextRevocations.has(code);

    if (isEnabled) {
      nextGrants.delete(code);
      if (isBase) {
        nextRevocations.add(code);
      }
    } else {
      nextRevocations.delete(code);
      if (isBase) {
        nextGrants.delete(code);
      } else {
        nextGrants.add(code);
      }
    }
    setGrants(nextGrants);
    setRevocations(nextRevocations);
  };

  const isLoading = catalogQuery.isLoading || roleQuery.isLoading;
  const hasQueryError = catalogQuery.isError || roleQuery.isError;
  const isDirty =
    !areSetsEqual(grants, initialOverrides.grants) ||
    !areSetsEqual(revocations, initialOverrides.revocations);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-permissions-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4"
    >
      <section className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
        <header className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="user-permissions-title" className="text-lg font-semibold text-slate-900">
              Quyền riêng của tài khoản
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Quyền nền từ vai trò <strong>{roleQuery.data?.name ?? user.role}</strong>. Có thể cấp
              thêm hoặc thu hồi quyền riêng cho {user.name}.
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Đóng" onClick={onClose}>
            <X aria-hidden="true" />
          </Button>
        </header>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5">
          <input
            aria-label="Tìm quyền"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Tìm theo tên hoặc mã quyền"
            className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/15"
          />
          {isSystemAdminTarget ? (
            <DismissibleNotice
              role="status"
              dismissKey={user.id}
              className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800"
            >
              Tài khoản Quản trị viên hệ thống mặc định có toàn quyền trên mọi tài nguyên và không
              áp dụng ghi đè quyền riêng.
            </DismissibleNotice>
          ) : null}
          {isLoading ? (
            <p className="py-8 text-center text-sm text-slate-500">Đang tải danh mục quyền…</p>
          ) : null}
          {hasQueryError ? (
            <p role="alert" className="py-6 text-sm text-rose-700">
              Không tải được vai trò nền hoặc danh mục quyền. Hãy kiểm tra quyền truy cập ROLE_READ.
            </p>
          ) : null}
          {!isLoading && !hasQueryError ? (
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {permissions.map((permission) => {
                const isBase = basePermissions.has(permission.code);
                const enabled =
                  (isBase || grants.has(permission.code)) && !revocations.has(permission.code);
                return (
                  <li
                    key={permission.code}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900">{permission.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {permission.code} · {isBase ? 'Quyền từ vai trò' : 'Quyền riêng'}
                      </p>
                    </div>
                    <label className="flex shrink-0 items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={enabled}
                        disabled={isSystemAdminTarget}
                        onChange={() => togglePermission(permission.code)}
                        className="size-4 accent-blue-800"
                      />
                      {enabled ? 'Được phép' : 'Đã gỡ'}
                    </label>
                  </li>
                );
              })}
              {permissions.length === 0 ? (
                <li className="px-4 py-8 text-center text-sm text-slate-500">
                  Không có quyền phù hợp.
                </li>
              ) : null}
            </ul>
          ) : null}
        </div>
        {isDirty && (
          <footer className="flex justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="button"
              disabled={isLoading || hasQueryError || saveMutation.isPending}
              onClick={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? 'Đang lưu…' : 'Lưu quyền'}
            </Button>
          </footer>
        )}
      </section>
    </div>
  );
}
