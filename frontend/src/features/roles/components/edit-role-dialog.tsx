'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit3, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification, notifyApiError } from '@/lib/notification';

import { updateRole } from '../api/roles.api';
import { rolesQueryKeys } from '../hooks/roles.queries';
import type { RbacScope, RoleItem } from '../types/roles.types';

interface EditRoleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  role: RoleItem | null;
}

export function EditRoleDialog({ isOpen, onClose, role }: EditRoleDialogProps) {
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [scope, setScope] = useState<RbacScope>('ALL');

  useEffect(() => {
    if (role) {
      setName(role.name);
      setDescription(role.description || '');
      setStatus(role.status);
      setScope(role.scope || 'ALL');
    }
  }, [role]);

  const updateMutation = useMutation({
    mutationFn: (input: {
      description?: string;
      name?: string;
      scope?: RbacScope;
      status?: 'ACTIVE' | 'INACTIVE';
    }) => updateRole(role!.code, input),
    onSuccess: (updatedRole) => {
      notification.success(`Cập nhật vai trò "${updatedRole.name}" thành công`);
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.lists() });
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.detail(role!.code) });
      onClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể cập nhật vai trò.' });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!role || !name.trim()) {
      return;
    }

    updateMutation.mutate({
      name: name.trim(),
      description: description.trim(),
      status,
      scope,
    });
  };

  if (!isOpen || !role) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-role-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm duration-200"
    >
      <div className="animate-in zoom-in-95 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <Edit3 className="size-5" />
            </div>
            <div>
              <h2 id="edit-role-title" className="text-lg font-bold text-[#002b6b]">
                Chỉnh sửa vai trò
              </h2>
              <p className="font-mono text-xs text-slate-500">Mã: {role.code}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label
              htmlFor="edit-role-name"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Tên vai trò <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-role-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="edit-role-desc"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Mô tả nhiệm vụ
            </label>
            <textarea
              id="edit-role-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="edit-role-status"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Trạng thái
            </label>
            <select
              id="edit-role-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            >
              <option value="ACTIVE">Hoạt động (ACTIVE)</option>
              <option value="INACTIVE">Vô hiệu hóa (INACTIVE)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-role-scope"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Phạm vi tác vụ (Role Scope)
            </label>
            <select
              id="edit-role-scope"
              value={scope}
              disabled={role.isSystem}
              onChange={(e) => setScope(e.target.value as RbacScope)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500"
            >
              <option value="ALL">Toàn trường (ALL)</option>
              <option value="FACULTY">Theo Khoa / Viện (FACULTY)</option>
              <option value="MAJOR">Theo Ngành (MAJOR)</option>
              <option value="PROGRAM">Theo Chương trình (PROGRAM)</option>
              <option value="OWN">Cá nhân (OWN)</option>
            </select>
            {role.isSystem && (
              <p className="mt-1 text-[11px] text-slate-400">
                Phạm vi của vai trò hệ thống được cố định theo đặc tả nghiệp vụ.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending || !name.trim()}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {updateMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
