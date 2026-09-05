'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Eye, FileEdit, FolderLock, Shield, Sparkles, X } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { notification, notifyApiError } from '@/lib/notification';

import { createRole } from '../api/roles.api';
import { rolesQueryKeys } from '../hooks/roles.queries';
import type { CreateRoleInput, RbacScope } from '../types/roles.types';

interface CreateRoleDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const PRESETS = [
  {
    id: 'EMPTY',
    name: 'Trống (Tự cấu hình)',
    desc: 'Chưa cấp bất kỳ quyền nào, cấu hình thủ công sau',
    icon: Shield,
    badge: 'Mặc định',
  },
  {
    id: 'VIEWER',
    name: 'Người xem',
    desc: 'Chỉ có quyền Xem trên tất cả tài nguyên',
    icon: Eye,
    badge: 'Chỉ xem',
  },
  {
    id: 'EDITOR',
    name: 'Biên tập viên',
    desc: 'Bao gồm quyền Xem, Tạo và Sửa',
    icon: FileEdit,
    badge: 'Xem + Tạo + Sửa',
  },
  {
    id: 'MANAGER',
    name: 'Quản lý',
    desc: 'Bao gồm quyền Xem, Tạo, Sửa và Xóa',
    icon: FolderLock,
    badge: 'Đầy đủ',
  },
  {
    id: 'FULL_ACCESS',
    name: 'Toàn quyền',
    desc: 'Cấp toàn bộ quyền và phê duyệt trên tất cả tài nguyên',
    icon: Sparkles,
    badge: 'Toàn quyền',
  },
] as const;

export function CreateRoleDialog({ isOpen, onClose }: CreateRoleDialogProps) {
  const queryClient = useQueryClient();

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [scope, setScope] = useState<RbacScope>('ALL');
  const [preset, setPreset] = useState<CreateRoleInput['preset']>('EMPTY');

  const createMutation = useMutation({
    mutationFn: createRole,
    onSuccess: (newRole) => {
      notification.success(`Tạo vai trò "${newRole.name}" thành công`);
      void queryClient.invalidateQueries({ queryKey: rolesQueryKeys.lists() });
      handleClose();
    },
    onError: (error) => {
      notifyApiError(error, { fallback: 'Không thể tạo vai trò mới.' });
    },
  });

  const handleClose = () => {
    setCode('');
    setName('');
    setDescription('');
    setScope('ALL');
    setPreset('EMPTY');
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      return;
    }

    createMutation.mutate({
      code: code.toUpperCase().trim(),
      name: name.trim(),
      description: description.trim(),
      scope,
      preset,
    });
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-role-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm duration-200"
    >
      <div className="animate-in zoom-in-95 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-slate-50 to-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <Shield className="size-5" />
            </div>
            <div>
              <h2 id="create-role-title" className="text-lg font-bold text-[#002b6b]">
                Thêm vai trò mới
              </h2>
              <p className="text-xs text-slate-500">
                Định nghĩa vai trò, phạm vi áp dụng và mẫu quyền hạn khởi tạo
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
        <form onSubmit={handleSubmit} className="flex-1 space-y-5 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="role-code"
                className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
              >
                Mã vai trò <span className="text-red-500">*</span>
              </label>
              <input
                id="role-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, '_'))}
                placeholder="VD: FACULTY_COORDINATOR"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm uppercase placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-500">Chữ in hoa, số và dấu gạch dưới</p>
            </div>

            <div>
              <label
                htmlFor="role-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
              >
                Tên hiển thị <span className="text-red-500">*</span>
              </label>
              <input
                id="role-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Người phụ trách khoa"
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="role-scope"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Phạm vi tác vụ (Role Scope) <span className="text-red-500">*</span>
            </label>
            <select
              id="role-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as RbacScope)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            >
              <option value="ALL">Toàn trường (ALL) - Áp dụng trên toàn hệ thống</option>
              <option value="FACULTY">Theo Khoa / Viện (FACULTY) - Phân công theo Khoa</option>
              <option value="MAJOR">Theo Ngành (MAJOR) - Phân công theo Ngành</option>
              <option value="PROGRAM">
                Theo Chương trình (PROGRAM) - Phân công theo Chương trình KSTN
              </option>
              <option value="OWN">Cá nhân (OWN) - Chỉ bản ghi do chính mình tạo</option>
            </select>
            <p className="mt-1 text-[11px] text-slate-500">
              Tất cả quyền hạn được gán cho vai trò này sẽ tự động áp dụng trong phạm vi đã chọn mà
              không cần gán phạm vi riêng cho từng quyền.
            </p>
          </div>

          <div>
            <label
              htmlFor="role-description"
              className="mb-1.5 block text-xs font-semibold text-slate-700 uppercase"
            >
              Mô tả nhiệm vụ
            </label>
            <textarea
              id="role-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mô tả phạm vi và quyền hạn của vai trò này..."
              className="w-full resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 focus:outline-none"
            />
          </div>

          {/* Preset Selector */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700 uppercase">
              Chọn mẫu quyền khởi tạo
            </label>
            <div className="grid grid-cols-1 gap-2.5">
              {PRESETS.map((item) => {
                const Icon = item.icon;
                const isSelected = preset === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPreset(item.id as CreateRoleInput['preset'])}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/60 ring-2 ring-blue-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div
                      className={`grid size-9 shrink-0 place-items-center rounded-lg ${
                        isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-800">{item.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            isSelected
                              ? 'bg-blue-200/80 text-blue-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Hủy
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending || !code.trim() || !name.trim()}
              className="bg-[#002b6b] text-white hover:bg-[#1a428a]"
            >
              {createMutation.isPending ? 'Đang tạo...' : 'Tạo vai trò'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
