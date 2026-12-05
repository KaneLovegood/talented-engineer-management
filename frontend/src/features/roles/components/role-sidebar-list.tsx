'use client';

import { Search, Shield, X } from 'lucide-react';
import { useMemo, useState } from 'react';

import { Skeleton } from '@/components/ui/skeleton';

import type { RoleItem } from '../types/roles.types';
import { getRoleScopeBadge } from './permission-matrix-meta';

interface RoleSidebarListProps {
  dirtyRoleCodes?: ReadonlySet<string>;
  isLoading: boolean;
  onSelectRole: (roleCode: string) => void;
  roles: RoleItem[];
  selectedRoleCode: string;
}

export function RoleSidebarList({
  dirtyRoleCodes,
  roles,
  selectedRoleCode,
  onSelectRole,
  isLoading,
}: RoleSidebarListProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRoles = useMemo(() => {
    return roles.filter((role) => {
      // Search query
      if (!searchQuery.trim()) {
        return true;
      }
      const query = searchQuery.toLowerCase().trim();
      return role.name.toLowerCase().includes(query) || role.code.toLowerCase().includes(query);
    });
  }, [roles, searchQuery]);

  const renderRoleList = () => {
    if (isLoading) {
      return (
        <div className="space-y-2">
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      );
    }

    if (filteredRoles.length === 0) {
      return (
        <div className="text-fg-muted flex flex-col items-center justify-center py-8 text-center text-xs">
          <Shield className="text-fg-subtle/50 mb-2 size-8 stroke-[1.5]" />
          <p className="font-medium">Không tìm thấy vai trò phù hợp</p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-accent mt-1.5 font-semibold hover:underline"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      );
    }

    return filteredRoles.map((role) => {
      const isSelected = role.code === selectedRoleCode;
      const isRoleDirty = Boolean(dirtyRoleCodes?.has(role.code));
      const scopeBadge = getRoleScopeBadge(role.scopeType);

      return (
        <button
          key={role.code}
          type="button"
          onClick={() => onSelectRole(role.code)}
          className={`group focus-visible:ring-accent relative flex w-full flex-col gap-1.5 rounded-xl border p-3 text-left transition-[background-color,border-color,color,box-shadow] focus-visible:ring-2 focus-visible:outline-none ${
            isSelected
              ? 'border-accent bg-accent-soft/25 text-fg ring-accent/30 shadow-2xs ring-1'
              : isRoleDirty
                ? 'text-fg border-amber-300/80 bg-amber-50/35 hover:bg-amber-50/60 dark:border-amber-700/60 dark:bg-amber-950/20 dark:hover:bg-amber-950/35'
                : 'border-line bg-surface hover:bg-surface-2/70 text-fg hover:border-slate-300'
          }`}
        >
          {/* Active marker line */}
          {isSelected && (
            <span className="bg-accent absolute top-3 bottom-3 left-0 w-1 rounded-r-full" />
          )}

          <div className="flex min-w-0 flex-nowrap items-center gap-x-2">
            <span
              className={`min-w-0 truncate text-xs font-semibold tracking-tight ${
                isSelected ? 'text-accent font-bold' : 'text-fg'
              }`}
            >
              {role.name}
            </span>
            {scopeBadge && (
              <span
                className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[10px] font-medium ${scopeBadge.className}`}
              >
                {scopeBadge.label}
              </span>
            )}
            {isRoleDirty && (
              <span
                title="Vai trò có thay đổi chưa lưu"
                className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100/90 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300"
              >
                <span className="size-1.5 rounded-full bg-amber-500" />
                <span>Chưa lưu</span>
              </span>
            )}
          </div>
          <p className="text-fg-muted line-clamp-2 text-[11px] leading-normal">
            {role.description || 'Chưa có mô tả.'}
          </p>
        </button>
      );
    });
  };

  return (
    <aside className="border-line bg-surface flex flex-col rounded-2xl border shadow-2xs lg:max-h-[calc(var(--drive-sheet-scroll-h,100dvh-6rem)-2.5rem)]">
      {/* Header */}
      <div className="border-line flex items-center justify-between border-b px-4 py-3.5">
        <div className="flex items-center gap-2">
          <Shield className="text-accent size-4.5" />
          <h2 className="text-fg text-sm font-semibold tracking-tight">Vai trò người dùng</h2>
        </div>
        {dirtyRoleCodes && dirtyRoleCodes.size > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
            <span className="size-1.5 rounded-full bg-amber-500" />
            <span>{dirtyRoleCodes.size} chưa lưu</span>
          </span>
        )}
      </div>

      {/* Search & Filter */}
      <div className="space-y-3 p-3.5">
        <div className="relative">
          <Search className="text-fg-subtle pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên hoặc mã vai trò..."
            aria-label="Tìm vai trò"
            className="border-line bg-surface text-fg placeholder:text-fg-subtle focus:border-accent focus:ring-accent/20 h-8.5 w-full rounded-full border pr-8 pl-9.5 text-xs shadow-2xs transition-colors focus:ring-2 focus:outline-none sm:text-sm"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-fg-subtle hover:text-fg absolute top-1/2 right-2.5 -translate-y-1/2 p-0.5"
              aria-label="Xóa nội dung tìm kiếm"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Role list items */}
      <div className="max-h-[580px] min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3.5 pb-3.5 lg:max-h-none">
        {renderRoleList()}
      </div>
    </aside>
  );
}
