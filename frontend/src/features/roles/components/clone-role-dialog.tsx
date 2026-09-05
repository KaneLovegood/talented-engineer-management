'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, X } from 'lucide-react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification, notifyApiError } from '@/lib/notification';

import { cloneRole } from '../api/roles.api';
import { rolesQueryKeys } from '../hooks/roles.queries';
import type { RbacScope, RoleItem } from '../types/roles.types';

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
  const [scope, setScope] = useState<RbacScope>('ALL');

  useEffect(() => {
    if (role) {
      setScope(role.scope || 'ALL');
    }
  }, [role]);

  const cloneMutation = useMutation({
    mutationFn: (input: {
      description?: string;
      newCode: string;
      newName: string;
      scope?: RbacScope;
    }) => cloneRole(role!.code, input),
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
    if (!role || !newCode.trim() || !newName.trim()) {
      return;
    }

    cloneMutation.mutate({
      newCode: newCode.toUpperCase().trim(),
      newName: newName.trim(),
      description: description.trim(),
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
      aria-labelledby="clone-role-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm duration-200"
    >
      <div className="animate-in zoom-in-95 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-purple-50 text-purple-700">
              <Copy className="size-5" />
            </div>
            <div>
              <h2 id="clone-role-title" className="text-lg font-bold text-[#002b6b]">
                Nhân bản vai trò
              </h2>
              <p className="text-xs text-slate-500">
                Sao chép toàn bộ quyền và phạm vi từ vai trò{' '}
                <span className="font-semibold text-slate-700">{role.name}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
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
              htmlFor="clone-role-code"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Mã vai trò mới <span className="text-red-500">*</span>
            </label>
            <input
              id="clone-role-code"
              type="text"
              required
              value={newCode}
              onChange={(e) => setNewCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
              placeholder={`VD: ${role.code}_COPY`}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="clone-role-name"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Tên vai trò mới <span className="text-red-500">*</span>
            </label>
            <input
              id="clone-role-name"
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={`VD: ${role.name} (Bản sao)`}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="clone-role-scope"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Phạm vi tác vụ (Role Scope)
            </label>
            <select
              id="clone-role-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as RbacScope)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            >
              <option value="ALL">Toàn trường (ALL)</option>
              <option value="FACULTY">Theo Khoa / Viện (FACULTY)</option>
              <option value="MAJOR">Theo Ngành (MAJOR)</option>
              <option value="PROGRAM">Theo Chương trình (PROGRAM)</option>
              <option value="OWN">Cá nhân (OWN)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="clone-role-desc"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Mô tả nhiệm vụ
            </label>
            <textarea
              id="clone-role-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={`Nhân bản từ ${role.name}...`}
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={cloneMutation.isPending || !newCode.trim() || !newName.trim()}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {cloneMutation.isPending ? 'Đang nhân bản...' : 'Nhân bản'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
