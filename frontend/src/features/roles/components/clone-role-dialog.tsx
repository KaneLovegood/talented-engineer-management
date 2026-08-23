'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification, notifyApiError } from '@/lib/notification';
import { cloneRole } from '../api/roles.api';
import { rolesQueryKeys } from '../hooks/roles.queries';
import type { RoleItem } from '../types/roles.types';

interface CloneRoleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  role: RoleItem | null;
}

export function CloneRoleDialog({ isOpen, onClose, role }: CloneRoleDialogProps) {
  const queryClient = useQueryClient();

  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [description, setDescription] = useState('');

  const cloneMutation = useMutation({
    mutationFn: (input: { description?: string; newCode: string; newName: string }) =>
      cloneRole(role!.code, input),
    onSuccess: (clonedRole) => {
      notification.success(`Nhân bản vai trò "${clonedRole.name}" thành công`);
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.lists() });
      handleClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể nhân bản vai trò.' });
    },
  });

  const handleClose = () => {
    setNewCode('');
    setNewName('');
    setDescription('');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!role || !newCode.trim() || !newName.trim()) return;

    cloneMutation.mutate({
      newCode: newCode.toUpperCase().trim(),
      newName: newName.trim(),
      description: description.trim(),
    });
  };

  if (!isOpen || !role) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="clone-role-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-purple-50 text-purple-700">
              <Copy className="size-5" />
            </div>
            <div>
              <h2 id="clone-role-title" className="text-lg font-bold text-[#002b6b]">
                Nhân bản vai trò
              </h2>
              <p className="text-xs text-slate-500">
                Sao chép toàn bộ quyền và phạm vi từ vai trò <span className="font-semibold text-slate-700">{role.name}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label htmlFor="clone-role-code" className="block text-xs font-semibold uppercase text-slate-700 mb-1.5">
              Mã vai trò mới <span className="text-red-500">*</span>
            </label>
            <input
              id="clone-role-code"
              type="text"
              required
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
              placeholder={`VD: ${role.code}_COPY`}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-mono placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 uppercase"
            />
          </div>

          <div>
            <label htmlFor="clone-role-name" className="block text-xs font-semibold uppercase text-slate-700 mb-1.5">
              Tên vai trò mới <span className="text-red-500">*</span>
            </label>
            <input
              id="clone-role-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`VD: ${role.name} (Bản sao)`}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label htmlFor="clone-role-desc" className="block text-xs font-semibold uppercase text-slate-700 mb-1.5">
              Mô tả nhiệm vụ
            </label>
            <textarea
              id="clone-role-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={`Nhân bản từ ${role.name}...`}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <Button type="button" variant="outline" onClick={handleClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={cloneMutation.isPending || !newCode.trim() || !newName.trim()}
              className="bg-[#002b6b] hover:bg-[#1a428a] text-white"
            >
              {cloneMutation.isPending ? 'Đang nhân bản...' : 'Nhân bản'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
