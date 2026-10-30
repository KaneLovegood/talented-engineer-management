'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LoaderCircle, ShieldCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { RoleCode } from '@/features/auth/types/auth.types';
import { rolesQueryKeys, rolesQueryOptions } from '@/features/roles/hooks/roles.queries';
import { updateUser } from '@/features/users/api/users.api';
import { notification, notifyApiError } from '@/lib/notification';

import { departmentQueryKeys } from '../hooks/departments.queries';
import type { Lecturer } from '../types/departments.types';

interface LecturerRoleDialogProps {
  lecturer: Lecturer;
  onClose: () => void;
}

export function LecturerRoleDialog({ lecturer, onClose }: LecturerRoleDialogProps) {
  const queryClient = useQueryClient();
  const rolesQuery = useQuery(rolesQueryOptions());
  const availableRoles = useMemo(
    () =>
      (rolesQuery.data ?? []).filter(
        (role) => role.code !== 'STUDENT' && role.code !== 'SYSTEM_ADMINISTRATOR',
      ),
    [rolesQuery.data],
  );
  const [selectedRole, setSelectedRole] = useState(lecturer.role);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [lecturer, onClose]);

  const updateMutation = useMutation({
    mutationFn: () => {
      if (!selectedRole) {
        throw new Error('Lecturer and role are required');
      }
      return updateUser(lecturer.id, { role: selectedRole as RoleCode });
    },
    onSuccess: () => {
      notification.success('Đã cập nhật vai trò hệ thống của giảng viên.');
      void queryClient.invalidateQueries({ queryKey: departmentQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.all });
      onClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cập nhật vai trò của giảng viên.' });
    },
  });

  const hasChanged = selectedRole !== lecturer.role;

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
        aria-labelledby="lecturer-role-title"
        aria-modal="true"
        className="bg-surface border-line w-full max-w-lg rounded-xl border p-5 shadow-lg"
        role="dialog"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <ShieldCheck className="text-accent mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2 id="lecturer-role-title" className="text-fg text-lg font-semibold">
                Đổi vai trò hệ thống
              </h2>
              <p className="text-fg-muted mt-1 text-sm">
                {lecturer.name}
                {lecturer.institutionalCode ? ` · ${lecturer.institutionalCode}` : ''}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-5">
          <label htmlFor="lecturer-system-role" className="text-fg block text-sm font-medium">
            Vai trò hệ thống
          </label>
          <select
            id="lecturer-system-role"
            autoFocus
            value={selectedRole}
            disabled={rolesQuery.isLoading || updateMutation.isPending}
            onChange={(event) => setSelectedRole(event.target.value)}
            className="border-input bg-surface text-fg focus:border-accent focus:ring-accent/20 mt-2 h-10 w-full rounded-lg border px-3 text-sm outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {availableRoles.map((role) => (
              <option key={role.code} value={role.code}>
                {role.name}
              </option>
            ))}
          </select>
          <p className="text-fg-muted mt-2 text-xs">
            Quyền hiệu lực được lấy từ ma trận của vai trò đã chọn. Hệ thống hiện chưa hỗ trợ quyền
            đặc cách theo từng cá nhân.
          </p>
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="button"
            variant="navy"
            disabled={!selectedRole || !hasChanged || updateMutation.isPending}
            onClick={() => updateMutation.mutate()}
          >
            {updateMutation.isPending && (
              <LoaderCircle className="animate-spin" aria-hidden="true" />
            )}
            Lưu vai trò
          </Button>
        </div>
      </section>
    </div>
  );
}
