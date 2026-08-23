'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  CheckCircle2,
  GraduationCap,
  Lock,
  Mail,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';

import { TableSkeleton } from '@/components/ui/skeleton';
import { userEffectivePermissionsQueryOptions } from '@/features/roles/hooks/roles.queries';
import type { User } from '../types/users.types';

interface EffectivePermissionsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
}

const SCOPE_BADGES = {
  ALL: { label: 'Toàn trường', style: 'bg-blue-50 text-blue-700 border-blue-200' },
  FACULTY: { label: 'Theo Khoa', style: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  MAJOR: { label: 'Theo Ngành', style: 'bg-purple-50 text-purple-700 border-purple-200' },
  OWN: { label: 'Cá nhân', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
};

export function EffectivePermissionsDialog({
  isOpen,
  onClose,
  user,
}: EffectivePermissionsDialogProps) {
  const { data, isLoading } = useQuery({
    ...userEffectivePermissionsQueryOptions(user?.id || ''),
    enabled: isOpen && Boolean(user?.id),
  });

  if (!isOpen || !user) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="effective-permissions-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <Lock className="size-5" />
            </div>
            <div>
              <h2 id="effective-permissions-title" className="text-lg font-bold text-[#002b6b]">
                Quyền hạn hiệu lực
              </h2>
              <p className="text-xs text-slate-500">
                Toàn bộ quyền hạn và phạm vi dữ liệu được cấp cho tài khoản
              </p>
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* User Profile Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <UserIcon className="size-4 text-slate-500" />
                  <span className="font-bold text-slate-900 text-base">{user.name}</span>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-200/70 text-slate-700">
                    {user.institutionalCode}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                  <Mail className="size-3.5" />
                  <span>{user.email}</span>
                </div>
              </div>

              <div className="flex flex-col sm:items-end gap-1">
                <span className="text-xs font-semibold text-slate-500">Vai trò hiện tại:</span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-800">
                  <Shield className="size-3" />
                  {data?.role?.name || user.role}
                </span>
              </div>
            </div>

            {/* Scopes summary */}
            {(user.facultyCodes.length > 0 || user.majorCodes.length > 0) && (
              <div className="mt-3 pt-3 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {user.facultyCodes.length > 0 && (
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <Building2 className="size-3.5 text-indigo-600 shrink-0" />
                    <span>Khoa trực thuộc: <strong>{user.facultyCodes.join(', ')}</strong></span>
                  </div>
                )}
                {user.majorCodes.length > 0 && (
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <GraduationCap className="size-3.5 text-purple-600 shrink-0" />
                    <span>Ngành trực thuộc: <strong>{user.majorCodes.join(', ')}</strong></span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Permissions Table */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-xs font-bold uppercase text-slate-700 tracking-wider">
                Danh sách quyền hạn được cấp ({data?.permissions?.length || 0})
              </h3>
            </div>

            {isLoading ? (
              <TableSkeleton rows={5} />
            ) : !data || data.permissions.length === 0 ? (
              <div className="p-8 text-center rounded-xl border border-dashed border-slate-200 text-slate-500 text-sm">
                Vai trò này hiện chưa được cấu hình quyền hạn nào trong ma trận phân quyền.
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 font-semibold uppercase text-slate-600">
                      <th className="py-2.5 px-4">Tài nguyên / Quyền hạn</th>
                      <th className="py-2.5 px-3">Hành động</th>
                      <th className="py-2.5 px-4 text-right">Phạm vi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.permissions.map((p) => {
                      const scopeBadge = SCOPE_BADGES[p.scope] || SCOPE_BADGES.ALL;
                      return (
                        <tr key={p.permissionCode} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <div>
                              <p className="font-semibold text-slate-900">{p.name}</p>
                              <p className="font-mono text-[10px] text-slate-400">
                                {p.permissionCode}
                              </p>
                            </div>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                              {p.action}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium border ${scopeBadge.style}`}
                            >
                              {scopeBadge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3 border-t border-slate-100 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold rounded-xl bg-slate-200 text-slate-700 hover:bg-slate-300 transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
