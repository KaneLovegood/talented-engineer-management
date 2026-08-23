'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit3, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification, notifyApiError } from '@/lib/notification';
import { updateRole } from '../api/roles.api';
import { rolesQueryKeys } from '../hooks/roles.queries';
import type { RoleItem } from '../types/roles.types';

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

  useEffect(() => {
    if (role) {
      setName(role.name);
      setDescription(role.description || '');
      setStatus(role.status);
    }
  }, [role]);

  const updateMutation = useMutation({
    mutationFn: (input: { description?: string; name?: string; status?: 'ACTIVE' | 'INACTIVE' }) =>
      updateRole(role!.code, input),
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
    if (!role || !name.trim()) return;

    updateMutation.mutate({
      name: name.trim(),
      description: description.trim(),
      status,
    });
  };

  if (!isOpen || !role) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-role-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <Edit3 className="size-5" />
            </div>
            <div>
              <h2 id="edit-role-title" className="text-lg font-bold text-[#002b6b]">
                Chỉnh sửa vai trò
              </h2>
              <p className="text-xs text-slate-500 font-mono">Mã: {role.code}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="edit-role-name" className="block text-xs font-semibold uppercase text-slate-700 mb-1.5">
              Tên vai trò <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-role-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="edit-role-desc" className="block text-xs font-semibold uppercase text-slate-700 mb-1.5">
              Mô tả nhiệm vụ
            </label>
            <textarea
              id="edit-role-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
            />
          </div>

          <div>
            <label htmlFor="edit-role-status" className="block text-xs font-semibold uppercase text-slate-700 mb-1.5">
              Trạng thái
            </label>
            <select
              id="edit-role-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="ACTIVE">Hoạt động (ACTIVE)</option>
              <option value="INACTIVE">Vô hiệu hóa (INACTIVE)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={onClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending || !name.trim()}
              className="bg-[#002b6b] hover:bg-[#1a428a] text-white"
            >
              {updateMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
