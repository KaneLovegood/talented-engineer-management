'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ChevronDown,
  GraduationCap,
  Lock,
  Mail,
  RotateCcw,
  Search,
  Shield,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { TableRowsSkeleton } from '@/components/ui/skeleton';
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

  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('FILTER_ANY');
  const [actionFilter, setActionFilter] = useState('ALL');

  const permissions = useMemo(() => data?.permissions ?? [], [data?.permissions]);

  const availableActions = useMemo(() => {
    const set = new Set<string>();
    for (const p of permissions) {
      if (p.action) {
        set.add(p.action);
      }
    }
    return Array.from(set).sort();
  }, [permissions]);

  const filteredPermissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return permissions.filter((p) => {
      const matchesSearch =
        !q || p.name.toLowerCase().includes(q) || p.permissionCode.toLowerCase().includes(q);
      const matchesScope = scopeFilter === 'FILTER_ANY' || p.scope === scopeFilter;
      const matchesAction = actionFilter === 'ALL' || p.action === actionFilter;
      return matchesSearch && matchesScope && matchesAction;
    });
  }, [permissions, searchQuery, scopeFilter, actionFilter]);

  const isFiltered =
    Boolean(searchQuery.trim()) || scopeFilter !== 'FILTER_ANY' || actionFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setScopeFilter('FILTER_ANY');
    setActionFilter('ALL');
  };

  if (!isOpen || !user) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="effective-permissions-title"
      className="animate-in fade-in fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm duration-200"
    >
      <div className="animate-in zoom-in-95 flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl duration-200">
        {/* Header */}
        <div className="from-surface-2 to-surface flex items-center justify-between border-b border-slate-100 bg-gradient-to-r px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="grid size-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
              <Lock className="size-5" />
            </div>
            <div>
              <h2 id="effective-permissions-title" className="text-accent text-lg font-bold">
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
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* User Profile Card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <UserIcon className="size-4 text-slate-500" />
                  <span className="text-base font-bold text-slate-900">{user.name}</span>
                  <span className="rounded bg-slate-200/70 px-2 py-0.5 font-mono text-xs text-slate-700">
                    {user.institutionalCode}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                  <Mail className="size-3.5" />
                  <span>{user.email}</span>
                </div>
              </div>

              <div className="flex flex-col gap-1 sm:items-end">
                <span className="text-xs font-semibold text-slate-500">Vai trò hiện tại:</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-800">
                  <Shield className="size-3" />
                  {data?.role?.name || user.role}
                </span>
              </div>
            </div>

            {/* Scopes summary */}
            {(user.facultyCodes.length > 0 || user.majorCodes.length > 0) && (
              <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200/60 pt-3 text-xs sm:grid-cols-2">
                {user.facultyCodes.length > 0 && (
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <Building2 className="size-3.5 shrink-0 text-indigo-600" />
                    <span>
                      Khoa: <strong>{user.facultyCodes.join(', ')}</strong>
                    </span>
                  </div>
                )}
                {user.majorCodes.length > 0 && (
                  <div className="flex items-center gap-1.5 text-slate-700">
                    <GraduationCap className="size-3.5 shrink-0 text-purple-600" />
                    <span>
                      Ngành: <strong>{user.majorCodes.join(', ')}</strong>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Permissions Table & Filters */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                  Danh sách quyền hạn được cấp
                </h3>
                {permissions.length > 0 && (
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                    {filteredPermissions.length === permissions.length
                      ? `${permissions.length}`
                      : `${filteredPermissions.length} / ${permissions.length}`}
                  </span>
                )}
              </div>

              {isFiltered && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-7 gap-1 px-2 text-[11px] font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  <RotateCcw className="size-3" />
                  <span>Đặt lại</span>
                </Button>
              )}
            </div>

            {permissions.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/50 p-2 text-xs">
                {/* Search */}
                <div className="relative min-w-[160px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên, mã quyền..."
                    className="h-8 w-full rounded-md border border-slate-200 bg-white pr-7 pl-8 text-xs font-medium text-slate-700 transition-colors outline-none placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:text-slate-600"
                      title="Xóa tìm kiếm"
                    >
                      <X className="size-3" />
                    </button>
                  )}
                </div>

                {/* Scope filter */}
                <div className="relative w-36">
                  <select
                    value={scopeFilter}
                    onChange={(e) => setScopeFilter(e.target.value)}
                    className="h-8 w-full cursor-pointer appearance-none rounded-md border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                  >
                    <option value="FILTER_ANY">Tất cả phạm vi</option>
                    <option value="ALL">Toàn trường</option>
                    <option value="FACULTY">Theo Khoa</option>
                    <option value="MAJOR">Theo Ngành</option>
                    <option value="OWN">Cá nhân</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-slate-400" />
                </div>

                {/* Action filter */}
                {availableActions.length > 0 && (
                  <div className="relative w-32">
                    <select
                      value={actionFilter}
                      onChange={(e) => setActionFilter(e.target.value)}
                      className="h-8 w-full cursor-pointer appearance-none rounded-md border border-slate-200 bg-white pr-7 pl-2.5 text-xs font-medium text-slate-700 transition-colors outline-none hover:border-slate-300 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                    >
                      <option value="ALL">Tất cả hành động</option>
                      {availableActions.map((action) => (
                        <option key={action} value={action}>
                          {action}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-3.5 -translate-y-1/2 text-slate-400" />
                  </div>
                )}
              </div>
            )}

            <div className="overflow-hidden rounded-xl border border-slate-200 shadow-sm">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="table-header-brand">
                  <tr className="border-b border-slate-100 bg-slate-50 font-semibold text-slate-600 uppercase">
                    <th className="px-4 py-2.5">Tài nguyên / Quyền hạn</th>
                    <th className="px-3 py-2.5">Hành động</th>
                    <th className="px-4 py-2.5 text-right">Phạm vi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <TableRowsSkeleton
                      columns={[
                        { header: 'Tài nguyên' },
                        { header: 'Hành động', align: 'center' },
                        { header: 'Phạm vi', align: 'right' },
                      ]}
                      rows={5}
                    />
                  ) : permissions.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-8 text-center text-sm text-slate-500">
                        Vai trò này hiện chưa được cấu hình quyền hạn nào trong ma trận phân quyền.
                      </td>
                    </tr>
                  ) : filteredPermissions.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="p-6 text-center text-xs text-slate-500">
                        <p className="font-semibold text-slate-700">
                          Không tìm thấy quyền hạn phù hợp
                        </p>
                        <p className="mt-1 text-slate-400">
                          Không có quyền nào khớp với từ khóa tìm kiếm hoặc bộ lọc hiện tại.
                        </p>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={resetFilters}
                          className="mt-3 h-7 gap-1 rounded-md text-xs font-medium text-slate-700"
                        >
                          <RotateCcw className="size-3" />
                          <span>Đặt lại bộ lọc</span>
                        </Button>
                      </td>
                    </tr>
                  ) : (
                    filteredPermissions.map((p) => {
                      const scopeBadge = SCOPE_BADGES[p.scope] || SCOPE_BADGES.ALL;
                      return (
                        <tr key={p.permissionCode} className="bg-surface">
                          <td className="px-4 py-2.5">
                            <div>
                              <p className="font-semibold text-slate-900">{p.name}</p>
                              <p className="font-mono text-[10px] text-slate-400">
                                {p.permissionCode}
                              </p>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded bg-blue-50 px-2 py-0.5 font-semibold text-blue-700">
                              {p.action}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span
                              className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${scopeBadge.style}`}
                            >
                              {scopeBadge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-300"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
